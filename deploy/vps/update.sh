#!/usr/bin/env bash
# Pull the latest Glim from GitHub and rebuild only when something changed.
# Settings in server/.env and the database are kept. Use --force to rebuild anyway.
set -euo pipefail
cd /opt/glim
before=$(git rev-parse HEAD)
git pull -q --ff-only
after=$(git rev-parse HEAD)
cd deploy/vps
if [ "$before" = "$after" ] && [ "${1:-}" != "--force" ]; then
  echo "$(date -u +%FT%TZ) already up to date ($after)"; exit 0
fi
echo "$(date -u +%FT%TZ) updating ${before:0:7} -> ${after:0:7}"
GLIM_DOMAIN="${GLIM_DOMAIN:-glim.run}" docker compose up -d --build
docker image prune -f >/dev/null
docker compose ps
