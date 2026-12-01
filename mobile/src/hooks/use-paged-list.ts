import { useCallback, useEffect, useRef, useState } from 'react';
import type { PagedResult } from '../api/types';
import { messageOf } from './use-async';

interface PagedListState<T> {
  items: T[];
  loading: boolean;
  refreshing: boolean;
  loadingMore: boolean;
  error: string | null;
  totalCount: number;
  hasMore: boolean;
  refresh: () => void;
  loadMore: () => void;
}

/**
 * Infinite-scroll counterpart to the web app's numbered pagination - the API's PagedResult
 * is the same either way, this just appends pages instead of replacing them. Phones don't
 * have room for a page-number strip and pull-to-refresh is the expected gesture.
 *
 * `fetchPage` must be memoized with useCallback: changing it (a new filter, a new search
 * term) is what resets the list back to page one.
 */
export function usePagedList<T>(
  fetchPage: (page: number, signal: AbortSignal) => Promise<PagedResult<T>>,
): PagedListState<T> {
  const [items, setItems] = useState<T[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);
  const controller = useRef<AbortController | null>(null);

  const load = useCallback(
    (targetPage: number, mode: 'initial' | 'refresh' | 'append') => {
      const id = ++requestId.current;
      controller.current?.abort();
      const nextController = new AbortController();
      controller.current = nextController;

      if (mode === 'initial') setLoading(true);
      if (mode === 'refresh') setRefreshing(true);
      if (mode === 'append') setLoadingMore(true);
      setError(null);

      fetchPage(targetPage, nextController.signal)
        .then((result) => {
          if (id !== requestId.current) return;
          setItems((current) => (mode === 'append' ? [...current, ...result.items] : result.items));
          setTotalCount(result.totalCount);
          setPage(result.page);
          setLoading(false);
          setRefreshing(false);
          setLoadingMore(false);
        })
        .catch((caught) => {
          if (id !== requestId.current || nextController.signal.aborted) return;
          setError(messageOf(caught));
          setLoading(false);
          setRefreshing(false);
          setLoadingMore(false);
        });
    },
    [fetchPage],
  );

  useEffect(() => {
    // Fetch-on-mount, same reasoning as useAsync: starting the request and flipping the
    // loading flag are the same action.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load(1, 'initial');
    return () => controller.current?.abort();
  }, [load]);

  const hasMore = items.length < totalCount;

  const refresh = useCallback(() => load(1, 'refresh'), [load]);

  const loadMore = useCallback(() => {
    if (loading || refreshing || loadingMore || !hasMore) return;
    load(page + 1, 'append');
  }, [load, loading, refreshing, loadingMore, hasMore, page]);

  return {
    items,
    loading,
    refreshing,
    loadingMore,
    error,
    totalCount,
    hasMore,
    refresh,
    loadMore,
  };
}
