import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { dashboard, projects as projectsApi } from '../../api/endpoints';
import type { DashboardSummaryDto, ProjectStatus, ProjectType } from '../../api/types';
import { useAuth } from '../../auth/auth-context';
import { FilterBar } from '../../components/filter-bar';
import { ProjectList } from '../../components/project-list';
import { Button, Chip, Screen } from '../../components/ui';
import { useDebounced } from '../../hooks/use-debounced';
import { usePagedList } from '../../hooks/use-paged-list';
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

  // Coming back from creating, publishing or deleting a project has to re-run both the
  // list and the counters - neither is pushed, and the detail screen is a sibling route.
  useFocusEffect(
    useCallback(() => {
      const controller = new AbortController();
      refresh();
      if (user) {
        dashboard
          .summary(controller.signal)
          .then(setSummary)
          .catch(() => {
            // The counters are decoration on top of the list; a failure here shouldn't
            // surface an error over a screen that is otherwise fine.
          });
      }
      return () => controller.abort();
    }, [refresh, user]),
  );

  return (
    <Screen>
      <ProjectList
        {...list}
        onRefresh={list.refresh}
        onEndReached={list.loadMore}
        emptyTitle={scopedToMe ? 'No projects yet' : 'Nothing here'}
        emptyBody={
          scopedToMe
            ? 'Start something and let the community finish it.'
            : 'Try clearing the filters, or be the first to publish something.'
        }
        header={
          <View style={{ gap: spacing.md }}>
            {user ? (
              <Button label="+ New project" onPress={() => router.push('/project/create')} />
            ) : null}

            {user ? (
              <View style={styles.toggleRow}>
                <Chip
                  label="All projects"
                  tone={!mineOnly ? 'accent' : 'neutral'}
                  selected={!mineOnly}
                  onPress={() => setMineOnly(false)}
                />
                <Chip
                  label="Only mine"
                  tone={mineOnly ? 'accent' : 'neutral'}
                  selected={mineOnly}
                  onPress={() => setMineOnly(true)}
                />
              </View>
            ) : null}

            {scopedToMe && summary ? (
              <View style={styles.statsRow}>
                <Stat label="Total" value={summary.totalProjects} />
                <Stat label="Published" value={summary.publishedCount} tone={colors.success} />
                <Stat label="Drafts" value={summary.draftCount} tone={colors.warning} />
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
