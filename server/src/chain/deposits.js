// USDC deposit watcher: credits each user's deposit address after N confirmations, once per txHash:logIndex.
import { parseAbiItem, getAddress } from 'viem';

export const TRANSFER = parseAbiItem('event Transfer(address indexed from, address indexed to, uint256 value)');
const STEP = 2000n;

export function createDepositWatcher({ db, cfg, client, billing, log = () => {} }) {
  const c = { ...cfg.chain, ...(cfg.deposit || {}) }, usdc = getAddress(c.usdc), div = 10 ** c.usdcDecimals;
  const insDeposit = db.prepare('INSERT OR IGNORE INTO deposits(id, user_id, t, amount, block) VALUES(?, ?, ?, ?, ?)');
  const credit = db.transaction((dep, uid, usd, block) => {
    if (insDeposit.run(dep, uid, Date.now(), Math.round(usd * 1e6), Number(block)).changes === 0) return false; // already credited
    billing.deposit(uid, usd, `USDC deposit ${dep.slice(0, 10)}…`, 'dep_' + dep);
    return true;
  });

  async function tick() {
    const head = await client.getBlockNumber();
    const safe = head - BigInt(c.confirmations);
    if (safe < 0n) return 0;
    const stored = db.state.get('deposits.next');
    let from = stored != null ? BigInt(stored) : (c.startBlock ?? safe);
    let credited = 0;
    while (from <= safe) {
      const to = from + STEP - 1n < safe ? from + STEP - 1n : safe;
      const addrs = new Map(db.prepare('SELECT id, deposit_address FROM users WHERE deposit_address IS NOT NULL').all().map(r => [r.deposit_address.toLowerCase(), r.id]));
      const logs = addrs.size ? await client.getLogs({ address: usdc, event: TRANSFER, fromBlock: from, toBlock: to }) : [];
      for (const l of logs) {
        const uid = addrs.get(String(l.args.to).toLowerCase()); if (!uid) continue;
        const usd = Number(l.args.value) / div;
        if (usd > 0 && credit(`${l.transactionHash}:${l.logIndex}`, uid, usd, l.blockNumber)) { credited++; log(`deposit credited: user ${uid}, $${usd}`); }
      }
      db.state.set('deposits.next', (to + 1n).toString());
      from = to + 1n;
    }
    return credited;
  }
  return { tick };
}
