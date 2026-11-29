// Fixed-window rate limits kept in memory (one process). Returns seconds to wait, or 0.
export function createLimiter({ limit, windowMs }) {
  const hits = new Map();
  setInterval(() => { const now = Date.now(); for (const [k, v] of hits) if (v.reset <= now) hits.delete(k); }, windowMs).unref();
  return key => {
    const now = Date.now(); let h = hits.get(key);
    if (!h || h.reset <= now) { h = { n: 0, reset: now + windowMs }; hits.set(key, h); }
    h.n++;
    return h.n > limit ? Math.ceil((h.reset - now) / 1000) : 0;
  };
}
