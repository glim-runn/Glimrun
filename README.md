<p align="center">
  <img src="docs/images/banner.png" alt="Glim: your question, never your identity" width="100%">
</p>

<h1 align="center">Glim</h1>

<p align="center">
  <b>Private AI inference, priced in the open.</b><br>
  One wallet, one balance and one API key for 39 chat and image models, at the list price plus a 10% fee.<br>
  The model sees your question. It never sees you.
</p>

<p align="center">
  <a href="https://glim.run"><img alt="Website glim.run" src="https://img.shields.io/badge/web-glim.run-d23f27?style=flat-square"></a>
  <img alt="Node 22+" src="https://img.shields.io/badge/node-%3E%3D22-161613?style=flat-square">
  <img alt="Solidity 0.8.24" src="https://img.shields.io/badge/solidity-0.8.24-161613?style=flat-square">
  <img alt="No build step" src="https://img.shields.io/badge/site-no%20build%20step-161613?style=flat-square">
  <img alt="Server tests 30 passing" src="https://img.shields.io/badge/server%20tests-30%20passing-2f7d3a?style=flat-square">
  <img alt="Contract tests 23 passing" src="https://img.shields.io/badge/contract%20tests-23%20passing-2f7d3a?style=flat-square">
  <img alt="License: all rights reserved" src="https://img.shields.io/badge/license-all%20rights%20reserved-161613?style=flat-square">
  <img alt="$GLIM pre-launch" src="https://img.shields.io/badge/%24GLIM-pre--launch-d23f27?style=flat-square">
</p>

<p align="center">
  <a href="https://glim.run"><b>glim.run</b></a> ·
  <a href="https://x.com/glimrun">X: @glimrun</a> ·
  <a href="https://github.com/glim-runn/Glimrun">GitHub</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="API.md">API contract</a> ·
  <a href="docs/ARCHITECTURE.md">Architecture</a> ·
  <a href="docs/DEPLOYMENT.md">Deployment</a> ·
  <a href="server/README.md">Server</a> ·
  <a href="contracts/README.md">Contracts</a>
</p>

---

## Contents

- [What Glim is](#what-glim-is)
- [Screenshots](#screenshots)
- [Features](#features)
- [How a request works](#how-a-request-works)
- [Architecture](#architecture)
- [Repository layout](#repository-layout)
- [Demo mode and live mode](#demo-mode-and-live-mode)
- [Quick start](#quick-start)
- [Configuration](#configuration)
- [Using the API](#using-the-api)
- [Billing: held, then settled](#billing-held-then-settled)
- [Privacy model](#privacy-model)
- [The $GLIM token](#the-glim-token)
- [Testing](#testing)
- [Deployment](#deployment)
- [Brand assets](#brand-assets)
- [Project status](#project-status)
- [Roadmap](#roadmap)
- [Contributing, security and license](#contributing-security-and-license)

---

## What Glim is

Every request you send to an AI service carries more than your question. It carries your account, your IP address, your device and often your location, and most services keep a copy of what you wrote.

Glim sits between you and the model makers:

1. **You sign in with a wallet.** One signed message, no email, no password, no form. Glim stores the wallet only as a hash.
2. **Glim takes your identity off at the door.** Your wallet, IP address, user agent and device details are removed before the request leaves Glim's server. Every call goes out under one pooled provider key.
3. **The model answers the question alone.** It sees Glim as the caller, never you.
4. **You pay only for what you used.** Each call holds its worst case, then charges what it actually used and releases the rest. Every reply comes with a receipt that shows the price beside the maker's list price.
5. **Nothing you send is kept.** No prompt, reply or generated file is written to disk. Billing keeps the model, the token count and the cost for 90 days, then only daily totals.

The website is **[glim.run](https://glim.run)**.

Every model costs its provider's list price plus a flat **10% Glim fee**. List prices come from Anthropic (Claude) and OpenRouter (everything else), checked 29 November 2026, and every receipt shows both numbers. Glim is not cheaper than going to a provider directly; the fee pays for the privacy layer.

> **Status:** the product code is complete and tested. The site runs today in **demo mode** in any browser. **Live mode** needs a hosted server with provider keys. The **$GLIM** token is written and tested but **not deployed**; its contract address is announced at launch. See [Project status](#project-status).

---

## Screenshots

<p align="center"><img src="docs/images/landing-hero.jpg" alt="Landing page hero with the dot-matrix night scene and the ask bar" width="100%"></p>
<p align="center"><sub>The landing page. Every illustration is drawn live on canvas as a dot-matrix print: mountains, moon, the voxel firefly mascot and the floating model tiles all animate.</sub></p>

<table>
  <tr>
    <td width="50%"><img src="docs/images/chat.jpg" alt="Glim Chat with a reply and its receipt"><br><sub><b>Glim Chat.</b> Every model in one private window. Each reply carries a receipt: charged vs. list, tokens and source.</sub></td>
    <td width="50%"><img src="docs/images/studio.jpg" alt="Glim Studio generating an image"><br><sub><b>Studio.</b> Images, clips and songs, priced before you press generate, held while the job runs.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/images/console-overview.jpg" alt="Glim Console overview"><br><sub><b>Console overview.</b> Balance, spend, list price and fee, and a 30-day chart.</sub></td>
    <td><img src="docs/images/console-keys.jpg" alt="Glim Console API keys"><br><sub><b>API keys.</b> One key reaches every model. Keys are stored as hashes and shown once.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/images/console-model.jpg" alt="Model detail page"><br><sub><b>Model detail.</b> Price beside list price, a monthly calculator and code to call it.</sub></td>
    <td><img src="docs/images/console-playground.jpg" alt="Playground"><br><sub><b>Playground.</b> Streamed runs with tokens, cost, hold and settlement shown.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/images/landing-catalog.jpg" alt="Model catalog on the landing page"><br><sub><b>Catalog.</b> Every model with its price beside the list price and the 10% fee.</sub></td>
    <td><img src="docs/images/landing-how.jpg" alt="How it works section"><br><sub><b>How it works.</b> The request path, step by step.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/images/pricing.jpg" alt="Pricing page"><br><sub><b>Pricing.</b> Sortable, filterable, with a cost calculator.</sub></td>
    <td><img src="docs/images/docs.jpg" alt="Documentation"><br><sub><b>Docs.</b> Quickstart, full API reference, guides and tutorials, with search.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/images/token.jpg" alt="$GLIM token page in its pre-launch state"><br><sub><b>$GLIM.</b> Pre-launch state: the page flips to live once a contract address is set.</sub></td>
    <td><img src="docs/images/status.jpg" alt="Status page"><br><sub><b>Status.</b> Live checks from your browser and from the server.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/images/stats.jpg" alt="Stats page"><br><sub><b>Stats.</b> Savings by maker, price vs. list and your own usage.</sub></td>
    <td><img src="docs/images/whitepaper.jpg" alt="Whitepaper"><br><sub><b>Whitepaper.</b> The design in ten sections, printable.</sub></td>
  </tr>
</table>

<p align="center">
  <img src="docs/images/mobile-landing.jpg" alt="Mobile landing" width="30%">
  <img src="docs/images/mobile-pricing.jpg" alt="Mobile pricing" width="30%">
  <img src="docs/images/mobile-docs.jpg" alt="Mobile docs" width="30%">
</p>
<p align="center"><sub>Every page works down to a 390px phone screen with no horizontal scroll.</sub></p>

---

## Features

### Products

| Product | What it does |
|---|---|
| **Glim Chat** (`chat.html`) | Streaming chat with 33 chat models, a live cost estimate before you send, Stop with full release, markdown and code rendering, regenerate and edit, a receipt on every reply, per-chat system prompts and history kept in your browser. |
| **Glim Agent** | Turns a task into a numbered plan, prices every step before you press Run, then runs the steps in order with real cost per step. |
| **Studio** | Image generation with the price shown before you generate, a real progress bar, and a gallery you can download from or wipe. Video and music are marked coming soon. |
| **Connectors** | Your own MCP servers, passed to Claude models through Anthropic's MCP connector. |
| **Glim Console** (`console.html`) | Overview, API keys, usage with CSV export, billing and deposits, the full model catalog with detail pages, a Playground, Holder Credit and settings. |
| **The Glimpoint API** | An OpenAI-compatible API at `/v1`, so the SDKs you already use keep working with a Glim key. |
| **Docs** (`docs.html`) | Quickstart, authentication, the full API reference, errors and limits, MCP, SDK guides and a first-app tutorial, with search and language tabs. |

### Under the hood

| Area | Detail |
|---|---|
| Sign-in | EIP-191 `personal_sign` of a single-use nonce, verified server-side; HMAC-signed httpOnly session cookie. |
| Keys | `glim_` + 48 hex characters, stored as SHA-256, shown once, revocable. |
| Billing | Integer micro-USD in SQLite transactions. Hold the worst case, charge what was used, release the rest. Holder Credit is spent before balance. |
| Models | 33 chat and 6 image models. Claude through the official Anthropic SDK (or OpenRouter as a fallback) with server-side refusal fallback; every other model and all images through OpenRouter. Video and music: coming soon. |
| Privacy | Client IP, user agent, cookies, wallet and Glim key never reach an upstream. Tests assert this. |
| Retention | Usage rows roll into daily totals after 90 days; content-free error logs are kept 7 days. |
| Deposits | Per-user USDC deposit addresses on HyperEVM (chain 999) derived from an xpub, confirmed deposits credited once; a sweep script moves funds to the treasury. |
| Token chain | Elysium, the Hyperliquid Layer 2 (chain id 99901, gas in HYPE); $GLIM launches on [Montra](https://montramarkets.xyz). Deposits move from HyperEVM to Elysium once its mainnet is live. |
| Token | Fixed 1,000,000,000 supply, 3% swap tax split 0.25% burn / 0.75% Holder Credit / 2% development, immutable after launch. |
| Design | Plain HTML, CSS and JavaScript with no build step. A dot-matrix canvas engine draws every illustration as ink on receipt paper. |

---

## How a request works

```mermaid
sequenceDiagram
    autonumber
    participant U as You (browser or SDK)
    participant G as Glim server
    participant DB as Ledger (SQLite)
    participant M as Model host

    U->>G: Question + session cookie or glim_ key
    G->>G: Verify session or key
    G->>DB: Hold the worst case (max output x price)
    Note over G: Strip wallet, IP, user agent, device.<br/>Use one pooled provider key.
    G->>M: Model + messages only
    M-->>G: Streamed answer + token usage
    G-->>U: Streamed answer
    G->>DB: Charge what was used, release the rest
    G-->>U: Receipt: charged, list price, tokens
    Note over G,DB: No prompt or reply is written anywhere.
```

---

## Architecture

```mermaid
flowchart LR
    subgraph Browser
        S[Static site<br/>HTML · CSS · JS]
        W[Wallet<br/>personal_sign]
    end

    subgraph Server["Glim server (Node 22, Hono)"]
        A[Auth<br/>nonce + signature]
        B[Billing<br/>holds · charges · ledger]
        GW[Gateway<br/>/api/chat · /v1/*]
        D[Deposit watcher]
        H[Holder Credit sweeper]
        DB[(SQLite)]
    end

    subgraph Providers
        AN[Anthropic API<br/>Claude models]
        UP[OpenRouter<br/>other chat models · images]
        MD[Media upstream<br/>video · music, coming soon]
    end

    subgraph Chain["Chains"]
        USDC[USDC deposits<br/>HyperEVM]
        GLIM[$GLIM token on Elysium<br/>not live yet]
    end

    S -->|/api/*| A
    W --> A
    S -->|/api/chat| GW
    A --> DB
    GW --> B --> DB
    GW --> AN
    GW --> UP
    GW --> MD
    USDC --> D --> DB
    GLIM --> H --> DB
```

The three parts share one contract, [API.md](API.md). The site works on its own in demo mode, so it can be hosted anywhere as static files. The server adds live mode and can serve the site itself from the same origin. The token is independent: the server only reads its events. A longer walk-through is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## Repository layout

```
.
├── index.html            Landing page
├── chat.html, chat.js    Glim Chat: chat, Agent, Studio, Connectors, Settings
├── console.html, .js     Glim Console: keys, usage, billing, models, Playground
├── pricing.html          Full price table and calculator
├── docs.html             Documentation (API reference, guides, tutorial)
├── token.html            $GLIM: tax, swap widget, Holder Credit, explorer
├── roadmap.html, changelog.html, status.html, stats.html, blog.html
├── about.html, thesis.html, whitepaper.html
├── config.js             The one file to edit: mode, links, contract address
├── data.js               The model catalog and price helpers (single source of truth)
├── site.js               Shared runtime: nav, wallet, billing, engine, live adapter
├── scenes.js             Dot-matrix canvas engine and every animated scene
├── media.js              In-browser image, video and music generators (demo mode)
├── styles.css, app.css   Receipt Paper design system
├── API.md                Contract between site, server and token
├── server/               Gateway: auth, billing, /v1 API, chain jobs, tests
├── contracts/            $GLIM token (Foundry), tests and deploy scripts
├── brand/                Logo, X avatar and header, launch video and their sources
├── docs/                 Architecture, deployment and README images
├── Dockerfile, docker-compose.yml, render.yaml, fly.toml
└── .github/              CI, Pages deploy, issue and PR templates
```

---

## Demo mode and live mode

`config.js` picks the mode. It is the one file to edit before going live.

```js
window.GLIM_CONFIG = {
  api: '',      // ''   demo mode: everything runs in this browser
                // '/'  live mode: the Glim server on the same origin (the Docker image sets this)
                // 'https://api.example.com'  live mode: the server on another origin
  links: { x, github, email, montra, chart },
  contracts: { chainId, chainName, glim, explorer },
};
```

| | Demo mode | Live mode |
|---|---|---|
| Sign-in | Browser wallet or a throwaway demo wallet | Browser wallet; the server checks the signature |
| Balance | Kept in the browser, with a demo top-up | USDC sent to your own deposit address, credited by the server |
| Answers | Your own provider key in Settings, or priced demo replies | The server's pooled provider keys |
| Keys, usage, ledger | In the browser | In the server's database |
| Studio media | Made in the browser (PNG, WebM, WAV) | The server's media provider |
| `$GLIM` | Simulated swap, clearly labelled | Trades on Montra; holdings read from the chain |

The nav shows a **Demo** or **Live** badge so you always know which one you are looking at.

---

## Quick start

### 0. In GitHub Codespaces (nothing to install)

[![Open in GitHub Codespaces](https://github.com/codespaces/badge.svg)](https://codespaces.new/glim-runn/Glimrun)

The Codespace installs Node 22, the server and contract dependencies and Foundry on its own, and forwards port 8765 (site) and 8787 (server). Codespaces is for development: it sleeps when idle and its URLs are temporary, so host glim.run on one of the [deployment targets](#deployment).

### 1. Just the site (demo mode, no install)

```bash
python3 -m http.server 8765
```

Open <http://localhost:8765>. Connect the demo wallet, send a message in Glim Chat, create a key in the Console. Everything stays in your browser.

To get real answers in demo mode, open **Glim Chat → Settings** and add your own Anthropic API key (Claude models) or an OpenAI-compatible endpoint such as OpenRouter (every other model). The key is stored in your browser and sent only to that provider.

### 2. Site and server (live mode)

```bash
cd server
cp .env.example .env      # then set SESSION_SECRET and your provider keys
npm ci
npm start
```

Set `api: '/'` in `config.js` and open <http://localhost:8787>. The server serves the site and the API on one origin.

### 3. Docker

```bash
docker compose up --build
```

The image installs the server, serves the site, writes `api: '/'` into `config.js` and keeps the database on the `/data` volume.

---

## Configuration

### Site (`config.js`)

| Key | Meaning |
|---|---|
| `api` | `''` for demo mode, `'/'` or a URL for live mode |
| `links.x`, `links.github`, `links.email` | Public links used across the site (X is set to `@glimrun`) |
| `links.montra`, `links.chart` | The $GLIM page on [Montra](https://montramarkets.xyz), the launchpad on Elysium, and a chart |
| `contracts.glim` | The $GLIM contract address. While it is empty or zero, every page shows the token as **coming soon** |
| `contracts.chainId`, `contracts.explorer` | Elysium mainnet chain id (99901; testnet 99801) and block explorer |

### Server (`server/.env`)

| Variable | Needed for |
|---|---|
| `SESSION_SECRET` | Always (signs session cookies) |
| `ANTHROPIC_API_KEY` | Claude models |
| `UPSTREAM_BASE_URL` (`https://openrouter.ai/api/v1`), `UPSTREAM_API_KEY` | Every non-Claude chat model and all image models |
| `MEDIA_BASE_URL`, `MEDIA_API_KEY` | Video and music, once a media provider is chosen |
| `DEPOSIT_XPUB` plus `DEPOSIT_CHAIN_ID`, `DEPOSIT_RPC_URL`, `DEPOSIT_USDC_ADDRESS` (HyperEVM values are preset in `render.yaml`) | USDC deposits |
| `RPC_URL`, `USDC_ADDRESS` | The Elysium token chain, once $GLIM launches |
| `GLIM_TOKEN_ADDRESS`, `GLIM_PAIR_ADDRESS`, `HOLDER_CREDIT_WALLET`, `GLIM_PRICE_SOURCE`, `HOLDER_MIN_USD` | Holder Credit sweeps |
| `PORT`, `PUBLIC_ORIGIN`, `DATABASE_PATH`, `STATIC_DIR`, `TRUST_PROXY` | Hosting |

Anything not configured is reported as disabled by `GET /api/config`. The server never fakes a feature: without a provider it answers `503 provider_not_configured`, and coming-soon models answer `503 coming_soon`. The full table is in [server/README.md](server/README.md).

---

## Using the API

The Glimpoint speaks the OpenAI wire format. Point the SDK you already use at it:

```python
from openai import OpenAI

client = OpenAI(base_url="https://glim.run/v1", api_key="glim_...")

reply = client.chat.completions.create(
    model="claude-sonnet-5.5",
    messages=[{"role": "user", "content": "Explain holds and settles in one line."}],
)
print(reply.choices[0].message.content)
print(reply.usage)                 # tokens in and out
print(reply.model_extra["glim"])   # {"cost": ..., "list": ..., "held": ...}
```

```bash
curl https://glim.run/v1/chat/completions \
  -H "Authorization: Bearer glim_..." \
  -H "Content-Type: application/json" \
  -d '{"model":"claude-sonnet-5.5","stream":true,"messages":[{"role":"user","content":"Hello"}]}'
```

| Endpoint | Purpose |
|---|---|
| `GET /v1/models` | Models this server can reach |
| `GET /v1/balance` | `{ balance, credit, spendable }` |
| `POST /v1/chat/completions` | Chat, streaming or not; `usage` always returned |
| `POST /v1/images/generations` | Images |
| `POST /v1/videos`, `POST /v1/music` | Coming soon: answer `503 coming_soon` until a media provider is connected |

Errors use OpenAI's shape: `401 invalid_api_key`, `402 insufficient_balance`, `404 model_not_found`, `429 rate_limited` with `retry-after`, `502 upstream_error`, `503 provider_not_configured`. The complete reference is in [API.md](API.md) and on the site's Docs page.

---

## Billing: held, then settled

```mermaid
flowchart LR
    A[Request arrives] --> B{Spendable ≥ worst case?}
    B -- no --> X[402 insufficient_balance]
    B -- yes --> C[Hold worst case]
    C --> D[Run the model]
    D -- output --> E[Charge tokens used × price]
    E --> F[Release the rest]
    D -- fails before output --> G[Release in full]
```

- The Glim price is the list price plus 10%; the list price is recorded on every usage row.
- The worst case for chat is the input tokens plus 16,000 output tokens at the Glim price.
- Once $GLIM launches, charges spend Holder Credit before balance.
- Every hold, charge, release, deposit and credit is a ledger row you can export from the Console.

---

## Privacy model

| Data | Kept? |
|---|---|
| Your prompt | Not kept |
| The reply or generated media | Not kept (media files stay in memory for one hour so you can download them) |
| Wallet, IP address, device | Never forwarded to a model host; the wallet is stored as a SHA-256 hash |
| Billing rows (model, tokens, cost, time) | 90 days, then daily totals |
| Error logs | 7 days, content-free |

Every model on Glim today is **Anonymized**: it receives the request under a pooled key with your identity removed, but its host can still read the content under its own policy. A **Sealed** tier, running in attested hardware that neither the host nor Glim can read, is planned and needs a confidential-computing provider.

---

## The $GLIM token

> **Pre-launch.** The contract is written and tested but **not deployed**. There is no official contract address yet. Any token claiming to be $GLIM before the address is announced on [@glimrun](https://x.com/glimrun) is not ours.

```mermaid
pie showData
    title Every taxed swap (3%)
    "Development 2%" : 2
    "Holder Credit 0.75%" : 0.75
    "Burned 0.25%" : 0.25
```

| Property | Value |
|---|---|
| Supply | 1,000,000,000, minted once, no mint function |
| Swap tax | 3% on buys and sells through registered pairs; wallet-to-wallet transfers are free |
| Split | 0.25% burned at swap time, 0.75% to Holder Credit, 2% to development |
| Mutability | Tax rates are constants; pairs, exemptions and launch settings freeze when trading opens |
| Anti-sniper | Optional extra buy tax, capped at 25% and 120 seconds, falling linearly to zero, burned in full |
| Distribution | Permissionless `distribute()` sells pending tax for USDC and pays the two wallets |

**Holder Credit:** every hour the server values the Holder Credit share in USDC and pays it as platform credit to wallets holding about $20 or more of $GLIM, in proportion to their average balance over the hour. Credit is spent automatically on any model.

The code is **unaudited**. Before any real deployment it needs an independent audit and a legal review. Design, assumptions and the audit checklist are in [contracts/README.md](contracts/README.md).

---

## Testing

| Suite | Command | Result |
|---|---|---|
| Server (auth, keys, billing, streaming, privacy, chain jobs) | `cd server && npm test` | 30 passing |
| Contracts (supply, tax split to the wei, fuzzing, anti-sniper, immutability, re-entry) | `cd contracts && npm install && forge test` | 23 passing |
| Site | Every page checked in a headless browser at 1440px and 390px | No console errors, no horizontal overflow, no broken links |

The privacy tests run a mock upstream and assert that no client IP, user agent, cookie, wallet or Glim key ever reaches it, including through the real Anthropic SDK on a captured transport.

---

## Deployment

| Target | What you get | How |
|---|---|---|
| **Docker** (any host) | Site + server + SQLite | `docker compose up --build` |
| **Render** | Site + server, 1 GB disk | **New → Blueprint**, pick this repo, fill in the secrets from `render.yaml` |
| **Fly.io** | Site + server, volume | `fly launch --no-deploy`, `fly volumes create glim_data --size 1`, `fly secrets set ...`, `fly deploy` |
| **GitHub Pages** | Demo-only static site | Settings → Pages → Source: GitHub Actions. The workflow refuses to publish anything but demo mode |

The domain is **glim.run**. The DNS records for each host (GitHub Pages, Render, Fly.io, your own server, Cloudflare) are in [docs/DEPLOYMENT.md → Connecting glim.run](docs/DEPLOYMENT.md#connecting-glimrun-dns).

Step-by-step instructions, including domains, HTTPS and backups, are in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

---

## Brand assets

| File | Use |
|---|---|
| `brand/x-avatar.png`, `brand/x-avatar@2x.png` | Profile picture (400×400 and 800×800) |
| `brand/x-header.png`, `brand/x-header@2x.png` | X header (1500×500 and 3000×1000) |
| `brand/glim-launch-x.mp4` | 25-second launch video, 1920×1080, H.264 + AAC |
| `brand/x-brand.html`, `brand/launch-video.html` | Editable sources; open in a browser to preview, re-render with Playwright |

The look is called **Receipt Paper**: thermal-paper ground, carbon ink, one stamp red, Archivo Narrow for headlines, IBM Plex Sans for text and IBM Plex Mono for numbers. Every illustration is printed as square dots.

<p align="center"><img src="brand/x-avatar.png" alt="Glim mascot" width="160"></p>

---

## Project status

| Part | State |
|---|---|
| Site, all 14 pages | Done. Runs in demo mode anywhere |
| Glim Chat, Agent, Studio (images), Connectors | Done. Real answers through the server, or with your own key in demo mode |
| Glim Console and the `/v1` API | Done and tested |
| Server: auth, billing, gateway, privacy, retention | Done and tested |
| USDC deposits on HyperEVM | Done; tested on a local chain. Needs `DEPOSIT_XPUB` from `server/scripts/new-deposit-wallet.js` |
| Holder Credit sweeps | Done and tested against mocked chains; starts with the token |
| $GLIM token | Written and tested; **not deployed**, not audited |
| Hosting | Not deployed yet; the domain **glim.run** is ready and needs its DNS records |
| Video and music | Coming soon: need a media provider |
| Sealed tier | Planned: needs a confidential-computing provider |
| Paying in $GLIM | Starts with the token; no server endpoint yet |

The catalog in `data.js` comes from OpenRouter's model list and Anthropic's prices, checked 29 November 2026. To refresh it, re-fetch `https://openrouter.ai/api/v1/models`, update the list prices and recompute list × 1.10.

---

## Roadmap

- [x] One API key for many models
- [x] Wallet sign-in and USDC deposits
- [x] Image jobs
- [ ] Video and music jobs
- [x] Glim Chat and Glim Console
- [x] MCP connectors
- [ ] $GLIM launch on Montra, and paying in $GLIM
- [ ] Sealed tier on attested hardware
- [ ] Code mode in Glim Chat
- [ ] Glim Code, a terminal agent
- [ ] Glim Browser

---

## Contributing, security and license

- **Contributing:** see [CONTRIBUTING.md](CONTRIBUTING.md) for setup, conventions and how to run the checks.
- **Security:** please report vulnerabilities privately as described in [SECURITY.md](SECURITY.md). Do not open a public issue.
- **License:** proprietary. Copyright © 2026 Glim. All rights reserved. The source is published for transparency and review; no permission is granted to use, copy, modify or distribute it without written consent.

<p align="center"><sub>Glim · your question, never your identity · <a href="https://x.com/glimrun">@glimrun</a></sub></p>
