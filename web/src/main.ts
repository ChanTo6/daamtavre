import { platformBrowser } from '@angular/platform-browser';
import * as Sentry from '@sentry/angular';
import { AppModule } from './app/app-module';
import { environment } from './environments/environment';

// A forgotten "REPLACE_..." placeholder in apiUrl/hubUrl wouldn't throw anywhere - every
// HTTP/SignalR call would just fail against a non-existent host, which is confusing to
// diagnose from user reports alone. Fail loud and immediately instead.
if (environment.apiUrl.includes('REPLACE_') || environment.hubUrl.includes('REPLACE_')) {
  throw new Error(
    'environment.apiUrl/hubUrl still contain an unreplaced "REPLACE_..." placeholder. ' +
      'Set the real API/hub domain for this build configuration in src/environments/ before deploying.',
  );
}

// A forgotten "REPLACE_..." placeholder shouldn't make every page load spend time
// trying (and failing) to reach a bogus Sentry endpoint.
if (environment.sentryDsn && !environment.sentryDsn.startsWith('REPLACE_')) {
  Sentry.init({
    dsn: environment.sentryDsn,
    environment: environment.production ? 'production' : 'staging',
    release: environment.release,
    integrations: [Sentry.browserTracingIntegration()],
    // Full sampling is fine at staging's low traffic, but would burn through the
    // performance-monitoring quota fast in production.
    tracesSampleRate: environment.production ? 0.2 : 1.0,
  });
}

platformBrowser().bootstrapModule(AppModule, {

})
  .catch(err => console.error(err));
