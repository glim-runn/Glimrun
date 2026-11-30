#!/usr/bin/env bash
# Pull the latest Glim from GitHub and rebuild. Settings in server/.env and the database are kept.
set -euo pipefail
cd /opt/glim && git pull -q --ff-only
cd deploy/vps && GLIM_DOMAIN="${GLIM_DOMAIN:-glim.run}" docker compose up -d --build
docker compose ps
