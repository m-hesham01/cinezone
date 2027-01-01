# syntax=docker/dockerfile:1
# One Dockerfile for every service: docker build -f infra/Dockerfile --build-arg SERVICE=gateway .

# Shared by every service, and only rebuilt when a package.json, the lockfile or the workspace
# settings change. The filters leave out the mobile app and its dependencies.
FROM node:22-alpine AS dependencies
WORKDIR /repo
COPY --parents package.json pnpm-lock.yaml pnpm-workspace.yaml patches packages/*/package.json services/*/package.json ./
RUN npm install -g "$(node -p "require('./package.json').packageManager")" \
  && pnpm install --frozen-lockfile --ignore-scripts --filter cinezone --filter "./packages/*" --filter "./services/*"

FROM dependencies AS build
ARG SERVICE
COPY tsconfig.base.json ./
COPY packages ./packages
COPY services ./services
RUN pnpm --filter "@cinezone/$SERVICE..." run build \
  && pnpm --filter "@cinezone/$SERVICE" deploy --legacy --prod --prefer-offline --ignore-scripts /app

FROM node:22-alpine
ENV NODE_ENV=production
# CI passes the date, so a cached image still gets each day's security updates.
ARG UPDATES_FROM
# Take security fixes the base image does not have yet, and remove npm, which is only needed to build.
RUN apk upgrade --no-cache \
  && rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /opt/yarn*
WORKDIR /app
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
USER node
CMD ["node", "dist/main.js"]
