import { useCallback, useState } from 'react';
import { openProjects } from '../../api/endpoints';
import type { ProjectType } from '../../api/types';
import { FilterBar } from '../../components/filter-bar';
import { ProjectList } from '../../components/project-list';
import { Muted, Screen } from '../../components/ui';
import { useDebounced } from '../../hooks/use-debounced';
import { usePagedList } from '../../hooks/use-paged-list';
import { View } from 'react-native';
import { spacing } from '../../theme/theme';

/**
 * Discover = the API's open-projects feed: published projects their owners marked as open
 * for remix. This is the app's landing screen and works fully signed out, matching the
 * web app's default route.
 */
export default function DiscoverScreen() {
  const [search, setSearch] = useState('');
  const [projectType, setProjectType] = useState<ProjectType | undefined>(undefined);
  const debouncedSearch = useDebounced(search);

  const list = usePagedList(
    useCallback(
      (page: number, signal: AbortSignal) =>
        openProjects.list({ page, search: debouncedSearch || undefined, projectType }, signal),
      [debouncedSearch, projectType],
    ),
  );

  return (
    <Screen>
      <ProjectList
        {...list}
        onRefresh={list.refresh}
        onEndReached={list.loadMore}
        emptyTitle={debouncedSearch ? 'No matches' : 'Nothing open for remix yet'}
        emptyBody={
          debouncedSearch
            ? 'Try a different search term or clear the filters.'
            : 'Projects appear here once their owners publish them and mark them open for remix.'
        }
        header={
          <View style={{ gap: spacing.xs }}>
            <FilterBar
              search={search}
              onSearchChange={setSearch}
              projectType={projectType}
              onProjectTypeChange={setProjectType}
            />
            {list.totalCount > 0 && !list.loading ? (
              <Muted>
                {list.totalCount} project{list.totalCount === 1 ? '' : 's'} to continue
              </Muted>
            ) : null}
          </View>
        }
      />
    </Screen>
  );
}
