# Glim gateway

The server behind Glim: wallet sign-in, API keys, prepaid billing (hold, then settle), an OpenAI-compatible API,
USDC deposits (on HyperEVM today, on Elysium once its mainnet is live) and the hourly Holder Credit sweep. It implements [`../API.md`](../API.md) and can
also serve the static site, so one process hosts everything.

## Run

```bash
cd server
npm ci
cp .env.example .env   # then set SESSION_SECRET and the providers you use
node --env-file=.env src/index.js
```

Open http://localhost:8787. Set `window.GLIM_CONFIG = { api: '/' }` in the site's `config.js` to switch the site from
demo mode to this server.

```bash
npm test
```

The tests use an in-memory database, real secp256k1 signatures, local mock upstreams, the real Anthropic SDK with a
captured transport, and a mocked RPC. They make no network calls and spend nothing.

## What runs where

| Piece | Code | Needs |
|---|---|---|
| Wallet sign-in | `src/auth.js` | `SESSION_SECRET` |
| Billing, keys, usage, ledger | `src/billing.js`, `src/app.js` | nothing (SQLite) |
| Claude models | `src/providers/anthropic.js` | `ANTHROPIC_API_KEY` (or OpenRouter as a fallback) |
| Every other chat model, and images | `src/providers/upstream.js` | `UPSTREAM_BASE_URL`, `UPSTREAM_API_KEY` (OpenRouter) |
| Video and music | not sold yet (`503 coming_soon`) | a media provider, later |
| USDC deposits | `src/chain/deposits.js` | `RPC_URL`, `USDC_ADDRESS`, `DEPOSIT_XPUB` |
| Holder Credit | `src/chain/holders.js` | `RPC_URL`, `USDC_ADDRESS`, `GLIM_TOKEN_ADDRESS`, `HOLDER_CREDIT_WALLET`, and `GLIM_PAIR_ADDRESS` or a fixed `GLIM_PRICE_SOURCE` |
| Retention | `src/retention.js` | nothing |

Anything not configured is off and reported as off by `GET /api/config`. Calls to a model whose provider is missing
return `503 provider_not_configured`; the server never invents output.

## Models and prices

The catalog and every price come from the site's `data.js`, evaluated in a sandbox at start-up, so the site and the
server always agree. Every model is real (from the OpenRouter models API; Claude at Anthropic's list prices) and Glim
charges the list price plus a 10% fee (`GLIM_FEE`), recording both on every usage row.

- `route: 'anthropic'` (Claude): the official Anthropic API when `ANTHROPIC_API_KEY` is set, otherwise OpenRouter with
  the model's `upstreamId` (`anthropic/claude-...`).
- `route: 'upstream'`: OpenRouter, addressed by `upstreamId`. `UPSTREAM_MODEL_PREFIX` only applies to models without one.
- `route: 'soon'` (video, music): listed but not sold; calls answer `503 coming_soon` and hold nothing.

Images use OpenRouter's image output (`chat/completions` with `modalities: ['image', 'text']`). A call holds enough for
a large image (6,000 image tokens plus prompt and text, +10%) and is charged the cost OpenRouter reports (`usage.cost`),
or token usage x the model's rates when no cost is reported, plus 10%.

To refresh prices, fetch `https://openrouter.ai/api/v1/models`, update `lin`/`lout` (and `img`) in `data.js`, and
recompute `pin`/`pout` as list x 1.10 rounded up to a millionth of a dollar.

Claude Fable 5.2, Fable 5.1, Opus 5.5, Opus 5 and Sonnet 5.5 are called with Anthropic's server-side refusal fallback
(`server-side-fallback-2026-07-01`, `fallbacks: "default"`): if the model declines, the same call is re-run on a
fallback model. A refusal that still stands is reported in the reply text. Remove it in
`src/providers/anthropic.js` (`FALLBACK_MODELS`) if you don't want it.

Chat calls hold the worst case (16,000 output tokens at the model's price), then charge actual usage and release the
rest. Holder Credit is spent before balance. A failed call releases its hold in full.

## Legacy media upstream shape (optional)

Used only when `MEDIA_BASE_URL` is set and no OpenRouter key is present. Video and music stay coming soon regardless.

- Images: `POST {MEDIA_BASE_URL}/images/generations` (OpenAI shape), `b64_json` or `url` per item.
- Video and music: `POST {base}/videos` or `{base}/music` with `{ model, prompt, seconds, aspect_ratio }` returns `{ id }`;
  `GET {base}/videos/{id}` returns `{ status: running|done|failed, progress, b64 | url, mime }`.

Point it at your provider, or at a small adapter in front of providers with other shapes. Finished files are kept in
memory for one hour and are never written to disk.

## Deposits and Holder Credit

- Each wallet gets its own deposit address derived from `DEPOSIT_XPUB` (`m/44'/60'/0'/0/{user id}`). Only the xpub is
  on the server; sweeping funds out of deposit addresses is done offline with the matching seed.
- The watcher polls USDC `Transfer` logs, credits after `DEPOSIT_CONFIRMATIONS`, and is idempotent per
  `txHash:logIndex`, so replays and restarts never double-credit.
- Every 5 minutes the server indexes $GLIM transfers and snapshots balances (the pair, the token, the holder wallet,
  burn addresses and `EXCLUDED_HOLDERS` never earn). At each new hour it pays the finished hour: the USDC that reached
  `HOLDER_CREDIT_WALLET` in that hour is split among wallets whose average holding was worth at least
  `HOLDER_MIN_USD`, in proportion to that average. Wallets that have never signed in keep their share as pending
  credit, paid on first sign-in.

## Security and privacy

- Sessions are HMAC-signed, httpOnly, SameSite=Lax cookies (Secure when `PUBLIC_ORIGIN` is https). Sign-in nonces are
  single-use and expire after 10 minutes.
- API keys are shown once and stored as SHA-256. Wallets are stored as SHA-256 of the lower-cased address.
- Upstream requests carry only the pooled provider key, the model and the messages. Client IP, user agent, cookies,
  wallet and Glim key are never forwarded (covered by tests). The Anthropic SDK sends its own `user-agent` and
  `x-stainless-*` headers, which describe this server, not the user.
- Prompts, replies and media are never written to disk or logs. Usage keeps model, tokens or units, cost, list price,
  via, key id and source; rows older than 90 days become daily totals. Error logs keep only route, status and code,
  for 7 days.
- Rate limits: 600 requests a minute per IP, 30 sign-in requests a minute per IP, 120 calls a minute per key or user.
  They are in memory, so run one process or put a shared limiter in front.
- Static serving refuses `server/`, `contracts/`, `node_modules/`, dotfiles and `.md`, `.db`, `.env`, `.toml`, `.yaml`
  files.
- Money is stored as integer micro-USD and every movement runs in one SQLite transaction.
