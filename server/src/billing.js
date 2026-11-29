// Holds, charges, releases, deposits and credits. Every money movement runs in one SQLite transaction.
import crypto from 'node:crypto';
import { toMicros, fromMicros } from './db.js';

export class BillingError extends Error {
  constructor(message, status = 402, code = 'insufficient_balance') { super(message); this.status = status; this.code = code; }
}
const id = p => p + crypto.randomBytes(9).toString('base64url');

export function createBilling(db) {
  const getUser = db.prepare('SELECT * FROM users WHERE id = ?');
  const insLedger = db.prepare('INSERT INTO ledger(id, user_id, t, type, amount, list, note, hold) VALUES(?, ?, ?, ?, ?, ?, ?, ?)');
  const setFunds = db.prepare('UPDATE users SET balance = ?, credit = ? WHERE id = ?');
  const insHold = db.prepare('INSERT INTO holds(id, user_id, t, amount, model, via) VALUES(?, ?, ?, ?, ?, ?)');
  const getHold = db.prepare('SELECT * FROM holds WHERE id = ?');
  const delHold = db.prepare('DELETE FROM holds WHERE id = ?');
  const insUsage = db.prepare('INSERT INTO usage(user_id, t, model, kind, tin, tout, units, cost, list, via, key_id, source) VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  const keySpend = db.prepare('UPDATE api_keys SET spend = spend + ?, last_used = ? WHERE id = ?');

  // Money already promised to open holds is not spendable again.
  const heldSum = db.prepare('SELECT COALESCE(SUM(amount), 0) s FROM holds WHERE user_id = ?');
  const spendableMicros = uid => { const u = getUser.get(uid); return u ? u.balance + u.credit - heldSum.get(uid).s : 0; };

  const hold = db.transaction((uid, usd, meta = {}) => {
    const amount = Math.max(1, toMicros(usd));
    const avail = spendableMicros(uid);
    if (amount > avail) throw new BillingError(`Your spendable balance is $${fromMicros(avail).toFixed(4)}, and this call holds up to $${fromMicros(amount).toFixed(4)}. Top up to continue.`);
    const hid = id('hold_'), t = Date.now();
    insHold.run(hid, uid, t, amount, meta.model || null, meta.via || null);
    insLedger.run(hid, uid, t, 'hold', amount, null, meta.model || '', null);
    return { id: hid, amount: fromMicros(amount) };
  });

  // Charge what was used (capped at the hold), spend Holder Credit first, release the rest, record usage.
  const settle = db.transaction((holdId, costUsd, listUsd, row = null) => {
    const h = getHold.get(holdId); if (!h) return null;
    delHold.run(holdId);
    const u = getUser.get(h.user_id), t = Date.now();
    const charge = Math.min(Math.max(0, toMicros(costUsd)), h.amount), list = listUsd == null ? null : toMicros(listUsd);
    const fromCredit = Math.min(u.credit, charge);
    setFunds.run(u.balance - (charge - fromCredit), u.credit - fromCredit, u.id);
    insLedger.run(id('tx_'), u.id, t, 'charge', charge, list, h.model || '', holdId);
    if (h.amount - charge > 0) insLedger.run(id('tx_'), u.id, t, 'release', h.amount - charge, null, h.model || '', holdId);
    if (row) {
      insUsage.run(u.id, t, row.model, row.kind, row.in ?? null, row.out ?? null, row.units ?? null, charge, list, row.via || null, row.keyId || null, row.source || null);
      if (row.keyId) keySpend.run(charge, t, row.keyId);
    }
    return { charged: fromMicros(charge), released: fromMicros(h.amount - charge) };
  });

  const release = db.transaction((holdId, note = 'failed, released in full') => {
    const h = getHold.get(holdId); if (!h) return null;
    delHold.run(holdId);
    insLedger.run(id('tx_'), h.user_id, Date.now(), 'release', h.amount, null, `${h.model || ''} (${note})`, holdId);
    return { released: fromMicros(h.amount) };
  });

  const deposit = db.transaction((uid, usd, note = 'USDG deposit', ledgerId = null) => {
    const u = getUser.get(uid), amt = toMicros(usd);
    setFunds.run(u.balance + amt, u.credit, uid);
    insLedger.run(ledgerId || id('tx_'), uid, Date.now(), 'deposit', amt, null, note, null);
  });

  const addCredit = db.transaction((uid, usd, note = 'Holder Credit') => {
    const u = getUser.get(uid), amt = toMicros(usd);
    if (amt <= 0) return;
    setFunds.run(u.balance, u.credit + amt, uid);
    insLedger.run(id('tx_'), uid, Date.now(), 'credit', amt, null, note, null);
  });

  const funds = uid => {
    const u = getUser.get(uid);
    return { balance: fromMicros(u.balance), credit: fromMicros(u.credit), spendable: fromMicros(spendableMicros(uid)) };
  };

  return { hold, settle, release, deposit, addCredit, funds, spendableMicros };
}
