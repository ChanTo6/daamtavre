import * as DocumentPicker from 'expo-document-picker';
import { useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { uploadWithProgress } from '../api/client';
import {
  ASSET_TYPE_EXTENSIONS,
  ASSET_TYPE_MIME,
  AssetType,
  UPLOADABLE_ASSET_TYPES,
} from '../api/types';
import { messageOf } from '../hooks/use-async';
import { fontSize, radius, spacing, type Palette } from '../theme/theme';
import { useThemedStyles } from '../theme/theme-context';
import { extensionOf, formatSize } from './format';
import { useToast } from './toast';
import { Button, Card, Chip, Field, Heading } from './ui';
import { useT } from '../i18n/i18n-context';
import { ASSET_TYPE_LABELS } from '../i18n/labels';

interface PickedFile {
  uri: string;
  name: string;
  mimeType: string;
  size: number;
  /** Web only - the actual File object, which FormData needs there. */
  file?: File;
}

export function AssetUploader({
  projectId,
  onUploaded,
}: {
  projectId: number;
  onUploaded: () => void;
}) {
  const styles = useThemedStyles(createStyles);
  const t = useT();
  const toast = useToast();
  const [assetType, setAssetType] = useState<AssetType>(AssetType.Lyrics);
  const [picked, setPicked] = useState<PickedFile | null>(null);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);

  const allowedExtensions = ASSET_TYPE_EXTENSIONS[assetType];

  const pick = async () => {
    setError(null);
    const result = await DocumentPicker.getDocumentAsync({
      type: ASSET_TYPE_MIME[assetType],
      copyToCacheDirectory: true,
      multiple: false,
    });

    if (result.canceled || !result.assets?.[0]) return;

    const asset = result.assets[0];
    const extension = extensionOf(asset.name);

    // The server enforces this too (AssetTypeRules), but catching it here saves uploading
    // 50MB before being told the extension was wrong.
    if (!allowedExtensions.includes(extension)) {
      setPicked(null);
      setError(t('upload.unsupported', { allowed: allowedExtensions.join(', ') }));
      return;
    }

    setPicked({
      uri: asset.uri,
      name: asset.name,
      mimeType: asset.mimeType ?? 'application/octet-stream',
      size: asset.size ?? 0,
      file: asset.file,
    });
  };

  const upload = async () => {
    if (!picked) return;

    setUploading(true);
    setError(null);
    setProgress(0);

    const form = new FormData();
    if (Platform.OS === 'web') {
      // On web the picker hands back a real File; RN's { uri, name, type } shape is a
      // React Native-only convention that the browser's FormData does not understand.
      // Without the File there is nothing to send, and posting an empty form would surface
      // as the server's generic "A file must be provided" rather than something actionable.
      if (!picked.file) {
        setUploading(false);
        setError(t('upload.noFile'));
        return;
      }
      form.append('file', picked.file);
    } else {
      form.append('file', {
        uri: picked.uri,
        name: picked.name,
        type: picked.mimeType,
      } as unknown as Blob);
    }
    form.append('assetType', String(assetType));
    if (notes.trim()) form.append('notes', notes.trim());

    try {
      await uploadWithProgress(`/projects/${projectId}/assets`, form, setProgress).promise;
      setPicked(null);
      setNotes('');
      setProgress(0);
      toast.show(t('upload.done'), 'info');
      onUploaded();
    } catch (caught) {
      setError(messageOf(caught));
      toast.show(t('upload.failed'), 'error');
    } finally {
      setUploading(false);
    }
  };

  return (
    <Card>
      <Heading level={3}>{t('upload.title')}</Heading>

      <View style={styles.typeRow}>
        {UPLOADABLE_ASSET_TYPES.map((type) => (
          <Chip
            key={type}
            label={t(ASSET_TYPE_LABELS[type])}
            tone={assetType === type ? 'accent' : 'neutral'}
            selected={assetType === type}
            onPress={() => {
              setAssetType(type);
              setPicked(null);
              setError(null);
            }}
          />
        ))}
      </View>

      <Text style={styles.hint}>Allowed: {allowedExtensions.join(', ')}</Text>

      <Button
        label={picked ? t('upload.selected', { name: picked.name }) : t('upload.choose')}
        variant="secondary"
        onPress={() => void pick()}
        disabled={uploading}
      />

      {picked ? <Text style={styles.hint}>{formatSize(picked.size)}</Text> : null}

      <View style={{ height: spacing.md }} />

      <Field
        label={t('upload.notes')}
        value={notes}
        onChangeText={setNotes}
        maxLength={500}
        multiline
        placeholder={t('upload.notesPlaceholder')}
        error={error}
      />

      {uploading ? (
        <View style={styles.progressTrack} accessibilityRole="progressbar">
          <View style={[styles.progressFill, { width: `${progress}%` }]} />
        </View>
      ) : null}

      <Button
        label={uploading ? t('upload.progress', { progress }) : t('upload.submit')}
        onPress={() => void upload()}
        disabled={!picked}
        busy={uploading && progress === 100}
      />
    </Card>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    typeRow: {
      flexDirection: 'row',
      gap: spacing.xs,
      marginBottom: spacing.sm,
    },
    hint: {
      color: colors.textFaint,
      fontSize: fontSize.xs,
      marginBottom: spacing.sm,
    },
    progressTrack: {
      height: 6,
      backgroundColor: colors.surface2,
      borderRadius: radius.pill,
      overflow: 'hidden',
      marginBottom: spacing.md,
    },
    progressFill: {
      height: '100%',
      backgroundColor: colors.accent,
    },
  });
