# Launch checklist — daasrule on Android, iOS and web

Legend: ✅ done · 🤖 code/config I can do · 👤 needs you (accounts, money, servers, decisions)
Importance: 🔴 blocker · 🟠 high · 🟡 medium · 🟢 nice-to-have

The code and security work is essentially done. What remains is mostly infrastructure,
paid accounts, and Play paperwork.

---

## 🔴 Blockers — can't launch without these

### Infrastructure (mostly one step: deploy the stack)
- [ ] 👤🔴 **A server** with Docker + Compose, x86 or ARM; 2 CPUs / 4 GB RAM is enough to start. Plan: Oracle Cloud Always Free (Ampere ARM) — `DEPLOY.md` has the steps and `scripts/oracle-server-setup.sh` prepares it.
- [ ] 👤🔴 **A domain** with DNS pointing at the server; ports 80 + 443 open.
- [x] ✅🔴 **API, database, ClamAV, TLS reverse proxy** — all in `docker-compose.yml` + `Caddyfile`. See `DEPLOY.md`.
- [ ] 👤🔴 **Fill in `.env`** on the server (copy `.env.example`) and run `docker compose up -d --build`.
- [ ] 👤🔴 **SMTP account** (Gmail app password, see `DEPLOY.md`, or SendGrid / Mailgun / SES / Postmark) → put creds in `.env`. Without it the API refuses to start (password reset).
- [ ] 👤🔴 **Moderator account**: register an email in the app, set it as `ADMIN_EMAIL`, restart. Play requires reports to be actionable.

### Play Console & policy
- [ ] 👤🔴 **Play Console account** ($25 one-time).
- [ ] 👤🔴 **Privacy policy** published at a public URL (must cover: email, display name, uploaded audio/documents). Draft pages are in the separate daasrule-site repository: fill in its placeholders, then publish on GitHub Pages.
- [ ] 👤🔴 **Data safety form** in Play Console (same data as above).
- [ ] 👤🔴 **Content rating** questionnaire.
- [ ] 👤🔴 **Store listing** — screenshots, description, feature graphic.
- [x] ✅🔴 **Account deletion** in-app (required) — built.
- [x] ✅🔴 **Report / block / moderation** (required for UGC) — built.

### Mobile release build
- [ ] 👤🔴 **`eas init`** (links an Expo project id) then fill real values in `eas.json` production env (`EXPO_PUBLIC_API_BASE`, privacy URL, Sentry DSN).
- [ ] 👤🔴 **`eas build --profile production --platform android`** → signed `.aab` to upload.
- [ ] 👤🔴 **`eas build --profile production --platform ios`** → upload to App Store Connect (needs the Apple account below).

### App Store
- [ ] 👤🔴 **Apple Developer account** ($99/year).
- [ ] 👤🔴 **App Privacy answers, age rating and store listing** in App Store Connect. The same account-deletion, moderation and privacy requirements apply, and review is stricter than Play.
- [ ] 👤🔴 **iPad screenshots** too, while `supportsTablet` is `true` in `app.json`.

### Web
- [x] ✅🔴 **Static web build** — `npm run build:web` in `../mobile` exports successfully once `EXPO_PUBLIC_API_BASE` is set.
- [x] ✅🔴 **Host the web build.** `docker-compose.yml`'s `web-build` service builds `../mobile`'s Expo web export and a `caddy` site block (`$WEB_DOMAIN`) serves it, with rewrites for the two dynamic routes (`/project/[id]...`, `/profile/[userId]`) so opening them directly no longer 404s. `docker compose up -d --build` rebuilds it along with everything else.
- [ ] 👤🔴 **Pick the web address** (`app.daasrule.ge` is the existing default in `.env.example`/`WEB_ORIGIN`/`PASSWORD_RESET_URL` — change all three together if you pick something else) and point its DNS at the server alongside the API's domain.

---

## 🟠 High — do before real users

- [x] ✅🟠 **Run `dotnet test`** — 42/42 passing on 2026-12-02. The integration tests use EF Core's in-memory provider, so they don't exercise database behaviour such as the unique indexes; the smoke test below does.
- [x] ✅🟠 **API against a real PostgreSQL 17** — 2026-12-02 on a throwaway local instance: `db-init.sql` (run twice), the migration, startup as `daasrule_app` with password auth, Hangfire on PostgreSQL, and an HTTP smoke test (case-insensitive genre filter and search, trending/top-rated, concurrent duplicate requests, reports and versions each giving one success and one 4xx, account deletion). The database moved from SQL Server to PostgreSQL the same day so the stack runs on ARM.
- [ ] 👤🟠 **Run the full Compose stack once** (`docker compose up` on the server): Caddy, ClamAV, the web build and `db-init` inside Docker haven't been run together yet, and `scripts/oracle-server-setup.sh` hasn't been run on a real Oracle server.
- [x] ✅🟠 **API uses a restricted database role** (`daasrule_app`, owner of its own database only, not a superuser), created by the `db-init` service; the `postgres` superuser stays out of the API.
- [x] ✅🟠 **Container log rotation** — every service caps its logs at 5 × 10 MB.
- [x] ✅🟠 **Admin role re-checked against the database** on every admin request, so removing the role takes effect immediately.
- [x] ✅🟠 **Crash reporting** wired into the app (Sentry) — set `EXPO_PUBLIC_SENTRY_DSN` to switch it on.
- [ ] 👤🟠 **Create a Sentry project** and paste the DSN (mobile `eas.json` + API `SENTRY_DSN`).
- [ ] 👤🟠 **App Links verification** so the reset link opens in the app: replace `REPLACE_WITH_YOUR_DOMAIN` in `app.json` (2 places) and host `/.well-known/assetlinks.json` (Android) + `apple-app-site-association` (iOS). Until then the link safely falls back to the browser.
- [x] ✅🟠 **Backup script** (`backup.sh`) + restore steps (`DEPLOY.md`) — written. 👤 still schedule it via cron and copy backups off-server.
- [ ] 👤🟠 **Full QA on a real device** — register, upload a file, watch it scan→approve, comment, rate, fork, report, delete account.

---

## 🟡 Medium — soon after launch

- [ ] 🤖🟡 **Email confirmation on registration** — *recommended to defer until after launch.* Not a Play blocker. Moderation + rate limiting already cover the main abuse vectors, and it only adds real value once enforced — which adds signup friction and another deep-link flow. Better decided once SMTP is proven live and you can see real signup patterns. Say the word and it's a small change to add then.
- [x] ✅🟡 **Dependency audit** — re-run 2026-12-01. API: `dotnet list package --vulnerable` is clean. (The earlier `System.Security.Cryptography.Pkcs` advisory came from SQL Server's client, which left with the PostgreSQL switch, so its pin was removed.) Mobile: `npm audit` findings are all Expo build tooling (not shipped in the app, not exploitable by users); `expo install --check` reports deps up to date. Re-check after each Expo SDK bump.
- [ ] 👤🟡 **Scaling prep** — only when you outgrow one server: move uploads to object storage (S3/Blob) and token-revocation/rate-limit state to Redis. Single instance is fine for launch.
- [ ] 🟡 web build token is in `localStorage` (XSS-readable). Accepted trade-off for the shared-codebase web target, now backed by a strict Content-Security-Policy on the web domain (scripts only from that origin; see `Caddyfile`). The API's HttpOnly-cookie flow is still there if the browser build ever needs more hardening.

---

## 🟢 Nice-to-have — later

- [ ] 🟢 Push notifications (FCM/APNs) — SignalR only delivers while the app is open.
- [ ] 🟢 Creating project *versions* in the app (read-only on Android, iOS and web; only the API can create them).
- [ ] 🟢 Accessibility pass.
- [ ] 🟢 A human security review / pen-test.
