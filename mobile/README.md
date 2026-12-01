# daamtavre-mobile

Expo (React Native) client for daamtavre — one codebase running on **Android, iOS and web**,
talking to `daamtavre-api`. This is the primary client for all three platforms; the older
`daamtavre-front` (Angular) is kept only as an archived reference for the browser
HttpOnly-cookie auth flow and is no longer maintained.

## Configuration

| Variable | Required | Notes |
|---|---|---|
| `EXPO_PUBLIC_API_BASE` | Release builds | Origin of the API, no trailing slash and no `/api` suffix (e.g. `https://api.daamtavre.ge`). Inlined into the bundle at build time, so it must be reachable **from the device**. |

In **development you don't set this at all**: the app derives the API host from Expo's own
Metro host (`src/api/config.ts`) and swaps in the API port, so it follows your Wi-Fi IP
automatically instead of going stale when the network changes. A release build with no
value set throws at startup rather than failing later with an opaque network error.

**Testing on a physical phone:** run `./start-phone.ps1` — it detects the active Wi-Fi IP,
forces Metro's QR host to it, and (through the above) the app's API base follows. Start the
API with `dotnet run --launch-profile lan` so it listens beyond loopback, and make sure
port 5031 is allowed through the firewall.

## Running

```bash
npm install
npm run android   # Android emulator or connected device
npm run ios       # iOS simulator (macOS only)
npm run web       # browser at http://localhost:8081
```

The API must be running alongside it. `http://localhost:8081` is already in the API's
development CORS allow-list (`appsettings.Development.json`); add the real origin to
`Cors:AllowedOrigins` before deploying the web build anywhere else.

### Expo Go: QR scan fails but typing `exp://<ip>:8081` works

That means Metro put the wrong IP in the QR code. It happens when the dev machine has more
than one network interface — a VirtualBox/Hyper-V/VPN adapter (e.g. `192.168.56.1`) often
gets picked ahead of the real Wi-Fi address the phone can actually reach. Force the Wi-Fi IP:

```bash
# PowerShell — replace with your Wi-Fi IPv4 from `ipconfig`
$env:REACT_NATIVE_PACKAGER_HOSTNAME="10.56.62.192"; npx expo start
```

Now the QR encodes that address and scanning works. Alternatives: disable the unused virtual
network adapter, or run `npx expo start --tunnel` (routes through ngrok, slower, but works
across networks and needs no IP).

### A ready-made dev login

When the API runs in Development it seeds an account so you don't have to register after every
database reset: **`test@test.com` / `test`**. (The login form needs an email-shaped address,
so it's `test@test.com`, not bare `test`.) This only exists in Development — the password is
below the minimum the app enforces for real accounts.

```bash
npm run typecheck    # tsc --noEmit
npm run build:web    # static web export into dist/
```

## How auth works here

Native apps have no cookie jar, so this client sends `X-Client-Type: native` on every
request and the API returns the JWT in the response body instead of an HttpOnly cookie.
The token is stored in the device Keychain/Keystore via `expo-secure-store` (localStorage
on web) and sent as `Authorization: Bearer …`.

Because a bearer token can't be attached to a cross-site request automatically, CSRF does
not apply, and the API skips its antiforgery check for bearer-authenticated requests. The
API's HttpOnly-cookie + `X-XSRF-TOKEN` flow still exists for a browser client that wants it
(the archived Angular app used it), but this app — including its web build — uses bearer
tokens on every platform.

Sessions use a short-lived access token refreshed by a rotating refresh token, so the user
stays signed in across the 60-minute (`Jwt:ExpiryMinutes`) access-token lifetime without
re-entering a password; see `src/api/client.ts` and the API's `RefreshTokenService`.

## Realtime

`RealtimeProvider` connects to the API's SignalR `upload-status` hub whenever there is a
session, and pushes virus-scan results into the project detail and uploads screens. The
browser WebSocket API can't set headers, so SignalR passes the token as an `access_token`
query parameter, which the API accepts only under `/hubs`.

If the connection drops, the uploads screen says so and falls back to pull-to-refresh.

## Structure

```
src/
  api/          types (mirroring the API's DTOs/enums), fetch client, endpoint wrappers
  auth/         token storage (Keychain/Keystore/localStorage) + AuthProvider
  realtime/     SignalR hub connection and event subscription
  hooks/        useAsync, usePagedList, useDebounced
  components/   UI kit, project card/list, comment thread, asset uploader, toasts
  theme/        design tokens (the same palette the archived Angular app used)
  app/          expo-router routes
    (tabs)/     discover · community · projects · uploads · profile
    search      global search (all projects + open projects)
    collaboration  your projects and the requests on them
    project/    [id] detail · create · [id]/edit · [id]/fork · [id]/requests
    profile/    [userId] · edit
```

## Relationship to the Angular app

Feature parity is deliberate: everything `daamtavre-front` does, this does. Navigation is
the one place they differ — the web nav has nine links and a persistent search box, which
doesn't fit a phone. So search and collaboration are pushed behind header actions in the
tab bar, and the web app's separate `/dashboard` and `/projects` screens are merged into
one Projects tab where the "only mine" toggle brings the dashboard counters with it.

Light/dark theming uses the same palette as the web app and the same default (dark); the
toggle lives on the Profile screen rather than in the nav.

## Before submitting to Play

The code side of the store requirements is done — account deletion, reporting, blocking,
password reset and the in-app privacy policy link all exist. What's left is configuration
and paperwork:

1. **Set the production config** in `eas.json`: replace `REPLACE_WITH_PRODUCTION_API_ORIGIN`
   and `REPLACE_WITH_PRIVACY_POLICY_URL`, and publish an actual privacy policy covering the
   email address, display name and uploaded files the app collects.
2. **Name a moderator** on the API: `Admin__Emails__0` must be an address that has already
   registered, otherwise reports pile up with nobody able to review them — Play requires
   reports to be acted on, not just collected.
3. **Configure SMTP** on the API (`Smtp__Host` and friends). Production refuses to start
   without it, since password reset would otherwise promise an email it never sends.
4. **Set `PasswordReset__UrlTemplate`** on the API to an **https** URL on your domain, e.g.
   `https://daamtavre.ge/reset-password?token={token}&email={email}` — that's the route the
   web build serves. The API rejects anything that isn't https — a custom scheme could be
   claimed by a malicious app and used to harvest reset tokens.
5. **Set up App Links / Universal Links** so that reset URL opens in the app rather than the
   browser. Replace `REPLACE_WITH_YOUR_DOMAIN` in `app.json` (two places), then host the
   verification files on that domain:
   - Android: `https://<domain>/.well-known/assetlinks.json` with the app's SHA-256 signing
     cert fingerprint (get it from `eas credentials`).
   - iOS: `https://<domain>/.well-known/apple-app-site-association` with the app's Team ID
     and bundle id.
   Until these are in place the link still works — it just opens the web app's reset page
   instead of the mobile screen, which is a safe fallback.
6. **`eas init`** to attach a project id, then `eas build --profile production --platform android`.
7. **Fill in the Data safety form**: email address, display name, and user-uploaded audio
   and documents.

## Still missing

- **Push notifications** — SignalR only delivers while the app is open; background delivery
  needs FCM/APNs.
- **Crash reporting** — the API and web app use Sentry; this one has none, so production
  crashes are invisible.
- **Creating project versions** is web-only; the app lists them read-only.
- **Uploads live on the API's local disk**, which keeps the API single-instance. Moving to
  S3/Blob storage is the prerequisite for scaling out.

The launcher icon, adaptive icon, splash and in-app nav icons are all branded (see
`assets/images/` and the `Brand` component) — the placeholder art the template shipped with
has been replaced.
