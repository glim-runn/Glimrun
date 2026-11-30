#!/usr/bin/env node
// Compares Glim's catalog (../../data.js) with OpenRouter's current prices and, with --write, updates it.
// Glim price = provider list price x (1 + GLIM_FEE), rounded UP to a millionth of a dollar, so Glim never sells below cost.
//
//   node scripts/refresh-prices.js                    report changes (exit code 2 when prices changed or models vanished)
//   node scripts/refresh-prices.js --write            update data.js and LIST_CHECKED
//   node scripts/refresh-prices.js --file models.json use a saved copy of https://openrouter.ai/api/v1/models
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const DATA = path.resolve(here, '../../data.js');
const args = process.argv.slice(2);
const WRITE = args.includes('--write');
const fileArg = args.includes('--file') ? args[args.indexOf('--file') + 1] : null;

// Load the catalog exactly as the site and server do.
const src = fs.readFileSync(DATA, 'utf8');
const sandbox = { window: {} };
vm.runInNewContext(src, sandbox, { filename: 'data.js' });
const { M, GLIM_FEE, IMAGE_TOKENS } = sandbox.window.GlimData;
const FEE_NUM = Math.round(GLIM_FEE * 1000); // fee in tenths of a percent, e.g. 100 for 10%

const or = fileArg ? JSON.parse(fs.readFileSync(fileArg, 'utf8'))
  : await (await fetch('https://openrouter.ai/api/v1/models')).json();
const byId = new Map(or.data.map(m => [m.id, m]));

// Exact money math in millionths of a dollar.
const micro = v => Math.round(v * 1e6);
const withFee = v => { const L = micro(v); return Math.floor((L * (1000 + FEE_NUM) + 999) / 1000) / 1e6; }; // ceil
const perM = s => s == null ? null : micro(Number(s) * 1e6) / 1e6; // USD per token -> USD per 1M tokens
const num = v => v == null ? 'null' : String(Number(v.toFixed(6)));

const changes = [], missing = [];
let out = src;
for (const m of M) {
  if (!m.available || !m.upstreamId) continue;
  const o = byId.get(m.upstreamId);
  if (!o) { missing.push(m); continue; }
  const p = o.pricing || {};
  let next;
  if (m.kind === 'image') {
    const img = { prompt: perM(p.prompt), text: perM(p.completion), image: perM(p.image_output) };
    if (img.image == null) { missing.push(m); continue; }
    const lin = micro(img.image * IMAGE_TOKENS / 1e6) / 1e6;
    next = { lin, lout: null, pin: withFee(lin), pout: null, img };
  } else {
    const lin = perM(p.prompt), lout = perM(p.completion);
    if (lin == null || lout == null) { missing.push(m); continue; }
    next = { lin, lout, pin: withFee(lin), pout: withFee(lout) };
  }
  const same = next.lin === m.lin && next.lout === m.lout && next.pin === m.pin && next.pout === m.pout
    && (!next.img || (m.img && ['prompt', 'text', 'image'].every(k => next.img[k] === m.img[k])));
  if (same) continue;
  changes.push({ name: m.name, from: `${m.lin}/${m.lout ?? '-'}`, to: `${next.lin}/${next.lout ?? '-'}`, pay: `${next.pin}/${next.pout ?? '-'}` });
  // Rewrite this model's line in data.js.
  const lineRe = new RegExp(`^(.*upstreamId: '${m.upstreamId.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}'.*)$`, 'm');
  out = out.replace(lineRe, line => {
    let l = line.replace(/lin: [^,]+, lout: [^,]+, pin: [^,]+, pout: [^,]+,/, `lin: ${num(next.lin)}, lout: ${num(next.lout)}, pin: ${num(next.pin)}, pout: ${num(next.pout)},`);
    if (next.img) l = l.replace(/img: \{[^}]*\}/, `img: { prompt: ${num(next.img.prompt)}, text: ${num(next.img.text)}, image: ${num(next.img.image)} }`);
    return l;
  });
}

if (changes.length) { console.log(`${changes.length} price change(s), list in -> out (Glim price after the ${GLIM_FEE * 100}% fee):`); console.table(changes); }
else console.log('All available models match OpenRouter\'s current prices.');
if (missing.length) {
  console.log(`\n${missing.length} model(s) no longer listed (or priced) on OpenRouter. Mark them route: 'soon' in data.js until replaced:`);
  missing.forEach(m => console.log('  - ' + m.name + '  (' + m.upstreamId + ')'));
}

if (WRITE && changes.length) {
  const today = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  out = out.replace(/const LIST_CHECKED = '[^']*';/, `const LIST_CHECKED = '${today}';`);
  // Sanity check: the rewritten file must still load and keep every model.
  const check = { window: {} };
  vm.runInNewContext(out, check, { filename: 'data.js' });
  if (check.window.GlimData.M.length !== M.length) throw new Error('Rewrite changed the number of models; data.js left untouched.');
  fs.writeFileSync(DATA, out);
  console.log(`\nUpdated data.js (LIST_CHECKED = ${today}). Commit it, then run deploy/vps/update.sh on the server.`);
} else if (changes.length) {
  console.log('\nRun again with --write to update data.js.');
}
process.exit(changes.length || missing.length ? 2 : 0);
