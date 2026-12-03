import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { dashboard, projects as projectsApi } from '../../api/endpoints';
import type { DashboardSummaryDto, ProjectStatus, ProjectType } from '../../api/types';
import { useAuth } from '../../auth/auth-context';
import { EmailConfirmationBanner } from '../../components/email-confirmation-banner';
import { FilterBar } from '../../components/filter-bar';
import { ProjectList } from '../../components/project-list';
import { Button, Chip, Screen } from '../../components/ui';
import { useDebounced } from '../../hooks/use-debounced';
import { usePagedList } from '../../hooks/use-paged-list';
import { useRefreshOnFocus } from '../../hooks/use-refresh-on-focus';
import { useT } from '../../i18n/i18n-context';
import { fontSize, radius, spacing, type Palette } from '../../theme/theme';
import { useTheme, useThemedStyles } from '../../theme/theme-context';

/**
 * The web app's /projects browses every visible project with a "mine only" toggle, and
 * /dashboard shows the owner's counters above their own list. A phone has no room for two
 * near-identical screens, so both live here: the toggle switches between them and the
 * counters appear whenever the list is scoped to the signed-in user.
 */
export default function ProjectsScreen() {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const { user } = useAuth();
  const t = useT();

  const [mineOnly, setMineOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [projectType, setProjectType] = useState<ProjectType | undefined>(undefined);
  const [status, setStatus] = useState<ProjectStatus | undefined>(undefined);
  const [summary, setSummary] = useState<DashboardSummaryDto | null>(null);
  const debouncedSearch = useDebounced(search);

  // `mine: true` is rejected for anonymous callers, so the toggle only applies when signed in.
  const scopedToMe = mineOnly && !!user;

  const list = usePagedList(
    useCallback(
      (page: number, signal: AbortSignal) =>
        projectsApi.list(
          {
            mine: scopedToMe || undefined,
            page,
            search: debouncedSearch || undefined,
            projectType,
            status,
          },
          signal,
        ),
      [scopedToMe, debouncedSearch, projectType, status],
    ),
  );

  const { refresh } = list;

  // Coming back from creating, publishing or deleting a project has to re-run the list -
  // it isn't pushed, and the detail screen is a sibling route. The hook skips the first
  // focus because usePagedList has already fetched by then.
  useRefreshOnFocus(refresh);

  // The counters have no loader of their own, so unlike the list they do need the first
  // focus as well as every later one.
  useFocusEffect(
    useCallback(() => {
      if (!user) return;
      const controller = new AbortController();
      dashboard
        .summary(controller.signal)
        .then(setSummary)
        .catch(() => {
          // The counters are decoration on top of the list; a failure here shouldn't
          // surface an error over a screen that is otherwise fine.
        });
      return () => controller.abort();
    }, [user]),
  );

  return (
    <Screen>
      <ProjectList
        {...list}
        onRefresh={list.refresh}
        onEndReached={list.loadMore}
        emptyTitle={scopedToMe ? t('projects.mineEmpty') : t('projects.empty')}
        emptyBody={scopedToMe ? t('projects.mineEmptyBody') : t('projects.emptyBody')}
        header={
          <View style={{ gap: spacing.md }}>
            <EmailConfirmationBanner />
            {user ? (
              <Button
                label={`+ ${t('screens.createProject')}`}
                onPress={() => router.push('/project/create')}
              />
            ) : null}

            {user ? (
              <View style={styles.toggleRow}>
                <Chip
                  label={t('projects.all')}
                  tone={!mineOnly ? 'accent' : 'neutral'}
                  selected={!mineOnly}
                  onPress={() => setMineOnly(false)}
                />
                <Chip
                  label={t('projects.mine')}
                  tone={mineOnly ? 'accent' : 'neutral'}
                  selected={mineOnly}
                  onPress={() => setMineOnly(true)}
                />
              </View>
            ) : null}

            {scopedToMe && summary ? (
              <View style={styles.statsRow}>
                <Stat label={t('projects.total')} value={summary.totalProjects} />
                <Stat
                  label={t('projects.published')}
                  value={summary.publishedCount}
                  tone={colors.success}
                />
                <Stat
                  label={t('projects.drafts')}
                  value={summary.draftCount}
                  tone={colors.warning}
                />
              </View>
            ) : null}

            <FilterBar
              search={search}
              onSearchChange={setSearch}
              projectType={projectType}
              onProjectTypeChange={setProjectType}
              status={status}
              onStatusChange={setStatus}
            />
          </View>
        }
      />
    </Screen>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: string }) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, { color: tone ?? colors.text }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    toggleRow: {
      flexDirection: 'row',
      gap: spacing.xs,
    },
    statsRow: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    stat: {
      flex: 1,
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: radius.md,
      paddingVertical: spacing.md,
      alignItems: 'center',
    },
    statValue: {
      fontSize: fontSize.lg,
      fontWeight: '700',
    },
    statLabel: {
      color: colors.textFaint,
      fontSize: fontSize.xs,
      marginTop: 2,
    },
  });
