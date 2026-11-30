#!/usr/bin/env bash
# Nightly: pull Glim from GitHub (new prices, fixes) and rebuild if anything changed. Log: /var/log/glim-update.log
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Run as root."; exit 1; }
cat > /etc/cron.d/glim-update <<CRON
23 4 * * * root bash /opt/glim/deploy/vps/update.sh >> /var/log/glim-update.log 2>&1
CRON
echo "Auto-update enabled: every day at 04:23 server time. Log: /var/log/glim-update.log"
