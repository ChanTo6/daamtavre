# Deploying daasrule

The whole backend runs as one Docker Compose stack: the API, PostgreSQL, ClamAV, and a Caddy
reverse proxy that terminates TLS. On a single server the deployment is essentially "fill in
`.env`, then `docker compose up -d`". Every image runs on x86 and ARM, so the target can be an
ordinary VPS or an Oracle Cloud Always Free Ampere server (see the last section).

This is a **single-instance** deployment. Uploaded files live on a local volume and the
token-revocation / rate-limit state is in-process, so running more than one `api` replica
would misbehave until uploads move to object storage and that state moves to a shared cache
(see the README's scaling note). One host with rolling restarts is fine for launch.

## What you need first (👤 your part)

1. **A server** — 2 CPUs / 4 GB RAM is enough to start (PostgreSQL + ClamAV + the API), x86
   or ARM. Docker and the Compose plugin installed. For Oracle Cloud's free ARM server, the
   last section covers creating and preparing it.
2. **Two domains** (or two subdomains of one) — e.g. `api.daasrule.ge` for the API and
   `app.daasrule.ge` for the web app — each with its DNS **A record pointing at the server's
   IP**. Ports **80 and 443** open to the internet (Caddy needs them for TLS on both).
3. **An SMTP provider** for password-reset email — Gmail is free and enough to launch with
   (see below). SendGrid, Mailgun, Amazon SES and Postmark work too.
4. *(optional)* **A Sentry project** for error reporting.

### Gmail as the SMTP provider

1. Turn on 2-Step Verification on the Google account you'll send from.
2. Create an app password at <https://myaccount.google.com/apppasswords>.
3. In `.env`, set `SMTP_USERNAME` and `SMTP_FROM` to that Gmail address and `SMTP_PASSWORD` to
   the app password with its spaces removed. `.env.example` already has the host and port.

Gmail limits how much one account can send per day, and reset emails come from the Gmail
address rather than your domain. Switch providers if either becomes a problem.

## Steps

1. Clone the whole daasrule repository to the server and run every command below from its
   `back/` folder. The web build is made from `../mobile`, so the other folders have to be there
   too.

2. Publish the privacy/terms pages (the separate daasrule-site repository) and note the URL
   for step 3.

3. Create the secrets file:
   ```bash
   cp .env.example .env
   ```
   Then edit `.env` and fill in every value — both domains, a strong `POSTGRES_PASSWORD` and a
   different `APP_DB_PASSWORD` (the API connects with that restricted role, never as the
   `postgres` superuser), a 32+
   character `JWT_KEY` (`openssl rand -base64 48`), your SMTP credentials, the moderator
   email, and `PRIVACY_POLICY_URL` once `daasrule-site` is published. The lines marked
   `👤 YOU` are the ones only you can supply.

4. Bring the stack up:
   ```bash
   docker compose up -d --build
   ```
   First boot takes a few minutes: PostgreSQL initializes, ClamAV downloads its signature
   database (~200 MB), `web-build` exports the Expo web app and exits, the API applies
   migrations, and Caddy requests TLS certificates for both domains.

5. Watch it come up:
   ```bash
   docker compose logs -f api
   docker compose logs web-build
   ```
   You're looking for `Now listening on…` and no startup exception from the API. `web-build`
   should print `web build copied to /out` and exit 0 — if it exits non-zero, `docker compose
   up -d --build web-build` again after fixing whatever `npx expo export` complained about. If
   the API exits at startup, it will say exactly which required setting is missing — that's
   the fail-fast guard, not a crash.

6. Verify from your laptop:
   ```bash
   curl https://<api-domain>/health
   curl -I https://<web-domain>/
   curl -I https://<web-domain>/project/some-id   # a dynamic route — should 200, not 404
   ```
   `200`s with healthy bodies/TLS on all three mean the API, database connection, the web
   build, and the route rewrites are all working.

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
single instance there's no migration race to worry about. `--build` reruns `web-build` too, so
a change in `../mobile` reaches the live site on the same command — no separate step.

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

# 2. Replace the database's contents with the backup. --role makes everything it recreates
#    owned by daasrule_app again, so the API can use it afterwards.
docker compose exec -T db pg_restore -U postgres -d daasrule --clean --if-exists --no-owner \
  --role=daasrule_app < ./backups/daasrule-YYYYMMDD-HHMMSS.dump

# 3. Bring the API back.
docker compose start api
```

Test this at least once against a throwaway restore before you need it for real.

## Notes

- Only Caddy publishes ports (80/443). PostgreSQL, ClamAV and the API are reachable only on
  the internal Docker network.
- ClamAV's default `StreamMaxLength` (100 MB) comfortably covers the app's 50 MB upload cap.
  If you ever raise the upload limit past ~90 MB, raise `StreamMaxLength` to match or large
  files will fail scanning.
- TLS certificates are stored in the `caddy-data` volume; keep it so restarts don't
  re-request certificates and hit Let's Encrypt rate limits.

## Oracle Cloud Always Free (ARM)

Oracle's terms, limits and console change; check its current Always Free documentation as you
go. Use one Oracle account: the free tier is one per person, and accounts that break the terms
can be closed without notice.

1. **Create the server.** Compute → Instances → Create: image **Ubuntu 24.04** (the aarch64
   build), shape **VM.Standard.A1.Flex** with as many OCPUs and GB of RAM as your free
   allowance allows, and paste your SSH public key. If it says "out of capacity", try another
   availability domain or try again later.
2. **Keep the IP.** Give the instance a reserved public IP so it survives a stop/start, and
   point both domains' DNS A records at it.
3. **Open 80 and 443 in Oracle's firewall.** In the instance's VCN → Security List, add
   ingress rules for TCP 80 and 443 from `0.0.0.0/0`.
4. **Open them on the server too.** Oracle's Ubuntu images ship iptables rules that reject
   everything except SSH, so the security list alone isn't enough. SSH in and run:
   ```bash
   sudo bash scripts/oracle-server-setup.sh
   ```
   from this `back/` folder after cloning the repo (`git clone` needs `git`, which the image
   has). The script opens 80/443 in iptables and saves the rules, installs Docker with the
   Compose plugin from Docker's own repository, and adds a 2 GB swap file if there's none.
5. **Avoid idle reclamation.** Oracle may reclaim Always Free instances that stay nearly idle.
   Upgrading the account to Pay As You Go keeps the free allowance and isn't subject to that;
   read Oracle's current policy before deciding.
6. Log out and back in (so your user can run `docker`), then follow **Steps** above.
