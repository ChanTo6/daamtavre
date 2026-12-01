# Daamtavre

Angular 21 SSR front-end for the daamtavre music-collaboration platform.

## Required configuration before deploying

`src/environments/environment.ts` (production) and `environment.staging.ts` (staging)
currently contain placeholder values that **must** be replaced before deploying to that
environment:

- `apiUrl` — `REPLACE_WITH_PRODUCTION_API_DOMAIN` / `REPLACE_WITH_STAGING_API_DOMAIN`
- `hubUrl` — same placeholder, used for the SignalR upload-status hub

These are checked at startup (`src/main.server.ts`) — the app throws immediately rather than
serving with a broken API URL, so an unreplaced placeholder is a hard, immediately-visible
failure rather than a silent one. Once real domains are set here, confirm the API's
`Cors:AllowedOrigins` is configured to allow whatever origin this app is actually served
from (see the API repo's README) — the two must match exactly or the browser will block API
requests.

## Development server

```bash
ng serve
```

Open `http://localhost:4200/`. Requests to `/api` are proxied to the local API per
`proxy.conf.json` — run the API locally alongside this for full functionality.

## Building

```bash
ng build                          # production config (default)
ng build --configuration=staging  # staging config
```

Output goes to `dist/daamtavre/`. Production builds disable source maps and use hashed,
long-cache-control filenames for static assets.

## Running unit tests

```bash
ng test
```

## Docker

```bash
docker build -t daamtavre-front .
docker run -p 4000:4000 -e NODE_ENV=production daamtavre-front
```

- The SSR Node server binds to `0.0.0.0:${PORT}` (default 4000) and expects a
  TLS-terminating reverse proxy/load balancer in front of it — it redirects to HTTPS and
  sets HSTS based on `X-Forwarded-Proto`, but does not terminate TLS itself.
- `GET /healthz` is a cheap liveness/readiness probe (no SSR render) for orchestrator health
  checks.
- The container runs as the non-root `node` user.
- There is currently no automated CI/CD deploy step (`.github/workflows/ci.yml` only
  lints/tests/builds and builds the Docker image) — pushing and deploying the image is a
  manual process until a deployment target is wired up.

## Deployment checklist

1. Replace the `REPLACE_WITH_*_API_DOMAIN` placeholders in the target environment file.
2. Confirm the API's CORS config allows this app's real deployed origin.
3. Build with the matching configuration (`production` or `staging`).
4. Deploy behind a reverse proxy/load balancer that terminates TLS and forwards
   `X-Forwarded-Proto`.
5. Verify `/healthz` responds once deployed.
