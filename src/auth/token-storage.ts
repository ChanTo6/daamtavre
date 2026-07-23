import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const KEY = 'daamtavre.access_token';

/**
 * expo-secure-store has no web implementation (it wraps Keychain/Keystore), so the web
 * build falls back to localStorage. That is genuinely weaker - a successful XSS can read
 * it - but the web build is a convenience target; the hardened path for browsers remains
 * the Angular app, which keeps its JWT in an HttpOnly cookie the page can't read.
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

export async function readToken(): Promise<string | null> {
  if (Platform.OS === 'web') return webStorage.getItem(KEY);
  return SecureStore.getItemAsync(KEY);
}

export async function writeToken(token: string): Promise<void> {
  if (Platform.OS === 'web') {
    webStorage.setItem(KEY, token);
    return;
  }
  await SecureStore.setItemAsync(KEY, token);
}

export async function clearToken(): Promise<void> {
  if (Platform.OS === 'web') {
    webStorage.removeItem(KEY);
    return;
  }
  await SecureStore.deleteItemAsync(KEY);
}
