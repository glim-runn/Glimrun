#!/usr/bin/env bash
# One-time Glim install on a fresh Ubuntu or Debian VPS. Run as root:
#   curl -fsSL https://raw.githubusercontent.com/glim-runn/Glimrun/main/deploy/vps/install.sh -o install.sh && bash install.sh
# It installs Docker, downloads Glim to /opt/glim, asks for your keys (typed input is hidden),
# starts Glim behind Caddy (automatic HTTPS) and sets up a daily database backup.
set -euo pipefail
DOMAIN="${GLIM_DOMAIN:-glim.run}"
DIR=/opt/glim
[ "$(id -u)" = 0 ] || { echo "Run this as root (sudo -i first)."; exit 1; }

echo "==> 1/6 System packages"
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq && apt-get install -y -qq git curl openssl ufw >/dev/null

# Small servers (1 GB RAM) get a 2 GB swap file so building and running Glim never runs out of memory.
if [ "$(awk '/MemTotal/ {print $2}' /proc/meminfo)" -lt 1900000 ] && ! swapon --show | grep -q .; then
  echo "    Adding a 2 GB swap file (this server has less than 2 GB RAM)"
  fallocate -l 2G /swapfile 2>/dev/null || dd if=/dev/zero of=/swapfile bs=1M count=2048 status=none
  chmod 600 /swapfile && mkswap /swapfile >/dev/null && swapon /swapfile
  grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

echo "==> 2/6 Docker"
if ! command -v docker >/dev/null; then curl -fsSL https://get.docker.com | sh >/dev/null; fi
systemctl enable --now docker >/dev/null

echo "==> 3/6 Glim source"
if [ -d "$DIR/.git" ]; then git -C "$DIR" pull -q --ff-only; else git clone -q https://github.com/glim-runn/Glimrun "$DIR"; fi

echo "==> 4/6 Settings"
ENV="$DIR/server/.env"
if [ -f "$ENV" ]; then
  echo "    $ENV already exists; keeping it. Edit it with: nano $ENV"
else
  read -rsp "    OpenRouter API key (sk-or-...): " OR_KEY; echo
  read -rp  "    DEPOSIT_XPUB (xpub6...): " XPUB
  read -rsp "    Anthropic API key (optional, press Enter to skip): " AN_KEY; echo
  [ -n "$OR_KEY" ] || { echo "An OpenRouter key is required."; exit 1; }
  XPUB="$(printf '%s' "$XPUB" | tr -d "[:space:]\"'\`")"
  case "$XPUB" in xpub*) ;; *) echo "DEPOSIT_XPUB must start with xpub."; exit 1;; esac
  [ "${#XPUB}" = 111 ] || { echo "DEPOSIT_XPUB must be 111 characters (this one has ${#XPUB}). Copy only the xpub6... line."; exit 1; }
  umask 077
  cat > "$ENV" <<CONF
PORT=8787
SESSION_SECRET=$(openssl rand -hex 32)
PUBLIC_ORIGIN=https://$DOMAIN
TRUST_PROXY=1
ANTHROPIC_API_KEY=$AN_KEY
UPSTREAM_BASE_URL=https://openrouter.ai/api/v1
UPSTREAM_API_KEY=$OR_KEY
DEPOSIT_XPUB=$XPUB
DEPOSIT_CHAIN_ID=999
DEPOSIT_CHAIN_NAME=HyperEVM
DEPOSIT_NATIVE_SYMBOL=HYPE
DEPOSIT_RPC_URL=https://rpc.hyperliquid.xyz/evm
DEPOSIT_USDC_ADDRESS=0xb88339CB7199b77E23DB6E890353E22632Ba630f
DEPOSIT_EXPLORER=https://hyperscan.com
CONF
  chmod 600 "$ENV"
  unset OR_KEY AN_KEY
  echo "    Saved $ENV (readable by root only)."
fi

echo "==> 5/6 Firewall and start"
ufw allow 22/tcp >/dev/null; ufw allow 80/tcp >/dev/null; ufw allow 443/tcp >/dev/null; ufw --force enable >/dev/null
cd "$DIR/deploy/vps"
GLIM_DOMAIN="$DOMAIN" docker compose up -d --build

echo "==> 6/6 Daily backup (03:17, keeps 14 days, in /opt/glim-backups)"
mkdir -p /opt/glim-backups
cat > /etc/cron.d/glim-backup <<CRON
17 3 * * * root cd $DIR/deploy/vps && docker compose exec -T glim node -e "require('/app/server/node_modules/better-sqlite3')('/data/glim.db').backup('/data/backup.db').then(()=>process.exit(0))" && docker compose cp glim:/data/backup.db /opt/glim-backups/glim-\$(date +\%F).db && find /opt/glim-backups -name 'glim-*.db' -mtime +14 -delete
CRON

IP=$(curl -fsS https://api.ipify.org || hostname -I | awk '{print $1}')
cat <<DONE

Glim is running.
  Server IP:   $IP
  Health:      curl -s http://127.0.0.1/api/config   (works once DNS points here)
  Logs:        cd $DIR/deploy/vps && docker compose logs -f glim
  Update:      bash $DIR/deploy/vps/update.sh

Next: in Spaceship, point $DOMAIN at this server:
  A     @     $IP
  CNAME www   $DOMAIN
and remove the GitHub Pages A records. HTTPS starts by itself a few minutes after DNS updates.
DONE
