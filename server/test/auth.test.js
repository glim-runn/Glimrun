import test from 'node:test';
import assert from 'node:assert/strict';
import { privateKeyToAccount, generatePrivateKey, mnemonicToAccount, HDKey } from 'viem/accounts';
import { mnemonicToSeedSync } from '@scure/bip39';
import { makeApp, json, signIn } from './helpers.js';
import { deriveDepositAddress, addrHash } from '../src/auth.js';

test('wallet sign-in with a real signature sets a session; /api/me works', async () => {
  const ctx = makeApp();
  const { cookie, account, body } = await signIn(ctx);
  assert.equal(body.address, account.address);
  const me = await (await ctx.app.request('/api/me', { headers: { cookie } })).json();
  assert.equal(me.address, account.address);
  assert.equal(me.balance, 0);
  // the address itself is never stored, only its hash
  const row = ctx.db.prepare('SELECT * FROM users').get();
  assert.equal(row.addr_hash, addrHash(account.address));
  assert.ok(!JSON.stringify(row).toLowerCase().includes(account.address.slice(2).toLowerCase()));
});

test('a signature from another wallet, or a reused nonce, is refused', async () => {
  const ctx = makeApp();
  const a = privateKeyToAccount(generatePrivateKey()), b = privateKeyToAccount(generatePrivateKey());
  const n = await (await ctx.app.request('/api/auth/nonce', json('POST', { address: a.address }))).json();
  const bad = await b.signMessage({ message: n.message });
  assert.equal((await ctx.app.request('/api/auth/verify', json('POST', { address: a.address, signature: bad }))).status, 401);
  // the nonce was consumed by the failed attempt, so even the right signature now fails
  const good = await a.signMessage({ message: n.message });
  assert.equal((await ctx.app.request('/api/auth/verify', json('POST', { address: a.address, signature: good }))).status, 401);
});

test('a forged session cookie is refused', async () => {
  const ctx = makeApp();
  const r = await ctx.app.request('/api/me', { headers: { cookie: 'glim_session=eyJ1aWQiOjF9.bad' } });
  assert.equal(r.status, 401);
});

test('deposit addresses derive from the xpub, one per user', async () => {
  const seed = mnemonicToSeedSync('test test test test test test test test test test test junk');
  const xpub = HDKey.fromMasterSeed(seed).derive("m/44'/60'/0'").publicExtendedKey;
  // index 0 under m/44'/60'/0'/0 is the well-known first account of this mnemonic
  assert.equal(deriveDepositAddress(xpub, 0), mnemonicToAccount('test test test test test test test test test test test junk').address);
  const ctx = makeApp({ env: { DEPOSIT_XPUB: xpub } });
  const one = await signIn(ctx), two = await signIn(ctx);
  assert.ok(one.body.depositAddress && two.body.depositAddress);
  assert.notEqual(one.body.depositAddress, two.body.depositAddress);
});

test('API keys: create shows the secret once, verify works, revoke stops it', async () => {
  const ctx = makeApp();
  const { cookie } = await signIn(ctx);
  const created = await (await ctx.app.request('/api/keys', json('POST', { name: 'ci' }, { cookie }))).json();
  assert.match(created.secret, /^glim_[0-9a-f]{48}$/);
  const list = await (await ctx.app.request('/api/keys', { headers: { cookie } })).json();
  assert.equal(list.length, 1); assert.equal(list[0].name, 'ci'); assert.ok(!('secret' in list[0]) && !('hash' in list[0]));
  assert.equal((await ctx.app.request('/v1/balance', { headers: { authorization: 'Bearer ' + created.secret } })).status, 200);
  assert.equal((await ctx.app.request('/api/keys/' + created.key.id, { method: 'DELETE', headers: { cookie } })).status, 200);
  assert.equal((await ctx.app.request('/v1/balance', { headers: { authorization: 'Bearer ' + created.secret } })).status, 401);
});

test('DEPOSIT_XPUB pasted with spaces, newlines or quotes still works; broken or private keys turn deposits off', async () => {
  const { cleanXpub } = await import('../src/config.js');
  const seed = mnemonicToSeedSync('test test test test test test test test test test test junk');
  const node = HDKey.fromMasterSeed(seed).derive("m/44'/60'/0'");
  const xpub = node.publicExtendedKey;
  const messy = `"${xpub.slice(0, 40)} \n ${xpub.slice(40)}"`;
  const warns = [];
  assert.equal(cleanXpub(messy, w => warns.push(w)), xpub);
  assert.equal(cleanXpub('xpub123 not valid', w => warns.push(w)), null);
  assert.equal(cleanXpub(node.privateExtendedKey, w => warns.push(w)), null);
  assert.equal(warns.length, 2);
  assert.match(warns[1], /PRIVATE/);
  // End to end: a messy xpub in the environment still gives a signed-in user a deposit address.
  const ctx = makeApp({ env: { DEPOSIT_XPUB: messy } });
  const r = await signIn(ctx);
  assert.match(r.body.depositAddress, /^0x[0-9a-fA-F]{40}$/);
});
