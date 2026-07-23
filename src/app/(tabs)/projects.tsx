import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { dashboard, projects as projectsApi } from '../../api/endpoints';
import type { DashboardSummaryDto, ProjectType } from '../../api/types';
import { FilterBar } from '../../components/filter-bar';
import { ProjectList } from '../../components/project-list';
import { RequireAuth } from '../../components/require-auth';
import { Button, Screen } from '../../components/ui';
import { useDebounced } from '../../hooks/use-debounced';
import { usePagedList } from '../../hooks/use-paged-list';
import { colors, fontSize, radius, spacing } from '../../theme/theme';

export default function MyProjectsScreen() {
  return (
    <RequireAuth message="Sign in to see the projects you own and start new ones.">
      <MyProjects />
    </RequireAuth>
  );
}

function MyProjects() {
  const [search, setSearch] = useState('');
  const [projectType, setProjectType] = useState<ProjectType | undefined>(undefined);
  const [summary, setSummary] = useState<DashboardSummaryDto | null>(null);
  const debouncedSearch = useDebounced(search);

  const list = usePagedList(
    useCallback(
      (page: number, signal: AbortSignal) =>
        projectsApi.list(
          { mine: true, page, search: debouncedSearch || undefined, projectType },
          signal,
        ),
      [debouncedSearch, projectType],
    ),
  );

  const { refresh } = list;

  // Coming back from creating, publishing or deleting a project has to re-run both the
  // list and the counters - neither is pushed, and the detail screen is a sibling route.
  useFocusEffect(
    useCallback(() => {
      const controller = new AbortController();
      refresh();
      dashboard
        .summary(controller.signal)
        .then(setSummary)
        .catch(() => {
          // The counters are decoration on top of the list; a failure here shouldn't
          // surface an error over a screen that is otherwise fine.
        });
      return () => controller.abort();
    }, [refresh]),
  );

  return (
    <Screen>
      <ProjectList
        {...list}
        onRefresh={list.refresh}
        onEndReached={list.loadMore}
        emptyTitle="No projects yet"
        emptyBody="Start something and let the community finish it."
        header={
          <View style={{ gap: spacing.md }}>
            <Button label="+ New project" onPress={() => router.push('/project/create')} />

            {summary ? (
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
            />
          </View>
        }
      />
    </Screen>
  );
}

function Stat({ label, value, tone = colors.text }: { label: string; value: number; tone?: string }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, { color: tone }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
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
