# syntax=docker/dockerfile:1
# The web build of the app, with Caddy in front of it and the API.
FROM node:22-alpine AS build
WORKDIR /repo
COPY --parents package.json pnpm-lock.yaml pnpm-workspace.yaml patches packages/*/package.json apps/*/package.json ./
RUN npm install -g "$(node -p "require('./package.json').packageManager")" \
  && pnpm install --frozen-lockfile --ignore-scripts --filter cinezone --filter @cinezone/mobile...
COPY tsconfig.base.json ./
COPY packages ./packages
COPY apps ./apps
# Empty means the same address the page came from.
ENV EXPO_PUBLIC_API_URL=
RUN pnpm --filter @cinezone/mobile run build && rm apps/mobile/dist/metadata.json

FROM caddy:2.11-alpine
RUN apk upgrade --no-cache
COPY infra/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /repo/apps/mobile/dist /srv
