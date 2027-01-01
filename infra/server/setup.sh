#!/usr/bin/env bash
# Prepares a fresh Ubuntu 24.04 server. Safe to run again. From the repo root:
#
#   ssh ubuntu@SERVER sudo bash -s -- SITE_HOST "'DEPLOY_PUBLIC_KEY'" < infra/server/setup.sh
#
# Ports 80 and 443 also have to be opened in Oracle's security list. Docker opens them on the server.
set -euo pipefail

site_host="$1"
deploy_public_key="$2"

export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
# The script itself arrives on standard input, so nothing here may read from it.
apt-get install -qq -y docker.io docker-compose-v2 git unattended-upgrades </dev/null >/dev/null

# Without a limit, container logs would slowly fill the disk.
cat > /etc/docker/daemon.json <<'JSON'
{ "log-driver": "json-file", "log-opts": { "max-size": "10m", "max-file": "3" } }
JSON
systemctl enable docker
systemctl restart docker

id deploy >/dev/null 2>&1 || useradd --create-home --shell /bin/bash deploy
usermod --append --groups docker deploy

install -d -o deploy -g deploy /srv/cinezone
if [[ ! -d /srv/cinezone/staging/.git ]]; then
  sudo -u deploy git clone --quiet https://github.com/m-hesham01/cinezone.git /srv/cinezone/staging
fi

# It also holds the database addresses, added by hand, so only the site's line is ever replaced.
# Those include passwords: only root and the deploy script may read them.
env_file=/srv/cinezone/staging.env
touch "$env_file"
chown root:deploy "$env_file"
chmod 640 "$env_file"
sed -i '/^SITE_HOST=/d' "$env_file"
sed -i -e '$a\' "$env_file"  # Ends the last line, if it isn't yet.
echo "SITE_HOST=$site_host" >> "$env_file"
# Signs access tokens. Made once, here, and never shown or copied anywhere else.
if ! grep -q '^ACCESS_TOKEN_KEY=' "$env_file"; then
  echo "ACCESS_TOKEN_KEY=$(openssl genpkey -algorithm ed25519 -outform DER | base64 -w0)" >> "$env_file"
fi

sudo -u deploy git -C /srv/cinezone/staging fetch --quiet origin main
sudo -u deploy git -C /srv/cinezone/staging show origin/main:infra/server/deploy.sh > /usr/local/bin/cinezone-deploy
chmod 755 /usr/local/bin/cinezone-deploy

# This key can only run the deploy script: no shell, no port forwarding.
install -d -m 700 -o deploy -g deploy /home/deploy/.ssh
echo "restrict,command=\"/usr/local/bin/cinezone-deploy\" $deploy_public_key" > /home/deploy/.ssh/authorized_keys
chown deploy:deploy /home/deploy/.ssh/authorized_keys
chmod 600 /home/deploy/.ssh/authorized_keys

echo "Ready: $(docker --version)"
