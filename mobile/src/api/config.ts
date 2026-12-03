import Constants from 'expo-constants';
import { Platform } from 'react-native';

/** API port from the .NET `lan`/`http` launch profiles. */
const API_PORT = 5031;

/**
 * Where the API lives.
 *
 * Release builds take EXPO_PUBLIC_API_BASE (set per profile in eas.json) - it's baked into
 * the bundle and points at the deployed API.
 *
 * Development is the tricky case: a phone can't reach `localhost` (that's the phone itself),
 * and a laptop's Wi-Fi IP changes between networks, so hard-coding it in `.env` goes stale -
 * which is exactly what kept breaking here. Instead we reuse whatever host Expo is already
 * serving Metro from: the API runs on the same machine, so we take Metro's host and swap in
 * the API port. Change networks, get a new IP, and this follows automatically.
 */
function resolveApiOrigin(): string {
  const explicit = process.env.EXPO_PUBLIC_API_BASE?.trim();
  if (explicit) {
    // Plain http would send passwords and session tokens readable to anyone on the network.
    if (!__DEV__ && !explicit.startsWith('https://')) {
      throw new Error('EXPO_PUBLIC_API_BASE must be an https:// URL in a release build.');
    }
    return explicit.replace(/\/+$/, '');
  }

  if (!__DEV__) {
    // A release build with no API configured would fail every request with an opaque
    // network error. Fail loudly at startup instead, the way the web app does.
    throw new Error(
      'EXPO_PUBLIC_API_BASE is not set. Point it at the deployed API origin before building for release.',
    );
  }

  // "192.168.0.102:8081", "10.0.2.2:8081", or a tunnel host like "abc.exp.direct".
  const hostUri =
    Constants.expoConfig?.hostUri ??
    Constants.expoGoConfig?.debuggerHost ??
    Constants.expoGoConfig?.hostUri ??
    undefined;

  const host = hostUri?.split(':')[0]?.trim();

  // A tunnel host serves only Metro, not the API, so falling back to it would point the app
  // at a machine that isn't running the API. Only reuse a plain LAN/loopback host.
  if (
    host &&
    host !== 'localhost' &&
    !host.endsWith('.exp.direct') &&
    !host.endsWith('.ngrok.io')
  ) {
    return `http://${host}:${API_PORT}`;
  }

  // Last resort: emulator loopbacks. The Android emulator reaches the host through 10.0.2.2;
  // iOS simulator and web share the host's own localhost.
  return Platform.select({
    android: `http://10.0.2.2:${API_PORT}`,
    default: `http://localhost:${API_PORT}`,
  })!;
}

/** Origin only, no trailing slash - e.g. "https://api.daasrule.ge". */
export const API_ORIGIN = resolveApiOrigin();

export const API_BASE = `${API_ORIGIN}/api`;
export const HUB_URL = `${API_ORIGIN}/hubs/upload-status`;

/**
 * Play requires the privacy policy to be reachable from inside the app as well as from the
 * store listing. Point EXPO_PUBLIC_PRIVACY_POLICY_URL at the real one before submitting -
 * the fallback is a placeholder that will fail review.
 */
export const PRIVACY_POLICY_URL =
  process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL?.trim() || `${API_ORIGIN}/privacy`;
