import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express from 'express';
import helmet from 'helmet';
import { join } from 'node:path';
import { environment } from './environments/environment';

const browserDistFolder = join(import.meta.dirname, '../browser');

const app = express();
const angularApp = new AngularNodeAppEngine();

/** Returns the origin (scheme+host) of an absolute URL, or null for relative/dev paths
 * like '/api', which are same-origin and already covered by 'self'. */
function originOf(url: string): string | null {
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

const apiOrigin = originOf(environment.apiUrl);
const hubOrigin = originOf(environment.hubUrl);
const sentryOrigin = environment.sentryDsn && !environment.sentryDsn.startsWith('REPLACE_')
  ? originOf(`https://${new URL(environment.sentryDsn).host}`)
  : null;

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        // Angular injects component styles as inline <style> tags at runtime; this is
        // framework-controlled, not attacker-controlled, so 'unsafe-inline' here is the
        // standard tradeoff for Angular apps without a per-request nonce setup.
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        imgSrc: ["'self'", 'data:'],
        connectSrc: [
          "'self'",
          ...(apiOrigin ? [apiOrigin] : []),
          ...(hubOrigin ? [hubOrigin, hubOrigin.replace(/^http/, 'ws')] : []),
          ...(sentryOrigin ? [sentryOrigin] : []),
        ],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        frameAncestors: ["'none'"],
      },
    },
    // HSTS is set explicitly below only in production, since localhost dev runs over HTTP.
    strictTransportSecurity: false,
    frameguard: { action: 'deny' },
  }),
);

/**
 * In production this app runs behind a TLS-terminating reverse proxy/load balancer,
 * so it sees plain HTTP internally. Trust the proxy's X-Forwarded-Proto header to
 * detect the original scheme, redirect any non-HTTPS request, and tell browsers to
 * stick to HTTPS afterwards (HSTS).
 */
if (process.env['NODE_ENV'] === 'production') {
  app.set('trust proxy', 1);
  app.use((req, res, next) => {
    if (req.protocol !== 'https') {
      res.redirect(301, `https://${req.headers.host}${req.originalUrl}`);
      return;
    }
    res.setHeader('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
    next();
  });
}

/**
 * Serve static files from /browser
 */
app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

/**
 * Cheap liveness/readiness probe for load balancers/orchestrators - rendering the full
 * Angular app shell on every health check (the only other option below) is needless work
 * and a poor signal, since it would "pass" even if the app were badly broken upstream.
 */
app.get('/healthz', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

/**
 * Handle all other requests by rendering the Angular application.
 */
app.use((req, res, next) => {
  angularApp
    .handle(req)
    .then((response) =>
      response ? writeResponseToNodeResponse(response, res) : next(),
    )
    .catch(next);
});

/**
 * Start the server if this module is the main entry point, or it is ran via PM2.
 * The server listens on the port defined by the `PORT` environment variable, or defaults to 4000.
 */
/**
 * Last-resort safety net for errors outside the Express request lifecycle (e.g. a stray
 * promise in module-init code). Express's own error handling already covers request-scoped
 * failures via the .catch(next) above, so this is only a backstop, not the primary handler -
 * it logs and exits so the orchestrator restarts the process into a known-good state instead
 * of leaving it running in an undefined one.
 */
process.on('unhandledRejection', (reason) => {
  console.error('Unhandled promise rejection:', reason);
  process.exit(1);
});
process.on('uncaughtException', (error) => {
  console.error('Uncaught exception:', error);
  process.exit(1);
});

if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const port = process.env['PORT'] || 4000;
  const server = app.listen(port, (error) => {
    if (error) {
      throw error;
    }

    console.log(`Node Express server listening on http://localhost:${port}`);
  });

  // Without this, a rolling deploy/restart kills in-flight SSR requests mid-render instead
  // of letting them finish - stop accepting new connections, give existing ones a window
  // to complete, then exit.
  const shutdown = (signal: string) => {
    console.log(`${signal} received, closing server...`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

/**
 * Request handler used by the Angular CLI (for dev-server and during build) or Firebase Cloud Functions.
 */
export const reqHandler = createNodeRequestHandler(app);
