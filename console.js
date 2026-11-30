/* Glim Console: keys, usage, billing, models, playground, Holder Credit and settings. Hash-routed. */
(() => {
const DEPNET = (window.GLIM_CONFIG && window.GLIM_CONFIG.deposits && window.GLIM_CONFIG.deposits.chainName) || 'HyperEVM';
const D = window.GlimData, S = window.Glim.site, { store, wallet, billing, keys, engine, ui } = S;
const LIVE = S.live.enabled;
let LCFG = {}; // live server feature flags from /api/config
if (LIVE) S.live.request('/api/config').then(c => { LCFG = c || {}; if (/^#?(billing|credit)/.test(location.hash)) render(); }).catch(() => {});
const syncGlim = (x, usd) => { const px = x.glimTokens > 0 && x.holdings > 0 ? x.holdings / x.glimTokens : 0.0032; x.holdings = usd; x.glimTokens = px > 0 ? Math.round(usd / px) : 0; };
const { $, $$, esc, shortAddr, ago } = S.util;
const BASE = S.live.enabled ? (S.live.base || location.origin) + '/v1' : 'https://glim.run/v1';
const SDK_URL = 'https://cdn.jsdelivr.net/npm/@anthropic-ai/sdk@1.7.0/+esm';
const view = $('#view'), side = $('#side'), shell = $('#shell');
const st = () => store.get();
const money = (v, d) => D.usd(v || 0, !v ? 2 : d ?? (Math.abs(v) < 1 ? 4 : 2));
const md = t => esc(t).replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>').replace(/`([^`\n]+)`/g, '<code>$1</code>').replace(/^- /gm, '• ');
const when = ts => new Date(ts).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
const kindIcon = k => `<svg class="kind" style="width:12px;height:12px;color:${D.KC[k]}"><use href="#${D.KI[k]}"/></svg>`;
const icon = id => `<svg><use href="#${id}"/></svg>`;

const ROUTES = [
  ['overview', 'Overview', 'i-bolt'], ['keys', 'API keys', 'i-key'], ['usage', 'Usage', 'i-chat'], ['billing', 'Billing', 'i-wallet'],
  ['models', 'Models', 'i-search'], ['playground', 'Playground', 'i-play'], ['credit', 'Holder Credit', 'i-coin'], ['settings', 'Settings', 'i-gear'],
];
const PUBLIC = new Set(['models']);

// ---------- helpers ----------
function download(name, text, type = 'text/csv') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
const csvCell = v => { const s = String(v ?? ''); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const toCSV = (head, rows) => [head, ...rows].map(r => r.map(csvCell).join(',')).join('\n');
function codeBlock(code) { return `<pre class="code-block"><button class="copy-btn" data-copy>Copy</button><code>${esc(code)}</code></pre>`; }
function snippets(modelId, keyHint, opts = {}) {
  const sys = opts.system, msgs = opts.messages || [{ role: 'user', content: 'Hello from Glim' }];
  const allMsgs = [...(sys ? [{ role: 'system', content: sys }] : []), ...msgs];
  const py = `from openai import OpenAI

client = OpenAI(
    base_url="${BASE}",
    api_key="${keyHint}",  # your Glim key
)

response = client.chat.completions.create(
    model="${modelId}",
    messages=${JSON.stringify(allMsgs, null, 4).replace(/\n/g, '\n    ')},
)
print(response.choices[0].message.content)`;
  const ts = `import OpenAI from "openai";

const client = new OpenAI({
  baseURL: "${BASE}",
  apiKey: process.env.GLIM_API_KEY, // ${keyHint}
});

const response = await client.chat.completions.create({
  model: "${modelId}",
  messages: ${JSON.stringify(allMsgs, null, 2).replace(/\n/g, '\n  ')},
});
console.log(response.choices[0].message.content);`;
  const curl = `curl ${BASE}/chat/completions \\
  -H "Authorization: Bearer $GLIM_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '${JSON.stringify({ model: modelId, messages: allMsgs }).replace(/'/g, "'\\''")}'`;
  return { Python: py, TypeScript: ts, cURL: curl };
}
function codeTabs(snips) {
  const names = Object.keys(snips);
  return `<div class="ctabs"><div class="code-tabs">${names.map((n, i) => `<button class="${i ? '' : 'on'}" data-ctab="${i}">${n}</button>`).join('')}</div>${names.map((n, i) => `<div data-cpane="${i}" ${i ? 'hidden' : ''}>${codeBlock(snips[n])}</div>`).join('')}</div>`;
}
function newestKey() { return [...st().keys].filter(k => !k.revoked).sort((a, b) => b.created - a.created)[0]; }
function keyHint() { const k = newestKey(); return k ? `${k.prefix}…${k.last4}` : 'glim_…'; }
function head(title, sub, acts = '') {
  return `<button class="btn sm side-toggle" data-side>${icon('i-menu')}Menu</button><div class="cv-head"><div><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div><div class="acts">${acts}</div></div>`;
}
function nextSweep() { const d = new Date(), left = 3600 - (d.getMinutes() * 60 + d.getSeconds()); return `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`; }
const sumBy = (arr, f) => arr.reduce((n, x) => n + (f(x) || 0), 0);

// ---------- sidebar ----------
function renderSide() {
  const s = st(), w = s.wallet, r = route().name;
  side.innerHTML = `<div class="cside-top">
      <div class="logo" style="font-size:16px"><svg data-logo></svg>glim console</div>
      ${w ? `<div class="lbl" style="margin-top:16px">Signed in</div><div class="addr"><span class="sq t-lime" style="width:6px;height:6px"></span>${shortAddr(w.address)}<span class="pill">${w.kind === 'demo' ? 'demo' : 'wallet'}</span></div>
      <div class="bal" data-val="bal">${money(s.balance, 2)}</div><div class="cred" data-live data-val="cred">+ ${money(s.credit, 4)} Holder Credit</div>
      <a class="btn sm" href="#billing">${icon('i-plus')}Top up</a>`
      : `<p class="muted" style="font-size:13px;margin-top:14px">Not signed in</p><button class="btn sm primary" data-connect>${icon('i-wallet')}Connect a wallet</button>`}
    </div>
    <div style="padding:8px 0">${ROUTES.map(([id, label, ic]) => `<a class="side-link${r === id ? ' on' : ''}" href="#${id}">${icon(ic)}${label}</a>`).join('')}</div>
    <div style="padding:0 0 8px"><div class="side-h">Apps</div><a class="side-link" href="chat.html">${icon('i-chat')}Glim Chat ↗</a><a class="side-link" href="docs.html">${icon('i-doc')}Docs ↗</a></div>
    <div class="cside-foot">Base URL<br><span class="mono" style="color:var(--text-2)">${BASE}</span></div>`;
  S.paintLogos(side);
}

// ---------- router ----------
function route() { const h = location.hash.replace(/^#/, '') || 'overview'; const [name, ...rest] = h.split('/'); return { name: ROUTES.some(r => r[0] === name) ? name : 'overview', arg: rest.join('/') }; }
let cleanup = [];
function render() {
  cleanup.forEach(f => f()); cleanup = [];
  shell.classList.remove('side-open');
  const r = route();
  renderSide();
  if (!st().wallet && !PUBLIC.has(r.name)) { renderSignIn(); return; }
  const fn = { overview, keys: keysView, usage, billing: billingView, models: r.arg ? modelDetail : models, playground, credit, settings }[r.name];
  fn(r.arg);
  view.scrollTop = 0;
}
addEventListener('hashchange', render);

// global delegation
view.addEventListener('click', e => {
  const t = e.target;
  if (t.closest('[data-side]')) shell.classList.toggle('side-open');
  const cp = t.closest('[data-copy]'); if (cp) ui.copy(cp.closest('pre').querySelector('code').textContent, cp);
  const tab = t.closest('[data-ctab]');
  if (tab) { const box = tab.closest('.ctabs'); $$('[data-ctab]', box).forEach(b => b.classList.toggle('on', b === tab)); $$('[data-cpane]', box).forEach(p => p.hidden = p.dataset.cpane !== tab.dataset.ctab); }
});
side.addEventListener('click', async e => { if (e.target.closest('[data-connect]')) { await wallet.connect(); render(); } if (e.target.closest('a')) shell.classList.remove('side-open'); });

// live sidebar values without clobbering the view
let lastAddr = st().wallet?.address;
store.on(s => {
  if (s.wallet?.address !== lastAddr) { lastAddr = s.wallet?.address; render(); return; }
  const b = $('[data-val=bal]', side), c = $('[data-val=cred]', side);
  if (b) b.textContent = money(s.balance, 2); if (c) c.textContent = `+ ${money(s.credit, 4)} Holder Credit`;
});

// ---------- sign in ----------
function renderSignIn() {
  view.innerHTML = `<div class="signin"><canvas class="scene signin-bg"></canvas><div class="signin-card">
    <div class="eyebrow"><svg class="t-lime"><use href="#i-wallet"/></svg>Glim Console</div>
    <h1>Connect a wallet</h1>
    <p>One signature signs you in. Your wallet is your account, stored only as a hash, with nothing else to fill in.</p>
    <button class="btn primary" data-go style="margin:0 auto">${icon('i-wallet')}Connect a wallet</button>
    <div class="chips"><span class="chip c-blue">no email</span><span class="chip c-blue">no password</span><span class="chip c-blue">no form</span></div>
    <p class="muted" style="font-size:12px;margin:18px 0 0">Just browsing? <a href="#models" style="color:var(--text-2);border-bottom:1px solid var(--edge-3)">See every model and its price</a></p>
  </div></div>`;
  window.Glim.mount($('.signin-bg', view), window.Glim.S.ring, { cell: 4, glow: .3 });
  $('[data-go]', view).onclick = async () => { const a = await wallet.connect(); if (a) render(); };
}

// ---------- overview ----------
function spendChart(rows, days = 30) {
  const day = 864e5, now = Date.now(), start = new Date(new Date(now - (days - 1) * day).toDateString()).getTime();
  const buckets = [...Array(days)].map((_, i) => ({ t: start + i * day, cost: 0, list: 0 }));
  rows.forEach(r => { const i = Math.floor((r.t - start) / day); if (i >= 0 && i < days) { buckets[i].cost += r.cost || 0; buckets[i].list += r.list || 0; } });
  const max = Math.max(1e-6, ...buckets.map(b => b.list || b.cost));
  const W = 900, H = 200, pad = 22, bw = (W - 8) / days;
  const bars = buckets.map((b, i) => {
    const x = 4 + i * bw, hl = (b.list / max) * (H - pad - 10), hc = (b.cost / max) * (H - pad - 10);
    return `<g><title>${new Date(b.t).toLocaleDateString()}: ${money(b.cost, 4)} on Glim, ${money(b.list, 4)} at list</title><rect class="ghost" x="${x + 1}" y="${H - pad - hl}" width="${bw - 3}" height="${hl}"/><rect class="bar" x="${x + 1}" y="${H - pad - hc}" width="${bw - 3}" height="${hc}"/></g>`;
  }).join('');
  const labels = [0, Math.floor(days / 2), days - 1].map((i, j) => `<text x="${j === 2 ? W - 2 : 4 + i * bw}" y="${H - 6}" text-anchor="${j === 2 ? 'end' : 'start'}">${new Date(buckets[i].t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</text>`).join('');
  const empty = rows.length ? '' : '<div class="chart-empty">No spend in this range yet</div>';
  return `<div class="chart-wrap">${empty}<svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Spend over the last ${days} days"><line x1="0" x2="${W}" y1="${H - pad}" y2="${H - pad}" stroke="#2a2a30"/>${bars}${labels}</svg></div>`;
}
function usageTable(rows, limit) {
  if (!rows.length) return `<div class="empty">No calls yet. Run one in the <a href="#playground" style="color:var(--text)">Playground</a> or in <a href="chat.html" style="color:var(--text)">Glim Chat</a>.</div>`;
  const list = [...rows].sort((a, b) => b.t - a.t).slice(0, limit || rows.length);
  return `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Time</th><th>Model</th><th>Kind</th><th class="num">In / out</th><th class="num">Cost</th><th class="num">At list</th><th class="num">Glim fee</th><th>Via</th><th>Source</th></tr></thead><tbody>
  ${list.map(r => `<tr><td class="muted" style="white-space:nowrap">${when(r.t)}</td><td style="white-space:nowrap">${kindIcon(r.kind || 'chat')} ${esc(r.model)}</td><td>${esc(r.kind || 'chat')}</td>
  <td class="num">${r.kind === 'chat' || !r.kind ? `${(r.in || 0).toLocaleString()} / ${(r.out || 0).toLocaleString()}` : `${r.units ?? r.in ?? 1} ${r.kind === 'video' ? 's' : '×'}`}</td>
  <td class="num">${money(r.cost, 6)}</td><td class="num muted">${money(r.list, 6)}</td><td class="num muted">${money((r.cost || 0) - (r.list || 0), 6)}</td><td>${esc(r.via || 'chat')}</td><td><span class="pill${r.source === 'demo' ? '' : ' live'}">${esc(r.source || 'demo')}</span></td></tr>`).join('')}
  </tbody></table></div>`;
}
function overview() {
  const s = st(), month = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();
  const mrows = s.usage.filter(r => r.t >= month), spend = sumBy(mrows, r => r.cost), list = sumBy(mrows, r => r.list);
  const recent = s.usage.filter(r => r.t > Date.now() - 30 * 864e5);
  view.innerHTML = `<div class="cv">${head('Overview', `Signed in as <span class="mono">${shortAddr(s.wallet.address)}</span>. Every call holds its worst case and charges only what it used.`, `<a class="btn sm" href="#keys">${icon('i-key')}Create a key</a><a class="btn sm primary" href="#playground">${icon('i-play')}Open Playground</a>`)}
    <div class="kpis">
      <div class="card kpi" style="--k:var(--accent)"><small>Balance</small><b data-val="bal2">${money(s.balance, 2)}</b><div class="sub">USDC, spendable on any model</div></div>
      <div class="card kpi" data-live style="--k:var(--blue)"><small>Holder Credit</small><b class="t-blue">${money(s.credit, 4)}</b><div class="sub">next sweep in <span data-sweep>${nextSweep()}</span></div></div>
      <div class="card kpi" style="--k:var(--violet)"><small>Spend this month</small><b>${money(spend, 4)}</b><div class="sub"><s>${money(list, 4)}</s> at list price</div></div>
      <div class="card kpi" style="--k:var(--teal)"><small>Glim fee this month</small><b>${money(spend - list, 4)}</b><div class="sub">+${Math.round((D.GLIM_FEE || .1) * 100)}% over list, ${mrows.length} call${mrows.length === 1 ? '' : 's'}</div></div>
    </div>
    <div class="box"><div class="panel-h"><span>Spend, last 30 days</span><span class="legend"><span><i style="background:var(--violet)"></i>on Glim</span><span><i style="background:var(--line-2)"></i>at list price</span></span></div><div class="panel-b">${spendChart(recent)}</div></div>
    <div class="grid-2" style="margin-bottom:10px">
      <div class="box" style="margin:0"><div class="panel-h"><span>Point your SDK here</span><a class="muted" href="docs.html#quickstart" style="font-size:12px">Quickstart ↗</a></div><div class="panel-b">
        <p class="muted" style="font-size:13px;margin-bottom:12px">Set the base URL and your key. The chat SDKs you use today keep working.</p>
        ${codeBlock(`base_url = "${BASE}"\napi_key  = "${keyHint()}"`)}
        ${newestKey() ? '' : `<a class="btn sm primary" href="#keys">${icon('i-key')}Create your first key</a>`}
      </div></div>
      <div class="box" style="margin:0"><div class="panel-h"><span>Quick links</span></div><div class="panel-b" style="display:grid;gap:8px">
        <a class="agent-step" href="#billing">${icon('i-wallet')}Top up with USDC<span class="p" style="color:var(--text-3)">${money(s.balance, 2)}</span></a>
        <a class="agent-step" href="#models">${icon('i-search')}Browse ${D.M.filter(m => m.available !== false).length} models<span class="p" style="color:var(--text-3)">list price +${Math.round((D.GLIM_FEE || .1) * 100)}%</span></a>
        <a class="agent-step" data-live href="#credit">${icon('i-coin')}Holder Credit<span class="p">${s.holdings >= 20 ? 'eligible' : 'hold $20+'}</span></a>
        <a class="agent-step" href="chat.html">${icon('i-chat')}Open Glim Chat<span class="p" style="color:var(--text-3)">↗</span></a>
      </div></div>
    </div>
    <div class="box"><div class="panel-h"><span>Recent calls</span><a class="muted" href="#usage" style="font-size:12px">All usage →</a></div><div class="panel-b">${usageTable(s.usage, 8)}</div></div>
  </div>`;
  const iv = setInterval(() => $$('[data-sweep]', view).forEach(el => el.textContent = nextSweep()), 1000);
  cleanup.push(() => clearInterval(iv));
}

// ---------- keys ----------
function keysView() {
  view.innerHTML = `<div class="cv">${head('API keys', 'One Glim key reaches every model. Keys are stored only as a hash: the full secret is shown once, when you create it.', `<button class="btn sm primary" data-new>${icon('i-plus')}Create key</button>`)}
    <div class="filters-row"><input class="inp grow" data-q placeholder="Search keys by name or prefix"><select class="inp" data-show><option value="active">Active</option><option value="all">All</option><option value="revoked">Revoked</option></select></div>
    <div data-list></div>
    <div class="box" style="margin-top:18px"><div class="panel-h"><span>Call Glim with your key</span><span class="muted" style="font-size:12px">OpenAI-compatible, base URL <span class="mono">${BASE}</span></span></div><div class="panel-b">${codeTabs(snippets('claude-sonnet-5.5', keyHint()))}</div></div>
  </div>`;
  const draw = () => {
    const q = $('[data-q]', view).value.toLowerCase(), show = $('[data-show]', view).value;
    const list = st().keys.filter(k => (show === 'all' || (show === 'revoked') === !!k.revoked) && (k.name.toLowerCase().includes(q) || k.prefix.includes(q))).sort((a, b) => b.created - a.created);
    $('[data-list]', view).innerHTML = list.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Name</th><th>Key</th><th>Created</th><th>Last used</th><th class="num">Spend</th><th>Status</th><th></th></tr></thead><tbody>
      ${list.map(k => `<tr><td>${esc(k.name)}</td><td class="mono" style="font-size:13px;white-space:nowrap">${k.prefix}…${k.last4}</td><td class="muted">${when(k.created)}</td><td class="muted">${k.lastUsed ? ago(k.lastUsed) : 'never'}</td><td class="num">${money(k.spend || 0, 4)}</td>
      <td>${k.revoked ? '<span class="pill down">revoked</span>' : '<span class="pill live">active</span>'}</td><td><div class="row-actions">${k.revoked ? '' : `<button class="btn sm danger" data-revoke="${k.id}">Revoke</button>`}</div></td></tr>`).join('')}
      </tbody></table></div>` : `<div class="empty">${st().keys.length ? 'No key matches.' : 'No keys yet. Create one to call Glim from your own code.'}</div>`;
  };
  draw();
  $('[data-q]', view).oninput = draw; $('[data-show]', view).onchange = draw;
  $('[data-new]', view).onclick = () => {
    const m = ui.modal({ title: 'Create an API key', body: `<label class="field"><span>Name</span><input class="inp" data-name placeholder="production" maxlength="40"></label><small class="muted">A name helps you tell keys apart in usage. Every key reaches all ${D.M.length} models and spends from your balance.</small>`,
      actions: [{ label: 'Cancel', onClick: c => c() }, { label: 'Create key', primary: true, onClick: async (close, el) => {
        const name = $('[data-name]', el).value.trim() || 'Untitled key';
        const { secret } = await keys.create(name); close(); draw();
        ui.modal({ title: 'Your new key', body: `<div class="warnbox">Copy it now. Glim keeps only a hash, so this secret will not be shown again.</div><div class="secret" data-secret>${secret}</div><p class="muted" style="font-size:13px">Set it as <span class="mono">GLIM_API_KEY</span> and point your SDK at <span class="mono">${BASE}</span>.</p>`,
          actions: [{ label: `${icon('i-copy')}Copy key`, onClick: (c, el2) => ui.copy(secret, $('.modal-f .btn', el2)) }, { label: 'Done', primary: true, onClick: c => { c(); render(); } }] });
      } }] });
    $('[data-name]', m.el).addEventListener('keydown', e => { if (e.key === 'Enter') $('.modal-f .btn.primary', m.el).click(); });
  };
  const onRev = e => {
    const b = e.target.closest('[data-revoke]'); if (!b) return;
    const k = st().keys.find(x => x.id === b.dataset.revoke);
    ui.modal({ title: 'Revoke this key?', body: `<p>Calls with <span class="mono">${k.prefix}…${k.last4}</span> (${esc(k.name)}) stop working at once. This cannot be undone.</p>`,
      actions: [{ label: 'Cancel', onClick: c => c() }, { label: 'Revoke key', primary: true, onClick: async c => { try { await keys.revoke(k.id); } catch (e) { ui.toast(esc(e.message), 'bad'); return; } c(); draw(); ui.toast(`Revoked <b>${esc(k.name)}</b>`); } }] });
  };
  view.addEventListener('click', onRev);
  cleanup.push(() => view.removeEventListener('click', onRev));
}

// ---------- usage ----------
function usage() {
  const s = st(), models = [...new Set(s.usage.map(r => r.model))].sort();
  view.innerHTML = `<div class="cv">${head('Usage', 'Every call with its tokens, its cost and the list price beside it. Billing rows keep no prompt and no reply.', `<button class="btn sm" data-csv>${icon('i-download')}Export CSV</button>`)}
    <div class="filters-row">
      <select class="inp" data-f="range"><option value="1">Last 24 hours</option><option value="7">Last 7 days</option><option value="30" selected>Last 30 days</option><option value="0">All time</option></select>
      <select class="inp" data-f="kind"><option value="">All kinds</option><option>chat</option><option>image</option><option>video</option><option>music</option></select>
      <select class="inp" data-f="model"><option value="">All models</option>${models.map(m => `<option>${esc(m)}</option>`).join('')}</select>
      <select class="inp" data-f="via"><option value="">All sources</option><option value="chat">Glim Chat</option><option value="playground">Playground</option><option value="api">API</option><option value="studio">Studio</option><option value="agent">Agent</option></select>
    </div>
    <div class="kpis" data-tot></div>
    <div data-chart class="box"></div>
    <div data-table></div>
  </div>`;
  const filtered = () => {
    const f = Object.fromEntries($$('[data-f]', view).map(x => [x.dataset.f, x.value]));
    const since = +f.range ? Date.now() - +f.range * 864e5 : 0;
    return st().usage.filter(r => r.t >= since && (!f.kind || (r.kind || 'chat') === f.kind) && (!f.model || r.model === f.model) && (!f.via || (r.via || 'chat') === f.via));
  };
  const draw = () => {
    const rows = filtered(), cost = sumBy(rows, r => r.cost), list = sumBy(rows, r => r.list);
    $('[data-tot]', view).innerHTML = `<div class="card kpi"><small>Calls</small><b>${rows.length.toLocaleString()}</b></div><div class="card kpi" style="--k:var(--violet)"><small>Spent on Glim</small><b>${money(cost, 4)}</b></div><div class="card kpi" style="--k:var(--line-2)"><small>At list price</small><b class="muted">${money(list, 4)}</b></div><div class="card kpi" style="--k:var(--teal)"><small>Glim fee</small><b>${money(cost - list, 4)}</b></div>`;
    const range = +$('[data-f=range]', view).value;
    $('[data-chart]', view).innerHTML = `<div class="panel-h"><span>Spend by day</span><span class="legend"><span><i style="background:var(--violet)"></i>on Glim</span><span><i style="background:var(--line-2)"></i>at list</span></span></div><div class="panel-b">${spendChart(rows, range === 1 ? 2 : range === 7 ? 7 : 30)}</div>`;
    $('[data-table]', view).innerHTML = usageTable(rows);
  };
  $$('[data-f]', view).forEach(x => x.onchange = draw); draw();
  $('[data-csv]', view).onclick = () => {
    const rows = filtered().sort((a, b) => b.t - a.t);
    download(`glim-usage-${new Date().toISOString().slice(0, 10)}.csv`, toCSV(['time', 'model', 'kind', 'input_tokens', 'output_tokens', 'units', 'cost_usd', 'list_usd', 'saved_usd', 'via', 'source'],
      rows.map(r => [new Date(r.t).toISOString(), r.model, r.kind || 'chat', r.in ?? '', r.out ?? '', r.units ?? '', (r.cost || 0).toFixed(6), (r.list || 0).toFixed(6), ((r.list || 0) - (r.cost || 0)).toFixed(6), r.via || 'chat', r.source || ''])));
    ui.toast(`Exported ${rows.length} row${rows.length === 1 ? '' : 's'}`, 'ok');
  };
}

// ---------- billing ----------
function drawQR(canvas, text) {
  const n = 29, c = canvas.getContext('2d'), px = 6; canvas.width = canvas.height = n * px;
  c.fillStyle = '#000'; c.fillRect(0, 0, n * px, n * px);
  let h = S.util.hash(text);
  const bit = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return (h >>> 0) % 100 < 48; };
  const finder = (x, y) => (x >= 0 && x < 7 && y >= 0 && y < 7) ? (x === 0 || x === 6 || y === 0 || y === 6 || (x >= 2 && x <= 4 && y >= 2 && y <= 4)) : null;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let on = finder(x, y) ?? finder(x - (n - 7), y) ?? finder(x, y - (n - 7));
    const nearFinder = (x < 8 && y < 8) || (x > n - 9 && y < 8) || (x < 8 && y > n - 9);
    if (on === null) on = nearFinder ? false : bit();
    if (on) { c.fillStyle = (x + y) % 11 === 0 ? '#ccff00' : '#ededed'; c.fillRect(x * px, y * px, px - 1, px - 1); }
  }
}
function billingView() {
  const s = st(), w = s.wallet;
  view.innerHTML = `<div class="cv">${head('Billing', `Top up from your own deposit address with USDC on ${DEPNET}. No card, no subscription, no minimum.`, `<button class="btn sm" data-csv>${icon('i-download')}Export ledger</button>`)}
    <div class="kpis">
      <div class="card kpi" style="--k:var(--accent)"><small>Balance</small><b data-val="b">${money(s.balance, 2)}</b><div class="sub">USDC</div></div>
      <div class="card kpi" data-live style="--k:var(--blue)"><small>Holder Credit</small><b class="t-blue">${money(s.credit, 4)}</b><div class="sub">spent before your balance</div></div>
      <div class="card kpi" style="--k:var(--warn)"><small>Held right now</small><b>${money(sumBy(Object.values(s.holds), h => h.amount), 4)}</b><div class="sub">${Object.keys(s.holds).length} open hold${Object.keys(s.holds).length === 1 ? '' : 's'}</div></div>
      <div class="card kpi" style="--k:var(--violet)"><small>Deposited</small><b>${money(sumBy(s.ledger.filter(l => l.type === 'deposit'), l => l.amount), 2)}</b><div class="sub">all time</div></div>
    </div>
    <div class="grid-2" style="margin-bottom:10px">
      <div class="box" style="margin:0"><div class="panel-h"><span>Your deposit address</span><span class="chip"><span class="sq" style="width:6px;height:6px;color:var(--blue)"></span>${DEPNET} · USDC</span></div><div class="panel-b dep">
        <canvas class="qr" data-qr aria-label="Deposit address code"></canvas>
        <div><small class="muted">Send USDC on ${DEPNET} to this address. It is yours alone, so a deposit is credited to this wallet.</small>
        <code class="addr">${w.deposit || 'Not assigned yet'}</code><button class="btn sm" data-copyaddr>${icon('i-copy')}Copy address</button>
        <p class="muted" style="font-size:12px;margin-top:12px">Only send USDC on ${DEPNET}. Other tokens or chains are not credited.</p></div>
      </div></div>
      <div style="display:grid;gap:10px">
        ${LIVE ? `<div class="box" style="margin:0"><div class="panel-h"><span>How deposits arrive</span><span class="chip ${LCFG.deposits ? 'c-lime' : ''}">${LCFG.deposits ? 'watching the chain' : 'chain watcher off'}</span></div><div class="panel-b">
          <p class="muted" style="font-size:13px">${LCFG.deposits ? 'The Glim server watches ${DEPNET} for USDC sent to your address and credits it once the transfer has enough confirmations, usually within a few minutes. It shows up in the ledger below.' : 'This Glim server has no chain watcher set up yet, so deposits are not credited. Ask the operator to set the RPC, USDC and deposit settings.'}</p>
          <button class="btn sm" data-refresh style="margin-top:12px">${icon('i-arrow')}Check for new deposits</button>
        </div></div>
        <div class="box" style="margin:0"><div class="panel-h"><span>Top up with $GLIM</span><span class="muted" style="font-size:12px">at face value</span></div><div class="panel-b">
          <p class="muted" style="font-size:13px">Paying in $GLIM is not handled by this server yet. Top up with USDC to your deposit address.</p>
        </div></div>` : `<div class="box" style="margin:0"><div class="panel-h"><span>Simulate a deposit</span><span class="demo-tag">demo</span></div><div class="panel-b">
          <p class="muted" style="font-size:13px;margin-bottom:12px">This site has no chain listener, so a real transfer is not seen here. Credit your balance as if a USDC deposit had arrived.</p>
          <div style="display:flex;gap:8px;flex-wrap:wrap"><input class="inp mono" data-amt type="number" min="0.01" step="0.01" value="10" style="width:120px">${[5, 20, 100].map(v => `<button class="btn sm" data-preset="${v}">$${v}</button>`).join('')}<button class="btn sm primary" data-dep>Deposit</button></div>
        </div></div>
        <div class="box" style="margin:0"><div class="panel-h"><span>Top up with $GLIM</span><span class="muted" style="font-size:12px">at face value</span></div><div class="panel-b">
          <p class="muted" style="font-size:13px;margin-bottom:12px">Holding ${money(s.holdings, 2)} of $GLIM. A top-up is credited at face value with no bonus; large top-ups are checked by hand.</p>
          <div style="display:flex;gap:8px;flex-wrap:wrap"><input class="inp mono" data-gamt type="number" min="0.01" step="0.01" value="${Math.min(10, Math.floor(s.holdings * 100) / 100) || 10}" style="width:120px"><button class="btn sm" data-gpay ${s.holdings > 0 ? '' : 'disabled'}>Pay in $GLIM</button><a class="btn sm" href="#credit">Get $GLIM</a></div>
        </div></div>`}
      </div>
    </div>
    <div class="box"><div class="panel-h"><span>Open holds</span><span class="muted" style="font-size:12px">A hold is the worst case of a running call, settled when it ends</span></div><div class="panel-b" data-holds></div></div>
    <div class="box"><div class="panel-h"><span>Ledger</span><div class="filters-row" style="margin:0"><select class="inp" data-lt><option value="">Every entry</option><option>deposit</option><option>hold</option><option>charge</option><option>release</option><option>credit</option></select></div></div><div class="panel-b" data-ledger></div></div>
  </div>`;
  if (w.deposit) drawQR($('[data-qr]', view), w.deposit);
  $('[data-copyaddr]', view).onclick = e => { if (w.deposit) ui.copy(w.deposit, e.currentTarget); };
  $('[data-refresh]', view)?.addEventListener('click', async e => { e.currentTarget.disabled = true; await S.live.refresh(); render(); ui.toast('Balance and ledger refreshed'); });
  $$('[data-preset]', view).forEach(b => b.onclick = () => { $('[data-amt]', view).value = b.dataset.preset; });
  if ($('[data-dep]', view)) $('[data-dep]', view).onclick = () => {
    const v = Math.round(parseFloat($('[data-amt]', view).value) * 100) / 100;
    if (!(v > 0) || v > 100000) { ui.toast('Enter an amount between $0.01 and $100,000', 'bad'); return; }
    billing.deposit(v, 'USDC deposit (simulated)'); ui.toast(`Credited <b>${money(v, 2)}</b> USDC`, 'ok'); render();
  };
  if ($('[data-gpay]', view)) $('[data-gpay]', view).onclick = () => {
    const v = Math.round(parseFloat($('[data-gamt]', view).value) * 100) / 100;
    if (!(v > 0)) { ui.toast('Enter an amount', 'bad'); return; }
    if (v > st().holdings + 1e-9) { ui.toast(`You hold ${money(st().holdings, 2)} of $GLIM`, 'bad'); return; }
    store.update(x => syncGlim(x, Math.round((x.holdings - v) * 1e6) / 1e6));
    billing.deposit(v, 'Top-up in $GLIM at face value'); ui.toast(`Topped up <b>${money(v, 2)}</b> in $GLIM`, 'ok'); render();
  };
  const holds = Object.entries(st().holds);
  $('[data-holds]', view).innerHTML = holds.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Hold</th><th>Model</th><th>Since</th><th class="num">Amount</th></tr></thead><tbody>${holds.map(([id, h]) => `<tr><td class="mono" style="font-size:12px">${id}</td><td>${esc(h.model || '')}</td><td class="muted">${ago(h.t)}</td><td class="num">${money(h.amount, 6)}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty" style="padding:20px">No open holds. Every call has settled.</div>';
  const drawLedger = () => {
    const t = $('[data-lt]', view).value, rows = st().ledger.filter(l => !t || l.type === t).sort((a, b) => b.t - a.t);
    $('[data-ledger]', view).innerHTML = rows.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Time</th><th>Type</th><th>Detail</th><th class="num">Amount</th></tr></thead><tbody>${rows.slice(0, 300).map(l => `<tr><td class="muted" style="white-space:nowrap">${when(l.t)}</td><td><span class="t-type ${l.type}">${l.type}</span></td><td>${esc(l.note || '')}</td><td class="num">${l.type === 'deposit' || l.type === 'credit' || l.type === 'release' ? '+' : l.type === 'charge' ? '−' : ''}${money(l.amount, 6)}</td></tr>`).join('')}</tbody></table></div>${rows.length > 300 ? `<p class="muted" style="font-size:12px;margin-top:8px">Showing the newest 300 of ${rows.length}. Export for all of them.</p>` : ''}` : '<div class="empty" style="padding:20px">No entries yet.</div>';
  };
  $('[data-lt]', view).onchange = drawLedger; drawLedger();
  $('[data-csv]', view).onclick = () => {
    const rows = [...st().ledger].sort((a, b) => b.t - a.t);
    download(`glim-ledger-${new Date().toISOString().slice(0, 10)}.csv`, toCSV(['time', 'type', 'amount_usd', 'detail', 'id'], rows.map(l => [new Date(l.t).toISOString(), l.type, l.amount.toFixed(6), l.note || '', l.id])));
    ui.toast(`Exported ${rows.length} ledger row${rows.length === 1 ? '' : 's'}`, 'ok');
  };
}

// ---------- models ----------
let mFilter = { q: '', kind: '', maker: '', tier: '' }; // tier: '' | 'available' | 'soon'
function models() {
  const makers = [...new Set(D.M.map(m => m.maker))].sort();
  const avail = D.M.filter(m => m.available !== false).length, feePct = Math.round((D.GLIM_FEE || .1) * 100);
  view.innerHTML = `<div class="cv">${head('Models', `${avail} models from ${makers.length} makers on one key. Each is priced at its list price plus a ${feePct}% Glim fee, shown side by side (${D.PRICE_SOURCE || 'list prices'}, checked ${D.LIST_CHECKED}).`, `<a class="btn sm" href="pricing.html">Pricing page ↗</a>`)}
    <div class="filters-row">
      <input class="inp grow" data-mf="q" placeholder="Search models" value="${esc(mFilter.q)}">
      <select class="inp" data-mf="kind"><option value="">All kinds</option>${['chat', 'image', 'video', 'music'].map(k => `<option ${mFilter.kind === k ? 'selected' : ''}>${k}</option>`).join('')}</select>
      <select class="inp" data-mf="maker"><option value="">All makers</option>${makers.map(k => `<option ${mFilter.maker === k ? 'selected' : ''}>${k}</option>`).join('')}</select>
      <select class="inp" data-mf="tier"><option value="">Available and coming soon</option><option value="available" ${mFilter.tier === 'available' ? 'selected' : ''}>Available now</option><option value="soon" ${mFilter.tier === 'soon' ? 'selected' : ''}>Coming soon</option></select>
    </div><div data-mt></div></div>`;
  const draw = () => {
    const q = mFilter.q.toLowerCase();
    const list = D.M.filter(m => (!q || (m.name + m.maker + m.id).toLowerCase().includes(q)) && (!mFilter.kind || m.kind === mFilter.kind) && (!mFilter.maker || m.maker === mFilter.maker) && (!mFilter.tier || (mFilter.tier === 'soon') === (m.available === false)));
    $('[data-mt]', view).innerHTML = list.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Model</th><th>Maker</th><th>Kind</th><th class="num">Glim price</th><th class="num">List price</th><th class="num">Glim fee</th><th class="num">Context</th><th>Status</th></tr></thead><tbody>
      ${list.map(m => `<tr data-open="${m.id}"><td class="click" style="white-space:nowrap">${kindIcon(m.kind)} <a href="#models/${m.id}">${esc(m.name)}</a></td><td class="muted">${m.maker}</td><td>${m.kind}</td><td class="num">${D.priceStr(m)}</td><td class="num muted"><s>${m.lin == null ? '—' : D.listStr(m)}</s></td><td class="num muted">${m.available === false ? '—' : '+' + m.fee + '%'}</td><td class="num muted">${m.ctx ? (m.ctx / 1000).toLocaleString() + 'K' : '—'}</td><td>${m.available === false ? '<span class="pill warn">Coming soon</span>' : '<span class="pill live">Available</span>'}</td></tr>`).join('')}
      </tbody></table></div><p class="muted" style="font-size:12px;margin-top:10px">Chat prices are per 1M tokens in / out; image prices are an estimate for one image, billed by what the provider reports. ${list.length} of ${D.M.length} shown.</p>` : '<div class="empty">No model matches.</div>';
  };
  $$('[data-mf]', view).forEach(el => el.oninput = () => { mFilter[el.dataset.mf] = el.value; draw(); });
  $('[data-mt]', view).onclick = e => { const tr = e.target.closest('[data-open]'); if (tr && !e.target.closest('a')) location.hash = 'models/' + tr.dataset.open; };
  draw();
}
function modelDetail(id) {
  const m = D.byId(id);
  if (!m) { view.innerHTML = `<div class="cv">${head('Model not found', `No model has the id <span class="mono">${esc(id)}</span>.`, '<a class="btn sm" href="#models">All models</a>')}</div>`; return; }
  const chat = m.kind === 'chat', soon = m.available === false, feePct = Math.round((D.GLIM_FEE || .1) * 100);
  if (soon) {
    view.innerHTML = `<div class="cv">${head(`<span class="mtitle">${kindIcon(m.kind).replace('width:12px;height:12px', 'width:24px;height:24px')}${esc(m.name)}</span>`, `${m.maker} · ${m.kind} · coming soon`, '<a class="btn sm" href="#models">← All models</a>')}
      <div class="card"><span class="pill warn">Coming soon</span><p style="margin-top:12px">${esc(m.name)} is not available on Glim yet. ${m.kind === 'video' ? 'Video' : 'Music'} needs a media provider, which is not connected. Nothing can be bought or charged for it until then.</p></div></div>`;
    return;
  }
  view.innerHTML = `<div class="cv">${head(`<span class="mtitle">${kindIcon(m.kind).replace('width:12px;height:12px', 'width:24px;height:24px')}${esc(m.name)}</span>`, `${m.maker} · ${m.kind} · Anonymized: reaches the host under one pooled key, with your identity removed`,
    `<a class="btn sm" href="#models">← All models</a>${chat ? `<a class="btn sm" href="#playground" data-pg>${icon('i-play')}Try in Playground</a>` : ''}<a class="btn sm primary" href="chat.html?model=${encodeURIComponent(m.name)}">${icon('i-chat')}Try in Glim Chat</a>`)}
    <div class="grid-3" style="margin-bottom:10px">
      <div class="card"><small class="muted" style="font-size:12px">Model id</small><div class="idbox" style="margin:10px 0 14px"><span>${m.id}</span><button data-cid>Copy id</button></div>
        <div class="kv">Maker <b>${m.maker}</b></div><div class="kv">${chat ? 'Context window' : 'Output'} <b>${chat ? m.ctx.toLocaleString() + ' tokens' : D.unit(m).replace('per ', 'billed per ')}</b></div>
        <div class="kv">Runs as <b>${chat ? 'a streaming chat call' : 'a held, then settled job'}</b></div><div class="kv">Privacy <b>Anonymized</b></div></div>
      <div class="card"><small class="muted" style="font-size:12px"><span class="sq t-lime" style="width:6px;height:6px"></span> Live price</small><div class="big-price" style="margin-top:8px">${D.priceStr(m)}</div>
        <div class="muted" style="font-size:13px">list ${D.listStr(m)} · ${D.unit(m)}</div>
        <div class="kv" style="margin-top:12px">List price <b>${D.listStr(m)}</b></div><div class="kv">Glim fee <b>+${feePct}%</b></div><div class="kv">You pay <b>${D.priceStr(m)}</b></div>
        <p class="muted" style="font-size:12px;margin-top:14px">${chat ? '' : 'An estimate for one image; Glim charges what the provider reports plus the fee. '}Prices from ${D.PRICE_SOURCE || 'the maker'}, checked ${D.LIST_CHECKED}.</p></div>
      <div class="card"><small class="muted" style="font-size:12px">A month of it</small>
        ${chat ? `<div class="slider"><label>Input tokens a month <b data-v="a">50M</b></label><input type="range" data-r="a" min="1" max="500" value="50"></div><div class="slider"><label>Output tokens a month <b data-v="b">10M</b></label><input type="range" data-r="b" min="1" max="200" value="10"></div>`
          : `<div class="slider"><label>${D.unit(m).replace('per ', '')}s a month <b data-v="a">500</b></label><input type="range" data-r="a" min="10" max="5000" value="500"></div>`}
        <div class="trio"><div>On Glim<b data-c="on"></b></div><div>At list<b data-c="li" class="muted"></b></div><div>Glim fee<b data-c="sv"></b></div></div></div>
    </div>
    <div class="box"><div class="panel-h"><span>Call it</span><span class="muted" style="font-size:12px">${chat ? 'chat completions' : m.kind + ' generation'} · base URL <span class="mono">${BASE}</span></span></div><div class="panel-b">
      ${chat ? codeTabs(snippets(m.id, keyHint())) : codeTabs({ cURL: `curl ${BASE}/${m.kind === 'image' ? 'images/generations' : m.kind === 'video' ? 'videos/generations' : 'music/generations'} \\\n  -H "Authorization: Bearer $GLIM_API_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '{"model": "${m.id}", "prompt": "A lighthouse on a basalt cliff at dusk"${m.kind === 'video' ? ', "seconds": 8' : ''}}'`, Python: `import requests, os\n\nr = requests.post(\n    "${BASE}/${m.kind === 'image' ? 'images/generations' : m.kind === 'video' ? 'videos/generations' : 'music/generations'}",\n    headers={"Authorization": f"Bearer {os.environ['GLIM_API_KEY']}"},\n    json={"model": "${m.id}", "prompt": "A lighthouse on a basalt cliff at dusk"},\n)\nprint(r.json())` })}
    </div></div>
    <div class="privline" style="border:1px solid var(--edge);background:var(--card);display:flex">The model receives <b>your prompt, and nothing else</b><span style="margin-left:auto" class="strip">wallet <i></i></span><span class="strip sm">IP <i></i></span><span class="strip sm">device <i></i></span>no copy kept</div>
  </div>`;
  $('[data-cid]', view).onclick = e => ui.copy(m.id, e.currentTarget);
  const pg = $('[data-pg]', view); if (pg) pg.onclick = () => { pgState.model = m.name; };
  const calc = () => {
    const a = +$('[data-r=a]', view).value, b = $('[data-r=b]', view) ? +$('[data-r=b]', view).value : 0;
    const on = chat ? a * m.pin + b * m.pout : a * m.pin, li = m.lin == null ? on : chat ? a * m.lin + b * m.lout : a * m.lin;
    $('[data-v=a]', view).textContent = chat ? a + 'M' : a.toLocaleString(); if ($('[data-v=b]', view)) $('[data-v=b]', view).textContent = b + 'M';
    $('[data-c=on]', view).textContent = D.usd(on); $('[data-c=li]', view).textContent = D.usd(li); $('[data-c=sv]', view).textContent = D.usd(on - li);
  };
  $$('input[type=range]', view).forEach(r => r.oninput = calc); calc();
}

// ---------- playground ----------
const pgState = { model: st().settings.defaultModel || 'Claude Sonnet 5.5', system: '', messages: [{ role: 'user', content: 'Explain in three sentences how a held-then-settled charge works.' }] };
let pgRun = null;
function playground() {
  const chats = D.M.filter(m => m.kind === 'chat');
  const src = engine.sourceFor(pgState.model);
  view.innerHTML = `<div class="cv">${head('Playground', 'Try any chat model with your balance. Every run holds its worst case and settles what it used, like a call from your code.', `<button class="btn sm" data-code>${icon('i-doc')}View code</button>`)}
    <div class="pg">
      <div class="box" style="margin:0"><div class="panel-h"><span>Request</span><span class="muted" style="font-size:12px">max ${S.MAX_OUT.toLocaleString()} output tokens, held up front</span></div><div class="panel-b">
        <label class="field"><span>Model</span><select class="inp" data-model>${['Anthropic', 'Google', 'OpenAI', 'xAI', 'DeepSeek', 'Moonshot', 'Alibaba', 'Zhipu'].map(mk => { const g = chats.filter(m => m.maker === mk); return g.length ? `<optgroup label="${mk}">${g.map(m => `<option ${m.name === pgState.model ? 'selected' : ''}>${m.name}</option>`).join('')}</optgroup>` : ''; }).join('')}</select>
          <small data-src>${srcNote(src)}</small></label>
        <label class="field"><span>System prompt</span><textarea class="inp" data-sys placeholder="Optional: how the model should behave">${esc(pgState.system)}</textarea></label>
        <div class="field"><span>Messages</span><div data-msgs></div><button class="btn sm" data-add>${icon('i-plus')}Add message</button></div>
        <div style="display:flex;gap:8px;align-items:center;margin-top:8px"><button class="btn primary" data-run>${icon('i-play')}Run</button><button class="btn" data-stop hidden>${icon('i-stop')}Stop</button><span class="muted" style="font-size:12px" data-est></span></div>
        <p class="err" data-err></p>
      </div></div>
      <div class="box" style="margin:0;display:flex;flex-direction:column"><div class="panel-h"><span>Response</span><span data-model-badge class="muted" style="font-size:12px"></span></div>
        <div class="panel-b" style="flex:1"><div class="out empty" data-out>Run a request to see the reply stream here.</div></div>
        <div class="stats-line"><div>Tokens in / out<b data-s="tok">—</b></div><div>Held, then settled<b data-s="held">—</b></div><div>Charged · at list<b data-s="cost">—</b></div></div>
      </div>
    </div></div>`;
  const msgsEl = $('[data-msgs]', view);
  const drawMsgs = () => {
    msgsEl.innerHTML = pgState.messages.map((m, i) => `<div class="msg-row"><select class="inp" data-role="${i}"><option ${m.role === 'user' ? 'selected' : ''}>user</option><option ${m.role === 'assistant' ? 'selected' : ''}>assistant</option></select><textarea class="inp" data-content="${i}" placeholder="${m.role === 'user' ? 'Ask anything' : 'An earlier reply'}">${esc(m.content)}</textarea><button class="icon-btn" data-del="${i}" aria-label="Remove message" ${pgState.messages.length < 2 ? 'disabled' : ''}>${icon('i-trash')}</button></div>`).join('');
    estimate();
  };
  const estimate = () => {
    const tin = pgState.messages.reduce((n, m) => n + S.util.tokens(m.content), S.util.tokens(pgState.system)) + 8;
    const e = engine.estimate(pgState.model, tin, S.MAX_OUT);
    $('[data-est]', view).textContent = `~${tin.toLocaleString()} tokens in · holds up to ${money(e.cost, 4)}`;
  };
  msgsEl.addEventListener('input', e => { const t = e.target; if (t.dataset.content) pgState.messages[+t.dataset.content].content = t.value; estimate(); });
  msgsEl.addEventListener('change', e => { const t = e.target; if (t.dataset.role) pgState.messages[+t.dataset.role].role = t.value; });
  msgsEl.addEventListener('click', e => { const d = e.target.closest('[data-del]'); if (d && pgState.messages.length > 1) { pgState.messages.splice(+d.dataset.del, 1); drawMsgs(); } });
  $('[data-add]', view).onclick = () => { const last = pgState.messages[pgState.messages.length - 1]; pgState.messages.push({ role: last?.role === 'user' ? 'assistant' : 'user', content: '' }); drawMsgs(); $$('[data-content]', view).pop().focus(); };
  $('[data-sys]', view).oninput = e => { pgState.system = e.target.value; estimate(); };
  $('[data-model]', view).onchange = e => { pgState.model = e.target.value; $('[data-src]', view).innerHTML = srcNote(engine.sourceFor(pgState.model)); estimate(); };
  drawMsgs();
  $('[data-code]', view).onclick = () => {
    const m = D.byName(pgState.model);
    const msgs = pgState.messages.filter(x => x.content.trim());
    ui.modal({ title: 'Code for this request', wide: true, body: codeTabs(snippets(m.id, keyHint(), { system: pgState.system.trim(), messages: msgs.length ? msgs : undefined })) })
      .el.addEventListener('click', e => {
        const t = e.target, cp = t.closest('[data-copy]'); if (cp) ui.copy(cp.closest('pre').querySelector('code').textContent, cp);
        const tab = t.closest('[data-ctab]'); if (tab) { const box = tab.closest('.ctabs'); $$('[data-ctab]', box).forEach(b => b.classList.toggle('on', b === tab)); $$('[data-cpane]', box).forEach(p => p.hidden = p.dataset.cpane !== tab.dataset.ctab); }
      });
  };
  const out = $('[data-out]', view), runBtn = $('[data-run]', view), stopBtn = $('[data-stop]', view), err = $('[data-err]', view);
  stopBtn.onclick = () => pgRun?.abort();
  runBtn.onclick = async () => {
    err.textContent = '';
    const messages = pgState.messages.map(m => ({ role: m.role, content: m.content.trim() })).filter(m => m.content);
    if (!messages.length || messages[messages.length - 1].role !== 'user') { err.textContent = 'The last message must be a non-empty user message.'; return; }
    if (messages[0].role !== 'user') { err.textContent = 'The first message must be from the user.'; return; }
    pgRun = new AbortController(); runBtn.disabled = true; stopBtn.hidden = false;
    out.classList.remove('empty'); out.innerHTML = '<span class="blink"></span>';
    $('[data-model-badge]', view).textContent = pgState.model;
    ['tok', 'held', 'cost'].forEach(k => $(`[data-s=${k}]`, view).textContent = '…');
    try {
      const r = await engine.chat({ model: pgState.model, system: pgState.system.trim() || undefined, messages, signal: pgRun.signal, via: 'playground',
        onText: (_, full) => { out.innerHTML = md(full) + '<span class="blink"></span>'; } });
      out.innerHTML = md(r.text);
      $('[data-s=tok]', view).textContent = `${r.usage.in.toLocaleString()} / ${r.usage.out.toLocaleString()}`;
      $('[data-s=held]', view).textContent = `${money(r.held, 4)} → ${money(r.cost, 6)}`;
      $('[data-s=cost]', view).textContent = `${money(r.cost, 6)} · ${money(r.list, 6)}`;
      $('[data-model-badge]', view).innerHTML = `${esc(r.servedBy || r.model)} · <span class="pill${r.source === 'demo' ? '' : ' live'}">${r.source}</span>`;
    } catch (e) {
      $$('.blink', out).forEach(x => x.parentNode.removeChild(x));
      ['tok', 'held', 'cost'].forEach(k => $(`[data-s=${k}]`, view).textContent = '—');
      if (e.name === 'AbortError') { err.textContent = e.message; }
      else if (e.code === 'insufficient_balance') { err.innerHTML = `${esc(e.message)} <a href="#billing" style="color:var(--text);border-bottom:1px solid">Top up</a>`; }
      else err.textContent = (e.status ? e.status + ': ' : '') + (e.message || String(e));
      if (!out.textContent) { out.classList.add('empty'); out.textContent = 'No reply.'; }
    } finally { runBtn.disabled = false; stopBtn.hidden = true; pgRun = null; }
  };
  cleanup.push(() => pgRun?.abort());
}
function srcNote(src) {
  return src === 'anthropic' ? '<span class="t-lime">Live</span> through your Anthropic key' : src === 'openai' ? '<span class="t-lime">Live</span> through your OpenAI-compatible endpoint' : 'Demo reply, priced as if real. Add a provider key in <a href="#settings" style="color:var(--text-2);border-bottom:1px solid var(--edge-3)">Settings</a> for real answers.';
}

// ---------- holder credit ----------
function credit() {
  const s = st(), paid = sumBy(s.ledger.filter(l => l.type === 'credit'), l => l.amount), eligible = s.holdings >= 20, perHour = eligible ? s.holdings * 0.0004 : 0;
  const payouts = s.ledger.filter(l => l.type === 'credit').sort((a, b) => b.t - a.t);
  view.innerHTML = `<div class="cv">${head('Holder Credit', 'Hold $GLIM, and a share of the swap tax is set aside for you every hour, paid as platform credit for any model.', `<a class="btn sm" href="token.html#holder-credit">How it works ↗</a>`)}
    <div class="kpis">
      <div class="card kpi" style="--k:var(--blue)"><small>$GLIM held</small><b>${money(s.holdings, 2)}</b><div class="sub">${eligible ? '<span class="t-lime">eligible</span>' : `hold ${money(20 - s.holdings, 2)} more to qualify`}</div></div>
      <div class="card kpi" style="--k:var(--accent)"><small>Next sweep</small><b class="t-lime mono" data-sweep>${nextSweep()}</b><div class="sub">at the top of every hour</div></div>
      <div class="card kpi" style="--k:var(--violet)"><small>Estimate</small><b>${money(perHour, 4)}</b><div class="sub">an hour · ${money(perHour * 24, 4)} a day</div></div>
      <div class="card kpi" style="--k:var(--teal)"><small>Paid so far</small><b class="t-teal">${money(paid, 4)}</b><div class="sub">${payouts.length} payout${payouts.length === 1 ? '' : 's'}</div></div>
    </div>
    <div class="grid-2" style="margin-bottom:10px">
      ${LIVE ? `<div class="box" style="margin:0"><div class="panel-h"><span>Your $GLIM</span><span class="chip ${LCFG.holderCredit ? 'c-lime' : ''}">${LCFG.holderCredit ? 'read from the chain' : 'sweeps off'}</span></div><div class="panel-b">
        <div class="kv" style="border-top:0">Tokens held <b class="mono">${Math.round(s.glimTokens || 0).toLocaleString()} GLIM</b></div><div class="kv">Value <b>${money(s.holdings, 2)}</b></div><div class="kv">Last sweep <b>${s.lastSweep ? when(s.lastSweep) : 'none yet'}</b></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px"><a class="btn sm primary" href="${esc(S.config.links.montra || 'https://montramarkets.xyz')}" target="_blank" rel="noopener">Trade on Montra ↗</a><a class="btn sm" href="token.html#holder-credit">How it works</a></div>
        <p class="muted" style="font-size:12px;margin-top:12px">${LCFG.holderCredit ? 'The Glim server reads your $GLIM balance from the chain and pays your share at the top of every hour.' : 'This Glim server has no Holder Credit sweep set up yet.'}</p>
      </div></div>` : `<div class="box" style="margin:0"><div class="panel-h"><span>Your $GLIM</span><span class="demo-tag">demo</span></div><div class="panel-b">
        <p class="muted" style="font-size:13px;margin-bottom:14px">This page cannot read a chain, so holdings are kept in this browser. Buy or sell here to see how Holder Credit follows your balance.</p>
        <label class="field"><span>Amount in USD</span><input class="inp mono" data-h type="number" min="0.01" step="0.01" value="25"></label>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm primary" data-buy>Buy $GLIM</button><button class="btn sm" data-sell ${s.holdings > 0 ? '' : 'disabled'}>Sell $GLIM</button><a class="btn sm" href="#billing">Top up with $GLIM</a></div>
        <p class="muted" style="font-size:12px;margin-top:12px">Buying here spends nothing from your Glim balance.</p>
      </div></div>`}
      <div class="box" style="margin:0"><div class="panel-h"><span>How each hour is shared</span></div><div class="panel-b">
        <ol class="steps"><li class="on"><span class="n">1</span><div><b>3% swap tax</b><p>A quarter of it, 0.75% of every swap, goes to the holder pool, valued in USDC.</p></div></li>
        <li><span class="n">2</span><div><b>Split by average balance</b><p>At the top of the hour the pool is shared across wallets holding about $20 or more, by their average balance over the hour.</p></div></li>
        <li><span class="n">3</span><div><b>Paid as credit</b><p>It lands on your Glim balance as Holder Credit and is spent before your USDC.</p></div></li></ol>
      </div></div>
    </div>
    <div class="box"><div class="panel-h"><span>Payouts</span></div><div class="panel-b">${payouts.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Time</th><th>Detail</th><th class="num">Credit</th></tr></thead><tbody>${payouts.slice(0, 200).map(l => `<tr><td class="muted">${when(l.t)}</td><td>${esc(l.note)}</td><td class="num t-lime">+${money(l.amount, 6)}</td></tr>`).join('')}</tbody></table></div>` : `<div class="empty" style="padding:20px">No payouts yet. ${eligible ? 'Your first one lands at the next sweep.' : 'Hold $20 or more of $GLIM to start earning.'}</div>`}</div></div>
  </div>`;
  const change = sign => {
    const v = Math.round(parseFloat($('[data-h]', view).value) * 100) / 100;
    if (!(v > 0)) { ui.toast('Enter an amount', 'bad'); return; }
    if (sign < 0 && v > st().holdings + 1e-9) { ui.toast(`You hold ${money(st().holdings, 2)}`, 'bad'); return; }
    store.update(x => { syncGlim(x, Math.max(0, Math.round((x.holdings + sign * v) * 1e6) / 1e6)); if (!x.lastAccrual) x.lastAccrual = Date.now(); });
    ui.toast(`${sign > 0 ? 'Bought' : 'Sold'} <b>${money(v, 2)}</b> of $GLIM`, 'ok'); render();
  };
  if ($('[data-buy]', view)) { $('[data-buy]', view).onclick = () => change(1); $('[data-sell]', view).onclick = () => change(-1); }
  const iv = setInterval(() => {
    $$('[data-sweep]', view).forEach(el => el.textContent = nextSweep());
    if (nextSweep() === '60:00') { if (LIVE) setTimeout(() => S.live.refresh().then(render), 20000); else if (billing.accrueHolderCredit() > 0) render(); }
  }, 1000);
  cleanup.push(() => clearInterval(iv));
}

// ---------- settings ----------
function settings() {
  const s = st(), cfg = s.settings;
  view.innerHTML = `<div class="cv">${head('Settings', LIVE ? 'Your default model, your data and your wallet.' : 'Provider keys, your data and your wallet. Everything here stays in this browser.')}
    ${LIVE ? `<div class="box"><div class="panel-h"><span>Models</span><span class="chip c-lime">Glim server</span></div><div class="panel-b">
      <p class="live-note">This Console is connected to a Glim server, which holds the provider keys. Every model answers through it under one pooled key, so there is nothing to add here.</p>
      <label class="field" style="margin:16px 0 0;display:flex;align-items:center;gap:8px"><span>Default model</span><select class="inp" data-s="defaultModel" style="width:auto">${D.M.filter(m => m.kind === 'chat').map(m => `<option ${m.name === cfg.defaultModel ? 'selected' : ''}>${m.name}</option>`).join('')}</select></label>
    </div></div>` : `<div class="box"><div class="panel-h"><span>Provider keys</span><span class="muted" style="font-size:12px">Without a key, models give priced demo replies</span></div><div class="panel-b">
      <div class="grid-2" style="gap:24px">
        <div><h3 style="font-weight:400;font-size:17px;margin-bottom:6px">Anthropic</h3><p class="muted" style="font-size:13px;margin-bottom:14px">Every Claude model answers through the official Anthropic SDK, straight from this browser to Anthropic.</p>
          <label class="field"><span>API key</span><input class="inp mono" data-s="anthropicKey" type="password" autocomplete="off" placeholder="sk-ant-…" value="${esc(cfg.anthropicKey)}"></label>
          <div style="display:flex;gap:8px;align-items:center"><button class="btn sm" data-test="anthropic">Test</button><span class="muted" style="font-size:12px" data-tr="anthropic"></span></div></div>
        <div><h3 style="font-weight:400;font-size:17px;margin-bottom:6px">OpenAI-compatible endpoint</h3><p class="muted" style="font-size:13px;margin-bottom:14px">Every other model answers through it, for example an OpenRouter base URL and key.</p>
          <label class="field"><span>Base URL</span><input class="inp mono" data-s="oaiBase" placeholder="https://openrouter.ai/api/v1" value="${esc(cfg.oaiBase)}"></label>
          <label class="field"><span>API key</span><input class="inp mono" data-s="oaiKey" type="password" autocomplete="off" placeholder="sk-…" value="${esc(cfg.oaiKey)}"></label>
          <label class="field"><span>Model id prefix</span><input class="inp mono" data-s="oaiPrefix" placeholder="optional, e.g. openai/" value="${esc(cfg.oaiPrefix)}"><small>Added in front of the Glim model id when calling this endpoint.</small></label>
          <div style="display:flex;gap:8px;align-items:center"><button class="btn sm" data-test="openai">Test</button><span class="muted" style="font-size:12px" data-tr="openai"></span></div></div>
      </div>
      <div style="display:flex;gap:8px;margin-top:18px;align-items:center;flex-wrap:wrap"><button class="btn sm primary" data-save>Save keys</button><label class="field" style="margin:0;display:flex;align-items:center;gap:8px"><span>Default model</span><select class="inp" data-s="defaultModel" style="width:auto">${D.M.filter(m => m.kind === 'chat').map(m => `<option ${m.name === cfg.defaultModel ? 'selected' : ''}>${m.name}</option>`).join('')}</select></label></div>
      <p class="muted" style="font-size:12px;margin-top:12px">Keys are kept in this browser's storage and sent only to the provider you set. Anyone with access to this browser profile can read them.</p>
    </div></div>`}
    <div class="grid-2">
      <div class="box" style="margin:0"><div class="panel-h"><span>Your data</span></div><div class="panel-b">
        <p class="muted" style="font-size:13px;margin-bottom:14px">Export your keys (as hashes), usage, ledger and chats as JSON, bring them into another browser, or wipe them all.</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm" data-export>${icon('i-download')}Export JSON</button><label class="btn sm" style="cursor:pointer">Import JSON<input type="file" accept="application/json,.json" data-import hidden></label><button class="btn sm danger" data-wipe>${icon('i-trash')}Wipe everything</button></div>
      </div></div>
      <div class="box" style="margin:0"><div class="panel-h"><span>Wallet</span></div><div class="panel-b">
        <div class="kv">Address <b class="mono" style="font-size:13px">${shortAddr(s.wallet.address)}</b></div><div class="kv">Kind <b>${s.wallet.kind === 'demo' ? 'Demo wallet' : 'Browser wallet'}</b></div>
        <div class="kv">Stored as <b class="mono" style="font-size:12px">${s.wallet.hash ? s.wallet.hash.slice(0, 16) + '…' : 'a hash on the Glim server'}</b></div><div class="kv">Signed in <b>${when(s.wallet.signedAt)}</b></div>
        <button class="btn sm" data-dc style="margin-top:14px">Disconnect</button>
      </div></div>
    </div>
  </div>`;
  const save = (quiet) => { store.update(x => { $$('[data-s]', view).forEach(el => { x.settings[el.dataset.s] = el.value.trim(); }); }); if (!quiet) ui.toast('Settings saved', 'ok'); };
  if ($('[data-save]', view)) $('[data-save]', view).onclick = () => save();
  $('[data-s=defaultModel]', view).onchange = () => save(true);
  $$('[data-test]', view).forEach(b => b.onclick = async () => {
    save(true);
    const which = b.dataset.test, out = $(`[data-tr=${which}]`, view), cfg2 = st().settings;
    out.className = 'muted'; out.textContent = 'Testing…'; b.disabled = true;
    try {
      if (which === 'anthropic') {
        if (!cfg2.anthropicKey) throw new Error('Add a key first.');
        const mod = await import(SDK_URL); const Anthropic = mod.default || mod.Anthropic;
        const client = new Anthropic({ apiKey: cfg2.anthropicKey, dangerouslyAllowBrowser: true });
        const model = await client.models.retrieve('claude-sonnet-5-5');
        out.className = 'ok'; out.textContent = `Connected · ${model.display_name || model.id}`;
      } else {
        if (!cfg2.oaiBase || !cfg2.oaiKey) throw new Error('Add a base URL and key first.');
        const r = await fetch(cfg2.oaiBase.replace(/\/+$/, '') + '/models', { headers: { Authorization: 'Bearer ' + cfg2.oaiKey } });
        if (!r.ok) throw new Error(`${r.status} ${r.statusText}`);
        const j = await r.json().catch(() => ({}));
        out.className = 'ok'; out.textContent = `Connected${Array.isArray(j.data) ? ` · ${j.data.length} models` : ''}`;
      }
    } catch (e) { out.className = 'err'; out.style.margin = 0; out.textContent = (e.status ? e.status + ' ' : '') + (e.message || String(e)).slice(0, 140); }
    finally { b.disabled = false; }
  });
  $('[data-export]', view).onclick = () => {
    const data = JSON.parse(JSON.stringify(st())); data.settings = { ...data.settings, anthropicKey: data.settings.anthropicKey ? '(removed)' : '', oaiKey: data.settings.oaiKey ? '(removed)' : '' };
    download(`glim-export-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ app: 'glim', version: 1, exported: new Date().toISOString(), state: data }, null, 2), 'application/json');
    ui.toast('Exported. Provider keys were left out.', 'ok');
  };
  $('[data-import]', view).onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const j = JSON.parse(await f.text()); const data = j.state || j;
      if (typeof data !== 'object' || !Array.isArray(data.ledger) || !Array.isArray(data.keys)) throw new Error('This is not a Glim export.');
      const keep = st().settings;
      ui.modal({ title: 'Import this export?', body: `<p>It replaces this browser's keys, usage, ledger and chats with ${data.keys.length} key${data.keys.length === 1 ? '' : 's'}, ${(data.usage || []).length} usage rows and ${data.ledger.length} ledger entries. Your provider keys here are kept.</p>`,
        actions: [{ label: 'Cancel', onClick: c => c() }, { label: 'Import', primary: true, onClick: c => { store.set({ ...data, settings: { ...data.settings, anthropicKey: keep.anthropicKey, oaiKey: keep.oaiKey } }); c(); ui.toast('Imported', 'ok'); render(); } }] });
    } catch (err) { ui.toast(esc(err.message), 'bad'); }
    e.target.value = '';
  };
  $('[data-wipe]', view).onclick = () => ui.modal({ title: 'Wipe everything?', body: '<p>This removes your wallet sign-in, balance, keys, usage, ledger, chats, generated media and provider keys from this browser. It cannot be undone.</p><label class="field" style="margin-top:12px"><span>Type <b class="mono">wipe</b> to confirm</span><input class="inp mono" data-confirm></label>',
    actions: [{ label: 'Cancel', onClick: c => c() }, { label: 'Wipe everything', primary: true, onClick: async (c, el) => { if ($('[data-confirm]', el).value.trim().toLowerCase() !== 'wipe') { ui.toast('Type wipe to confirm', 'bad'); return; } store.wipe(); try { await S.db.clear('media'); } catch {} c(); ui.toast('Everything was wiped'); location.hash = 'overview'; render(); } }] });
  $('[data-dc]', view).onclick = () => wallet.disconnect();
}

render();
})();
