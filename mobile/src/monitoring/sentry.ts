import * as Sentry from '@sentry/react-native';

const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN?.trim();

/**
 * URLs can carry secrets in their query string: the password-reset link's token and email,
 * and the access token SignalR appends when it falls back to a non-WebSocket transport.
 * Everything sent to Sentry has its query strings cut off.
 */
function stripQuery(value: unknown): unknown {
  return typeof value === 'string' ? value.replace(/\?[^\s"']*/g, '?[removed]') : value;
}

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
    beforeBreadcrumb(breadcrumb) {
      if (breadcrumb.message) breadcrumb.message = stripQuery(breadcrumb.message) as string;
      if (breadcrumb.data) {
        for (const key of ['url', 'to', 'from']) {
          if (key in breadcrumb.data) breadcrumb.data[key] = stripQuery(breadcrumb.data[key]);
        }
      }
      return breadcrumb;
    },
    beforeSend(event) {
      if (event.request?.url) event.request.url = stripQuery(event.request.url) as string;
      if (event.request?.query_string) delete event.request.query_string;
      return event;
    },
  });
}

/** Wraps the root component so render crashes are captured. No-op-safe if init didn't run. */
export const wrapRoot = Sentry.wrap;
