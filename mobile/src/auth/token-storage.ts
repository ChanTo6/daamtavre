import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const ACCESS_KEY = 'daamtavre.access_token';
const REFRESH_KEY = 'daamtavre.refresh_token';

/**
 * expo-secure-store has no web implementation (it wraps Keychain/Keystore), so the web
 * build falls back to localStorage. That is genuinely weaker than the native Keychain/
 * Keystore path - a successful XSS can read it. It's an accepted trade-off for serving web
 * from the same codebase; the API still supports an HttpOnly-cookie flow (see
 * AuthController) for a browser client that wants to avoid exposing the token to page
 * scripts, which is the stronger option if the web target ever needs hardening.
 */
const webStorage = {
  getItem: (key: string) =>
    typeof localStorage === 'undefined' ? null : localStorage.getItem(key),
  setItem: (key: string, value: string) => {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
  },
  removeItem: (key: string) => {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
  },
};

async function read(key: string): Promise<string | null> {
  if (Platform.OS === 'web') return webStorage.getItem(key);
  return SecureStore.getItemAsync(key);
}

async function write(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    webStorage.setItem(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function remove(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    webStorage.removeItem(key);
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

export const readToken = () => read(ACCESS_KEY);
export const readRefreshToken = () => read(REFRESH_KEY);

export async function writeTokens(
  accessToken: string,
  refreshToken?: string | null,
): Promise<void> {
  await write(ACCESS_KEY, accessToken);
  // Refresh tokens rotate, so a response that carries one always supersedes what's stored.
  // A response without one (shouldn't happen for native) leaves the existing one alone
  // rather than silently signing the user out at the next expiry.
  if (refreshToken) await write(REFRESH_KEY, refreshToken);
}

export async function clearTokens(): Promise<void> {
  await remove(ACCESS_KEY);
  await remove(REFRESH_KEY);
}
