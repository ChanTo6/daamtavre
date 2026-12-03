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
import { translateActive } from '../i18n/i18n-context';
import { auth as authApi } from '../api/endpoints';
import type { AuthResponse } from '../api/types';
import { clearTokens, readRefreshToken, readToken, writeTokens } from './token-storage';

/** What a password sign-in leads to: either a session, or a second step for 2FA. */
export type LoginResult = { status: 'signed-in' } | { status: 'needs-2fa'; twoFactorToken: string };

interface AuthState {
  user: AuthResponse | null;
  /** True until the stored token has been checked, so screens don't flash the login page. */
  restoring: boolean;
  login: (email: string, password: string) => Promise<LoginResult>;
  /** Second step of a 2FA sign-in. */
  completeTwoFactor: (
    twoFactorToken: string,
    input: { code?: string; recoveryCode?: string },
  ) => Promise<void>;
  register: (
    email: string,
    password: string,
    displayName: string,
    confirmsMinimumAge: boolean,
  ) => Promise<void>;
  /** Stores a session the server issued outside sign-in (after a password change). */
  adoptSession: (response: AuthResponse) => Promise<void>;
  /** Re-reads the account flags (email confirmed, 2FA) from the server. */
  refreshUser: () => Promise<void>;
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
      throw new ApiError(500, translateActive('errors.noAccessToken'));
    }
    await writeTokens(response.accessToken, response.refreshToken);
    setUser(response);
  }, []);

  const login = useCallback(
    async (email: string, password: string): Promise<LoginResult> => {
      const response = await authApi.login(email, password);
      if (response.requiresTwoFactor && response.twoFactorToken) {
        return { status: 'needs-2fa', twoFactorToken: response.twoFactorToken };
      }
      await persist(response);
      return { status: 'signed-in' };
    },
    [persist],
  );

  const completeTwoFactor = useCallback(
    async (twoFactorToken: string, input: { code?: string; recoveryCode?: string }) =>
      persist(await authApi.loginTwoFactor(twoFactorToken, input)),
    [persist],
  );

  const register = useCallback(
    async (email: string, password: string, displayName: string, confirmsMinimumAge: boolean) =>
      persist(await authApi.register(email, password, displayName, confirmsMinimumAge)),
    [persist],
  );

  const refreshUser = useCallback(async () => {
    try {
      const me = await authApi.me();
      setUser(me);
    } catch {
      // Keep what we have; a 401 is handled centrally.
    }
  }, []);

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
    () => ({
      user,
      restoring,
      login,
      completeTwoFactor,
      register,
      adoptSession: persist,
      refreshUser,
      logout,
      setDisplayName,
      endSession,
    }),
    [
      user,
      restoring,
      login,
      completeTwoFactor,
      register,
      persist,
      refreshUser,
      logout,
      setDisplayName,
      endSession,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside an AuthProvider.');
  return context;
}
