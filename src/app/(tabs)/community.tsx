import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { community } from '../../api/endpoints';
import type { ProjectType } from '../../api/types';
import { FilterBar } from '../../components/filter-bar';
import { ProjectList } from '../../components/project-list';
import { Chip, Screen } from '../../components/ui';
import { usePagedList } from '../../hooks/use-paged-list';
import { spacing } from '../../theme/theme';

type Feed = 'trending' | 'top-rated';

export default function CommunityScreen() {
  const [feed, setFeed] = useState<Feed>('trending');
  const [projectType, setProjectType] = useState<ProjectType | undefined>(undefined);

  const list = usePagedList(
    useCallback(
      (page: number, signal: AbortSignal) =>
        feed === 'trending'
          ? community.trending({ page, projectType }, signal)
          : community.topRated({ page, projectType }, signal),
      [feed, projectType],
    ),
  );

  return (
    <Screen>
      <ProjectList
        {...list}
        onRefresh={list.refresh}
        onEndReached={list.loadMore}
        emptyTitle={feed === 'trending' ? 'Nothing trending right now' : 'No rated projects yet'}
        emptyBody={
          feed === 'trending'
            ? 'Trending counts ratings, comments and forks from the last two weeks.'
            : 'Once projects start collecting ratings they show up here.'
        }
        header={
          <View style={{ gap: spacing.md }}>
            <View style={{ flexDirection: 'row', gap: spacing.xs }}>
              <Chip
                label="Trending"
                tone={feed === 'trending' ? 'accent' : 'neutral'}
                selected={feed === 'trending'}
                onPress={() => setFeed('trending')}
              />
              <Chip
                label="Top rated"
                tone={feed === 'top-rated' ? 'accent' : 'neutral'}
                selected={feed === 'top-rated'}
                onPress={() => setFeed('top-rated')}
              />
            </View>
            <FilterBar projectType={projectType} onProjectTypeChange={setProjectType} />
          </View>
        }
      />
    </Screen>
  );
}
