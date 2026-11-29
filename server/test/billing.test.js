import test from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../src/db.js';
import { createBilling, BillingError } from '../src/billing.js';
import { runRetention } from '../src/retention.js';

const setup = () => {
  const db = openDb(':memory:');
  db.prepare("INSERT INTO users(addr_hash, created) VALUES('h1', 0)").run();
  return { db, b: createBilling(db) };
};

test('hold, then settle charges what was used and releases the rest', () => {
  const { db, b } = setup();
  b.deposit(1, 1);
  const h = b.hold(1, 0.6, { model: 'M', via: 'chat' });
  assert.equal(b.funds(1).spendable, 0.4); // held money is not spendable twice
  const s = b.settle(h.id, 0.0123, 0.03, { model: 'M', kind: 'chat', in: 10, out: 5, via: 'chat' });
  assert.deepEqual(s, { charged: 0.0123, released: 0.5877 });
  assert.equal(b.funds(1).balance, 0.9877);
  const types = db.prepare('SELECT type FROM ledger ORDER BY rowid').all().map(r => r.type);
  assert.deepEqual(types, ['deposit', 'hold', 'charge', 'release']);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM usage').get().n, 1);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM holds').get().n, 0);
});

test('a hold larger than the spendable balance is refused with 402', () => {
  const { b } = setup();
  b.deposit(1, 1);
  b.hold(1, 0.6);
  assert.throws(() => b.hold(1, 0.5), e => e instanceof BillingError && e.status === 402 && e.code === 'insufficient_balance');
});

test('a charge never exceeds its hold', () => {
  const { b } = setup();
  b.deposit(1, 1);
  const h = b.hold(1, 0.1);
  assert.equal(b.settle(h.id, 5, 5).charged, 0.1);
});

test('Holder Credit is spent before balance', () => {
  const { b } = setup();
  b.deposit(1, 1); b.addCredit(1, 0.05);
  const h = b.hold(1, 0.2);
  b.settle(h.id, 0.08, 0.1);
  assert.deepEqual([b.funds(1).credit, b.funds(1).balance], [0, 0.97]);
});

test('a failed call releases its hold in full', () => {
  const { db, b } = setup();
  b.deposit(1, 1);
  const h = b.hold(1, 0.3);
  assert.equal(b.release(h.id).released, 0.3);
  assert.equal(b.funds(1).spendable, 1);
  assert.equal(b.settle(h.id, 0.1, 0.1), null); // settling an already released hold does nothing
  assert.equal(db.prepare("SELECT COUNT(*) n FROM ledger WHERE type = 'charge'").get().n, 0);
});

test('retention rolls usage older than 90 days into daily totals and drops old error logs', () => {
  const { db, b } = setup();
  const now = Date.UTC(2026, 10, 29), old = now - 100 * 86400e3;
  const ins = db.prepare('INSERT INTO usage(user_id, t, model, kind, tin, tout, cost, list, via) VALUES(1, ?, ?, ?, ?, ?, ?, ?, ?)');
  ins.run(old, 'M', 'chat', 10, 5, 100, 200, 'api'); ins.run(old + 1000, 'M', 'chat', 20, 5, 50, 100, 'api'); ins.run(now - 1000, 'M', 'chat', 1, 1, 1, 2, 'api');
  db.prepare('INSERT INTO error_log(t, route, status, code) VALUES(?, ?, ?, ?)').run(now - 8 * 86400e3, 'POST /v1/x', 502, 'upstream_error');
  const r = runRetention(db, now);
  assert.deepEqual(r, { rolled: 2, errors: 1 });
  const d = db.prepare('SELECT * FROM usage_daily').get();
  assert.deepEqual([d.calls, d.tin, d.cost], [2, 30, 150]);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM usage').get().n, 1);
});
