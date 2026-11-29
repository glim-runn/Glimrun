# Glim backend contract

The shared contract between the static site (`/`), the gateway server (`server/`) and the token contracts (`contracts/`).
Every part is built against this file. Amounts are USD (USDC) as JSON numbers with up to 6 decimals unless noted.

## Runtime

- Entry: `server/src/index.js` (Node 22+, ESM). `cd server && npm install && npm start`.
- Env (see `server/.env.example`): `PORT` (default 8787), `STATIC_DIR` (default `..`, the site root, served at `/`),
  `DATABASE_PATH` (default `./data/glim.db`, SQLite), `SESSION_SECRET`, `PUBLIC_ORIGIN`,
  `ANTHROPIC_API_KEY` (Claude models), `UPSTREAM_BASE_URL` + `UPSTREAM_API_KEY` (OpenRouter: every non-Claude model, image models, and Claude when there is no Anthropic key; `UPSTREAM_MODEL_PREFIX` is a legacy fallback for models without an `upstreamId`),
  `MEDIA_BASE_URL` + `MEDIA_API_KEY` (optional legacy media upstream; video and music are listed as coming soon and are not sold),
  `CHAIN_ID` (default 99901), `RPC_URL`, `USDC_ADDRESS`, `USDC_DECIMALS` (default 6), `DEPOSIT_XPUB` (BIP32 account xpub for per-user deposit addresses), `DEPOSIT_CONFIRMATIONS` (default 12),
  `GLIM_TOKEN_ADDRESS`, `GLIM_PAIR_ADDRESS`, `HOLDER_CREDIT_WALLET`, `GLIM_PRICE_SOURCE` (`pair` or a fixed number), `HOLDER_MIN_USD` (default 20).
- Anything not configured is reported as disabled by `GET /api/config`; the server never fakes a feature.
- The site picks its mode from `config.js`: `window.GLIM_CONFIG = { api: '' }` is demo mode (browser only, as today);
  `{ api: '/' }` (same origin) or a full URL is live mode.

## Privacy rules (enforced by the server)

- Upstream requests carry only the pooled provider key, the model and the messages. No client IP, user agent, wallet or Glim key is forwarded.
- Prompts and outputs are never written to disk or logs. Usage rows hold model, tokens/units, cost, list, via, key id, source, time.
- Usage rows older than 90 days are rolled into daily totals; error logs (content-free) are kept 7 days.
- Wallet addresses are stored as `sha256(lowercase address)`; the plain address lives only in the signed session cookie.

## Session API (`/api/*`, cookie `glim_session`, httpOnly, SameSite=Lax)

| Method | Path | Body / query | Returns |
|---|---|---|---|
| GET | /api/config | | `{ mode: 'live', chainId, usdc, glimToken, deposits: bool, holderCredit: bool, providers: { anthropic, upstream, media }, models: [...ids] }` |
| POST | /api/auth/nonce | `{ address }` | `{ nonce, message }` (message is what the wallet signs; nonce single-use, 10 min) |
| POST | /api/auth/verify | `{ address, signature }` | sets cookie; `{ address, depositAddress }` |
| POST | /api/auth/logout | | `{ ok: true }` |
| GET | /api/me | | `{ address, depositAddress, balance, credit, holdings, glimTokens, lastSweep }` |
| GET | /api/keys | | `[ { id, name, prefix, last4, created, lastUsed, revoked, spend } ]` |
| POST | /api/keys | `{ name }` | `{ secret, key }` (secret shown once; stored as sha256) |
| DELETE | /api/keys/:id | | `{ ok: true }` |
| GET | /api/usage | `?since=ms&kind=&model=&via=` | `[ { t, model, kind, in, out, units, cost, list, via, keyId, source } ]` |
| GET | /api/ledger | `?since=ms&type=` | `[ { id, t, type: deposit|hold|charge|release|credit, amount, list, note, hold } ]` |
| GET | /api/holds | | `[ { id, t, amount, model, via } ]` |
| POST | /api/chat | `{ model, messages, system?, connectors? }` | SSE: OpenAI `chat.completion.chunk` events, then `event: glim` `data: { cost, list, held, usage: { in, out }, source, servedBy }`, then `data: [DONE]` |
| POST | /api/media | `{ kind: image|video|music, model, prompt, options }` | `{ id, status: queued|running|done|failed, held }` |
| GET | /api/media/:id | | `{ id, status, progress, url?, mime?, cost?, error? }` |
| GET | /api/status | | `{ components: [ { name, status: ok|degraded|down, latencyMs } ], checkedAt }` |
| GET | /api/stats | | `{ requests24h, sweepsPaid, holders, feePercent, avgBelowList }` (real counts from the database; `avgBelowList` is now the negative fee, kept for old clients) |

`model` is the GlimData model id (e.g. `claude-sonnet-5.5`), its name, its Anthropic id or its OpenRouter id; the server loads the catalog from `../data.js`.

## Catalog and pricing

- Real models only, from the OpenRouter models API and Anthropic's list prices (`LIST_CHECKED` in `data.js`).
- Each model has `lin`/`lout` (the maker's list price, USD per 1M tokens; per image for image models), `pin`/`pout`
  (Glim's price: list x (1 + `GLIM_FEE`), `GLIM_FEE = 0.10`, rounded up to a millionth of a dollar), `route`
  (`anthropic` | `upstream` | `soon`), `upstreamId` (OpenRouter id), `anthropicId` (Claude only) and `available`.
- Routing: `anthropic` models use the official Anthropic API when `ANTHROPIC_API_KEY` is set, otherwise OpenRouter with
  `upstreamId`; `upstream` models use OpenRouter; `soon` models (video, music) answer `503 coming_soon` and hold nothing.
- Images go through OpenRouter (`chat/completions` with `modalities: ['image', 'text']`). The hold covers 6,000 image
  tokens plus prompt and text at the model's token rates, +10%; the charge is the provider's reported `usage.cost`
  (or token usage x rates when no cost is reported) + 10%. The per-image price on the site is an estimate for one
  ~1024x1024 image (1,290 image tokens).

## OpenAI-compatible API (`/v1/*`, `Authorization: Bearer glim_...`)

- `GET /v1/models`, `GET /v1/balance` (`{ balance, credit, spendable }`)
- `POST /v1/chat/completions` (OpenAI request/response shape, `stream: true` supported; `usage` always returned; extra `glim: { cost, list, held }`)
- `POST /v1/images/generations`, `POST /v1/videos` + `GET /v1/videos/:id`, `POST /v1/music` + `GET /v1/music/:id`
- Errors use OpenAI's shape `{ error: { message, type, code } }`: 401 `invalid_api_key`, 402 `insufficient_balance`, 404 `model_not_found`, 429 `rate_limited` (with `retry-after`), 502 `upstream_error`, 503 `provider_not_configured`, 503 `coming_soon` (video and music).

## Billing

Every call holds its worst case (max output 16,000 tokens for chat; a large image for image models), runs, then charges what was used and releases the rest.
Every charge is the list price plus the 10% Glim fee; usage rows record both (`cost` and `list`).
A call that fails before output releases in full. Charges spend Holder Credit before balance. Prices come from `data.js`.

## Chain

- Deposits: each wallet gets `depositAddress = derive(DEPOSIT_XPUB, index)`, index assigned at first sign-in. The watcher polls `USDC.Transfer(to = depositAddress)` and credits after `DEPOSIT_CONFIRMATIONS`. Idempotent on `txHash:logIndex`.
- Holder Credit: every hour the server reads the USDC balance received by `HOLDER_CREDIT_WALLET` in that hour, snapshots $GLIM balances (Transfer index) every 5 minutes, and pays each wallet with at least `HOLDER_MIN_USD` of average value its share pro rata as credit. Paid rows appear in `/api/ledger` as `credit`.
- `$GLIM` contract: `contracts/` (fixed 1,000,000,000 supply, 3% swap tax split 0.25% burn / 0.75% holder credit / 2% development, immutable after launch).
