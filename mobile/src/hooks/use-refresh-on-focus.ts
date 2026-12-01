import { useFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';

/**
 * Re-runs a loader when the screen regains focus, but *not* on the first focus - the data
 * hook already fetches on mount, and firing both meant every screen opened with two
 * identical requests in flight, the second aborting the first.
 */
export function useRefreshOnFocus(refresh: () => void): void {
  const seenFirstFocus = useRef(false);

  useFocusEffect(
    useCallback(() => {
      if (!seenFirstFocus.current) {
        seenFirstFocus.current = true;
        return;
      }
      refresh();
    }, [refresh]),
  );
}
