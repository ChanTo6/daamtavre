import type { ReactElement } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import type { MusicProjectSummaryDto } from '../api/types';
import { spacing } from '../theme/theme';
import { useTheme } from '../theme/theme-context';
import { ProjectCard } from './project-card';
import { CONTENT_MAX_WIDTH, EmptyState, ErrorState, Loading } from './ui';

/**
 * The single list body shared by discover / trending / top-rated / my projects, which
 * differ only in what they fetch and what they say when empty.
 */
export function ProjectList({
  items,
  loading,
  refreshing,
  loadingMore,
  error,
  emptyTitle,
  emptyBody,
  onRefresh,
  onEndReached,
  header,
}: {
  items: MusicProjectSummaryDto[];
  loading: boolean;
  refreshing: boolean;
  loadingMore: boolean;
  error: string | null;
  emptyTitle: string;
  emptyBody?: string;
  onRefresh: () => void;
  onEndReached: () => void;
  header?: ReactElement;
}) {
  const { colors } = useTheme();

  return (
    <FlatList
      data={items}
      keyExtractor={(item) => String(item.id)}
      renderItem={({ item }) => <ProjectCard project={item} />}
      ListHeaderComponent={header}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={colors.accent}
          colors={[colors.accent]}
        />
      }
      onEndReached={onEndReached}
      onEndReachedThreshold={0.4}
      ListEmptyComponent={
        loading ? (
          <Loading />
        ) : error ? (
          <ErrorState message={error} onRetry={onRefresh} />
        ) : (
          <EmptyState title={emptyTitle} body={emptyBody} />
        )
      }
      ListFooterComponent={
        loadingMore ? (
          <View style={styles.footer}>
            <ActivityIndicator color={colors.accent} />
          </View>
        ) : null
      }
    />
  );
}

const styles = StyleSheet.create({
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
    width: '100%',
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: 'center',
  },
  footer: {
    paddingVertical: spacing.lg,
  },
});
