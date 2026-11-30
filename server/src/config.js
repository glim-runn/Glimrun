// Runtime configuration from the environment. Anything not set is reported as disabled; nothing is faked.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { HDKey } from 'viem/accounts';

const here = path.dirname(fileURLToPath(import.meta.url));
export const SERVER_ROOT = path.resolve(here, '..');

const num = (v, d) => (v === undefined || v === '' ? d : Number(v));
const str = v => (v === undefined || v === '' ? null : String(v));

// DEPOSIT_XPUB pasted from a phone often picks up spaces, line breaks or quotes. Base58 has none of those, so strip
// them, then make sure it really is a public extended key. A private key (xprv) or a broken value turns deposits
// off with a clear log line instead of failing every sign-in.
export function cleanXpub(v, warn = msg => console.error(msg)) {
  if (v === undefined || v === null || v === '') return null;
  const x = String(v).replace(/[\s"'`]/g, '');
  if (/^[xtyzuv]prv/i.test(x)) { warn('DEPOSIT_XPUB is a PRIVATE key (xprv). Never put it on the server. Deposits are OFF until it is replaced with the xpub.'); return null; }
  try {
    const k = HDKey.fromExtendedKey(x);
    if (k.privateKey) throw new Error('private key');
    return x;
  } catch (e) {
    warn(`DEPOSIT_XPUB is not a valid xpub (${e.message}). Deposits are OFF until it is fixed in server/.env.`);
    return null;
  }
}

export function loadConfig(env = process.env) {
  const cfg = {
    port: num(env.PORT, 8787),
    staticDir: path.resolve(SERVER_ROOT, env.STATIC_DIR || '..'),
    databasePath: env.DATABASE_PATH === ':memory:' ? ':memory:' : path.resolve(SERVER_ROOT, env.DATABASE_PATH || './data/glim.db'),
    sessionSecret: str(env.SESSION_SECRET),
    publicOrigin: str(env.PUBLIC_ORIGIN),
    anthropicKey: str(env.ANTHROPIC_API_KEY),
    upstream: { base: str(env.UPSTREAM_BASE_URL)?.replace(/\/+$/, '') || null, key: str(env.UPSTREAM_API_KEY), prefix: env.UPSTREAM_MODEL_PREFIX || '' },
    media: { base: str(env.MEDIA_BASE_URL)?.replace(/\/+$/, '') || null, key: str(env.MEDIA_API_KEY) },
    chain: {
      chainId: num(env.CHAIN_ID, 99901),
      rpcUrl: str(env.RPC_URL),
      usdc: str(env.USDC_ADDRESS),
      usdcDecimals: num(env.USDC_DECIMALS, 6),
      depositXpub: cleanXpub(env.DEPOSIT_XPUB),
      confirmations: num(env.DEPOSIT_CONFIRMATIONS, 12),
      startBlock: str(env.CHAIN_START_BLOCK) ? BigInt(env.CHAIN_START_BLOCK) : null,
      glimToken: str(env.GLIM_TOKEN_ADDRESS),
      glimDecimals: num(env.GLIM_DECIMALS, 18),
      glimPair: str(env.GLIM_PAIR_ADDRESS),
      holderWallet: str(env.HOLDER_CREDIT_WALLET),
      priceSource: env.GLIM_PRICE_SOURCE || 'pair',
      holderMinUsd: num(env.HOLDER_MIN_USD, 20),
      excludedHolders: (env.EXCLUDED_HOLDERS || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean),
      pollMs: num(env.CHAIN_POLL_MS, 15000),
    },
    trustProxy: env.TRUST_PROXY === '1',
    maxOutputTokens: 16000,
  };
  // Deposits can run on a different network than the token (USDC on HyperEVM today, Elysium once its mainnet is live).
  // Every DEPOSIT_* value falls back to the main chain setting.
  cfg.deposit = {
    chainId: num(env.DEPOSIT_CHAIN_ID, cfg.chain.chainId),
    chainName: str(env.DEPOSIT_CHAIN_NAME) || (env.DEPOSIT_CHAIN_ID ? 'Deposit network' : 'Elysium'),
    nativeSymbol: str(env.DEPOSIT_NATIVE_SYMBOL) || 'HYPE',
    rpcUrl: str(env.DEPOSIT_RPC_URL) || cfg.chain.rpcUrl,
    usdc: str(env.DEPOSIT_USDC_ADDRESS) || cfg.chain.usdc,
    usdcDecimals: num(env.DEPOSIT_USDC_DECIMALS, cfg.chain.usdcDecimals),
    depositXpub: cfg.chain.depositXpub,
    confirmations: num(env.DEPOSIT_CONFIRMATIONS, cfg.chain.confirmations),
    startBlock: str(env.DEPOSIT_START_BLOCK) ? BigInt(env.DEPOSIT_START_BLOCK) : cfg.chain.startBlock,
    explorer: str(env.DEPOSIT_EXPLORER),
    pollMs: cfg.chain.pollMs,
  };
  cfg.secureCookies = !!cfg.publicOrigin && cfg.publicOrigin.startsWith('https://');
  cfg.features = {
    anthropic: !!cfg.anthropicKey,
    upstream: !!(cfg.upstream.base && cfg.upstream.key),
    media: !!(cfg.media.base && cfg.media.key),
    deposits: !!(cfg.deposit.rpcUrl && cfg.deposit.usdc && cfg.deposit.depositXpub),
    holderCredit: !!(cfg.chain.rpcUrl && cfg.chain.usdc && cfg.chain.glimToken && cfg.chain.holderWallet && (cfg.chain.glimPair || !Number.isNaN(Number(cfg.chain.priceSource)))),
  };
  return cfg;
}
