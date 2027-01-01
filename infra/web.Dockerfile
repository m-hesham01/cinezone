# syntax=docker/dockerfile:1
# The web build of the app, with Caddy in front of it and the API.
FROM golang:1.27-alpine AS caddy
WORKDIR /src
COPY infra/caddy/go.mod infra/caddy/go.sum ./
RUN go mod download
COPY infra/caddy/main.go ./
RUN CGO_ENABLED=0 go build -trimpath -ldflags='-s -w' -o /caddy .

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
LABEL org.opencontainers.image.source=https://github.com/m-hesham01/cinezone
# CI passes the date, so a cached image still gets each day's security updates.
ARG UPDATES_FROM
RUN apk upgrade --no-cache
# --link: when a step above changes, reuse these layers instead of fetching the whole build stage.
COPY --link --from=caddy /caddy /usr/bin/caddy
COPY infra/Caddyfile /etc/caddy/Caddyfile
COPY --link --from=build /repo/apps/mobile/dist /srv
