import { Platform } from 'react-native';

/**
 * Where the API lives. Set EXPO_PUBLIC_API_BASE in `.env` (see .env.example) - it's baked
 * into the bundle at build time, so it must be a value the *device* can reach, not just
 * the dev machine: `localhost` on a physical phone means the phone itself.
 *
 * The fallbacks only cover local development against the API's `http` launch profile
 * (port 5031). The Android emulator reaches the host loopback through 10.0.2.2; iOS
 * simulator and web share the host's own localhost.
 */
const DEV_FALLBACK = Platform.select({
  android: 'http://10.0.2.2:5031',
  default: 'http://localhost:5031',
});

const configured = process.env.EXPO_PUBLIC_API_BASE?.trim();

if (!configured && !__DEV__) {
  // A release build pointing at a dev loopback address would fail on every request with a
  // confusing network error. Fail at startup instead, the same way the web app does.
  throw new Error(
    'EXPO_PUBLIC_API_BASE is not set. Point it at the deployed API origin before building for release.',
  );
}

/** Origin only, no trailing slash - e.g. "https://api.daamtavre.ge". */
export const API_ORIGIN = (configured || DEV_FALLBACK).replace(/\/+$/, '');

export const API_BASE = `${API_ORIGIN}/api`;
export const HUB_URL = `${API_ORIGIN}/hubs/upload-status`;

/**
 * Play requires the privacy policy to be reachable from inside the app as well as from the
 * store listing. Point EXPO_PUBLIC_PRIVACY_POLICY_URL at the real one before submitting -
 * the fallback is a placeholder that will fail review.
 */
export const PRIVACY_POLICY_URL =
  process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL?.trim() || `${API_ORIGIN}/privacy`;
