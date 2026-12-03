import { Ionicons } from '@expo/vector-icons';
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  type GestureResponderEvent,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { projects as projectsApi } from '../api/endpoints';
import { AssetUploadStatus, type ProjectAssetDto } from '../api/types';
import { messageOf } from '../hooks/use-async';
import { useT } from '../i18n/i18n-context';
import { fontSize, radius, spacing, type Palette } from '../theme/theme';
import { useTheme, useThemedStyles } from '../theme/theme-context';

/** Mirrors the server's AssetTypeRules audio list: only these get a stream token. */
const AUDIO_EXTENSIONS = ['.mp3', '.wav', '.ogg', '.m4a', '.flac'];

export function isPlayableAsset(asset: ProjectAssetDto): boolean {
  if (asset.uploadStatus !== AssetUploadStatus.Approved) return false;
  const dot = asset.fileName.lastIndexOf('.');
  return dot >= 0 && AUDIO_EXTENSIONS.includes(asset.fileName.slice(dot).toLowerCase());
}

// One track at a time across the whole app: starting a player pauses whichever was playing.
let pauseCurrent: (() => void) | null = null;
let audioModeConfigured = false;

/** Ask for a fresh token this long before the old one runs out, so a resume near the end
 *  of its lifetime does not fail halfway through the next range request. */
const TOKEN_REFRESH_MARGIN_MS = 5 * 60 * 1000;

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const whole = Math.floor(seconds);
  const minutes = Math.floor(whole / 60);
  const rest = whole % 60;
  return `${minutes}:${rest.toString().padStart(2, '0')}`;
}

/**
 * Plays an approved audio asset in place. Nothing is fetched until the first press: a
 * project page can list many tracks, and each would otherwise cost a token request and a
 * partial download just for being on screen.
 */
export function AudioPlayer({ projectId, assetId }: { projectId: number; assetId: number }) {
  const t = useT();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const player = useAudioPlayer(null, { updateInterval: 250 });
  const status = useAudioPlayerStatus(player);

  const [preparing, setPreparing] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [barWidth, setBarWidth] = useState(0);
  const tokenExpiresAt = useRef(0);
  const pauseThis = useRef(() => player.pause());

  useEffect(
    () => () => {
      if (pauseCurrent === pauseThis.current) pauseCurrent = null;
    },
    [],
  );

  // The engine's own message ("Playback error (code 4)") means nothing to a listener; in
  // practice it is a format this device cannot decode (e.g. .ogg on iOS/Safari).
  const error = requestError ?? (status.error ? t('player.cantPlay') : null);
  const duration = status.duration > 0 ? status.duration : 0;
  const position = Math.min(status.currentTime, duration || status.currentTime);
  const progress = duration > 0 ? position / duration : 0;
  const busy = preparing || (status.playing && status.isBuffering);

  const toggle = async () => {
    if (status.playing) {
      player.pause();
      return;
    }

    setRequestError(null);
    try {
      if (Date.now() > tokenExpiresAt.current - TOKEN_REFRESH_MARGIN_MS) {
        setPreparing(true);
        const resumeAt = status.currentTime;
        const { token, expiresAt } = await projectsApi.assetStreamToken(projectId, assetId);
        player.replace({ uri: projectsApi.assetStreamUrl(projectId, assetId, token) });
        tokenExpiresAt.current = Date.parse(expiresAt);
        if (resumeAt > 0) await player.seekTo(resumeAt);
      }

      if (!audioModeConfigured) {
        // Without this iOS stays silent while the ring/silent switch is on.
        await setAudioModeAsync({ playsInSilentMode: true });
        audioModeConfigured = true;
      }

      if (pauseCurrent && pauseCurrent !== pauseThis.current) pauseCurrent();
      pauseCurrent = pauseThis.current;

      if (duration > 0 && status.currentTime >= duration - 0.25) await player.seekTo(0);
      player.play();
    } catch (caught) {
      setRequestError(messageOf(caught));
    } finally {
      setPreparing(false);
    }
  };

  const seek = (event: GestureResponderEvent) => {
    // Native gives locationX; react-native-web leaves it undefined for presses, but the DOM
    // event underneath carries offsetX. Both are measured from the left edge of the bar or
    // of its fill, and those share the same left edge.
    const native = event.nativeEvent as GestureResponderEvent['nativeEvent'] & { offsetX?: number };
    const x = Number.isFinite(native.locationX) ? native.locationX : native.offsetX;
    if (x === undefined || !Number.isFinite(x) || duration <= 0 || barWidth <= 0) return;
    const ratio = Math.max(0, Math.min(1, x / barWidth));
    void player.seekTo(ratio * duration);
  };

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={status.playing ? t('player.pause') : t('player.play')}
          onPress={() => void toggle()}
          disabled={preparing}
          style={({ pressed }) => [styles.playButton, pressed && styles.playButtonPressed]}
          hitSlop={6}
        >
          {busy ? (
            <ActivityIndicator size="small" color={colors.onAccent} />
          ) : (
            <Ionicons
              name={status.playing ? 'pause' : 'play'}
              size={20}
              color={colors.onAccent}
              style={status.playing ? undefined : styles.playIconNudge}
            />
          )}
        </Pressable>

        <Pressable
          accessibilityRole="adjustable"
          accessibilityLabel={t('player.seek')}
          accessibilityValue={{ min: 0, max: Math.round(duration), now: Math.round(position) }}
          onLayout={(event) => setBarWidth(event.nativeEvent.layout.width)}
          onPress={seek}
          disabled={duration <= 0}
          style={styles.track}
          hitSlop={{ top: 12, bottom: 12 }}
        >
          <View style={styles.trackBackground}>
            <View style={[styles.trackFill, { width: `${progress * 100}%` }]} />
          </View>
        </Pressable>

        <Text style={styles.time}>
          {formatTime(position)} / {duration > 0 ? formatTime(duration) : '–:––'}
        </Text>
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    container: {
      gap: spacing.xs,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },
    playButton: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.accent,
      alignItems: 'center',
      justifyContent: 'center',
    },
    playButtonPressed: {
      backgroundColor: colors.accentStrong,
    },
    // The play triangle's visual centre sits left of its box.
    playIconNudge: {
      marginLeft: 2,
    },
    track: {
      flex: 1,
      paddingVertical: spacing.sm,
      justifyContent: 'center',
    },
    trackBackground: {
      height: 6,
      borderRadius: radius.sm,
      backgroundColor: colors.surface2,
      overflow: 'hidden',
    },
    trackFill: {
      height: '100%',
      backgroundColor: colors.accentStrong,
    },
    time: {
      color: colors.textMuted,
      fontSize: fontSize.sm,
      fontVariant: ['tabular-nums'],
      minWidth: 84,
      textAlign: 'right',
    },
    error: {
      color: colors.danger,
      fontSize: fontSize.sm,
    },
  });
