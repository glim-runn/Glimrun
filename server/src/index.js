// Glim gateway entry point: wires config, storage, providers and chain jobs, then serves HTTP.
import { serve } from '@hono/node-server';
import { createPublicClient, http, defineChain } from 'viem';
import { loadConfig } from './config.js';
import { openDb } from './db.js';
import { loadCatalog } from './catalog.js';
import { createApp } from './app.js';
import { createAnthropicProvider } from './providers/anthropic.js';
import { createUpstreamProvider } from './providers/upstream.js';
import { createMediaProvider } from './providers/media.js';
import { createDepositWatcher } from './chain/deposits.js';
import { createHolderJobs } from './chain/holders.js';
import { runRetention } from './retention.js';

const log = (...a) => console.log(new Date().toISOString(), ...a);
const cfg = loadConfig();
const db = openDb(cfg.databasePath);
const catalog = loadCatalog(cfg.staticDir);

const providers = {
  anthropic: cfg.features.anthropic ? createAnthropicProvider({ apiKey: cfg.anthropicKey, maxTokens: cfg.maxOutputTokens }) : null,
  upstream: cfg.features.upstream ? createUpstreamProvider({ base: cfg.upstream.base, key: cfg.upstream.key, prefix: cfg.upstream.prefix }) : null,
  media: cfg.features.media ? createMediaProvider({ base: cfg.media.base, key: cfg.media.key }) : null,
};

let chainClient = null, holders = null, deposits = null;
if (cfg.chain.rpcUrl) {
  const chain = defineChain({ id: cfg.chain.chainId, name: 'Robinhood Chain', nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 }, rpcUrls: { default: { http: [cfg.chain.rpcUrl] } } });
  chainClient = createPublicClient({ chain, transport: http(cfg.chain.rpcUrl, { retryCount: 3 }) });
}
const { app, billing } = createApp({ cfg, db, catalog, providers, chainClient, log, holders: () => holders });
if (cfg.features.holderCredit) holders = createHolderJobs({ db, cfg, client: chainClient, billing, log });
if (cfg.features.deposits) deposits = createDepositWatcher({ db, cfg, client: chainClient, billing, log });

// Background jobs. Each tick is serialised so a slow RPC never overlaps itself.
const every = (ms, name, fn) => { let busy = false; const run = async () => { if (busy) return; busy = true; try { await fn(); } catch (e) { log(`${name} failed: ${e.message}`); } finally { busy = false; } }; run(); return setInterval(run, ms); };
if (deposits) every(cfg.chain.pollMs, 'deposit watcher', () => deposits.tick());
if (holders) every(5 * 60e3, 'holder snapshot', () => holders.tick());
every(6 * 3600e3, 'retention', async () => runRetention(db));

const server = serve({ fetch: app.fetch, port: cfg.port }, info => {
  log(`Glim gateway on http://localhost:${info.port}`);
  log(`site: ${cfg.staticDir}`);
  log(`providers: anthropic=${!!providers.anthropic} upstream=${!!providers.upstream} media=${!!providers.media}; deposits=${cfg.features.deposits} holderCredit=${cfg.features.holderCredit}`);
});
const stop = () => { log('shutting down'); server.close(() => { db.close(); process.exit(0); }); setTimeout(() => process.exit(0), 5000).unref(); };
process.on('SIGINT', stop); process.on('SIGTERM', stop);
