#!/usr/bin/env bash
# Make an encrypted copy of the Glim database you can download and keep off this server.
#   bash /opt/glim/deploy/vps/backup-now.sh
# Then download /root/glim-backup-<date>.db.enc with Termius SFTP (or scp) and store it somewhere safe.
# Restore: openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -in FILE.db.enc -out glim.db
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Run as root."; exit 1; }
cd /opt/glim/deploy/vps
docker compose exec -T glim node -e "require('/app/server/node_modules/better-sqlite3')('/data/glim.db').backup('/data/backup.db').then(()=>process.exit(0))"
TMP=$(mktemp); docker compose cp glim:/data/backup.db "$TMP" >/dev/null
OUT=/root/glim-backup-$(date -u +%F-%H%M).db.enc
echo "Choose a password for this backup (you need it to restore; it is not stored anywhere):"
openssl enc -aes-256-cbc -pbkdf2 -iter 600000 -salt -in "$TMP" -out "$OUT"
shred -u "$TMP" 2>/dev/null || rm -f "$TMP"
chmod 600 "$OUT"
echo "Encrypted backup: $OUT ($(du -h "$OUT" | cut -f1)). Download it with Termius SFTP and keep it off this server."
