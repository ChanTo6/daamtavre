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
import {
  ASSET_TYPE_LABELS,
  AssetUploadStatus,
  ReportTargetType,
  ContributorRole,
  DERIVATION_TYPE_LABELS,
  PROJECT_STATUS_LABELS,
  PROJECT_TYPE_LABELS,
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
            ? 'File approved.'
            : (event.rejectionReason ?? 'File rejected.'),
          event.uploadStatus === AssetUploadStatus.Approved ? 'success' : 'error',
        );
      },
      [projectId, reload, toast],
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
        <ErrorState
          message={error ?? 'Project not found, or you do not have access to it.'}
          onRetry={reload}
        />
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
              label: `"${project.title}" by ${project.ownerDisplayName}`,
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

      <Heading level={2}>Files</Heading>
      {project.assets.length === 0 ? (
        <Muted>No files uploaded yet.</Muted>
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
          <Heading level={2}>Versions</Heading>
          {versions.map((version) => (
            <Card key={version.id}>
              <Text style={styles.versionTitle}>
                v{version.versionNumber} · {version.title}
              </Text>
              <Muted>
                {version.assetCount} file(s) · by {version.createdByDisplayName} ·{' '}
                {formatDate(version.createdAt)}
              </Muted>
              {version.notes ? <Text style={styles.versionNotes}>{version.notes}</Text> : null}
            </Card>
          ))}
        </>
      ) : null}

      <Divider />

      <Heading level={2}>Contributors</Heading>
      {contributors.map((contributor) => (
        <Link key={contributor.userId} href={`/profile/${contributor.userId}`} asChild>
          <Pressable style={({ pressed }) => [styles.contributor, pressed && styles.rowPressed]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.contributorName}>{contributor.displayName}</Text>
              <Muted>
                {contributor.assetsUploaded} file(s) · {contributor.versionsCreated} version(s) ·{' '}
                {contributor.commentsCount} comment(s)
              </Muted>
            </View>
            <Chip
              label={contributor.role === ContributorRole.Owner ? 'Owner' : 'Collaborator'}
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
            label: `Comment by ${comment.authorDisplayName}`,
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
  return (
    <View style={{ marginBottom: spacing.lg }}>
      <Heading>{project.title}</Heading>
      <Muted>
        by {project.ownerDisplayName} · created {formatDate(project.createdAt)}
      </Muted>

      <View style={styles.chipRow}>
        <Chip label={PROJECT_TYPE_LABELS[project.projectType]} tone="accent" />
        <Chip label={PROJECT_STATUS_LABELS[project.status]} />
        {project.genre ? <Chip label={project.genre} /> : null}
        {project.isPublished ? (
          <Chip label="Published" tone="success" />
        ) : (
          <Chip label="Draft" tone="warning" />
        )}
        {project.isOpenForRemix ? <Chip label="Open for remix" tone="success" /> : null}
      </View>

      {project.description ? <Text style={styles.description}>{project.description}</Text> : null}

      {project.parentProjectId ? (
        <Link href={`/project/${project.parentProjectId}`} asChild>
          <Pressable style={styles.lineageBox}>
            <Text style={styles.lineageText}>
              ↳ Forked from {project.parentProjectTitle ?? 'another project'}
              {project.derivationType !== null
                ? ` (${DERIVATION_TYPE_LABELS[project.derivationType]})`
                : ''}
            </Text>
            {project.originalAuthorDisplayName ? (
              <Text style={styles.lineageAuthor}>
                Original by {project.originalAuthorDisplayName}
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
      <Heading level={3}>Manage</Heading>
      <Button
        label="Edit details"
        variant="secondary"
        onPress={() => router.push(`/project/${project.id}/edit`)}
      />

      <View style={{ height: spacing.sm }} />
      {project.isPublished ? (
        <Button
          label="Unpublish"
          variant="secondary"
          busy={busy}
          onPress={() => void run(() => projectsApi.unpublish(project.id), 'Project unpublished.')}
        />
      ) : (
        <Button
          label="Publish"
          busy={busy}
          onPress={() => void run(() => projectsApi.publish(project.id), 'Project published.')}
        />
      )}

      <View style={{ height: spacing.sm }} />
      <Button
        label="Collaboration requests"
        variant="secondary"
        onPress={() => router.push(`/project/${project.id}/requests`)}
      />

      <View style={{ height: spacing.sm }} />
      {confirmingDelete ? (
        <>
          <Muted style={styles.confirmText}>
            This permanently deletes the project and its files.
          </Muted>
          <Button
            label="Yes, delete permanently"
            variant="danger"
            busy={busy}
            onPress={() =>
              void run(async () => {
                await projectsApi.remove(project.id);
                router.back();
              }, 'Project deleted.')
            }
          />
          <View style={{ height: spacing.xs }} />
          <Button label="Cancel" variant="ghost" onPress={() => setConfirmingDelete(false)} />
        </>
      ) : (
        <Button label="Delete project" variant="danger" onPress={() => setConfirmingDelete(true)} />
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

  if (!signedIn) {
    return (
      <Card>
        <Muted>Sign in to collaborate on this project, rate it or leave a comment.</Muted>
        <View style={{ height: spacing.sm }} />
        <Button label="Sign in" onPress={() => router.push('/login')} />
      </Card>
    );
  }

  const canFork = project.isPublished && project.isOpenForRemix;

  return (
    <Card>
      {canFork ? (
        <>
          <Button
            label="Fork & continue this"
            onPress={() => router.push(`/project/${project.id}/fork`)}
          />
          <View style={{ height: spacing.sm }} />
        </>
      ) : null}

      {!isContributor ? (
        <Button
          label={requested ? 'Request sent' : 'Request to collaborate'}
          variant="secondary"
          disabled={requested}
          busy={busy}
          onPress={() => {
            setBusy(true);
            collaborationApi
              .request(project.id, null)
              .then(() => {
                setRequested(true);
                toast.show('Collaboration request sent.', 'success');
                onChanged();
              })
              .catch((caught) => toast.show(messageOf(caught), 'error'))
              .finally(() => setBusy(false));
          }}
        />
      ) : (
        <Muted>You are a collaborator on this project.</Muted>
      )}

      <View style={{ height: spacing.sm }} />
      <Button label="Report this project" variant="ghost" onPress={onReport} />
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
  const [busy, setBusy] = useState(false);

  return (
    <View>
      <Heading level={2}>Rating</Heading>
      <View style={styles.ratingRow}>
        <Stars rating={rating.myScore ?? rating.averageRating} size={fontSize.xl} />
        <Text style={styles.ratingValue}>
          {rating.ratingsCount > 0
            ? `${rating.averageRating.toFixed(1)} from ${rating.ratingsCount} rating(s)`
            : 'Not rated yet'}
        </Text>
      </View>

      {canRate ? (
        <>
          <Muted>{rating.myScore ? `Your rating: ${rating.myScore}` : 'Tap a star to rate'}</Muted>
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
                  toast.show('Rating saved.', 'success');
                  onChanged();
                })
                .catch((caught) => toast.show(messageOf(caught), 'error'))
                .finally(() => setBusy(false));
            }}
          />
          {rating.myScore ? (
            <Button
              label="Remove my rating"
              variant="ghost"
              onPress={() => {
                setBusy(true);
                ratingsApi
                  .remove(projectId)
                  .then(() => {
                    toast.show('Rating removed.', 'info');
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
        <Chip label={ASSET_TYPE_LABELS[asset.assetType]} tone="accent" />
      </View>

      <Muted>
        {formatSize(asset.fileSizeBytes)} · by {asset.uploadedByDisplayName} ·{' '}
        {formatRelative(asset.uploadedAt)}
      </Muted>

      {asset.notes ? <Text style={styles.assetNotes}>{asset.notes}</Text> : null}

      {asset.uploadStatus === AssetUploadStatus.Scanning ? (
        <Chip label="Scanning…" tone="warning" />
      ) : null}
      {asset.uploadStatus === AssetUploadStatus.Rejected ? (
        <Chip label={`Rejected: ${asset.rejectionReason ?? 'unknown reason'}`} tone="danger" />
      ) : null}

      {approved ? (
        <>
          <View style={{ height: spacing.sm }} />
          <Button
            label="Download"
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
  const [busy, setBusy] = useState(false);

  const submit = () => {
    if (!text.trim()) return;
    setBusy(true);
    commentsApi
      .add(projectId, text.trim(), replyTo?.id ?? null)
      .then(() => {
        setText('');
        setReplyTo(null);
        toast.show('Comment posted.', 'success');
        onChanged();
      })
      .catch((caught) => toast.show(messageOf(caught), 'error'))
      .finally(() => setBusy(false));
  };

  return (
    <View>
      <Heading level={2}>Comments</Heading>

      {comments.length === 0 ? (
        <Muted>No comments yet.</Muted>
      ) : (
        <CommentThread
          comments={comments}
          currentUserId={currentUserId}
          onReply={setReplyTo}
          onDelete={(comment) =>
            commentsApi
              .remove(projectId, comment.id)
              .then(() => {
                toast.show('Comment deleted.', 'info');
                onChanged();
              })
              .catch((caught) => toast.show(messageOf(caught), 'error'))
          }
          onReport={onReport}
          onBlock={(comment) =>
            moderation
              .block(comment.authorId)
              .then(() => {
                toast.show(`You won't see comments from ${comment.authorDisplayName}.`, 'info');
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
                Replying to {replyTo.authorDisplayName} — tap to cancel
              </Text>
            </Pressable>
          ) : null}
          <Field
            label="Add a comment"
            value={text}
            onChangeText={setText}
            multiline
            maxLength={2000}
            placeholder="Share feedback or ideas…"
          />
          <Button label="Post comment" onPress={submit} busy={busy} disabled={!text.trim()} />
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
