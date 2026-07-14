FROM node:24-slim AS build
WORKDIR /src

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM node:24-slim AS runtime
WORKDIR /app

COPY --from=build --chown=node:node /src/dist/daamtavre ./dist/daamtavre

ENV NODE_ENV=production
ENV PORT=4000
EXPOSE 4000

USER node

CMD ["node", "dist/daamtavre/server/server.mjs"]
