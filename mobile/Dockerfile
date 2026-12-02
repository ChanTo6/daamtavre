# Builds the static web export of the app. Mobile builds go through EAS (see eas.json), not
# this file — this is only for the browser build that the compose stack in ../back serves
# (see ../back/DEPLOY.md and ../back/Caddyfile).
FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# Expo inlines EXPO_PUBLIC_* values into the bundle at build time, so they must be build args
# (baked into the JS), not runtime environment variables.
ARG EXPO_PUBLIC_API_BASE
ARG EXPO_PUBLIC_PRIVACY_POLICY_URL
ARG EXPO_PUBLIC_SENTRY_DSN
ENV EXPO_PUBLIC_API_BASE=$EXPO_PUBLIC_API_BASE \
    EXPO_PUBLIC_PRIVACY_POLICY_URL=$EXPO_PUBLIC_PRIVACY_POLICY_URL \
    EXPO_PUBLIC_SENTRY_DSN=$EXPO_PUBLIC_SENTRY_DSN \
    CI=1

RUN npx expo export --platform web

# This stage never runs as a long-lived server: the caller (the compose stack in ../back,
# service `web-build`) just copies /web-dist out to a shared volume, so one edge Caddy
# container ends up serving the static files behind the same ports as the API.
FROM alpine:3.24
COPY --from=build /app/dist /web-dist
CMD ["sh", "-c", "cp -a /web-dist/. /out/ && echo 'web build copied to /out'"]
