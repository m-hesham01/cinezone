# One Dockerfile for every service: docker build -f infra/Dockerfile --build-arg SERVICE=gateway .

# Shared by every service, and only rebuilt when the lockfile or workspace settings change.
FROM node:22-alpine AS dependencies
WORKDIR /repo
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN npm install -g "$(node -p "require('./package.json').packageManager")" && pnpm fetch

FROM dependencies AS build
ARG SERVICE
COPY tsconfig.base.json ./
COPY services ./services
RUN pnpm install --frozen-lockfile --offline --ignore-scripts \
  && pnpm --filter "@cinezone/$SERVICE" run build \
  && pnpm --filter "@cinezone/$SERVICE" deploy --legacy --prod --prefer-offline --ignore-scripts /app

FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
USER node
CMD ["node", "dist/main.js"]
