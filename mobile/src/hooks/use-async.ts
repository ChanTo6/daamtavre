import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '../api/client';
import { translateActive } from '../i18n/i18n-context';

export function messageOf(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return translateActive('errors.generic');
}

interface AsyncState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  /** Re-runs the loader; `silent` skips the spinner for refreshes and realtime nudges. */
  reload: (silent?: boolean) => void;
}

/**
 * One loader per screen: tracks loading/error, aborts the in-flight request when the
 * screen unmounts or the loader changes, and ignores responses that arrive after a newer
 * request was already issued.
 *
 * `loader` must be memoized with useCallback - it is the dependency that decides when to
 * refetch, so an inline arrow would re-request on every render.
 */
export function useAsync<T>(loader: (signal: AbortSignal) => Promise<T>): AsyncState<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);
  const controller = useRef<AbortController | null>(null);

  const run = useCallback(
    (silent = false) => {
      const id = ++requestId.current;
      controller.current?.abort();
      const nextController = new AbortController();
      controller.current = nextController;

      if (!silent) setLoading(true);
      setError(null);

      loader(nextController.signal)
        .then((result) => {
          if (id !== requestId.current) return;
          setData(result);
          setLoading(false);
        })
        .catch((caught) => {
          if (id !== requestId.current || nextController.signal.aborted) return;
          setError(messageOf(caught));
          setLoading(false);
        });
    },
    [loader],
  );

  useEffect(() => {
    // Fetch-on-mount: starting the request and flipping the loading flag are the same
    // action, and React offers no non-Suspense way to express that yet.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    run();
    return () => controller.current?.abort();
  }, [run]);

  return { data, loading, error, reload: run };
}
