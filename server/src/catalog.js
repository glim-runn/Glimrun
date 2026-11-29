// The model catalog is single-sourced from the site's data.js, evaluated in a sandbox with a stub window.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

export function loadCatalog(staticDir) {
  const file = path.join(staticDir, 'data.js');
  const code = fs.readFileSync(file, 'utf8');
  const sandbox = { window: {}, console };
  vm.runInNewContext(code, sandbox, { filename: file, timeout: 2000 });
  const D = sandbox.window.GlimData;
  if (!D?.M?.length) throw new Error(`No models found in ${file}`);
  const models = D.M.map(m => ({ ...m }));
  const byKey = new Map();
  for (const m of models) {
    byKey.set(m.id.toLowerCase(), m);
    byKey.set(m.name.toLowerCase(), m);
    if (m.anthropicId) byKey.set(m.anthropicId, m);
  }
  return {
    models,
    find: key => (key ? byKey.get(String(key).toLowerCase().trim()) || null : null),
    // USD cost and list for a call. Chat: tokens in/out. Media: `tin` is the number of units.
    estimate(m, tin, tout = 0) {
      if (m.kind !== 'chat') return { cost: m.pin * tin, list: (m.lin ?? m.pin) * tin };
      return { cost: (tin * m.pin + tout * m.pout) / 1e6, list: (tin * m.lin + tout * m.lout) / 1e6 };
    },
    avgBelowList() {
      const w = models.filter(m => m.lin);
      return Math.round(w.reduce((s, m) => s + (1 - m.pin / m.lin), 0) / w.length * 100);
    },
  };
}
