# Deploying daamtavre

The whole backend runs as one Docker Compose stack: the API, SQL Server, ClamAV, and a Caddy
reverse proxy that terminates TLS. On a single VPS the deployment is essentially "fill in
`.env`, then `docker compose up -d`".

This is a **single-instance** deployment. Uploaded files live on a local volume and the
token-revocation / rate-limit state is in-process, so running more than one `api` replica
would misbehave until uploads move to object storage and that state moves to a shared cache
(see the README's scaling note). One host with rolling restarts is fine for launch.

## What you need first (👤 your part)

1. **A server** — a small VPS is enough to start (2 vCPU / 4 GB RAM comfortably runs SQL
   Server Express + ClamAV + the API). Docker and the Compose plugin installed.
2. **A domain** — e.g. `api.daamtavre.ge`, with its DNS **A record pointing at the server's
   IP**. Ports **80 and 443** open to the internet (Caddy needs them for TLS).
3. **An SMTP provider** — SendGrid, Mailgun, Amazon SES, Postmark… for password-reset email.
4. *(optional)* **A Sentry project** for error reporting.

## Steps

1. Copy this repo to the server (git clone or an rsync of the folder).

2. Create the secrets file:
   ```bash
   cp .env.example .env
   ```
   Then edit `.env` and fill in every value — domain, a strong SQL `sa` password, a 32+
   character `JWT_KEY` (`openssl rand -base64 48`), your SMTP credentials, and the moderator
   email. The lines marked `👤 YOU` are the ones only you can supply.

3. Bring the stack up:
   ```bash
   docker compose up -d --build
   ```
   First boot takes a few minutes: SQL Server initializes, ClamAV downloads its signature
   database (~200 MB), the API applies migrations, and Caddy requests a TLS certificate.

4. Watch it come up:
   ```bash
   docker compose logs -f api
   ```
   You're looking for `Now listening on…` and no startup exception. If the API exits at
   startup, it will say exactly which required setting is missing — that's the fail-fast
   guard, not a crash.

5. Verify from your laptop:
   ```bash
   curl https://<your-domain>/health
   ```
   A `200` with a healthy body means the API, database connection, and TLS are all working.

## The moderator account

`ADMIN_EMAIL` is granted the Admin role **at startup**, and only if that account already
exists. So: register that email in the app first, then (re)start the stack:
```bash
docker compose up -d
```
After that it can reach the moderation endpoints (`/api/admin/reports`). Play requires
someone to be able to action content reports, so don't skip this.

## Updating to a new version

```bash
git pull
docker compose up -d --build
```
Migrations apply automatically on startup (`RunMigrationsOnStartup=true`). Because it's a
single instance there's no migration race to worry about.

## Backups (👤 important — do this)

The database is the irreplaceable part. `backup.sh` dumps it from the running stack to
`./backups/` on the host:

```bash
./backup.sh
```

Schedule it with cron (there's an example at the bottom of the script) **and copy the
results off the server** — a backup that only lives on the same machine as the database
doesn't survive losing that machine. Uploaded files live in the `uploads` volume; back that
up too if user files matter.

### Restoring (rare — do it carefully)

```bash
# 1. Stop the API so nothing writes while you restore.
docker compose stop api

# 2. Copy the .bak into the db container and restore it (moves the data/log files into place).
docker compose cp ./backups/daamtavre-YYYYMMDD-HHMMSS.bak db:/var/opt/mssql/backup/restore.bak
docker compose exec -T db bash -c '
  /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P "$MSSQL_SA_PASSWORD" -C -b -Q "
    ALTER DATABASE [daamtavre] SET SINGLE_USER WITH ROLLBACK IMMEDIATE;
    RESTORE DATABASE [daamtavre] FROM DISK = N'\''/var/opt/mssql/backup/restore.bak'\'' WITH REPLACE;
    ALTER DATABASE [daamtavre] SET MULTI_USER;"'

# 3. Bring the API back.
docker compose start api
```

Test this at least once against a throwaway restore before you need it for real.

## Notes

- Only Caddy publishes ports (80/443). SQL Server, ClamAV and the API are reachable only on
  the internal Docker network.
- ClamAV's default `StreamMaxLength` (100 MB) comfortably covers the app's 50 MB upload cap.
  If you ever raise the upload limit past ~90 MB, raise `StreamMaxLength` to match or large
  files will fail scanning.
- TLS certificates are stored in the `caddy-data` volume; keep it so restarts don't
  re-request certificates and hit Let's Encrypt rate limits.
