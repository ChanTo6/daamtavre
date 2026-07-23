import * as signalR from '@microsoft/signalr';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { HUB_URL } from '../api/config';
import { readToken } from '../auth/token-storage';
import { useAuth } from '../auth/auth-context';
import type { AssetStatusChangedEvent } from '../api/types';

type Listener = (event: AssetStatusChangedEvent) => void;

export type ConnectionState = 'connected' | 'reconnecting' | 'disconnected';

interface RealtimeState {
  connectionState: ConnectionState;
  /** Returns an unsubscribe function; safe to call from several screens at once. */
  subscribe: (listener: Listener) => () => void;
}

const RealtimeContext = createContext<RealtimeState | null>(null);

export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [socketState, setSocketState] = useState<ConnectionState>('disconnected');
  const listeners = useRef(new Set<Listener>());

  useEffect(() => {
    // The hub is [Authorize]d, so there is nothing to connect to while signed out.
    if (!user) return;

    const connection = new signalR.HubConnectionBuilder()
      .withUrl(HUB_URL, {
        // The browser WebSocket API can't set headers, so SignalR appends this token to the
        // query string for the socket transport and sends it as a bearer header on negotiate.
        // The API accepts the query-string form only under /hubs (see Program.cs).
        accessTokenFactory: async () => (await readToken()) ?? '',
      })
      .withAutomaticReconnect()
      .build();

    connection.on('AssetStatusChanged', (payload: AssetStatusChangedEvent) => {
      listeners.current.forEach((listener) => listener(payload));
    });

    connection.onreconnecting(() => setSocketState('reconnecting'));
    connection.onreconnected(() => setSocketState('connected'));
    connection.onclose(() => setSocketState('disconnected'));

    let disposed = false;
    connection
      .start()
      .then(() => {
        if (!disposed) setSocketState('connected');
      })
      .catch(() => {
        // Live scan updates are an enhancement - screens still reload on focus - so a
        // failed connection degrades quietly instead of blocking anything.
        if (!disposed) setSocketState('disconnected');
      });

    return () => {
      disposed = true;
      void connection.stop();
    };
  }, [user]);

  const subscribe = useCallback((listener: Listener) => {
    listeners.current.add(listener);
    return () => {
      listeners.current.delete(listener);
    };
  }, []);

  const value = useMemo<RealtimeState>(
    // Derived rather than stored: signing out has no connection to report on, and deriving
    // it here avoids resetting the socket state from inside the effect above.
    () => ({ connectionState: user ? socketState : 'disconnected', subscribe }),
    [user, socketState, subscribe],
  );

  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>;
}

export function useRealtime(): RealtimeState {
  const context = useContext(RealtimeContext);
  if (!context) throw new Error('useRealtime must be used inside a RealtimeProvider.');
  return context;
}

/**
 * Subscribes to asset scan updates for the lifetime of the calling component. `listener`
 * must be memoized (useCallback) - it is a dependency, so an inline arrow would
 * resubscribe on every render.
 */
export function useAssetStatusEvents(listener: Listener): void {
  const { subscribe } = useRealtime();
  useEffect(() => subscribe(listener), [subscribe, listener]);
}
