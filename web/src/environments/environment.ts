export const environment = {
  production: true,
  apiUrl: 'https://REPLACE_WITH_PRODUCTION_API_DOMAIN/api',
  hubUrl: 'https://REPLACE_WITH_PRODUCTION_API_DOMAIN/hubs/upload-status',
  sentryDsn: 'https://30c51706fc92bb166361532fa741d748@o4511610308263936.ingest.de.sentry.io/4511610324910160',
  // Bump alongside package.json's "version" on each production release so Sentry can map
  // stack traces to the right source maps - this is a manual placeholder until a CI step
  // injects the actual commit SHA at build time.
  release: '0.0.0',
};
