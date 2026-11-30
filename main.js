(() => {
const { mount, heroDraw, heroOverlay, ICONS, S, MAKER, voxels, PAL } = window.Glim;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const KC = { chat: 'var(--violet)', image: 'var(--pink)', video: 'var(--teal)', music: 'var(--orange)' };
const KI = { chat: 'i-chat', image: 'i-image', video: 'i-video', music: 'i-music' };

// ---------- scenes ----------
mount($('#hero-canvas'), heroDraw, { cell: 4, glow: .35, overlay: heroOverlay });
$$('[data-icon]').forEach(c => mount(c, ICONS[c.dataset.icon], { cell: 2, glow: .4, bloom: 3 }));
$$('main [data-scene]').forEach(c => mount(c, S[c.dataset.scene], { cell: c.dataset.scene === 'footer' ? 5 : 4, glow: .32 }));

// ---------- section seams (angled connector lines) ----------
const SEAM = { violet: '#a78bfa', orange: '#fb923c', blue: '#60a5fa', pink: '#f472b6', teal: '#2ee6c8', lime: '#ccff00' };
$$('[data-seam]').forEach(el => {
  const col = SEAM[el.dataset.seam], side = el.dataset.side;
  const path = s => s === 'r'
    ? `<path d="M0 0 H1340 L1380 40 H1440" stroke="#262626" fill="none" vector-effect="non-scaling-stroke"/><rect x="1336" y="-3" width="6" height="6" fill="${col}"/>`
    : `<path d="M0 40 H60 L100 0 H1440" stroke="#262626" fill="none" vector-effect="non-scaling-stroke"/><rect x="96" y="-3" width="6" height="6" fill="${col}"/>`;
  el.innerHTML = `<svg viewBox="0 0 1440 60" preserveAspectRatio="none">${side === 'both' ? path('l') + path('r') : path(side)}</svg>`;
});

// ---------- reveal + count-up ----------
const ro = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); ro.unobserve(e.target); } }), { threshold: .12 });
$$('.reveal').forEach(el => ro.observe(el));
const co = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return; co.unobserve(e.target);
  const el = e.target, to = +el.dataset.count, t0 = performance.now();
  const step = now => { const k = Math.min(1, (now - t0) / 1400), v = Math.round(to * (1 - Math.pow(1 - k, 3))); el.textContent = v; if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}));
$$('[data-count]').forEach(el => co.observe(el));

// ---------- data ----------
const D = window.GlimData;
const { M, unit, priceStr, listStr, feeStr, COUNTS, GLIM_FEE, LIST_CHECKED } = D;
const FEE_PCT = Math.round(GLIM_FEE * 100);
const money = (v, d = 2) => '$' + v.toLocaleString(undefined, { minimumFractionDigits: d, maximumFractionDigits: d });

// counts in the static copy come from the catalog
const setText = (sel, v) => $$(sel).forEach(el => { el.textContent = v; if (el.dataset.count != null) el.dataset.count = v; });
setText('[data-c="available"]', COUNTS.available);
setText('[data-c="chat"]', COUNTS.chat);
setText('[data-c="image"]', COUNTS.image);
setText('[data-c="makers"]', COUNTS.makers);
setText('[data-c="fee"]', FEE_PCT);
const cheapest = kind => M.filter(m => m.kind === kind && m.available).sort((x, y) => x.pin - y.pin)[0];
const cChat = cheapest('chat'), cImg = cheapest('image');
if (cChat) setText('[data-c="from-chat"]', `from ${priceStr(cChat)} per 1M tokens, in / out (${cChat.name})`);
if (cImg) setText('[data-c="from-image"]', `from about ${priceStr(cImg)} per image (${cImg.name})`);
setText('[data-c="checked"]', LIST_CHECKED);

// ---------- maker ticker ----------
const MAKERS = D.MAKERS;
const tk = $('#ticker');
// Each maker's own logo (makers/<name>.svg); an unknown maker falls back to the dot-matrix glyph.
const LOGOS = ['Anthropic', 'Google', 'OpenAI', 'xAI', 'DeepSeek', 'Alibaba', 'Moonshot', 'Zhipu', 'Mistral', 'Meta', 'MiniMax'];
tk.innerHTML = [...MAKERS, ...MAKERS].map(([n, c]) => `<div class="maker">${LOGOS.includes(n) ? `<img class="maker-logo" src="makers/${n.toLowerCase()}.svg" alt="${n} logo" width="28" height="28">` : `<canvas data-maker="${n}"></canvas>`}<div><b>${n}</b><small>${c} model${c > 1 ? 's' : ''}</small></div></div>`).join('');
$$('[data-maker]', tk).forEach(c => mount(c, MAKER[c.dataset.maker] || MAKER._default, { cell: 2, glow: .5, static: true, bloom: 2 }));
const DOTS = ['#fb923c', '#2ee6c8', '#f472b6', '#ccff00', '#a78bfa', '#60a5fa'];
$('#maker-dots').innerHTML = MAKERS.map((_, i) => `<i style="background:${DOTS[i % DOTS.length]}"></i>`).join('');

// ---------- catalog ----------
let filter = 'all', query = '', sel = D.byId('claude-sonnet-5.5') || M.find(m => m.available);
const counts = { all: M.length, chat: 0, image: 0, video: 0, music: 0 }; M.forEach(m => counts[m.kind]++);
$('#filters').innerHTML = [['all', 'All'], ['chat', 'Chat'], ['image', 'Image'], ['video', 'Video'], ['music', 'Music']].map(([k, l]) =>
  `<button data-f="${k}" class="${k === 'all' ? 'on' : ''}">${k !== 'all' ? `<svg style="color:${KC[k]}"><use href="#${KI[k]}"/></svg>` : ''}${l} <small>${counts[k]}</small></button>`).join('');
const card = m => `<button class="mcard${m === sel ? ' on' : ''}" data-id="${m.id}"><div class="t"><svg class="kind" style="color:${KC[m.kind]}"><use href="#${KI[m.kind]}"/></svg>${m.name}<span class="d">${m.available ? '+' + FEE_PCT + '%' : 'soon'}</span></div><div class="p">${priceStr(m)}</div><div class="l"><span>${m.available ? 'list ' + listStr(m) : 'not available yet'}</span><span>${m.available ? unit(m) : ''}</span></div></button>`;
function renderRows() {
  const list = M.filter(m => (filter === 'all' || m.kind === filter) && m.name.toLowerCase().includes(query));
  const wrap = $('#rows');
  if (query || list.length < 10) { wrap.classList.add('static'); wrap.innerHTML = `<div class="row">${list.map(card).join('') || '<p style="color:var(--text-3);font-size:14px;padding:20px 0">No model matches.</p>'}</div>`; return; }
  wrap.classList.remove('static');
  const chats = list.filter(m => m.kind === 'chat'), media = list.filter(m => m.kind !== 'chat'), half = Math.ceil(chats.length / 2);
  const groups = filter === 'all' ? [['Chat', chats.slice(0, half)], ['Chat', chats.slice(half)], ['Image, and video and music coming soon', media]] :
    [[filter, list.slice(0, Math.ceil(list.length / 2))], [filter, list.slice(Math.ceil(list.length / 2))]];
  wrap.innerHTML = groups.filter(g => g[1].length).map(([h, arr], i) => `<div class="row-h">${h[0].toUpperCase() + h.slice(1)} · ${arr.length}</div><div class="row${i % 2 ? ' rev' : ''}" style="animation-duration:${arr.length * 6}s">${arr.map(card).join('')}${arr.map(card).join('')}</div>`).join('');
}
function renderDetail() {
  const m = sel, chat = m.kind === 'chat';
  const head = `<div><div class="tabs"><span class="chip" style="color:${KC[m.kind]}"><svg style="width:12px;height:12px"><use href="#${KI[m.kind]}"/></svg>${m.kind[0].toUpperCase() + m.kind.slice(1)}</span><span class="chip"><span class="sq" style="width:6px;height:6px;color:var(--violet)"></span>${m.available ? 'Anonymized' : 'Coming soon'}</span></div>
    <h3><svg style="width:24px;height:24px;color:${KC[m.kind]}"><use href="#${KI[m.kind]}"/></svg>${m.name}</h3>
    <div class="idbox"><span>${m.id}</span><button id="copy-id">Copy id</button></div>
    <div class="kv">Maker <b>${m.maker}</b></div>
    ${chat ? `<div class="kv">Context window <b>${(m.ctx || 0).toLocaleString()} tokens</b></div>` : ''}
    <div class="kv">Runs as <b>${chat ? 'a streaming chat call' : 'a held, then settled job'}</b></div>
    <div class="kv">Billed <b>${unit(m)}</b></div>
    ${m.available ? `<div style="display:flex;gap:8px;margin-top:18px;flex-wrap:wrap"><a class="btn primary" href="chat.html?model=${encodeURIComponent(m.name)}" style="height:34px;font-size:13px">Try it in Glim Chat</a><a class="btn" href="console.html#keys" style="height:34px;font-size:13px"><svg><use href="#i-key"/></svg>Get an API key ↗</a></div>` : ''}</div>`;
  if (!m.available) {
    $('#detail').innerHTML = head + `<div><div style="font-size:12px;display:flex;gap:8px;align-items:center"><span class="sq" style="width:6px;height:6px;color:var(--warn)"></span>Coming soon</div>
      <div class="price-big">Not available yet</div><p style="font-size:14px;color:var(--text-2);margin-top:12px">${m.kind === 'music' ? 'Music' : 'Video'} models need a media provider. They go on sale with a price beside the list price as soon as one is connected.</p></div><div></div>`;
    $('#copy-id').onclick = e => { navigator.clipboard?.writeText(m.id); e.target.textContent = 'Copied'; setTimeout(() => e.target.textContent = 'Copy id', 1200); };
    return;
  }
  const listShare = Math.round(100 / (1 + GLIM_FEE));
  $('#detail').innerHTML = head + `
  <div><div style="font-size:12px;display:flex;gap:8px;align-items:center"><span class="sq t-lime" style="width:6px;height:6px"></span>You pay</div>
    <div class="price-big">${priceStr(m)}</div>
    <div style="font-size:13px;color:var(--text-3)">list ${listStr(m)} <span class="chip c-violet" style="height:20px">${feeStr(m)}</span></div>
    <div class="meter"><em style="width:${listShare}%"></em></div>
    <div style="display:flex;justify-content:space-between;font-size:12px"><span class="t-violet">provider ${listShare}%</span><span style="color:var(--text-3)">Glim fee ${100 - listShare}%</span></div>
    <p style="font-size:12px;color:var(--text-3);margin-top:16px">List price from ${D.PRICE_SOURCE}, checked ${LIST_CHECKED}. ${unit(m)}.</p></div>
  <div><div style="font-size:12px;color:var(--text-2)">A month of it</div>
    ${chat ? `<div class="slider"><label>Input tokens a month <b id="v-in">50M</b></label><input type="range" id="r-in" min="1" max="500" value="50"></div>
    <div class="slider"><label>Output tokens a month <b id="v-out">10M</b></label><input type="range" id="r-out" min="1" max="200" value="10"></div>`
    : `<div class="slider"><label>Images a month <b id="v-in">500</b></label><input type="range" id="r-in" min="10" max="5000" value="500"></div>`}
    <div class="trio"><div>On Glim<b id="c-on">$0</b></div><div>At list price<b id="c-list" style="color:var(--text-3)">$0</b></div><div>Glim fee<b id="c-save" class="t-violet">$0</b></div></div></div>
  <div class="privline">The model receives <b>your prompt, and nothing else</b><span style="margin-left:auto" class="strip">wallet <i></i></span><span class="strip sm">IP <i></i></span><span class="strip sm">device <i></i></span>no copy kept</div>`;
  const calc = () => {
    const a = +$('#r-in').value, b = $('#r-out') ? +$('#r-out').value : 0;
    const on = chat ? a * m.pin + b * m.pout : a * m.pin, li = chat ? a * m.lin + b * m.lout : a * m.lin;
    $('#v-in').textContent = chat ? a + 'M' : a.toLocaleString(); if ($('#v-out')) $('#v-out').textContent = b + 'M';
    $('#c-on').textContent = money(on); $('#c-list').textContent = money(li); $('#c-save').textContent = money(on - li);
  };
  $$('#detail input[type=range]').forEach(r => r.addEventListener('input', calc)); calc();
  $('#copy-id').onclick = e => { navigator.clipboard?.writeText(m.id); e.target.textContent = 'Copied'; setTimeout(() => e.target.textContent = 'Copy id', 1200); };
}
$('#filters').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; filter = b.dataset.f; $$('#filters button').forEach(x => x.classList.toggle('on', x === b)); renderRows(); });
$('#search').addEventListener('input', e => { query = e.target.value.toLowerCase().trim(); renderRows(); });
addEventListener('keydown', e => { if (e.key === '/' && document.activeElement.tagName !== 'INPUT') { e.preventDefault(); $('#search').focus(); } });
$('#rows').addEventListener('click', e => { const b = e.target.closest('.mcard'); if (!b) return; sel = M.find(m => m.id === b.dataset.id); $$('.mcard').forEach(x => x.classList.toggle('on', x.dataset.id === sel.id)); renderDetail(); });
$('#pause-rows').onclick = e => { const w = $('#rows'), p = w.classList.toggle('paused'); e.currentTarget.lastChild.textContent = p ? 'Play the rows' : 'Pause the rows'; };
renderRows(); renderDetail();

// ---------- hero ask bar ----------
const pick = (kind, prefer) => { const all = M.filter(m => m.kind === kind); const top = prefer.map(id => all.find(m => m.id === id)).filter(Boolean); return [...top, ...all.filter(m => !top.includes(m))].map(m => m.name); };
const ASK = {
  chat: { ph: 'Ask anything, privately', models: pick('chat', ['claude-sonnet-5.5', 'claude-opus-5.5', 'gpt-6.2-sol', 'gemini-4-hydrogen', 'grok-4.7', 'deepseek-v4.1-flash']) },
  image: { ph: 'Describe an image to make', models: pick('image', ['nano-banana-2', 'gpt-5-image-mini']) },
  video: { ph: 'Video is coming soon', models: pick('video', []) },
  music: { ph: 'Music is coming soon', models: pick('music', []) },
};
let mode = 'chat';
const askSel = $('#ask-select');
function askPrice() {
  const m = M.find(x => x.name === askSel.value), len = $('#ask-input').value.length;
  $('#ask-model').textContent = m.name;
  if (!m.available) { $('#ask-price').textContent = 'Soon'; $('#ask-list').textContent = 'not yet'; return; }
  let p, l;
  if (m.kind === 'chat') { const tin = Math.max(20, len / 4) + 300, tout = 500; p = (tin * m.pin + tout * m.pout) / 1e6; l = (tin * m.lin + tout * m.lout) / 1e6; }
  else { p = m.pin; l = m.lin; }
  $('#ask-price').textContent = '$' + p.toFixed(4);
  $('#ask-list').textContent = '$' + l.toFixed(4);
}
function setMode(k) {
  mode = k; $$('.ask-tabs button').forEach(b => b.classList.toggle('on', b.dataset.mode === k));
  $('#ask-input').placeholder = ASK[k].ph; askSel.innerHTML = ASK[k].models.map(n => `<option>${n}</option>`).join('');
  $('.ask-tabs button.on').style.borderTopColor = KC[k]; $('#ask-cursor').style.background = KC[k];
  askPrice();
}
$$('.ask-tabs button').forEach(b => b.onclick = () => { $$('.ask-tabs button').forEach(x => x.style.borderTopColor = ''); setMode(b.dataset.mode); });
askSel.onchange = askPrice; $('#ask-input').oninput = askPrice;
$('#ask-send').onclick = () => { const q = $('#ask-input').value.trim(); location.href = `chat.html?mode=${mode}&model=${encodeURIComponent(askSel.value)}${q ? '&q=' + encodeURIComponent(q) : ''}`; };
$('#ask-input').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('#ask-send').click(); } });
setMode('chat');

// ---------- apps mock ----------
const sideHTML = (active) => `<div class="app-side"><div class="logo"><svg data-logo></svg>glim chat</div>
  <div class="item" style="border-color:var(--edge)">Search chats</div><div class="item ${active === 'Chat' ? 'on' : ''}">+ New chat</div>
  <div class="grp">Today</div><div class="item on">How do I add a timeout to a fetch…</div><div class="grp">Yesterday</div><div class="item">Plan a three-day trip to Lisbon</div><div class="item">Compare Postgres and SQLite</div><div class="item">Explain attested hardware</div>
  <div class="bal"><small style="color:var(--text-3);font-size:11px">Balance</small><b>$17.99</b><small style="font-size:11px" class="t-lime">USDC on HyperEVM</small></div></div>`;
const VIEWS = {
  Chat: { top: 'Claude Haiku 5.5', body: `<div class="msg-u">How do I add a timeout to a fetch call that retries?</div>
    <div class="msg-a"><div class="who"><span class="sq t-violet" style="width:6px;height:6px"></span>Claude Haiku 5.5 · 0.9s</div>Wrap each attempt in an AbortController so a slow request is cancelled and counted as a failed try.
    <div class="code"><span class="k">const</span> ctrl = <span class="k">new</span> AbortController();
<span class="k">const</span> timer = setTimeout(() => ctrl.abort(), <span class="n">timeoutMs</span>);
<span class="k">try</span> {
  <span class="k">const</span> res = <span class="k">await</span> fetch(url, { signal: ctrl.signal });
  <span class="k">if</span> (res.status >= <span class="n">500</span> && tries < max) <span class="k">return</span> retry(tries + <span class="n">1</span>);
} <span class="k">finally</span> { clearTimeout(timer); } <span class="c">// always clear</span></div>
    Pass <span class="mono">timeoutMs</span> as a fourth argument with a default of 8,000, and the backoff stays as it was.</div>
    <div><span class="receipt">charged $0.000233 · list $0.000212 · +10%</span></div>` },
  'Glim Agent': { top: 'Glim Agent', body: `<div class="msg-u">Find three flights to Lisbon under $400 and summarise them</div>
    <div class="agent-step"><span class="n">1</span>Search flights with your connector<span class="p">$0.0004</span></div>
    <div class="agent-step"><span class="n">2</span>Filter under $400 and sort by time<span class="p">$0.0002</span></div>
    <div class="agent-step"><span class="n">3</span>Write a short summary<span class="p">$0.0011</span></div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px"><span style="color:var(--text-3)">every step priced before Run</span><span class="btn primary" style="height:32px">Run · $0.0017</span></div>` },
  Receipt: { top: 'Receipt · Claude Sonnet 5.5', body: `<div class="msg-a"><div class="who"><span class="sq t-teal" style="width:6px;height:6px"></span>Every call ends with a receipt</div>
    <div class="code">tokens in    <span class="n">300</span>
tokens out   <span class="n">140</span>
list price   <span class="s">$0.002000</span>
glim fee     <span class="s">+10%</span>
charged      <span class="s">$0.002200</span>
released     <span class="c">the rest of the hold</span></div>The list price sits beside what you paid, so the fee is never hidden.</div>` },
  Studio: { top: 'Studio · Nano Banana 2', body: `<div class="msg-u">A lighthouse on a basalt cliff at dusk, long exposure</div>
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px">${['#e0609a', '#a78bfa', '#fb923c'].map(c => `<div style="aspect-ratio:1;background:radial-gradient(circle at 30% 30%,${c},#0a0a0c 70%);border:1px solid var(--edge)"></div>`).join('')}</div>
    <div><span class="receipt">held $0.17 · charged about $0.0851 for one image</span></div>` },
  Connectors: { top: 'Connectors', body: `${['github-mcp · 14 tools', 'linear-mcp · 9 tools', 'local-files · 4 tools', 'calendar · 6 tools'].map((s, i) => `<div class="agent-step"><span class="sq ${['t-violet', 't-teal', 't-orange', 't-pink'][i]}" style="width:8px;height:8px"></span>${s}<span class="p" style="color:var(--text-3)">${i < 3 ? 'connected' : 'paused'}</span></div>`).join('')}<div style="color:var(--text-3)">your own MCP servers, tools listed</div>` },
};
const CONSOLE = {
  Keys: `<div style="display:grid;gap:8px">${['production · glim_7f3a…72fs', 'staging · glim_19bc…0ad1', 'laptop · glim_e4d2…99c0'].map(k => `<div class="agent-step"><svg style="width:14px;height:14px;color:var(--accent)"><use href="#i-key"/></svg><span class="mono">${k}</span><span class="p" style="color:var(--text-3)">${window.GlimData.COUNTS.available} models</span></div>`).join('')}</div>`,
  Usage: `<div style="display:flex;align-items:flex-end;gap:4px;height:180px;border-bottom:1px solid var(--edge)">${Array.from({ length: 30 }, (_, i) => `<i style="flex:1;height:${20 + Math.abs(Math.sin(i * .7)) * 70 + (i % 5) * 4}%;background:${i === 29 ? 'var(--accent)' : 'var(--violet)'};opacity:${i === 29 ? 1 : .55}"></i>`).join('')}</div><div style="display:flex;justify-content:space-between;color:var(--text-3)"><span>30 days</span><span>$41.20 on Glim · $37.45 at list · $3.75 Glim fee</span></div>`,
  Playground: `<div class="code"><span class="k">from</span> openai <span class="k">import</span> OpenAI
client = OpenAI(base_url=<span class="s">"https://glim.run/v1"</span>, api_key=<span class="s">"glim_…"</span>)
r = client.chat.completions.create(model=<span class="s">"claude-sonnet-5.5"</span>, messages=[...])</div><span class="receipt">charged $0.0022 · list $0.0020 · +10%</span>`,
  Credit: `<div class="trio" style="grid-template-columns:repeat(3,1fr)"><div>Balance<b>$17.99</b></div><div>Holder Credit<b class="t-lime">at token launch</b></div><div>Deposit address<b class="mono" style="font-size:14px">0x8f…4c2</b></div></div>`,
};
let app = 'chat', view = 'Chat';
function renderApp() {
  const win = $('#app-win'), pills = $('#app-pills');
  if (app === 'chat') {
    const v = VIEWS[view];
    win.innerHTML = sideHTML(view) + `<div class="app-main"><div class="app-top"><span class="t-violet">●</span>${v.top}<span class="chip c-lime">Private · Anonymized</span></div><div class="app-body">${v.body}</div><div class="app-input"><span>Ask anything</span><span class="mono">$0.00031 · Send</span></div></div>`;
    pills.innerHTML = Object.keys(VIEWS).map(k => `<button class="${k === view ? 'on' : ''}" data-v="${k}">${k}</button>`).join('');
  } else {
    const k = CONSOLE[view] ? view : 'Keys';
    win.innerHTML = `<div class="app-side"><div class="logo"><svg data-logo></svg>glim console</div>${Object.keys(CONSOLE).map(x => `<div class="item ${x === k ? 'on' : ''}">${x}</div>`).join('')}<div class="bal"><small style="color:var(--text-3);font-size:11px">Balance</small><b>$17.99</b></div></div><div class="app-main"><div class="app-top"><span class="t-teal">●</span>${k}<span class="chip c-teal">Console</span></div><div class="app-body">${CONSOLE[k]}</div></div>`;
    pills.innerHTML = Object.keys(CONSOLE).map(x => `<button class="${x === k ? 'on' : ''}" data-v="${x}">${x}</button>`).join('');
    view = k;
  }
  window.Glim.site.paintLogos(win);
  $('.app-win').style.setProperty('--c', app === 'chat' ? 'var(--violet)' : 'var(--teal)');
}
$('#app-pills').onclick = e => { const b = e.target.closest('button'); if (!b) return; view = b.dataset.v; renderApp(); };
$('#app-seg').onclick = e => { const b = e.target.closest('button'); if (!b) return; app = b.dataset.app; view = app === 'chat' ? 'Chat' : 'Keys'; $$('#app-seg button').forEach(x => x.classList.toggle('on', x === b)); renderApp(); };
renderApp();

// ---------- holder credit buys ----------
const BUY_TOK = m => (2000 * m.pin + 500 * m.pout) / 1e6;
const BUYS = [['claude-sonnet-5.5', 'replies', '2,000 tokens in, 500 out', BUY_TOK, 'var(--violet)', 'i-chat'], ['claude-haiku-5.5', 'replies', '2,000 tokens in, 500 out', BUY_TOK, 'var(--violet)', 'i-chat'],
  ['nano-banana-2', 'images', 'about one image each', m => m.pin, 'var(--pink)', 'i-image'], ['gpt-5-image-mini', 'images', 'about one image each', m => m.pin, 'var(--pink)', 'i-image']]
  .map(([id, u, s2, f, k, ic]) => { const m = D.byId(id); return m && m.available ? [m.name, u, s2, f(m), k, ic] : null; }).filter(Boolean);
function renderBuys(v) { $('#buys').innerHTML = BUYS.map(([n, u, s, p, k, ic]) => `<div class="buy" style="--k:${k}"><div class="m"><svg style="width:12px;height:12px;color:${k}"><use href="#${ic}"/></svg>${n}</div><b>${Math.floor(v / p).toLocaleString()}</b><small>${u}</small><small>${s}</small></div>`).join(''); }
$('#buy-seg').onclick = e => { const b = e.target.closest('button'); if (!b) return; $$('#buy-seg button').forEach(x => x.classList.toggle('on', x === b)); renderBuys(+b.dataset.v); };
renderBuys(10);
let cs = 0; setInterval(() => { cs = (cs + 1) % 3; $$('#credit-steps li').forEach((li, i) => li.classList.toggle('on', i === cs)); }, 2600);

// ---------- how steps ----------
const HOW = [['Signed in', 'Your wallet signs one message and your balance pays. We store the wallet as a hash, with no email and no form.'],
  ['Identity removed', 'Your wallet, IP address and client details are removed before a request leaves our servers, and every call goes out under one pooled key.'],
  ['Answered', 'The model answers the question alone. It sees Glim as the caller, never you, and the reply streams straight back to your browser.'],
  ['Settled', 'The call held its worst case and charges only what it used. The rest is released to your balance at once.']];
let hs = 0, hp = false;
const hb = $$('#how-steps button').slice(0, 4);
const setHow = i => { hs = i; hb.forEach((b, j) => b.classList.toggle('on', j === i)); $('#how-t1').textContent = HOW[i][0]; $('#how-p1').textContent = HOW[i][1]; };
hb.forEach((b, i) => b.onclick = () => setHow(i));
$('#how-pause').onclick = e => { hp = !hp; e.target.textContent = hp ? '▶ Play' : '■ Pause'; };
setInterval(() => { if (!hp) setHow((hs + 1) % 4); }, 3000);

// ---------- token: countdown + copy ----------
{ const hd = $('#hourdots'); if (hd) hd.innerHTML = Array.from({ length: 30 }, () => '<i></i>').join(''); }
function sweep() {
  const d = new Date(), left = 3600 - (d.getMinutes() * 60 + d.getSeconds());
  const s = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;
  $$('[data-sweep]').forEach(el => el.textContent = s);
  const on = Math.round((1 - left / 3600) * 30); $$('#hourdots i').forEach((i, k) => i.classList.toggle('on', k < on));
}
sweep(); setInterval(sweep, 1000);
$('#copy').onclick = e => { navigator.clipboard?.writeText($('#contract').textContent); e.target.textContent = 'Copied'; setTimeout(() => e.target.textContent = 'Copy', 1200); };

// generating % ticker
let g = 31; setInterval(() => { g = g >= 96 ? 31 : g + 1; $('#gen-pct').textContent = g + '%'; }, 140);
})();
