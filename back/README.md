# daasrule-api

.NET 10 Web API backing the daasrule music-collaboration platform.

## Required configuration

The app fails fast at startup if any of these are missing or left at their placeholder
value in Production. Supply them as environment variables (double-underscore nesting,
e.g. `ConnectionStrings__DefaultConnection`) or via `dotnet user-secrets` locally — never
commit real values into `appsettings*.json`.

| Setting | Required in | Notes |
|---|---|---|
| `ConnectionStrings__DefaultConnection` | All environments | PostgreSQL connection string, e.g. `Host=localhost;Database=daasrule;Username=...;Password=...`. |
| `Jwt__Key` | All environments | 32+ character signing secret. |
| `Cors__AllowedOrigins__0` | Production | Real frontend origin (replaces `REPLACE_WITH_PRODUCTION_FRONTEND_URL`). |
| `AllowedHosts` | Production | Real API hostname (replaces `REPLACE_WITH_PRODUCTION_HOSTNAME`). |
| `Cookies__Domain` | Production, only if API and frontend are on different subdomains of a shared parent domain | Otherwise remove the key entirely (same-origin cookies). |
| `ClamAv__Host` | Every environment except Development and Testing (Staging included) | Address of a running `clamd` instance. Without this the app refuses to start — uploads must never be silently approved without a virus scan. `ClamAv__Port` defaults to 3310. |
| `TrustedProxies__Addresses__0` and/or `TrustedProxies__Networks__0` | Production, whenever the app sits behind a reverse proxy/load balancer (it always should — see Deployment below) | IP(s) or CIDR network(s) of the trusted proxy. Without this the app refuses to start in Production — forwarded headers would be ignored, keying rate limiting off the proxy and making the antiforgery system throw on every request (the container serves plain HTTP). |
| `Smtp__Host` | Every environment except Development and Testing (Staging included) | SMTP server for password-reset emails. Without it the app refuses to start, since reset links would otherwise only be written to the log. `Smtp__Port` (default 587), `Smtp__From`, `Smtp__UserName`, `Smtp__Password` as your provider needs. |
| `PasswordReset__UrlTemplate` | Every environment except Development and Testing (Staging included); the app refuses to start without it | The **https** URL the reset email links to, e.g. `https://daasrule.ge/reset-password?token={token}&email={email}` (the web build serves that route). The API refuses to send a non-https link — a custom scheme could be claimed by a malicious mobile app and used to steal reset tokens. |
| `EmailConfirmation__UrlTemplate` | Every environment except Development and Testing; the app refuses to start without it | The **https** URL the confirmation email links to, e.g. `https://daasrule.ge/confirm-email?userId={userId}&token={token}`. Unconfirmed accounts can browse but not create, upload, comment, rate or request collaboration. |
| `DataProtection__KeysPath` | Recommended in production | Directory where the token-signing keys are persisted (the compose file mounts a volume at `/app/keys`). Without it a restart invalidates outstanding reset/confirmation links and 2FA login steps. |
| `Admin__Emails__0` | Production | Email of at least one moderator. The address must belong to a registered account and the role is applied at startup, so register first then (re)start. Without it, content reports are collected but nobody can act on them — which app-store UGC policy requires. |
| `Sentry__Dsn` | Recommended in Production | Without it, exceptions are still logged to console/stdout but not sent to Sentry. |

> **Single-instance only, for now.** Two things keep the API to one instance: uploaded files
> live on local disk (`FileStorage:RootPath`), and the token-revocation list used for
> "sign out everywhere" / immediate account-deletion is in-process memory. Running a second
> replica would let it serve files the other instance stored and honour tokens the other
> instance revoked. Before scaling out, move uploads to object storage and the revocation
> list to a shared cache (e.g. Redis). Rolling single-instance deploys are fine.

## Database migrations

Migrations do **not** run automatically on startup in Production (`RunMigrationsOnStartup`
defaults to `true` in Development/Testing and `false` in Production — running migrations
from every instance on every restart is unsafe with more than one replica). Apply them as
a separate, explicit step before deploying a new version:

```bash
dotnet ef database update --project daasrule.api.csproj
```

Run this once per release (e.g. as a CI/CD pre-deploy job, or manually) against the target
database before the new app version starts serving traffic.

## Running locally

Needs a PostgreSQL server (17 is what production runs). Create a database and a role that owns
it, then:

```bash
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Host=localhost;Database=daasrule;Username=daasrule_app;Password=..."
dotnet user-secrets set "Jwt:Key" "<32+ char random string>"
dotnet ef database update
dotnet run
```

Swagger UI is available at `/swagger` in Development. ClamAV is not required locally —
uploads are accepted without virus scanning when `ClamAv:Host` is unset outside Production.

## Docker

```bash
docker build -t daasrule-api .
docker run -p 8080:8080 \
  -e ASPNETCORE_ENVIRONMENT=Production \
  -e ConnectionStrings__DefaultConnection="..." \
  -e Jwt__Key="..." \
  -e Cors__AllowedOrigins__0="https://your-frontend-domain" \
  -e AllowedHosts="your-api-domain" \
  -e ClamAv__Host="clamav-host" \
  -e TrustedProxies__Addresses__0="10.0.0.5" \
  -v daasrule-uploads:/app/Uploads \
  daasrule-api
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
