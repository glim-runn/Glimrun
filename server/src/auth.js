// Wallet sign-in (EIP-191 personal_sign), signed session cookies, API keys and deposit addresses.
import crypto from 'node:crypto';
import { verifyMessage, getAddress, isAddress } from 'viem';
import { HDKey, publicKeyToAddress } from 'viem/accounts';
import { toHex } from 'viem';
import { secp256k1 } from '@noble/curves/secp256k1';

export const sha256 = s => crypto.createHash('sha256').update(String(s)).digest('hex');
export const addrHash = a => sha256(String(a).toLowerCase());
const NONCE_TTL = 10 * 60e3;
export const SESSION_TTL = 30 * 24 * 3600e3;

export function signInMessage(address, nonce, origin, chainId, issued = new Date()) {
  return `Sign in to Glim\n\nThis signature proves you own this wallet. It costs nothing and sends no transaction.\n\nWallet: ${address}\nURI: ${origin || 'glim'}\nChain ID: ${chainId}\nNonce: ${nonce}\nIssued: ${issued.toISOString()}`;
}

// Per-user deposit address: m/.../0/index under the account xpub (external chain), so only the xpub lives on the server.
export function deriveDepositAddress(xpub, index) {
  const node = HDKey.fromExtendedKey(xpub).deriveChild(0).deriveChild(index);
  // HDKey gives a compressed key; an Ethereum address hashes the uncompressed point.
  const full = secp256k1.ProjectivePoint.fromHex(node.publicKey).toRawBytes(false);
  return getAddress(publicKeyToAddress(toHex(full)));
}

export function createAuth(db, cfg) {
  if (!cfg.sessionSecret) throw new Error('SESSION_SECRET is required (32+ random bytes).');
  const key = crypto.createHash('sha256').update(cfg.sessionSecret).digest();

  const sign = payload => {
    const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const mac = crypto.createHmac('sha256', key).update(body).digest('base64url');
    return `${body}.${mac}`;
  };
  const unsign = token => {
    if (!token || typeof token !== 'string' || !token.includes('.')) return null;
    const [body, mac] = token.split('.');
    const want = crypto.createHmac('sha256', key).update(body).digest('base64url');
    if (mac.length !== want.length || !crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(want))) return null;
    try { const p = JSON.parse(Buffer.from(body, 'base64url').toString()); return p.exp > Date.now() ? p : null; } catch { return null; }
  };

  const insNonce = db.prepare('INSERT INTO nonces(nonce, address, message, expires) VALUES(?, ?, ?, ?)');
  const takeNonce = db.prepare('UPDATE nonces SET used = 1 WHERE address = ? AND used = 0 AND expires > ? RETURNING nonce, message');
  const sweepNonces = db.prepare('DELETE FROM nonces WHERE expires < ?');
  const userByHash = db.prepare('SELECT * FROM users WHERE addr_hash = ?');
  const insUser = db.prepare('INSERT INTO users(addr_hash, created, last_seen) VALUES(?, ?, ?)');
  const setDeposit = db.prepare('UPDATE users SET deposit_index = ?, deposit_address = ? WHERE id = ?');
  const touch = db.prepare('UPDATE users SET last_seen = ? WHERE id = ?');
  const pending = db.prepare('SELECT amount FROM pending_credit WHERE addr_hash = ?');
  const dropPending = db.prepare('DELETE FROM pending_credit WHERE addr_hash = ?');

  function nonce(address) {
    if (!isAddress(address)) throw Object.assign(new Error('That is not a wallet address.'), { status: 400, code: 'invalid_address' });
    const addr = getAddress(address), n = crypto.randomBytes(12).toString('hex');
    sweepNonces.run(Date.now());
    const message = signInMessage(addr, n, cfg.publicOrigin, cfg.chain.chainId);
    insNonce.run(n, addr.toLowerCase(), message, Date.now() + NONCE_TTL);
    return { nonce: n, message };
  }

  async function verify(address, signature, billing) {
    if (!isAddress(address) || typeof signature !== 'string') throw Object.assign(new Error('Send the wallet address and its signature.'), { status: 400, code: 'invalid_request' });
    const addr = getAddress(address);
    // Single-use: every open nonce for this address is consumed; the signature must match one of them.
    const open = db.transaction(() => takeNonce.all(addr.toLowerCase(), Date.now()))();
    let ok = false;
    for (const o of open) { if (await verifyMessage({ address: addr, message: o.message, signature }).catch(() => false)) { ok = true; break; } }
    if (!ok) throw Object.assign(new Error('The signature does not match a current sign-in request. Ask for a new one and sign again.'), { status: 401, code: 'invalid_signature' });
    const h = addrHash(addr), now = Date.now();
    let u = userByHash.get(h);
    if (!u) { const r = insUser.run(h, now, now); u = { id: Number(r.lastInsertRowid) }; }
    touch.run(now, u.id);
    u = db.prepare('SELECT * FROM users WHERE id = ?').get(u.id);
    if (!u.deposit_address && cfg.chain.depositXpub) {
      const dep = deriveDepositAddress(cfg.chain.depositXpub, u.id);
      setDeposit.run(u.id, dep, u.id); u.deposit_address = dep;
    }
    // Holder Credit earned by this wallet before it ever signed in.
    const p = pending.get(h);
    if (p && p.amount > 0) { db.transaction(() => { dropPending.run(h); billing.addCredit(u.id, p.amount / 1e6, 'Holder Credit earned before sign-in'); })(); }
    const token = sign({ uid: u.id, address: addr, exp: now + SESSION_TTL });
    return { user: u, address: addr, token };
  }

  // API keys: glim_ + 48 hex chars, stored as sha256 only.
  const insKey = db.prepare('INSERT INTO api_keys(id, user_id, name, prefix, last4, hash, created) VALUES(?, ?, ?, ?, ?, ?, ?)');
  const keyByHash = db.prepare('SELECT k.*, u.id AS uid FROM api_keys k JOIN users u ON u.id = k.user_id WHERE k.hash = ? AND k.revoked = 0');
  function createKey(uid, name) {
    const secret = 'glim_' + crypto.randomBytes(24).toString('hex');
    const k = { id: 'key_' + crypto.randomBytes(8).toString('hex'), name: String(name || 'Untitled key').slice(0, 80), prefix: secret.slice(0, 9), last4: secret.slice(-4), created: Date.now() };
    insKey.run(k.id, uid, k.name, k.prefix, k.last4, sha256(secret), k.created);
    return { secret, key: { ...k, lastUsed: null, revoked: false, spend: 0 } };
  }
  const verifyKey = secret => (typeof secret === 'string' && secret.startsWith('glim_') ? keyByHash.get(sha256(secret)) || null : null);
  const revokeKey = (uid, kid) => db.prepare('UPDATE api_keys SET revoked = 1 WHERE id = ? AND user_id = ?').run(kid, uid).changes > 0;

  return { nonce, verify, sign, unsign, createKey, verifyKey, revokeKey };
}
