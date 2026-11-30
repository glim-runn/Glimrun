#!/usr/bin/env bash
# Replace DEPOSIT_XPUB in /opt/glim/server/.env with a checked value, then restart Glim.
#   bash /opt/glim/deploy/vps/set-xpub.sh
# Paste the xpub6... printed by `node scripts/new-deposit-wallet.js`. Spaces and line breaks from a phone paste are removed.
# The xpub is a PUBLIC key: it cannot move funds. Never paste the seed phrase or an xprv here.
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Run as root."; exit 1; }
ENV=/opt/glim/server/.env
cd "$(dirname "$0")"
[ -f "$ENV" ] || { echo "No $ENV found. Run install.sh first."; exit 1; }

read -rp "Paste DEPOSIT_XPUB (xpub6...), then press Enter: " RAW
X="$(printf '%s' "$RAW" | tr -d "[:space:]\"'\`")"
case "$X" in
  xprv*|*prv*) echo "That is a PRIVATE key. Do not put it on the server. Nothing changed."; exit 1;;
  xpub*) ;;
  *) echo "An xpub starts with 'xpub'. Nothing changed."; exit 1;;
esac
[ "${#X}" = 111 ] || { echo "An xpub is 111 characters; this one has ${#X}. Nothing changed."; exit 1; }

# Check the checksum and show the first user deposit address, using the code the server itself runs.
FIRST="$(docker compose exec -T -e X="$X" glim node --input-type=module -e "
  import { deriveDepositAddress } from '/app/server/src/auth.js';
  console.log(deriveDepositAddress(process.env.X, 1));
" 2>/dev/null)" || { echo "That xpub does not pass its checksum (a character is wrong or missing). Nothing changed."; exit 1; }

cp "$ENV" "$ENV.bak-$(date +%Y%m%d%H%M%S)"
if grep -q '^DEPOSIT_XPUB=' "$ENV"; then
  awk -v x="$X" 'BEGIN{FS=OFS="="} /^DEPOSIT_XPUB=/{print "DEPOSIT_XPUB=" x; next} {print}' "$ENV" > "$ENV.tmp"
else
  { cat "$ENV"; echo "DEPOSIT_XPUB=$X"; } > "$ENV.tmp"
fi
chmod 600 "$ENV.tmp" && mv "$ENV.tmp" "$ENV"

docker compose up -d --force-recreate glim >/dev/null
echo
echo "DEPOSIT_XPUB saved and Glim restarted."
echo "First user deposit address (index 1): $FIRST"
echo "It must match 'First user deposit address, index 1' printed by new-deposit-wallet.js."
