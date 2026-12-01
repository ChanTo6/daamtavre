import * as Sentry from '@sentry/react-native';

const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN?.trim();

/**
 * Crash and error reporting for release builds.
 *
 * Without a DSN — local development, or before a Sentry project exists — this is a complete
 * no-op: nothing initializes, nothing is sent, nothing can break. Set
 * EXPO_PUBLIC_SENTRY_DSN (see eas.json's production profile) to turn it on. Reporting is also
 * left off in dev builds so the dashboard isn't filled with errors from work-in-progress.
 */
export function initMonitoring(): void {
  if (!dsn) return;

  Sentry.init({
    dsn,
    enabled: !__DEV__,
    // Performance tracing costs quota; a light sample is plenty to spot regressions.
    tracesSampleRate: 0.2,
    // Don't attach breadcrumbs that might contain a token or email.
    sendDefaultPii: false,
  });
}

/** Wraps the root component so render crashes are captured. No-op-safe if init didn't run. */
export const wrapRoot = Sentry.wrap;
