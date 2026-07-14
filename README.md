# daamtavre-api

.NET 10 Web API backing the daamtavre music-collaboration platform.

## Required configuration

The app fails fast at startup if any of these are missing or left at their placeholder
value in Production. Supply them as environment variables (double-underscore nesting,
e.g. `ConnectionStrings__DefaultConnection`) or via `dotnet user-secrets` locally — never
commit real values into `appsettings*.json`.

| Setting | Required in | Notes |
|---|---|---|
| `ConnectionStrings__DefaultConnection` | All environments | SQL Server connection string. |
| `Jwt__Key` | All environments | 32+ character signing secret. |
| `Cors__AllowedOrigins__0` | Production | Real frontend origin (replaces `REPLACE_WITH_PRODUCTION_FRONTEND_URL`). |
| `AllowedHosts` | Production | Real API hostname (replaces `REPLACE_WITH_PRODUCTION_HOSTNAME`). |
| `Cookies__Domain` | Production, only if API and frontend are on different subdomains of a shared parent domain | Otherwise remove the key entirely (same-origin cookies). |
| `ClamAv__Host` | Production | Address of a running `clamd` instance. Without this the app refuses to start in Production — uploads must never be silently approved without a virus scan. `ClamAv__Port` defaults to 3310. |
| `TrustedProxies__Addresses__0` and/or `TrustedProxies__Networks__0` | Production, whenever the app sits behind a reverse proxy/load balancer (it always should — see Deployment below) | IP(s) or CIDR network(s) of the trusted proxy. Without this, forwarded `X-Forwarded-For`/`X-Forwarded-Proto` headers are ignored, which breaks per-IP rate limiting and can break HTTPS redirects. |
| `Sentry__Dsn` | Recommended in Production | Without it, exceptions are still logged to console/stdout but not sent to Sentry. |

## Database migrations

Migrations do **not** run automatically on startup in Production (`RunMigrationsOnStartup`
defaults to `true` in Development/Testing and `false` in Production — running migrations
from every instance on every restart is unsafe with more than one replica). Apply them as
a separate, explicit step before deploying a new version:

```bash
dotnet ef database update --project daamtavre.api.csproj
```

Run this once per release (e.g. as a CI/CD pre-deploy job, or manually) against the target
database before the new app version starts serving traffic.

## Running locally

```bash
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "..."
dotnet user-secrets set "Jwt:Key" "<32+ char random string>"
dotnet ef database update
dotnet run
```

Swagger UI is available at `/swagger` in Development. ClamAV is not required locally —
uploads are accepted without virus scanning when `ClamAv:Host` is unset outside Production.

## Docker

```bash
docker build -t daamtavre-api .
docker run -p 8080:8080 \
  -e ASPNETCORE_ENVIRONMENT=Production \
  -e ConnectionStrings__DefaultConnection="..." \
  -e Jwt__Key="..." \
  -e Cors__AllowedOrigins__0="https://your-frontend-domain" \
  -e AllowedHosts="your-api-domain" \
  -e ClamAv__Host="clamav-host" \
  -e TrustedProxies__Addresses__0="10.0.0.5" \
  -v daamtavre-uploads:/app/Uploads \
  daamtavre-api
```

- The container serves plain HTTP on port 8080 and expects a TLS-terminating reverse
  proxy/load balancer in front of it — it does not terminate TLS itself.
- The `Uploads` directory is relative storage for uploaded files; mount a volume (as above)
  so uploads survive container restarts/redeploys.
- A non-root user (`app`, baked into the base image) runs the process.
- `HEALTHCHECK` hits `GET /health`, which also verifies database connectivity.

## Deployment checklist

1. Apply pending EF Core migrations against the target database (see above).
2. Set all required configuration (table above) as environment variables on the host/orchestrator.
3. Confirm `Cors__AllowedOrigins` matches the actual deployed frontend origin exactly.
4. Confirm a `clamd` instance is reachable at `ClamAv__Host`/`ClamAv__Port`.
5. Deploy behind a reverse proxy/load balancer that terminates TLS, and set `TrustedProxies__*`
   to its address so forwarded headers are honored.
6. There is currently no automated CI/CD deploy step (`.github/workflows/ci.yml` only
   builds/tests/builds the Docker image) — building, pushing, and deploying the image is a
   manual process until a deployment target is wired up.
