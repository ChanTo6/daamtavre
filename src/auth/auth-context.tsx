import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { ApiError, setUnauthorizedHandler } from '../api/client';
import { auth as authApi } from '../api/endpoints';
import type { AuthResponse } from '../api/types';
import { clearTokens, readRefreshToken, readToken, writeTokens } from './token-storage';

interface AuthState {
  user: AuthResponse | null;
  /** True until the stored token has been checked, so screens don't flash the login page. */
  restoring: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, displayName: string) => Promise<void>;
  logout: () => Promise<void>;
  /** Refreshes the cached display name after a profile edit. */
  setDisplayName: (displayName: string) => void;
  /** Drops local session state after the account has been deleted server-side. */
  endSession: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthResponse | null>(null);
  const [restoring, setRestoring] = useState(true);

  const dropSession = useCallback(() => {
    setUser(null);
    void clearTokens();
  }, []);

  useEffect(() => {
    // A 401 that survives the client's automatic refresh attempt means the session is
    // genuinely unrecoverable - drop it here rather than making every caller handle it.
    setUnauthorizedHandler(dropSession);
    return () => setUnauthorizedHandler(null);
  }, [dropSession]);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const token = await readToken();
      if (!token) {
        if (!cancelled) setRestoring(false);
        return;
      }

      try {
        const me = await authApi.me();
        if (!cancelled) setUser(me);
      } catch (error) {
        // A 401 already cleared the token via the handler above; anything else (server
        // down, offline) shouldn't wipe a session that may still be perfectly valid.
        if (!(error instanceof ApiError) || error.status !== 401) {
          if (!cancelled) setUser(null);
        }
      } finally {
        if (!cancelled) setRestoring(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const persist = useCallback(async (response: AuthResponse) => {
    if (!response.accessToken) {
      // The API only omits this when it thinks it's talking to a browser, which would mean
      // the X-Client-Type header never arrived - every later request would then be anonymous.
      throw new ApiError(500, 'The server did not return an access token for this client.');
    }
    await writeTokens(response.accessToken, response.refreshToken);
    setUser(response);
  }, []);

  const login = useCallback(
    async (email: string, password: string) => persist(await authApi.login(email, password)),
    [persist],
  );

  const register = useCallback(
    async (email: string, password: string, displayName: string) =>
      persist(await authApi.register(email, password, displayName)),
    [persist],
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout(await readRefreshToken());
    } catch {
      // The local session is what actually matters here; a failed server call (offline,
      // already-expired token) must not leave the user stuck logged in.
    }
    setUser(null);
    await clearTokens();
  }, []);

  const endSession = useCallback(async () => {
    setUser(null);
    await clearTokens();
  }, []);

  const setDisplayName = useCallback((displayName: string) => {
    setUser((current) => (current ? { ...current, displayName } : current));
  }, []);

  const value = useMemo<AuthState>(
    () => ({ user, restoring, login, register, logout, setDisplayName, endSession }),
    [user, restoring, login, register, logout, setDisplayName, endSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside an AuthProvider.');
  return context;
}
