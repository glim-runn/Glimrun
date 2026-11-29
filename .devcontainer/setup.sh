#!/usr/bin/env bash
# Runs once when the Codespace is created: installs the server and contract dependencies and Foundry.
set -euo pipefail
echo "==> Server dependencies"
(cd server && npm ci)
echo "==> Contract dependencies"
(cd contracts && npm ci)
echo "==> Foundry (forge, anvil)"
curl -sSL https://foundry.paradigm.xyz | bash
"$HOME/.foundry/bin/foundryup"
[ -f server/.env ] || cp server/.env.example server/.env
cat <<'MSG'

Glim is ready.
  Site, demo mode:   python3 -m http.server 8765
  Server tests:      cd server && npm test
  Contract tests:    cd contracts && forge test
  Live mode:         set SESSION_SECRET and keys in server/.env, set api: '/' in config.js,
                     then: cd server && npm start   (port 8787)
MSG
