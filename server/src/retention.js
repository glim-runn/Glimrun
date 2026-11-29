// Retention: usage rows older than 90 days become daily totals; content-free error logs last 7 days.
const DAY = 86400e3;
export function runRetention(db, now = Date.now()) {
  const cutoff = now - 90 * DAY;
  const rolled = db.transaction(() => {
    db.prepare(`INSERT INTO usage_daily(day, user_id, model, kind, calls, tin, tout, units, cost, list)
      SELECT date(t / 1000, 'unixepoch'), user_id, model, kind, COUNT(*), SUM(tin), SUM(tout), SUM(units), SUM(cost), SUM(list) FROM usage WHERE t < ?
      GROUP BY 1, 2, 3, 4
      ON CONFLICT(day, user_id, model, kind) DO UPDATE SET calls = calls + excluded.calls, tin = COALESCE(tin, 0) + COALESCE(excluded.tin, 0),
        tout = COALESCE(tout, 0) + COALESCE(excluded.tout, 0), units = COALESCE(units, 0) + COALESCE(excluded.units, 0),
        cost = cost + excluded.cost, list = COALESCE(list, 0) + COALESCE(excluded.list, 0)`).run(cutoff);
    return db.prepare('DELETE FROM usage WHERE t < ?').run(cutoff).changes;
  })();
  const errors = db.prepare('DELETE FROM error_log WHERE t < ?').run(now - 7 * DAY).changes;
  return { rolled, errors };
}
