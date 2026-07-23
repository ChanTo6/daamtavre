import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { openProjects, projects as projectsApi } from '../api/endpoints';
import type { MusicProjectSummaryDto } from '../api/types';
import { ProjectCard } from '../components/project-card';
import { Chip, EmptyState, ErrorState, Loading, Muted, Screen } from '../components/ui';
import { useAsync } from '../hooks/use-async';
import { useDebounced } from '../hooks/use-debounced';
import { fontSize, radius, spacing, type Palette } from '../theme/theme';
import { useTheme, useThemedStyles } from '../theme/theme-context';

interface SearchResults {
  all: MusicProjectSummaryDto[];
  open: MusicProjectSummaryDto[];
}

/**
 * Mirrors the web app's /search route: one query run against both the general project list
 * and the open-projects feed, with the two result sets behind tabs. The API has no combined
 * search endpoint, so - like the web app - this fans out to both and merges client-side.
 */
export default function SearchScreen() {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<'all' | 'open'>('all');
  const debounced = useDebounced(query);

  const { data, loading, error, reload } = useAsync<SearchResults>(
    useCallback(
      async (signal: AbortSignal) => {
        const term = debounced.trim();
        if (!term) return { all: [], open: [] };

        const [all, open] = await Promise.all([
          projectsApi.list({ search: term, pageSize: 50 }, signal),
          openProjects.list({ search: term, pageSize: 50 }, signal),
        ]);
        return { all: all.items, open: open.items };
      },
      [debounced],
    ),
  );

  const results = tab === 'all' ? (data?.all ?? []) : (data?.open ?? []);
  const searched = debounced.trim().length > 0;

  return (
    <Screen scroll>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Search projects, genres, people…"
        placeholderTextColor={colors.textFaint}
        selectionColor={colors.accentStrong}
        accessibilityLabel="Search"
        returnKeyType="search"
        autoFocus
        style={styles.search}
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tabs}
      >
        <Chip
          label={`All projects${data ? ` (${data.all.length})` : ''}`}
          tone={tab === 'all' ? 'accent' : 'neutral'}
          selected={tab === 'all'}
          onPress={() => setTab('all')}
        />
        <Chip
          label={`Open for remix${data ? ` (${data.open.length})` : ''}`}
          tone={tab === 'open' ? 'accent' : 'neutral'}
          selected={tab === 'open'}
          onPress={() => setTab('open')}
        />
      </ScrollView>

      <View style={{ height: spacing.md }} />

      {!searched ? (
        <Muted>Type to search across every project you can see.</Muted>
      ) : loading ? (
        <Loading />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : results.length === 0 ? (
        <EmptyState
          title="No matches"
          body={`Nothing in ${tab === 'all' ? 'all projects' : 'open projects'} matches “${debounced.trim()}”.`}
        />
      ) : (
        results.map((project) => <ProjectCard key={project.id} project={project} />)
      )}
    </Screen>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    search: {
      backgroundColor: colors.surface2,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      color: colors.text,
      fontSize: fontSize.base,
      paddingHorizontal: spacing.md,
      minHeight: 46,
      marginBottom: spacing.md,
    },
    tabs: {
      flexDirection: 'row',
      gap: spacing.xs,
    },
  });
