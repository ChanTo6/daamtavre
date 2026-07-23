import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { collaboration } from '../api/endpoints';
import { useAuth } from '../auth/auth-context';
import type { PendingCollaborationSummaryDto } from '../api/types';

/** Same semantics as the web app's NotificationService: unread = pending - already seen. */
const SEEN_KEY = 'daamtavre_notif_seen';

interface NotificationsState {
  pending: PendingCollaborationSummaryDto[];
  totalPending: number;
  unread: number;
  refresh: () => void;
  /** Called when the user opens the collaboration screen. */
  markSeen: () => void;
}

const NotificationsContext = createContext<NotificationsState | null>(null);

async function readSeen(): Promise<number> {
  if (Platform.OS === 'web') {
    if (typeof localStorage === 'undefined') return 0;
    return Number(localStorage.getItem(SEEN_KEY) ?? 0);
  }
  return Number((await SecureStore.getItemAsync(SEEN_KEY)) ?? 0);
}

function writeSeen(value: number): void {
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') localStorage.setItem(SEEN_KEY, String(value));
    return;
  }
  void SecureStore.setItemAsync(SEEN_KEY, String(value));
}

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [loaded, setLoaded] = useState<PendingCollaborationSummaryDto[]>([]);
  const [seen, setSeen] = useState(0);

  const refresh = useCallback(() => {
    if (!user) return;
    collaboration
      .pendingSummary()
      .then(setLoaded)
      .catch(() => {
        // A badge is not worth surfacing an error over; it just stays at its last value.
      });
  }, [user]);

  // Derived rather than cleared on sign-out, so nothing has to write state from an effect.
  // Memoized because the empty-array branch would otherwise be a fresh value every render.
  const pending = useMemo(() => (user ? loaded : []), [user, loaded]);

  useEffect(() => {
    void readSeen().then(setSeen);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const totalPending = pending.reduce((total, item) => total + item.pendingCount, 0);

  const markSeen = useCallback(() => {
    setSeen(totalPending);
    writeSeen(totalPending);
  }, [totalPending]);

  const value = useMemo<NotificationsState>(
    () => ({
      pending,
      totalPending,
      unread: Math.max(0, totalPending - seen),
      refresh,
      markSeen,
    }),
    [pending, totalPending, seen, refresh, markSeen],
  );

  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
}

export function useNotifications(): NotificationsState {
  const context = useContext(NotificationsContext);
  if (!context) throw new Error('useNotifications must be used inside a NotificationsProvider.');
  return context;
}
