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
| An OpenAI-compatible upstream (for example OpenRouter): `UPSTREAM_BASE_URL`, `UPSTREAM_API_KEY` | Every other model |
| `MEDIA_BASE_URL`, `MEDIA_API_KEY` | Image, video, music (optional) |
| `RPC_URL`, `USDC_ADDRESS`, `DEPOSIT_XPUB` | USDC deposits |
| The deployed $GLIM token and pair, and `HOLDER_CREDIT_WALLET` | Holder Credit |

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

- `PUBLIC_ORIGIN=https://your-domain`
- `TRUST_PROXY=1` so rate limits see the real client address (the address is used only for rate limiting and is never forwarded)

A minimal Caddyfile:

```
your-domain {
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
