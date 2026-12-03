import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { collaboration as collaborationApi, projects as projectsApi } from '../api/endpoints';
import {
  CollaborationStatus,
  type CollaborationRequestDto,
  type MusicProjectSummaryDto,
} from '../api/types';
import { formatRelative } from '../components/format';
import { RequireAuth } from '../components/require-auth';
import { useToast } from '../components/toast';
import {
  Button,
  Card,
  Chip,
  EmptyState,
  ErrorState,
  Heading,
  Loading,
  Muted,
  Screen,
} from '../components/ui';
import { messageOf, useAsync } from '../hooks/use-async';
import { useT } from '../i18n/i18n-context';
import { COLLABORATION_STATUS_LABELS } from '../i18n/labels';
import { useRefreshOnFocus } from '../hooks/use-refresh-on-focus';
import { useNotifications } from '../notifications/notifications-context';
import { fontSize, spacing, type Palette } from '../theme/theme';
import { useThemedStyles } from '../theme/theme-context';

export default function CollaborationScreen() {
  const t = useT();
  return (
    <RequireAuth message={t('collab.signInRequired')}>
      <Collaboration />
    </RequireAuth>
  );
}

/**
 * Mirrors the web app's /collaboration page: the projects you own, each expandable to the
 * requests it has received. Requests are fetched per project on expand rather than up
 * front - the API has no "all requests across my projects" endpoint, and eagerly fanning
 * out one call per project would be wasteful for someone with a lot of them.
 */
function Collaboration() {
  const styles = useThemedStyles(createStyles);
  const t = useT();
  const { markSeen, refresh: refreshBadge } = useNotifications();

  const { data, loading, error, reload } = useAsync(
    useCallback(
      (signal: AbortSignal) => projectsApi.list({ mine: true, pageSize: 50 }, signal),
      [],
    ),
  );

  useEffect(() => {
    // Opening this screen is what "seeing" the pending requests means, same as opening the
    // web app's bell panel.
    markSeen();
  }, [markSeen]);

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
        <ErrorState message={error ?? t('errors.generic')} onRetry={reload} />
      </Screen>
    );
  }

  if (data.items.length === 0) {
    return (
      <Screen>
        <EmptyState title={t('projects.mineEmpty')} body={t('collab.noProjectsBody')} />
      </Screen>
    );
  }

  return (
    <Screen scroll>
      <Heading>{t('collab.yourProjects')}</Heading>
      <Muted>{t('collab.yourProjectsBody')}</Muted>
      <View style={{ height: spacing.md }} />

      {data.items.map((project) => (
        <ProjectRequests
          key={project.id}
          project={project}
          onResponded={refreshBadge}
          styles={styles}
        />
      ))}
    </Screen>
  );
}

function ProjectRequests({
  project,
  onResponded,
  styles,
}: {
  project: MusicProjectSummaryDto;
  onResponded: () => void;
  styles: ReturnType<typeof createStyles>;
}) {
  const toast = useToast();
  const t = useT();
  const [expanded, setExpanded] = useState(false);
  const [requests, setRequests] = useState<CollaborationRequestDto[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    collaborationApi
      .forProject(project.id)
      .then(setRequests)
      .catch((caught) => toast.show(messageOf(caught), 'error'))
      .finally(() => setLoading(false));
  }, [project.id, toast]);

  const toggle = () => {
    const next = !expanded;
    setExpanded(next);
    if (next && requests === null) load();
  };

  const respond = (request: CollaborationRequestDto, action: 'accept' | 'reject') => {
    setBusyId(request.id);
    const call = action === 'accept' ? collaborationApi.accept : collaborationApi.reject;
    call(request.id)
      .then(() => {
        toast.show(action === 'accept' ? t('collab.added') : t('collab.rejected'), 'info');
        load();
        onResponded();
      })
      .catch((caught) => toast.show(messageOf(caught), 'error'))
      .finally(() => setBusyId(null));
  };

  const pendingCount =
    requests?.filter((r) => r.status === CollaborationStatus.Pending).length ?? 0;

  return (
    <Card>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        onPress={toggle}
        style={styles.projectHeader}
      >
        <View style={{ flex: 1 }}>
          <Text style={styles.projectTitle}>{project.title}</Text>
          <Muted>{expanded ? t('collab.tapToCollapse') : t('collab.tapToExpand')}</Muted>
        </View>
        {pendingCount > 0 ? (
          <Chip label={t('collab.pendingCount', { count: pendingCount })} tone="warning" />
        ) : null}
        <Text style={styles.chevron}>{expanded ? '▲' : '▼'}</Text>
      </Pressable>

      {expanded ? (
        loading ? (
          <Loading />
        ) : !requests || requests.length === 0 ? (
          <Muted>{t('collab.noRequests')}</Muted>
        ) : (
          requests.map((request) => (
            <View key={request.id} style={styles.request}>
              <View style={styles.requestHeader}>
                <Text style={styles.requester}>{request.requesterDisplayName}</Text>
                <Chip
                  label={t(COLLABORATION_STATUS_LABELS[request.status])}
                  tone={STATUS_TONE[request.status]}
                />
              </View>
              <Muted>{t('collab.requested', { when: formatRelative(request.createdAt) })}</Muted>
              {request.message ? <Text style={styles.message}>{request.message}</Text> : null}

              {request.status === CollaborationStatus.Pending ? (
                <View style={styles.actions}>
                  <Button
                    label={t('collab.accept')}
                    busy={busyId === request.id}
                    style={styles.action}
                    onPress={() => respond(request, 'accept')}
                  />
                  <Button
                    label={t('collab.reject')}
                    variant="danger"
                    busy={busyId === request.id}
                    style={styles.action}
                    onPress={() => respond(request, 'reject')}
                  />
                </View>
              ) : null}
            </View>
          ))
        )
      ) : null}

      {expanded ? (
        <Button
          label={t('moderation.openProject')}
          variant="ghost"
          onPress={() => router.push(`/project/${project.id}`)}
        />
      ) : null}
    </Card>
  );
}

const STATUS_TONE = {
  [CollaborationStatus.Pending]: 'warning',
  [CollaborationStatus.Accepted]: 'success',
  [CollaborationStatus.Rejected]: 'danger',
  [CollaborationStatus.Withdrawn]: 'neutral',
} as const;

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    projectHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    projectTitle: {
      color: colors.text,
      fontSize: fontSize.base,
      fontWeight: '700',
    },
    chevron: {
      color: colors.textFaint,
      fontSize: fontSize.xs,
    },
    request: {
      backgroundColor: colors.surface2,
      borderRadius: spacing.sm,
      padding: spacing.md,
      marginTop: spacing.md,
      gap: spacing.xs,
    },
    requestHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    requester: {
      flex: 1,
      color: colors.text,
      fontSize: fontSize.base,
      fontWeight: '700',
    },
    message: {
      color: colors.text,
      fontSize: fontSize.sm,
      lineHeight: 20,
      marginTop: spacing.xs,
    },
    actions: {
      flexDirection: 'row',
      gap: spacing.sm,
      marginTop: spacing.sm,
    },
    action: {
      flex: 1,
    },
  });
