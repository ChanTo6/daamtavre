import { Link, Stack, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  collaboration as collaborationApi,
  comments as commentsApi,
  moderation,
  projects as projectsApi,
  ratings as ratingsApi,
} from '../../../api/endpoints';
import { downloadAsset } from '../../../api/download';
import { AudioPlayer, isPlayableAsset } from '../../../components/audio-player';
import {
  AssetUploadStatus,
  ReportTargetType,
  ContributorRole,
  type CommentDto,
  type ContributorDto,
  type MusicProjectDetailDto,
  type ProjectAssetDto,
  type ProjectRatingSummaryDto,
  type ProjectVersionSummaryDto,
} from '../../../api/types';
import { useAuth } from '../../../auth/auth-context';
import { AssetUploader } from '../../../components/asset-uploader';
import { CommentThread } from '../../../components/comment-thread';
import { ReportDialog } from '../../../components/report-dialog';
import { formatDate, formatRelative, formatSize } from '../../../components/format';
import { Stars } from '../../../components/stars';
import { useToast } from '../../../components/toast';
import {
  Button,
  Card,
  Chip,
  Divider,
  ErrorState,
  Field,
  Heading,
  Loading,
  Muted,
  Screen,
} from '../../../components/ui';
import { messageOf, useAsync } from '../../../hooks/use-async';
import { useRefreshOnFocus } from '../../../hooks/use-refresh-on-focus';
import { useAssetStatusEvents } from '../../../realtime/realtime-context';
import { fontSize, radius, spacing, type Palette } from '../../../theme/theme';
import { useThemedStyles } from '../../../theme/theme-context';
import { useT } from '../../../i18n/i18n-context';
import {
  ASSET_TYPE_LABELS,
  DERIVATION_TYPE_LABELS,
  PROJECT_STATUS_LABELS,
  PROJECT_TYPE_LABELS,
} from '../../../i18n/labels';

interface ProjectBundle {
  project: MusicProjectDetailDto;
  contributors: ContributorDto[];
  comments: CommentDto[];
  rating: ProjectRatingSummaryDto;
  versions: ProjectVersionSummaryDto[];
}

export default function ProjectDetailScreen() {
  const styles = useThemedStyles(createStyles);
  const params = useLocalSearchParams<{ id: string }>();
  const projectId = Number(params.id);
  const { user } = useAuth();
  const toast = useToast();
  const t = useT();
  const [reportTarget, setReportTarget] = useState<{
    type: ReportTargetType;
    id: number;
    label: string;
  } | null>(null);

  const { data, loading, error, reload } = useAsync<ProjectBundle>(
    useCallback(
      async (signal: AbortSignal) => {
        // One await point instead of five sequential ones - on a phone connection the
        // difference between parallel and serial here is very visible.
        const [project, contributors, comments, rating, versions] = await Promise.all([
          projectsApi.detail(projectId, signal),
          projectsApi.contributors(projectId, signal),
          commentsApi.list(projectId, signal),
          ratingsApi.get(projectId, signal),
          projectsApi.versions(projectId, signal),
        ]);
        return { project, contributors, comments, rating, versions };
      },
      [projectId],
    ),
  );

  // Refresh silently when the scan job finishes for a file on this project.
  useAssetStatusEvents(
    useCallback(
      (event) => {
        if (event.projectId !== projectId) return;
        reload(true);
        toast.show(
          event.uploadStatus === AssetUploadStatus.Approved
            ? t('project.fileApproved')
            : (event.rejectionReason ?? t('project.fileRejected')),
          event.uploadStatus === AssetUploadStatus.Approved ? 'success' : 'error',
        );
      },
      [projectId, reload, toast, t],
    ),
  );

  // Coming back from the edit/fork/requests screens can change what this screen shows.
  useRefreshOnFocus(useCallback(() => reload(true), [reload]));

  if (loading && !data) {
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  }

  if (!data) {
    return (
      <Screen>
        <ErrorState message={error ?? t('project.notFound')} onRetry={reload} />
      </Screen>
    );
  }

  const { project, contributors, comments, rating, versions } = data;
  const isOwner = user?.userId === project.ownerId;
  const isContributor = !!user && contributors.some((c) => c.userId === user.userId);

  return (
    <Screen scroll>
      <Stack.Screen options={{ title: project.title }} />

      <Header project={project} />

      {isOwner ? (
        <OwnerActions project={project} onChanged={() => reload(true)} />
      ) : (
        <VisitorActions
          project={project}
          isContributor={isContributor}
          signedIn={!!user}
          onChanged={() => reload(true)}
          onReport={() =>
            setReportTarget({
              type: ReportTargetType.Project,
              id: project.id,
              label: t('project.titleBy', {
                title: project.title,
                owner: project.ownerDisplayName,
              }),
            })
          }
        />
      )}

      <Divider />

      <RatingSection
        projectId={projectId}
        rating={rating}
        canRate={!!user && !isOwner && project.isPublished}
        onChanged={() => reload(true)}
      />

      <Divider />

      <Heading level={2}>{t('project.files')}</Heading>
      {project.assets.length === 0 ? (
        <Muted>{t('project.noFiles')}</Muted>
      ) : (
        project.assets.map((asset) => (
          <AssetRow key={asset.id} asset={asset} projectId={projectId} />
        ))
      )}

      {isContributor ? (
        <View style={{ marginTop: spacing.md }}>
          <AssetUploader projectId={projectId} onUploaded={() => reload(true)} />
        </View>
      ) : null}

      {versions.length > 0 ? (
        <>
          <Divider />
          <Heading level={2}>{t('project.versions')}</Heading>
          {versions.map((version) => (
            <Card key={version.id}>
              <Text style={styles.versionTitle}>
                v{version.versionNumber} · {version.title}
              </Text>
              <Muted>
                {t('project.filesCount', { count: version.assetCount })} ·{' '}
                {t('project.by', { owner: version.createdByDisplayName })} ·{' '}
                {formatDate(version.createdAt)}
              </Muted>
              {version.notes ? <Text style={styles.versionNotes}>{version.notes}</Text> : null}
            </Card>
          ))}
        </>
      ) : null}

      <Divider />

      <Heading level={2}>{t('project.contributors')}</Heading>
      {contributors.map((contributor) => (
        <Link key={contributor.userId} href={`/profile/${contributor.userId}`} asChild>
          <Pressable style={({ pressed }) => [styles.contributor, pressed && styles.rowPressed]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.contributorName}>{contributor.displayName}</Text>
              <Muted>
                {t('project.contributorStats', {
                  files: contributor.assetsUploaded,
                  versions: contributor.versionsCreated,
                  comments: contributor.commentsCount,
                })}
              </Muted>
            </View>
            <Chip
              label={
                contributor.role === ContributorRole.Owner
                  ? t('project.owner')
                  : t('project.collaborator')
              }
              tone={contributor.role === ContributorRole.Owner ? 'accent' : 'neutral'}
            />
          </Pressable>
        </Link>
      ))}

      <Divider />

      <CommentsSection
        projectId={projectId}
        comments={comments}
        currentUserId={user?.userId ?? null}
        onChanged={() => reload(true)}
        onReport={(comment) =>
          setReportTarget({
            type: ReportTargetType.Comment,
            id: comment.id,
            label: t('comments.by', { name: comment.authorDisplayName }),
          })
        }
      />

      <ReportDialog
        visible={reportTarget !== null}
        targetType={reportTarget?.type ?? ReportTargetType.Project}
        targetId={reportTarget?.id ?? 0}
        targetLabel={reportTarget?.label ?? ''}
        onClose={() => setReportTarget(null)}
      />
    </Screen>
  );
}

function Header({ project }: { project: MusicProjectDetailDto }) {
  const styles = useThemedStyles(createStyles);
  const t = useT();
  return (
    <View style={{ marginBottom: spacing.lg }}>
      <Heading>{project.title}</Heading>
      <Muted>
        {t('project.by', { owner: project.ownerDisplayName })} ·{' '}
        {t('project.created', { date: formatDate(project.createdAt) })}
      </Muted>

      <View style={styles.chipRow}>
        <Chip label={t(PROJECT_TYPE_LABELS[project.projectType])} tone="accent" />
        <Chip label={t(PROJECT_STATUS_LABELS[project.status])} />
        {project.genre ? <Chip label={project.genre} /> : null}
        {project.isPublished ? (
          <Chip label={t('projects.published')} tone="success" />
        ) : (
          <Chip label={t('project.draft')} tone="warning" />
        )}
        {project.isOpenForRemix ? <Chip label={t('search.openForRemix')} tone="success" /> : null}
      </View>

      {project.description ? <Text style={styles.description}>{project.description}</Text> : null}

      {project.parentProjectId ? (
        <Link href={`/project/${project.parentProjectId}`} asChild>
          <Pressable style={styles.lineageBox}>
            <Text style={styles.lineageText}>
              ↳{' '}
              {t('project.forkedFrom', {
                title: project.parentProjectTitle ?? t('project.anotherProject'),
              })}
              {project.derivationType !== null
                ? ` (${t(DERIVATION_TYPE_LABELS[project.derivationType])})`
                : ''}
            </Text>
            {project.originalAuthorDisplayName ? (
              <Text style={styles.lineageAuthor}>
                {t('project.originalBy', { name: project.originalAuthorDisplayName })}
              </Text>
            ) : null}
          </Pressable>
        </Link>
      ) : null}
    </View>
  );
}

function OwnerActions({
  project,
  onChanged,
}: {
  project: MusicProjectDetailDto;
  onChanged: () => void;
}) {
  const styles = useThemedStyles(createStyles);
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const t = useT();

  const run = async (action: () => Promise<unknown>, success: string) => {
    setBusy(true);
    try {
      await action();
      toast.show(success, 'success');
      onChanged();
    } catch (caught) {
      toast.show(messageOf(caught), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <Heading level={3}>{t('project.manage')}</Heading>
      <Button
        label={t('project.editDetails')}
        variant="secondary"
        onPress={() => router.push(`/project/${project.id}/edit`)}
      />

      <View style={{ height: spacing.sm }} />
      {project.isPublished ? (
        <Button
          label={t('project.unpublish')}
          variant="secondary"
          busy={busy}
          onPress={() =>
            void run(() => projectsApi.unpublish(project.id), t('project.unpublished'))
          }
        />
      ) : (
        <Button
          label={t('project.publish')}
          busy={busy}
          onPress={() =>
            void run(() => projectsApi.publish(project.id), t('project.publishedToast'))
          }
        />
      )}

      <View style={{ height: spacing.sm }} />
      <Button
        label={t('screens.requests')}
        variant="secondary"
        onPress={() => router.push(`/project/${project.id}/requests`)}
      />

      <View style={{ height: spacing.sm }} />
      {confirmingDelete ? (
        <>
          <Muted style={styles.confirmText}>{t('project.deleteWarning')}</Muted>
          <Button
            label={t('project.deleteConfirm')}
            variant="danger"
            busy={busy}
            onPress={() =>
              void run(async () => {
                await projectsApi.remove(project.id);
                router.back();
              }, t('project.deleted'))
            }
          />
          <View style={{ height: spacing.xs }} />
          <Button
            label={t('common.cancel')}
            variant="ghost"
            onPress={() => setConfirmingDelete(false)}
          />
        </>
      ) : (
        <Button
          label={t('project.delete')}
          variant="danger"
          onPress={() => setConfirmingDelete(true)}
        />
      )}
    </Card>
  );
}

function VisitorActions({
  project,
  isContributor,
  signedIn,
  onChanged,
  onReport,
}: {
  project: MusicProjectDetailDto;
  isContributor: boolean;
  signedIn: boolean;
  onChanged: () => void;
  onReport: () => void;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [requested, setRequested] = useState(false);
  const t = useT();

  if (!signedIn) {
    return (
      <Card>
        <Muted>{t('project.signInToJoin')}</Muted>
        <View style={{ height: spacing.sm }} />
        <Button label={t('login.submit')} onPress={() => router.push('/login')} />
      </Card>
    );
  }

  const canFork = project.isPublished && project.isOpenForRemix;

  return (
    <Card>
      {canFork ? (
        <>
          <Button
            label={t('project.fork')}
            onPress={() => router.push(`/project/${project.id}/fork`)}
          />
          <View style={{ height: spacing.sm }} />
        </>
      ) : null}

      {!isContributor ? (
        <Button
          label={requested ? t('project.requestSent') : t('project.requestCollab')}
          variant="secondary"
          disabled={requested}
          busy={busy}
          onPress={() => {
            setBusy(true);
            collaborationApi
              .request(project.id, null)
              .then(() => {
                setRequested(true);
                toast.show(t('project.requestSentToast'), 'success');
                onChanged();
              })
              .catch((caught) => toast.show(messageOf(caught), 'error'))
              .finally(() => setBusy(false));
          }}
        />
      ) : (
        <Muted>{t('project.youCollaborate')}</Muted>
      )}

      <View style={{ height: spacing.sm }} />
      <Button label={t('project.report')} variant="ghost" onPress={onReport} />
    </Card>
  );
}

function RatingSection({
  projectId,
  rating,
  canRate,
  onChanged,
}: {
  projectId: number;
  rating: ProjectRatingSummaryDto;
  canRate: boolean;
  onChanged: () => void;
}) {
  const styles = useThemedStyles(createStyles);
  const toast = useToast();
  const t = useT();
  const [busy, setBusy] = useState(false);

  return (
    <View>
      <Heading level={2}>{t('rating.title')}</Heading>
      <View style={styles.ratingRow}>
        <Stars rating={rating.myScore ?? rating.averageRating} size={fontSize.xl} />
        <Text style={styles.ratingValue}>
          {rating.ratingsCount > 0
            ? t('rating.summary', {
                average: rating.averageRating.toFixed(1),
                count: rating.ratingsCount,
              })
            : t('project.notRated')}
        </Text>
      </View>

      {canRate ? (
        <>
          <Muted>
            {rating.myScore ? t('rating.yours', { score: rating.myScore }) : t('rating.tapToRate')}
          </Muted>
          <View style={{ height: spacing.sm }} />
          <Stars
            rating={rating.myScore ?? 0}
            size={fontSize.xxl}
            disabled={busy}
            onRate={(score) => {
              setBusy(true);
              ratingsApi
                .rate(projectId, score)
                .then(() => {
                  toast.show(t('rating.saved'), 'success');
                  onChanged();
                })
                .catch((caught) => toast.show(messageOf(caught), 'error'))
                .finally(() => setBusy(false));
            }}
          />
          {rating.myScore ? (
            <Button
              label={t('rating.remove')}
              variant="ghost"
              onPress={() => {
                setBusy(true);
                ratingsApi
                  .remove(projectId)
                  .then(() => {
                    toast.show(t('rating.removed'), 'info');
                    onChanged();
                  })
                  .catch((caught) => toast.show(messageOf(caught), 'error'))
                  .finally(() => setBusy(false));
              }}
            />
          ) : null}
        </>
      ) : null}
    </View>
  );
}

function AssetRow({ asset, projectId }: { asset: ProjectAssetDto; projectId: number }) {
  const styles = useThemedStyles(createStyles);
  const toast = useToast();
  const [downloading, setDownloading] = useState(false);
  const approved = asset.uploadStatus === AssetUploadStatus.Approved;
  const t = useT();

  const download = async () => {
    setDownloading(true);
    try {
      await downloadAsset(projectsApi.assetDownloadUrl(projectId, asset.id), asset.fileName);
    } catch (caught) {
      toast.show(messageOf(caught), 'error');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Card>
      <View style={styles.assetHeader}>
        <Text style={styles.assetName} numberOfLines={1}>
          {asset.fileName}
        </Text>
        <Chip label={t(ASSET_TYPE_LABELS[asset.assetType])} tone="accent" />
      </View>

      <Muted>
        {formatSize(asset.fileSizeBytes)} ·{' '}
        {t('project.by', { owner: asset.uploadedByDisplayName })} ·{' '}
        {formatRelative(asset.uploadedAt)}
      </Muted>

      {asset.notes ? <Text style={styles.assetNotes}>{asset.notes}</Text> : null}

      {asset.uploadStatus === AssetUploadStatus.Scanning ? (
        <Chip label={`${t('enum.uploadStatus.scanning')}…`} tone="warning" />
      ) : null}
      {asset.uploadStatus === AssetUploadStatus.Rejected ? (
        <Chip
          label={t('project.rejectedBecause', {
            reason: asset.rejectionReason ?? t('project.unknownReason'),
          })}
          tone="danger"
        />
      ) : null}

      {isPlayableAsset(asset) ? (
        <>
          <View style={{ height: spacing.sm }} />
          <AudioPlayer projectId={projectId} assetId={asset.id} />
        </>
      ) : null}

      {approved ? (
        <>
          <View style={{ height: spacing.sm }} />
          <Button
            label={t('project.download')}
            variant="secondary"
            busy={downloading}
            onPress={() => void download()}
          />
        </>
      ) : null}
    </Card>
  );
}

function CommentsSection({
  projectId,
  comments,
  currentUserId,
  onChanged,
  onReport,
}: {
  projectId: number;
  comments: CommentDto[];
  currentUserId: string | null;
  onChanged: () => void;
  onReport: (comment: CommentDto) => void;
}) {
  const styles = useThemedStyles(createStyles);
  const toast = useToast();
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<CommentDto | null>(null);
  const t = useT();
  const [busy, setBusy] = useState(false);

  const submit = () => {
    if (!text.trim()) return;
    setBusy(true);
    commentsApi
      .add(projectId, text.trim(), replyTo?.id ?? null)
      .then(() => {
        setText('');
        setReplyTo(null);
        toast.show(t('comments.posted'), 'success');
        onChanged();
      })
      .catch((caught) => toast.show(messageOf(caught), 'error'))
      .finally(() => setBusy(false));
  };

  return (
    <View>
      <Heading level={2}>{t('comments.title')}</Heading>

      {comments.length === 0 ? (
        <Muted>{t('comments.none')}</Muted>
      ) : (
        <CommentThread
          comments={comments}
          currentUserId={currentUserId}
          onReply={setReplyTo}
          onDelete={(comment) =>
            commentsApi
              .remove(projectId, comment.id)
              .then(() => {
                toast.show(t('comments.deleted'), 'info');
                onChanged();
              })
              .catch((caught) => toast.show(messageOf(caught), 'error'))
          }
          onReport={onReport}
          onBlock={(comment) =>
            moderation
              .block(comment.authorId)
              .then(() => {
                toast.show(t('comments.blockedToast', { name: comment.authorDisplayName }), 'info');
                onChanged();
              })
              .catch((caught) => toast.show(messageOf(caught), 'error'))
          }
        />
      )}

      {currentUserId ? (
        <View style={{ marginTop: spacing.md }}>
          {replyTo ? (
            <Pressable onPress={() => setReplyTo(null)} style={styles.replyBanner}>
              <Text style={styles.replyBannerText}>
                {t('comments.replyingTo', { name: replyTo.authorDisplayName })}
              </Text>
            </Pressable>
          ) : null}
          <Field
            label={t('comments.add')}
            value={text}
            onChangeText={setText}
            multiline
            maxLength={2000}
            placeholder={t('comments.placeholder')}
          />
          <Button label={t('comments.post')} onPress={submit} busy={busy} disabled={!text.trim()} />
        </View>
      ) : null}
    </View>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    chipRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
      marginTop: spacing.md,
    },
    description: {
      color: colors.text,
      fontSize: fontSize.base,
      lineHeight: 22,
      marginTop: spacing.md,
    },
    lineageBox: {
      marginTop: spacing.md,
      backgroundColor: colors.accent2Soft,
      borderRadius: radius.md,
      padding: spacing.md,
      ...(Platform.OS === 'web' ? { cursor: 'pointer' as const } : null),
    },
    lineageText: {
      color: colors.accent2,
      fontSize: fontSize.sm,
      fontWeight: '700',
    },
    lineageAuthor: {
      color: colors.accent2,
      fontSize: fontSize.xs,
      marginTop: 2,
    },
    confirmText: {
      marginBottom: spacing.sm,
    },
    ratingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      marginBottom: spacing.sm,
    },
    ratingValue: {
      color: colors.textMuted,
      fontSize: fontSize.sm,
    },
    assetHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
      marginBottom: spacing.xs,
    },
    assetName: {
      flex: 1,
      color: colors.text,
      fontSize: fontSize.base,
      fontWeight: '700',
    },
    assetNotes: {
      color: colors.textMuted,
      fontSize: fontSize.sm,
      marginTop: spacing.xs,
      marginBottom: spacing.xs,
    },
    contributor: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: radius.md,
      padding: spacing.md,
      marginBottom: spacing.sm,
    },
    rowPressed: {
      backgroundColor: colors.surfaceHover,
    },
    contributorName: {
      color: colors.text,
      fontSize: fontSize.base,
      fontWeight: '600',
    },
    versionTitle: {
      color: colors.text,
      fontSize: fontSize.base,
      fontWeight: '700',
      marginBottom: 2,
    },
    versionNotes: {
      color: colors.textMuted,
      fontSize: fontSize.sm,
      marginTop: spacing.xs,
    },
    replyBanner: {
      backgroundColor: colors.accentSoft,
      borderRadius: radius.sm,
      padding: spacing.sm,
      marginBottom: spacing.sm,
    },
    replyBannerText: {
      color: colors.accentStrong,
      fontSize: fontSize.xs,
      fontWeight: '700',
    },
  });
