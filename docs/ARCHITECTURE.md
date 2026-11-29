# Architecture

Glim has three parts that share one contract, [`API.md`](../API.md):

| Part | Folder | Runtime | Talks to |
|---|---|---|---|
| Site | `/` | Any static host or the Glim server | The server (`/api/*`) in live mode; nothing in demo mode |
| Server | `server/` | Node 22, Hono, SQLite | Model providers, Elysium RPC |
| Token | `contracts/` | Solidity 0.8.24, Foundry | Uniswap V2-style router and pair, USDC |

## 1. The site

Plain HTML, CSS and JavaScript with no build step. Every page loads the same shared scripts in this order:

```
config.js → data.js → scenes.js → site.js → media.js → page script
```

| File | Role |
|---|---|
| `config.js` | Mode (`api`), public links, contract address |
| `data.js` | The model catalog: real models from Anthropic and OpenRouter with list price, Glim price (list + 10%), route and upstream id. The server reads this same file, so prices have one source |
| `scenes.js` | The dot-matrix engine. Each scene draws ordinary canvas shapes into a low-resolution buffer; the engine upscales it and masks it with a square-dot pattern, adds a soft bloom, then draws voxel sprites on top. Scenes only animate while on screen |
| `site.js` | Shared runtime: nav and footer, wallet sign-in, the store, billing, API keys, the chat engine, IndexedDB, toasts and modals, and the live-mode adapter |
| `media.js` | In-browser generators for demo mode: a dot-matrix image from the prompt, a WebM recorded from a canvas, a WAV rendered with `OfflineAudioContext` |

### The store and the two modes

In **demo mode** `site.js` keeps everything in `localStorage` (`glim.v1`) and IndexedDB: wallet, balance, ledger, holds, keys, usage, chats and media. The chat engine calls a provider directly from the browser only if you added your own key in Settings; otherwise it streams a priced demo reply.

In **live mode** the same API is backed by the server. The store mirrors `/api/me`, keys, usage, ledger and holds, refreshing after each call and every 30 seconds. `engine.chat` streams through `POST /api/chat`. Provider keys never exist in the browser. Live data is stored under a separate key (`glim.live.v1`) so the two modes never mix.

### The token switch

`site.js` sets `html.token-live` only when `config.js` holds a real, non-zero contract address; otherwise `html.token-soon`. Elements marked `data-live` or `data-soon` show accordingly, so the whole site flips from "coming soon" to "live" by editing one value.

## 2. The server

```
server/src/
├── index.js        boot, env, background jobs
├── app.js          routes: /api/*, /v1/*, static files
├── auth.js         nonces, signature check, session cookies
├── billing.js      holds, charges, releases, ledger, usage (micro-USD, transactions)
├── chat.js         streaming bridge: provider events → OpenAI chunks + receipt
├── catalog.js      loads ../data.js in a sandbox
├── providers/      anthropic.js (official SDK), upstream.js (OpenAI-compatible), media.js
├── chain/          deposits.js (USDC watcher), holders.js ($GLIM index + sweeps)
├── ratelimit.js    per key and per IP
└── retention.js    90-day usage rollup, 7-day error logs
```

### Request path

1. Authenticate: session cookie for `/api/*`, `Authorization: Bearer glim_…` for `/v1/*`.
2. Resolve the model from the catalog; 404 if unknown, 503 if its provider is not configured.
3. Hold the worst case in one SQLite transaction; 402 if the spendable balance is too low.
4. Build a fresh upstream request containing only the model and the messages. No inbound header is copied.
5. Stream the provider's answer back as OpenAI `chat.completion.chunk` events.
6. Settle: charge the tokens actually used, release the rest, write a usage row (no content).
7. Send the receipt (`event: glim` on `/api/chat`, a `glim` field on `/v1`).

Claude models use the official Anthropic SDK with server-side refusal fallback on the models that support it. MCP connectors from Glim Chat are passed through Anthropic's MCP connector.

### Chain jobs

Both jobs start only when their settings are present.

- **Deposits.** Deposits run on their own network, set by the `DEPOSIT_*` settings: USDC on HyperEVM today, Elysium once its mainnet is live. Each wallet gets an index at first sign-in and a deposit address derived from `DEPOSIT_XPUB`. The watcher polls `USDC.Transfer` logs from the last processed block and credits after `DEPOSIT_CONFIRMATIONS`. Each `txHash:logIndex` is credited once.
- **Holder Credit** (starts when $GLIM launches). Every 5 minutes the server snapshots $GLIM balances from `Transfer` logs. At the top of each hour it values the USDC received by `HOLDER_CREDIT_WALLET` in that hour and pays it as credit to wallets whose average balance was worth at least `HOLDER_MIN_USD`, pro rata. Wallets that never signed in receive their share when they first do.

## 3. The token

`GlimToken.sol` is an ERC-20 with a fixed supply and a tax that applies only on transfers to or from registered pairs. The burn share is burned at swap time; the Holder Credit and development shares accrue in the contract until anyone calls `distribute(minUsdcOut)`, which sells them for USDC through the router and pays both wallets. Events `TaxCollected` and `Distributed` are what the server indexes. Details and the audit checklist: [`contracts/README.md`](../contracts/README.md).

## Design system

The look is **Receipt Paper**. Tokens live at the top of `styles.css`:

| Token | Value | Use |
|---|---|---|
| `--bg` | `#f1f1ec` | Thermal paper |
| `--surface` | `#fbfbf7` | Slips, cards |
| `--text` | `#161613` | Carbon ink |
| `--accent` | `#d23f27` | Stamp red |
| `--violet`, `--pink`, `--teal`, `--orange` | Deep inks | Chat, image, video, music |
| `--f-display` | Archivo Narrow | Headlines |
| `--f-body` | IBM Plex Sans | Text |
| `--f-mono` | IBM Plex Mono | Numbers, labels, receipts |

Canvas scenes are drawn as light-on-dark and printed as ink by a CSS `invert` + `hue-rotate` filter with `multiply` blending, so one engine serves both looks.
