#!/usr/bin/env bash
# Puts one commit from main on staging. GitHub's SSH key can run this script and nothing else.
# Takes the commit hash as its argument and a registry token on standard input.
set -euo pipefail

commit="${SSH_ORIGINAL_COMMAND:-${1:-}}"
if [[ ! "$commit" =~ ^[0-9a-f]{40}$ ]]; then
  echo 'Expected a full commit hash' >&2
  exit 2
fi

cd /srv/cinezone/staging
git fetch --quiet origin main
if ! git merge-base --is-ancestor "$commit" origin/main; then
  echo 'That commit is not on main' >&2
  exit 2
fi
git checkout --quiet --detach "$commit"

# The token only lives in this folder, which is removed at the end.
DOCKER_CONFIG="$(mktemp -d)"
export DOCKER_CONFIG
trap 'rm -rf "$DOCKER_CONFIG"' EXIT
docker login ghcr.io --username github --password-stdin >/dev/null 2>&1

export IMAGE_TAG="$commit"
docker compose --project-name cinezone-staging --env-file /srv/cinezone/staging.env \
  --file infra/docker-compose.yml --file infra/docker-compose.server.yml \
  up --detach --quiet-pull --remove-orphans --wait --wait-timeout 300

docker image prune --all --force --filter 'until=168h' >/dev/null
echo "Staging runs $commit"
