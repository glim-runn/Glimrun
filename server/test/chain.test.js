import test from 'node:test';
import assert from 'node:assert/strict';
import { HDKey } from 'viem/accounts';
import { mnemonicToSeedSync } from '@scure/bip39';
import { makeApp, signIn } from './helpers.js';
import { createDepositWatcher } from '../src/chain/deposits.js';
import { createHolderJobs, computeSweep } from '../src/chain/holders.js';

const XPUB = HDKey.fromMasterSeed(mnemonicToSeedSync('test test test test test test test test test test test junk')).derive("m/44'/60'/0'").publicExtendedKey;
const USDG = '0x1111111111111111111111111111111111111111', GLIM = '0x2222222222222222222222222222222222222222';
const WALLET = '0x3333333333333333333333333333333333333333', PAIR = '0x4444444444444444444444444444444444444444';
const tx = (n, i = 0) => '0x' + n.toString(16).padStart(64, '0') + ':' + i;

// Minimal RPC double: logs are filtered by contract address and block range like a real node.
function fakeRpc({ head = 100n, logs = [], timestamps = {} } = {}) {
  const calls = [];
  return {
    calls, head,
    async getBlockNumber() { return this.head; },
    async getLogs({ address, fromBlock, toBlock, args }) {
      calls.push({ address, fromBlock, toBlock });
      return logs.filter(l => l.address.toLowerCase() === address.toLowerCase() && l.blockNumber >= fromBlock && l.blockNumber <= toBlock && (!args?.to || l.args.to.toLowerCase() === args.to.toLowerCase()));
    },
    async getBlock({ blockNumber }) { return { timestamp: BigInt(Math.floor((timestamps[blockNumber] ?? 0) / 1000)) }; },
    async readContract() { throw new Error('not used with a fixed price'); },
  };
}
const transfer = (address, from, to, value, blockNumber, n) => ({ address, args: { from, to, value }, blockNumber, transactionHash: tx(n).split(':')[0], logIndex: 0 });

test('deposit watcher credits USDG sent to a user deposit address once, after confirmations', async () => {
  const ctx = makeApp({ env: { DEPOSIT_XPUB: XPUB, RPC_URL: 'http://rpc', USDG_ADDRESS: USDG, DEPOSIT_CONFIRMATIONS: '12', CHAIN_START_BLOCK: '1' } });
  const s = await signIn(ctx);
  const dep = s.body.depositAddress;
  const rpc = fakeRpc({ head: 100n, logs: [
    transfer(USDG, '0x9999999999999999999999999999999999999999', dep, 25_500000n, 50n, 1),          // 25.5 USDG, confirmed
    transfer(USDG, '0x9999999999999999999999999999999999999999', '0x5555555555555555555555555555555555555555', 9n, 60n, 2), // not ours
    transfer(USDG, '0x9999999999999999999999999999999999999999', dep, 4_000000n, 95n, 3),           // only 5 confirmations
  ] });
  const w = createDepositWatcher({ db: ctx.db, cfg: ctx.cfg, client: rpc, billing: ctx.billing });
  assert.equal(await w.tick(), 1);
  assert.equal(ctx.billing.funds(s.user.id).balance, 25.5);
  assert.equal(await w.tick(), 0); // idempotent, nothing new
  rpc.head = 120n;                  // block 95 is now confirmed
  assert.equal(await w.tick(), 1);
  assert.equal(ctx.billing.funds(s.user.id).balance, 29.5);
  // replaying the whole range never double-credits
  ctx.db.state.set('deposits.next', '1');
  assert.equal(await w.tick(), 0);
  assert.equal(ctx.billing.funds(s.user.id).balance, 29.5);
});

test('sweep math: pro rata among wallets worth at least the minimum', () => {
  const avg = new Map([['a', 6000], ['b', 3000], ['c', 1000], ['d', 0]]); // tokens
  const r = computeSweep({ avg, price: 0.01, minUsd: 20, poolMicros: 9_000000 }); // c is worth $10, below $20
  assert.equal(r.eligible, 2);
  assert.equal(r.payouts.get('a'), 6_000000);
  assert.equal(r.payouts.get('b'), 3_000000);
  assert.ok(!r.payouts.has('c') && !r.payouts.has('d'));
  assert.equal(r.paid, 9_000000);
  assert.equal(computeSweep({ avg, price: 0.01, minUsd: 20, poolMicros: 0 }).paid, 0);
});

test('holder jobs: index transfers, snapshot, and pay a finished hour to users or pending credit', async () => {
  const H = 3600e3, hour = Date.UTC(2026, 10, 29, 10), D = 10n ** 18n;
  const ctx = makeApp({ env: { RPC_URL: 'http://rpc', USDG_ADDRESS: USDG, GLIM_TOKEN_ADDRESS: GLIM, HOLDER_CREDIT_WALLET: WALLET, GLIM_PAIR_ADDRESS: PAIR, GLIM_PRICE_SOURCE: '0.01', HOLDER_MIN_USD: '20', DEPOSIT_CONFIRMATIONS: '0', CHAIN_START_BLOCK: '1' } });
  const alice = await signIn(ctx);                        // a Glim user
  const bob = '0x6666666666666666666666666666666666666666'; // holds $GLIM, has never signed in
  const ZERO = '0x0000000000000000000000000000000000000000';
  const rpc = fakeRpc({ head: 10n, timestamps: { 5: hour + 10 * 60e3 }, logs: [
    transfer(GLIM, ZERO, PAIR, 1_000_000n * D, 1n, 10),
    transfer(GLIM, PAIR, alice.account.address, 6000n * D, 2n, 11),   // $60 at $0.01
    transfer(GLIM, PAIR, bob, 3000n * D, 3n, 12),                        // $30
    transfer(GLIM, PAIR, '0x7777777777777777777777777777777777777777', 500n * D, 4n, 13), // $5, below the floor
    transfer(USDG, PAIR, WALLET, 0n, 4n, 14),
    transfer(USDG, '0x8888888888888888888888888888888888888888', WALLET, 3_000000n, 5n, 15), // $3 of tax this hour
  ] });
  const jobs = createHolderJobs({ db: ctx.db, cfg: ctx.cfg, client: rpc, billing: ctx.billing });
  await jobs.index();
  assert.equal(jobs.tokensOf(alice.account.address), 6000);
  assert.equal(jobs.tokensOf(PAIR), 1_000_000 - 9500);
  for (let m = 0; m < 60; m += 5) jobs.snapshot(hour + m * 60e3);
  const r = await jobs.sweepHour(hour);
  assert.equal(r.pool, 3_000000); assert.equal(r.eligible, 2); assert.equal(r.paid, 3_000000);
  assert.equal(ctx.billing.funds(alice.user.id).credit, 2);   // 6000 / 9000 of $3
  assert.equal(await jobs.sweepHour(hour), null);              // idempotent
  // bob's $1 waits as pending credit and is paid when bob first signs in
  assert.equal(ctx.db.prepare('SELECT amount FROM pending_credit').get().amount, 1_000000);
  const ledger = await (await ctx.app.request('/api/ledger?type=credit', { headers: { cookie: alice.cookie } })).json();
  assert.equal(ledger[0].amount, 2);
  const me = await (await ctx.app.request('/api/me', { headers: { cookie: alice.cookie } })).json();
  assert.equal(me.credit, 2);
});

test('holder tick pays every finished hour once and never the current one', async () => {
  const H = 3600e3, D = 10n ** 18n;
  const ctx = makeApp({ env: { RPC_URL: 'http://rpc', USDG_ADDRESS: USDG, GLIM_TOKEN_ADDRESS: GLIM, HOLDER_CREDIT_WALLET: WALLET, GLIM_PRICE_SOURCE: '1', DEPOSIT_CONFIRMATIONS: '0', CHAIN_START_BLOCK: '1' } });
  const a = await signIn(ctx);
  const rpc = fakeRpc({ head: 2n, logs: [transfer(GLIM, '0x0000000000000000000000000000000000000000', a.account.address, 100n * D, 1n, 1)] });
  const jobs = createHolderJobs({ db: ctx.db, cfg: ctx.cfg, client: rpc, billing: ctx.billing });
  const t0 = Date.UTC(2026, 10, 29, 8, 30);
  await jobs.tick(t0);            // first snapshot in hour 08
  await jobs.tick(t0 + H);        // hour 09: pays hour 08
  await jobs.tick(t0 + H + 60e3); // same hour: nothing new
  const sweeps = ctx.db.prepare('SELECT hour FROM sweeps ORDER BY hour').all().map(r => r.hour);
  assert.deepEqual(sweeps, [Date.UTC(2026, 10, 29, 8)]);
});
