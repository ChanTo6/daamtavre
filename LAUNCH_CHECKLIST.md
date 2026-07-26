# Launch checklist — daamtavre on Google Play

Legend: ✅ done · 🤖 code/config I can do · 👤 needs you (accounts, money, servers, decisions)
Importance: 🔴 blocker · 🟠 high · 🟡 medium · 🟢 nice-to-have

The code and security work is essentially done. What remains is mostly infrastructure,
paid accounts, and Play paperwork.

---

## 🔴 Blockers — can't launch without these

### Infrastructure (mostly one step: deploy the stack)
- [ ] 👤🔴 **A server (VPS)** with Docker + Compose. 2 vCPU / 4 GB RAM is enough to start.
- [ ] 👤🔴 **A domain** with DNS pointing at the server; ports 80 + 443 open.
- [x] ✅🔴 **API, database, ClamAV, TLS reverse proxy** — all in `docker-compose.yml` + `Caddyfile`. See `DEPLOY.md`.
- [ ] 👤🔴 **Fill in `.env`** on the server (copy `.env.example`) and run `docker compose up -d --build`.
- [ ] 👤🔴 **SMTP account** (SendGrid / Mailgun / SES / Postmark) → put creds in `.env`. Without it the API refuses to start (password reset).
- [ ] 👤🔴 **Moderator account**: register an email in the app, set it as `ADMIN_EMAIL`, restart. Play requires reports to be actionable.

### Play Console & policy
- [ ] 👤🔴 **Play Console account** ($25 one-time).
- [ ] 👤🔴 **Privacy policy** published at a public URL (must cover: email, display name, uploaded audio/documents).
- [ ] 👤🔴 **Data safety form** in Play Console (same data as above).
- [ ] 👤🔴 **Content rating** questionnaire.
- [ ] 👤🔴 **Store listing** — screenshots, description, feature graphic.
- [x] ✅🔴 **Account deletion** in-app (required) — built.
- [x] ✅🔴 **Report / block / moderation** (required for UGC) — built.

### Mobile release build
- [ ] 👤🔴 **`eas init`** (links an Expo project id) then fill real values in `eas.json` production env (`EXPO_PUBLIC_API_BASE`, privacy URL, Sentry DSN).
- [ ] 👤🔴 **`eas build --profile production --platform android`** → signed `.aab` to upload.

---

## 🟠 High — do before real users

- [ ] 👤🟠 **Run `dotnet test`** once (this machine's Smart App Control blocks it; security behaviour was verified live instead).
- [x] ✅🟠 **Crash reporting** wired into the app (Sentry) — set `EXPO_PUBLIC_SENTRY_DSN` to switch it on.
- [ ] 👤🟠 **Create a Sentry project** and paste the DSN (mobile `eas.json` + API `SENTRY_DSN`).
- [ ] 👤🟠 **App Links verification** so the reset link opens in the app: replace `REPLACE_WITH_YOUR_DOMAIN` in `app.json` (2 places) and host `/.well-known/assetlinks.json` (Android) + `apple-app-site-association` (iOS). Until then the link safely falls back to the browser.
- [x] ✅🟠 **Backup script** (`backup.sh`) + restore steps (`DEPLOY.md`) — written. 👤 still schedule it via cron and copy backups off-server.
- [ ] 👤🟠 **Full QA on a real device** — register, upload a file, watch it scan→approve, comment, rate, fork, report, delete account.

---

## 🟡 Medium — soon after launch

- [ ] 🤖🟡 **Email confirmation on registration** — *recommended to defer until after launch.* Not a Play blocker. Moderation + rate limiting already cover the main abuse vectors, and it only adds real value once enforced — which adds signup friction and another deep-link flow. Better decided once SMTP is proven live and you can see real signup patterns. Say the word and it's a small change to add then.
- [x] ✅🟡 **Dependency audit** — done. API: no vulnerable NuGet packages. Mobile: `npm audit` findings are all Expo build tooling (not shipped in the app, not exploitable by users); `expo install --check` reports deps up to date. Re-check after each Expo SDK bump.
- [ ] 👤🟡 **Scaling prep** — only when you outgrow one server: move uploads to object storage (S3/Blob) and token-revocation/rate-limit state to Redis. Single instance is fine for launch.
- [ ] 🟡 web build token is in `localStorage` (XSS-readable). Accepted trade-off for the shared-codebase web target; the API's HttpOnly-cookie flow is still there if the browser build ever needs hardening.

---

## 🟢 Nice-to-have — later

- [ ] 🟢 Push notifications (FCM/APNs) — SignalR only delivers while the app is open.
- [ ] 🟢 Creating project *versions* on mobile (currently read-only there).
- [ ] 🟢 Accessibility pass.
- [ ] 🟢 A human security review / pen-test.

---

## Note on iOS / App Store

This checklist targets Google Play. If you also ship to the App Store: an Apple Developer
account is $99/year, review is stricter, and the same account-deletion / moderation / privacy
requirements apply. The app already builds for iOS.
