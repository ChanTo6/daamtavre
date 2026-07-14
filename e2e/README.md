# E2E tests

Run with `npm run e2e`. Playwright starts `ng serve` automatically (see `playwright.config.ts`), but
the dev proxy forwards `/api` to `https://localhost:7116`, so the .NET API
(`daamtavre-api`) must already be running locally for `auth.spec.ts` to pass.
`navigation.spec.ts` only exercises client-side routing and guards, so it works without
the API.
