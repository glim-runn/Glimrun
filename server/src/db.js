// SQLite storage. Money is stored as integer micro-USD (1 USD = 1,000,000) so sums never drift.
import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

export const toMicros = usd => Math.round(Number(usd) * 1e6);
export const fromMicros = m => Math.round(Number(m || 0)) / 1e6;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  addr_hash TEXT NOT NULL UNIQUE,
  deposit_index INTEGER,
  deposit_address TEXT UNIQUE,
  balance INTEGER NOT NULL DEFAULT 0,
  credit INTEGER NOT NULL DEFAULT 0,
  created INTEGER NOT NULL,
  last_seen INTEGER
);
CREATE TABLE IF NOT EXISTS nonces (
  nonce TEXT PRIMARY KEY, address TEXT NOT NULL, message TEXT NOT NULL, expires INTEGER NOT NULL, used INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS api_keys (
  id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), name TEXT NOT NULL, prefix TEXT NOT NULL, last4 TEXT NOT NULL,
  hash TEXT NOT NULL UNIQUE, created INTEGER NOT NULL, last_used INTEGER, revoked INTEGER NOT NULL DEFAULT 0, spend INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS holds (
  id TEXT PRIMARY KEY, user_id INTEGER NOT NULL, t INTEGER NOT NULL, amount INTEGER NOT NULL, model TEXT, via TEXT
);
CREATE TABLE IF NOT EXISTS ledger (
  id TEXT PRIMARY KEY, user_id INTEGER NOT NULL, t INTEGER NOT NULL, type TEXT NOT NULL, amount INTEGER NOT NULL, list INTEGER, note TEXT, hold TEXT
);
CREATE INDEX IF NOT EXISTS ledger_user_t ON ledger(user_id, t);
CREATE TABLE IF NOT EXISTS usage (
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, t INTEGER NOT NULL, model TEXT NOT NULL, kind TEXT NOT NULL,
  tin INTEGER, tout INTEGER, units REAL, cost INTEGER NOT NULL, list INTEGER, via TEXT, key_id TEXT, source TEXT
);
CREATE INDEX IF NOT EXISTS usage_user_t ON usage(user_id, t);
CREATE INDEX IF NOT EXISTS usage_t ON usage(t);
CREATE TABLE IF NOT EXISTS usage_daily (
  day TEXT NOT NULL, user_id INTEGER NOT NULL, model TEXT NOT NULL, kind TEXT NOT NULL, calls INTEGER NOT NULL, tin INTEGER, tout INTEGER,
  units REAL, cost INTEGER NOT NULL, list INTEGER, PRIMARY KEY (day, user_id, model, kind)
);
CREATE TABLE IF NOT EXISTS error_log (t INTEGER NOT NULL, route TEXT, status INTEGER, code TEXT);
CREATE TABLE IF NOT EXISTS deposits (
  id TEXT PRIMARY KEY, user_id INTEGER NOT NULL, t INTEGER NOT NULL, amount INTEGER NOT NULL, block INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS chain_state (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS glim_balances (address TEXT PRIMARY KEY, raw TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS holder_snapshots (t INTEGER NOT NULL, address TEXT NOT NULL, raw TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS holder_snapshots_t ON holder_snapshots(t);
CREATE TABLE IF NOT EXISTS holder_inflows (id TEXT PRIMARY KEY, t INTEGER NOT NULL, amount INTEGER NOT NULL, block INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sweeps (hour INTEGER PRIMARY KEY, pool INTEGER NOT NULL, paid INTEGER NOT NULL, holders INTEGER NOT NULL, price REAL, t INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS pending_credit (addr_hash TEXT PRIMARY KEY, amount INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS media_jobs (
  id TEXT PRIMARY KEY, user_id INTEGER NOT NULL, kind TEXT NOT NULL, model TEXT NOT NULL, status TEXT NOT NULL, progress REAL NOT NULL DEFAULT 0,
  hold TEXT, cost INTEGER, mime TEXT, error TEXT, created INTEGER NOT NULL, key_id TEXT, via TEXT
);
`;

export function openDb(file) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');
  db.exec(SCHEMA);
  db.state = {
    get: key => db.prepare('SELECT value FROM chain_state WHERE key = ?').get(key)?.value ?? null,
    set: (key, value) => db.prepare('INSERT INTO chain_state(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, String(value)),
  };
  return db;
}
