#!/usr/bin/env bash
# Run in Codespace after `node scripts/new-deposit-wallet.js --out xpub.txt`.
# Sends ONLY the xpub to the server without copy-paste: encrypts it with a password you choose and pushes it to the
# branch xpub-handoff. On the server run: bash /opt/glim/deploy/vps/set-xpub.sh --fetch   (same password)
# Afterwards remove the branch:      bash deploy/xpub-send.sh --done
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
if [ "${1:-}" = "--done" ]; then git push -q origin --delete xpub-handoff && echo "Removed the xpub-handoff branch."; exit 0; fi
F=server/xpub.txt
[ -f "$F" ] || { echo "No $F. Run first: cd server && node scripts/new-deposit-wallet.js --out xpub.txt"; exit 1; }
X="$(tr -d '[:space:]' < "$F")"
case "$X" in xpub*) ;; *) echo "$F does not hold an xpub."; exit 1;; esac
(cd server && X="$X" node --input-type=module -e "import { deriveDepositAddress } from './src/auth.js'; console.log('First user deposit address (index 1): ' + deriveDepositAddress(process.env.X, 1));")
echo "Choose a handoff password (you type it again on the server; it only protects this transfer):"
ENC="$(printf '%s' "$X" | openssl enc -aes-256-cbc -pbkdf2 -iter 600000 -salt -a)"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
git -C "$TMP" init -q && printf '%s\n' "$ENC" > "$TMP/xpub.enc"
git -C "$TMP" add xpub.enc && git -C "$TMP" -c user.name=glim -c user.email=glim@localhost commit -qm "xpub handoff (encrypted)"
git -C "$TMP" push -q -f "$(git remote get-url origin)" HEAD:refs/heads/xpub-handoff
echo
echo "Sent. Now on the server run:  bash /opt/glim/deploy/vps/set-xpub.sh --fetch"
echo "When it says 'saved', come back here and run:  bash deploy/xpub-send.sh --done"
