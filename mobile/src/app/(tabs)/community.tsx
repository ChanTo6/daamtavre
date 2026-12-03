import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { community } from '../../api/endpoints';
import type { ProjectType } from '../../api/types';
import { FilterBar } from '../../components/filter-bar';
import { ProjectList } from '../../components/project-list';
import { Chip, Screen } from '../../components/ui';
import { usePagedList } from '../../hooks/use-paged-list';
import { useT } from '../../i18n/i18n-context';
import { spacing } from '../../theme/theme';

type Feed = 'trending' | 'top-rated';

export default function CommunityScreen() {
  const t = useT();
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
        emptyTitle={feed === 'trending' ? t('community.trendingEmpty') : t('community.topEmpty')}
        emptyBody={
          feed === 'trending' ? t('community.trendingEmptyBody') : t('community.topEmptyBody')
        }
        header={
          <View style={{ gap: spacing.md }}>
            <View style={{ flexDirection: 'row', gap: spacing.xs }}>
              <Chip
                label={t('community.trending')}
                tone={feed === 'trending' ? 'accent' : 'neutral'}
                selected={feed === 'trending'}
                onPress={() => setFeed('trending')}
              />
              <Chip
                label={t('community.topRated')}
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
