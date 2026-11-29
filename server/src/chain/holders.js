// $GLIM holder index, 5-minute snapshots and the hourly Holder Credit sweep.
import { parseAbiItem, getAddress } from 'viem';
import { TRANSFER } from './deposits.js';
import { addrHash } from '../auth.js';

const STEP = 2000n, HOUR = 3600e3;
const ZERO = '0x0000000000000000000000000000000000000000', DEAD = '0x000000000000000000000000000000000000dead';
const PAIR_ABI = [
  { type: 'function', name: 'getReserves', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint112' }, { type: 'uint112' }, { type: 'uint32' }] },
  { type: 'function', name: 'token0', stateMutability: 'view', inputs: [], outputs: [{ type: 'address' }] },
];

// Pure sweep math. avg: Map(address -> average $GLIM held over the hour, in tokens). Returns micro-USD payouts.
// A wallet qualifies when avg * price >= minUsd; qualifying wallets split the pool in proportion to avg.
export function computeSweep({ avg, price, minUsd, poolMicros }) {
  const eligible = [...avg].filter(([, v]) => v > 0 && v * price >= minUsd);
  const total = eligible.reduce((s, [, v]) => s + v, 0);
  const payouts = new Map();
  if (!total || poolMicros <= 0) return { payouts, eligible: eligible.length, paid: 0 };
  let paid = 0;
  for (const [a, v] of eligible) { const p = Math.floor(poolMicros * v / total); if (p > 0) { payouts.set(a, p); paid += p; } }
  return { payouts, eligible: eligible.length, paid };
}

export function createHolderJobs({ db, cfg, client, billing, log = () => {} }) {
  const c = cfg.chain, glim = getAddress(c.glimToken), usdg = getAddress(c.usdg), wallet = c.holderWallet.toLowerCase();
  const excluded = new Set([ZERO, DEAD, glim.toLowerCase(), wallet, ...(c.glimPair ? [c.glimPair.toLowerCase()] : []), ...c.excludedHolders]);
  const gdiv = 10 ** c.glimDecimals, udiv = 10 ** c.usdgDecimals;
  const getBal = db.prepare('SELECT raw FROM glim_balances WHERE address = ?');
  const setBal = db.prepare('INSERT INTO glim_balances(address, raw) VALUES(?, ?) ON CONFLICT(address) DO UPDATE SET raw = excluded.raw');
  const insInflow = db.prepare('INSERT OR IGNORE INTO holder_inflows(id, t, amount, block) VALUES(?, ?, ?, ?)');
  const blockTime = new Map();
  const tsOf = async n => { if (!blockTime.has(n)) { const b = await client.getBlock({ blockNumber: n }); blockTime.set(n, Number(b.timestamp) * 1000); if (blockTime.size > 5000) blockTime.clear(); } return blockTime.get(n); };

  async function index() {
    const head = await client.getBlockNumber(), safe = head - BigInt(c.confirmations);
    if (safe < 0n) return;
    const stored = db.state.get('holders.next');
    let from = stored != null ? BigInt(stored) : (c.startBlock ?? 0n);
    while (from <= safe) {
      const to = from + STEP - 1n < safe ? from + STEP - 1n : safe;
      const [glimLogs, usdgLogs] = await Promise.all([
        client.getLogs({ address: glim, event: TRANSFER, fromBlock: from, toBlock: to }),
        client.getLogs({ address: usdg, event: TRANSFER, args: { to: getAddress(c.holderWallet) }, fromBlock: from, toBlock: to }),
      ]);
      const inflows = [];
      for (const l of usdgLogs) if (String(l.args.to).toLowerCase() === wallet) inflows.push([`${l.transactionHash}:${l.logIndex}`, await tsOf(l.blockNumber), Math.round(Number(l.args.value) / udiv * 1e6), Number(l.blockNumber)]);
      db.transaction(() => {
        for (const l of glimLogs) {
          const v = BigInt(l.args.value), f = String(l.args.from).toLowerCase(), t = String(l.args.to).toLowerCase();
          if (f !== ZERO) setBal.run(f, (BigInt(getBal.get(f)?.raw || '0') - v).toString());
          setBal.run(t, (BigInt(getBal.get(t)?.raw || '0') + v).toString());
        }
        for (const r of inflows) insInflow.run(...r);
        db.state.set('holders.next', (to + 1n).toString());
      })();
      from = to + 1n;
    }
  }

  function snapshot(t = Date.now()) {
    const rows = db.prepare("SELECT address, raw FROM glim_balances WHERE raw != '0'").all().filter(r => !excluded.has(r.address) && BigInt(r.raw) > 0n);
    const ins = db.prepare('INSERT INTO holder_snapshots(t, address, raw) VALUES(?, ?, ?)');
    db.transaction(() => { for (const r of rows) ins.run(t, r.address, r.raw); db.state.set('holders.lastSnapshot', t); })();
    return rows.length;
  }

  async function price() {
    const fixed = Number(c.priceSource);
    if (!Number.isNaN(fixed) && c.priceSource !== 'pair') return fixed;
    const [[r0, r1], t0] = await Promise.all([
      client.readContract({ address: getAddress(c.glimPair), abi: PAIR_ABI, functionName: 'getReserves' }),
      client.readContract({ address: getAddress(c.glimPair), abi: PAIR_ABI, functionName: 'token0' }),
    ]);
    const glimIs0 = t0.toLowerCase() === glim.toLowerCase();
    const g = Number(glimIs0 ? r0 : r1) / gdiv, u = Number(glimIs0 ? r1 : r0) / udiv;
    return g > 0 ? u / g : 0;
  }

  // Pay one finished hour. Idempotent per hour.
  async function sweepHour(hourStart) {
    if (db.prepare('SELECT 1 FROM sweeps WHERE hour = ?').get(hourStart)) return null;
    const end = hourStart + HOUR;
    const pool = db.prepare('SELECT COALESCE(SUM(amount), 0) s FROM holder_inflows WHERE t >= ? AND t < ?').get(hourStart, end).s;
    const times = db.prepare('SELECT DISTINCT t FROM holder_snapshots WHERE t >= ? AND t < ?').all(hourStart, end).map(r => r.t);
    const avg = new Map();
    if (times.length) {
      for (const r of db.prepare('SELECT address, raw FROM holder_snapshots WHERE t >= ? AND t < ?').all(hourStart, end)) avg.set(r.address, (avg.get(r.address) || 0) + Number(BigInt(r.raw)) / gdiv);
      for (const [a, v] of avg) avg.set(a, v / times.length); // a missing snapshot counts as zero
    }
    const p = times.length ? await price() : 0;
    const { payouts, eligible, paid } = computeSweep({ avg, price: p, minUsd: c.holderMinUsd, poolMicros: pool });
    const userByHash = db.prepare('SELECT id FROM users WHERE addr_hash = ?');
    const pend = db.prepare('INSERT INTO pending_credit(addr_hash, amount) VALUES(?, ?) ON CONFLICT(addr_hash) DO UPDATE SET amount = amount + excluded.amount');
    const label = `Holder Credit, ${new Date(hourStart).toISOString().slice(0, 13)}:00 UTC`;
    db.transaction(() => {
      for (const [addr, micros] of payouts) {
        const h = addrHash(addr), u = userByHash.get(h);
        if (u) billing.addCredit(u.id, micros / 1e6, label); else pend.run(h, micros);
      }
      db.prepare('INSERT INTO sweeps(hour, pool, paid, holders, price, t) VALUES(?, ?, ?, ?, ?, ?)').run(hourStart, pool, paid, eligible, p, Date.now());
    })();
    log(`sweep ${label}: pool $${pool / 1e6}, paid $${paid / 1e6} to ${eligible}`);
    return { pool, paid, eligible, price: p };
  }

  // Every 5 minutes: index, snapshot, and pay any finished hour that has snapshots and no sweep yet.
  async function tick(now = Date.now()) {
    await index();
    snapshot(now);
    const thisHour = Math.floor(now / HOUR) * HOUR;
    const first = db.prepare('SELECT MIN(t) m FROM holder_snapshots').get().m;
    if (first == null) return;
    const lastSwept = db.prepare('SELECT MAX(hour) h FROM sweeps').get().h;
    for (let h = lastSwept != null ? lastSwept + HOUR : Math.floor(first / HOUR) * HOUR; h < thisHour; h += HOUR) await sweepHour(h);
    db.prepare('DELETE FROM holder_snapshots WHERE t < ?').run(thisHour - 48 * HOUR);
  }

  const tokensOf = address => { const r = getBal.get(String(address).toLowerCase()); return r ? Number(BigInt(r.raw)) / gdiv : 0; };
  return { index, snapshot, sweepHour, tick, price, tokensOf };
}
