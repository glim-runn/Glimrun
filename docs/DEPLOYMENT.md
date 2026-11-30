# Deployment

There are two ways to run Glim in public:

- **Demo site only.** Static files, no server. Visitors get the full interface with everything kept in their own browser. Good for a preview or a waitlist.
- **Full Glim.** The server hosts the site and the API on one origin. This is what real users need.

## Before you start

| You need | For |
|---|---|
| A domain | Both |
| `SESSION_SECRET` (32+ random bytes) | Full Glim |
| `ANTHROPIC_API_KEY` | Claude models |
| OpenRouter: `UPSTREAM_BASE_URL=https://openrouter.ai/api/v1`, `UPSTREAM_API_KEY` | Every non-Claude chat model and all image models |
| `DEPOSIT_XPUB` (from `node server/scripts/new-deposit-wallet.js`) | USDC deposits on HyperEVM; the other deposit values are preset in `render.yaml` |
| `MEDIA_BASE_URL`, `MEDIA_API_KEY` | Video and music, once a provider is chosen (optional) |
| `RPC_URL`, `USDC_ADDRESS`, the deployed $GLIM token and pair, and `HOLDER_CREDIT_WALLET` | Holder Credit, once $GLIM launches on Elysium |

Generate a session secret:

```bash
openssl rand -hex 32
```

## Option A: Docker on any host

```bash
cp server/.env.example server/.env   # fill in the values above
docker compose up -d --build
```

The container listens on port 8787 and keeps SQLite at `/data/glim.db` on a named volume. Put a reverse proxy with HTTPS in front of it (Caddy, nginx, or your platform's load balancer) and set:

- `PUBLIC_ORIGIN=https://glim.run`
- `TRUST_PROXY=1` so rate limits see the real client address (the address is used only for rate limiting and is never forwarded)

A minimal Caddyfile:

```
glim.run, www.glim.run {
  reverse_proxy localhost:8787
}
```

**Backups:** copy `/data/glim.db` regularly. SQLite runs in WAL mode, so use `sqlite3 /data/glim.db ".backup '/backup/glim.db'"` rather than copying the file while it is written.

## Option B: Render

1. Push this repository to GitHub.
2. In Render choose **New → Blueprint** and select the repository. `render.yaml` defines the web service and a 1 GB disk at `/data`.
3. Fill in the secrets Render asks for.
4. Add your domain under **Settings → Custom Domains**, then set `PUBLIC_ORIGIN`.

## Option C: Fly.io

```bash
fly launch --no-deploy
```

```bash
fly volumes create glim_data --size 1
```

```bash
fly secrets set SESSION_SECRET=... ANTHROPIC_API_KEY=... UPSTREAM_BASE_URL=... UPSTREAM_API_KEY=...
```

```bash
fly deploy
```

## Option D: GitHub Pages (demo only)

1. In the repository go to **Settings → Pages → Source: GitHub Actions**.
2. Push to `main`. `.github/workflows/pages.yml` publishes the static site.

The workflow refuses to publish unless `config.js` is in demo mode (`api: ''`), because Pages cannot run the server.

## Option E: A VPS paid with crypto (no card)

Some VPS providers accept USDC, so Glim can run without a bank card. Pick any provider that offers **Ubuntu 24.04 or Debian 12**, **1 GB RAM or more** (the installer adds a 2 GB swap file on 1 GB servers), a **public IPv4 address** and root access (a browser console or SSH).

On the new server, as root:

```bash
curl -fsSL https://raw.githubusercontent.com/glim-runn/Glimrun/main/deploy/vps/install.sh -o install.sh && bash install.sh
```

The script installs Docker, downloads Glim to `/opt/glim`, asks for your OpenRouter key and `DEPOSIT_XPUB` (typed input is hidden), writes `/opt/glim/server/.env` readable by root only, opens ports 22/80/443, starts Glim behind Caddy and adds a daily database backup to `/opt/glim-backups`. Then point glim.run at the server's IP (`A @ <ip>`, `CNAME www glim.run`); Caddy issues the HTTPS certificate on its own.

Update later with `bash /opt/glim/deploy/vps/update.sh`. Logs: `cd /opt/glim/deploy/vps && docker compose logs -f glim`.

## Connecting glim.run (DNS)

Glim's domain is **glim.run**. Where you add the records depends on where the site runs. Add them at your domain registrar or DNS provider (for example Cloudflare, Namecheap or Porkbun). DNS changes usually take a few minutes, sometimes up to 48 hours.

Always prefer the exact values your host shows on its custom-domain screen; the values below are the documented defaults at the time of writing.

### If the site runs on GitHub Pages (demo mode)

1. In the repository: **Settings → Pages → Custom domain**, enter `glim.run`, then save.
2. Add these records:

| Type | Name | Value |
|---|---|---|
| A | `@` | `185.199.108.153` |
| A | `@` | `185.199.109.153` |
| A | `@` | `185.199.110.153` |
| A | `@` | `185.199.111.153` |
| AAAA | `@` | `2606:50c0:8000::153` |
| AAAA | `@` | `2606:50c0:8001::153` |
| AAAA | `@` | `2606:50c0:8002::153` |
| AAAA | `@` | `2606:50c0:8003::153` |
| CNAME | `www` | `glim-runn.github.io` |

3. When the check passes, tick **Enforce HTTPS**.
4. Recommended: verify `glim.run` for the `glim-runn` account (**Settings → Pages → Add a verified domain**) so nobody else can claim it on GitHub Pages.

### If the site runs on Render (full Glim)

1. In Render open the `glim` service → **Settings → Custom Domains → Add**, and add `glim.run` and `www.glim.run`.
2. Add the records Render shows. Typically:

| Type | Name | Value |
|---|---|---|
| A | `@` | `216.24.57.1` |
| CNAME | `www` | `glim.onrender.com` (your service's `onrender.com` host) |

3. Render issues the HTTPS certificate once DNS resolves. `PUBLIC_ORIGIN` is already `https://glim.run` in `render.yaml`.

### If the site runs on Fly.io (full Glim)

```bash
fly ips list
```

```bash
fly certs add glim.run
```

```bash
fly certs add www.glim.run
```

| Type | Name | Value |
|---|---|---|
| A | `@` | the IPv4 address from `fly ips list` |
| AAAA | `@` | the IPv6 address from `fly ips list` |
| CNAME | `www` | `glim.fly.dev` |

`PUBLIC_ORIGIN` is already `https://glim.run` in `fly.toml`.

### If the site runs on your own server (Docker)

| Type | Name | Value |
|---|---|---|
| A | `@` | your server's IPv4 address |
| AAAA | `@` | your server's IPv6 address (if it has one) |
| CNAME | `www` | `glim.run` |

Then use the Caddyfile above with `glim.run, www.glim.run { reverse_proxy localhost:8787 }`; Caddy gets the HTTPS certificate on its own.

### Using Cloudflare

If glim.run's DNS is on Cloudflare, set these records to **DNS only** (grey cloud) until the host has issued its certificate, then you may turn the proxy on with SSL mode **Full (strict)**. GitHub Pages works best left on DNS only.

### Check it

```bash
dig +short glim.run
```

```bash
curl -I https://glim.run
```

`curl` should answer `HTTP/2 200`. On full Glim, `https://glim.run/api/config` should return JSON with `"mode":"live"`.

## After deploying

- Open `/api/config` and check that every provider you configured shows `true`.
- Open the **Status** page; the "From the Glim server" table should list your providers as reachable.
- Sign in with a real wallet and send one message with a small balance.
- Edit `config.js`: `links` (X is already `@glimrun`, set GitHub and email), and later `contracts.glim` once the token is live.

## Launching the token later

Deploying $GLIM is a separate, irreversible step that only the owner should take, after an audit and a legal review. The scripts and the checklist are in [`contracts/README.md`](../contracts/README.md). When the token is live:

0. Hold some HYPE on Elysium for gas, and launch the token on [Montra](https://montramarkets.xyz).
1. Set `GLIM_TOKEN_ADDRESS`, `GLIM_PAIR_ADDRESS` and `HOLDER_CREDIT_WALLET` on the server and restart it.
2. Set `contracts.glim` and `links.montra` in `config.js`. Every page switches from "coming soon" to live automatically.
