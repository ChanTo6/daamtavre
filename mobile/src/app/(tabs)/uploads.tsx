import { Link } from 'expo-router';
import { useCallback } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { uploads as uploadsApi } from '../../api/endpoints';
import { AssetUploadStatus, type MyUploadDto } from '../../api/types';
import { formatRelative, formatSize } from '../../components/format';
import { RequireAuth } from '../../components/require-auth';
import {
  CONTENT_MAX_WIDTH,
  Chip,
  EmptyState,
  ErrorState,
  Loading,
  Muted,
  Screen,
} from '../../components/ui';
import { usePagedList } from '../../hooks/use-paged-list';
import { useT } from '../../i18n/i18n-context';
import { ASSET_TYPE_LABELS } from '../../i18n/labels';
import { useAssetStatusEvents, useRealtime } from '../../realtime/realtime-context';
import { fontSize, radius, spacing, type Palette } from '../../theme/theme';
import { useTheme, useThemedStyles } from '../../theme/theme-context';

export default function UploadsScreen() {
  const t = useT();
  return (
    <RequireAuth message={t('uploads.signInRequired')}>
      <MyUploads />
    </RequireAuth>
  );
}

function MyUploads() {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const t = useT();
  const list = usePagedList(
    useCallback((page: number, signal: AbortSignal) => uploadsApi.mine(page, signal), []),
  );
  const { connectionState } = useRealtime();
  const { refresh } = list;

  // The scan runs in a Hangfire job, so a file lands here as "Scanning" and flips minutes
  // later. Re-pulling the page on the hub event is enough - the list is small and this
  // avoids reconciling paged state against a single-item patch.
  useAssetStatusEvents(useCallback(() => refresh(), [refresh]));

  return (
    <Screen>
      <FlatList
        data={list.items}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.content}
        renderItem={({ item }) => <UploadRow upload={item} />}
        refreshControl={
          <RefreshControl
            refreshing={list.refreshing}
            onRefresh={list.refresh}
            tintColor={colors.accent}
            colors={[colors.accent]}
          />
        }
        onEndReached={list.loadMore}
        onEndReachedThreshold={0.4}
        ListHeaderComponent={
          connectionState === 'connected' ? null : (
            <Muted style={styles.offlineNote}>{t('uploads.offline')}</Muted>
          )
        }
        ListEmptyComponent={
          list.loading ? (
            <Loading />
          ) : list.error ? (
            <ErrorState message={list.error} onRetry={list.refresh} />
          ) : (
            <EmptyState title={t('uploads.emptyTitle')} body={t('uploads.emptyBody')} />
          )
        }
      />
    </Screen>
  );
}

function UploadRow({ upload }: { upload: MyUploadDto }) {
  const styles = useThemedStyles(createStyles);
  const t = useT();
  const status = upload.uploadStatus;

  return (
    <Link href={`/project/${upload.projectId}`} asChild>
      <Pressable style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}>
        <View style={styles.rowHeader}>
          <Text style={styles.fileName} numberOfLines={1}>
            {upload.fileName}
          </Text>
          <Chip
            label={
              status === AssetUploadStatus.Scanning
                ? `${t('enum.uploadStatus.scanning')}…`
                : status === AssetUploadStatus.Approved
                  ? t('enum.uploadStatus.approved')
                  : t('enum.uploadStatus.rejected')
            }
            tone={
              status === AssetUploadStatus.Scanning
                ? 'warning'
                : status === AssetUploadStatus.Approved
                  ? 'success'
                  : 'danger'
            }
          />
        </View>

        <Text style={styles.meta}>
          {upload.projectTitle} · {t(ASSET_TYPE_LABELS[upload.assetType])} ·{' '}
          {formatSize(upload.fileSizeBytes)} · {formatRelative(upload.uploadedAt)}
        </Text>

        {upload.rejectionReason ? (
          <Text style={styles.rejection}>{upload.rejectionReason}</Text>
        ) : null}
      </Pressable>
    </Link>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    content: {
      padding: spacing.lg,
      paddingBottom: spacing.xxl,
      width: '100%',
      maxWidth: CONTENT_MAX_WIDTH,
      alignSelf: 'center',
    },
    offlineNote: {
      marginBottom: spacing.md,
    },
    row: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: radius.md,
      padding: spacing.lg,
      marginBottom: spacing.sm,
      gap: spacing.xs,
    },
    rowPressed: {
      backgroundColor: colors.surfaceHover,
    },
    rowHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    fileName: {
      flex: 1,
      color: colors.text,
      fontSize: fontSize.base,
      fontWeight: '600',
    },
    meta: {
      color: colors.textFaint,
      fontSize: fontSize.xs,
    },
    rejection: {
      color: colors.danger,
      fontSize: fontSize.xs,
    },
  });
