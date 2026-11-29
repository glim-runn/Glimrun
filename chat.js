/* Glim Chat app: chat, Glim Agent, Studio, Connectors, Settings. */
(() => {
const S = Glim.site, D = window.GlimData, store = S.store;
const { $, $$, esc, uid, tokens, sha256 } = S.util;
const CHAT_MODELS = D.M.filter(m => m.kind === 'chat' && m.available !== false);
const MAKER_ORDER = ['Anthropic', 'OpenAI', 'Google', 'xAI', 'DeepSeek', 'Moonshot', 'Alibaba', 'Zhipu', 'Mistral', 'Meta', 'MiniMax'];
const SRC = { demo: 'demo reply', anthropic: 'Anthropic', openai: 'your endpoint' };
const shell = $('#shell'), view = $('#view');
const st = () => store.get();

let mode = 'chat';
let curId = sessionStorage.getItem('glim.chat.cur') || null;
let draftModel = st().settings.defaultModel || 'Claude Sonnet 5.5';
let abort = null, busy = false;
let studioKind = 'image', galFilter = 'all';
const studioOpt = { image: { model: 'Nano Banana 2' }, video: { model: 'Veo 3.1', seconds: 8, aspect: '16:9' }, music: { model: 'Suno V6', seconds: 30 } };
let agent = { task: '', model: draftModel, steps: [], phase: 'idle', planCost: 0 };
let studioJob = null; // {phase, pct, held, kind, url, blob, prompt, model, error}
let pending = null;   // first-load URL params

// ---------- helpers ----------
const usd = (v, d = 4) => '$' + (+v).toFixed(v >= 1 ? 2 : d);
const fmtUsd = v => v >= 0.01 ? '$' + v.toFixed(v >= 100 ? 0 : 2) : '$' + (+v).toPrecision(2).replace(/0+$/, '');
const modelOf = n => D.byName(n) || CHAT_MODELS[0];
const curChat = () => st().chats.find(c => c.id === curId) || null;
const setCur = id => { curId = id; id ? sessionStorage.setItem('glim.chat.cur', id) : sessionStorage.removeItem('glim.chat.cur'); };
const save = () => store.save();
const closeSide = () => shell.classList.remove('side-open');
const burger = `<button class="icon-btn burger" data-burger aria-label="Chats"><svg><use href="#i-menu"/></svg></button>`;
const priceLabel = m => m.available === false ? 'Coming soon' : m.kind === 'chat' ? `${D.fmt(m.pin)} / ${D.fmt(m.pout)}` : D.fmt(m.pin);
const feeLabel = m => (D.feeStr ? D.feeStr(m) : '+10% Glim fee');

// ---------- markdown (escape first, then format) ----------
const KW = 'const|let|var|function|return|if|else|elif|for|while|import|from|export|default|class|new|await|async|try|catch|except|finally|def|in|of|true|false|null|undefined|None|True|False|self|this|print|lambda|with|as|yield|raise|throw|public|private|static|void|int|string|fn|pub|use|mut|impl|struct|type|interface|package|func|go|defer';
const HL = new RegExp(String.raw`(\/\/[^\n]*|\/\*[\s\S]*?\*\/|(?:^|(?<=\s))#[^\n]*)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|` + '`(?:[^`\\\\]|\\\\.)*`' + String.raw`)|\b(${KW})\b|\b(\d+(?:\.\d+)?)\b`, 'gm');
function hl(code) {
  let out = '', last = 0;
  code.replace(HL, (m, c, s, k, n, off) => {
    out += esc(code.slice(last, off));
    out += `<span class="tok-${c ? 'c' : s ? 's' : k ? 'k' : 'n'}">${esc(m)}</span>`;
    last = off + m.length; return m;
  });
  return out + esc(code.slice(last));
}
function inline(s) {
  const codes = [];
  s = s.replace(/`([^`\n]+)`/g, (_, c) => `\u0000${codes.push(c) - 1}\u0000`);
  s = esc(s);
  s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, t, u) => `<a href="${u}" target="_blank" rel="noopener noreferrer">${t}</a>`);
  s = s.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>').replace(/__([^_\n]+)__/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*\w])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>').replace(/(^|[^_\w])_([^_\n]+)_(?!\w)/g, '$1<em>$2</em>');
  s = s.replace(/(^|[\s(])(https?:\/\/[^\s<]+[^\s<.,)])/g, '$1<a href="$2" target="_blank" rel="noopener noreferrer">$2</a>');
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code class="ic">${esc(codes[i])}</code>`);
}
function blocks(text) {
  const lines = text.split('\n'), out = [];
  let i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) { i++; continue; }
    let m;
    if ((m = l.match(/^(#{1,4})\s+(.*)/))) { const n = Math.min(3, m[1].length); out.push(`<h${n}>${inline(m[2])}</h${n}>`); i++; continue; }
    if (/^\s*([-*+])\s+/.test(l) || /^\s*\d+[.)]\s+/.test(l)) {
      const ordered = /^\s*\d+[.)]\s+/.test(l), items = [];
      while (i < lines.length && (ordered ? /^\s*\d+[.)]\s+/ : /^\s*[-*+]\s+/).test(lines[i])) { items.push(lines[i].replace(ordered ? /^\s*\d+[.)]\s+/ : /^\s*[-*+]\s+/, '')); i++; }
      out.push(`<${ordered ? 'ol' : 'ul'}>${items.map(x => `<li>${inline(x)}</li>`).join('')}</${ordered ? 'ol' : 'ul'}>`); continue;
    }
    if (/^>\s?/.test(l)) { const q = []; while (i < lines.length && /^>\s?/.test(lines[i])) q.push(lines[i++].replace(/^>\s?/, '')); out.push(`<blockquote>${inline(q.join(' '))}</blockquote>`); continue; }
    if (/^(-{3,}|\*{3,})$/.test(l.trim())) { out.push('<hr>'); i++; continue; }
    const p = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|>\s?|\s*[-*+]\s+|\s*\d+[.)]\s+)/.test(lines[i])) p.push(lines[i++]);
    out.push(`<p>${p.map(inline).join('<br>')}</p>`);
  }
  return out.join('');
}
function md(src) {
  return String(src || '').split('```').map((part, i) => {
    if (!(i % 2)) return blocks(part);
    const nl = part.indexOf('\n'), lang = nl >= 0 ? part.slice(0, nl).trim() : '', code = (nl >= 0 ? part.slice(nl + 1) : part).replace(/\n$/, '');
    return `<div class="cb"><div class="cb-h"><span>${esc(lang || 'code')}</span><button data-copycode>Copy</button></div><pre><code>${hl(code)}</code></pre></div>`;
  }).join('');
}
document.addEventListener('click', e => { const b = e.target.closest('[data-copycode]'); if (b) S.ui.copy(b.closest('.cb').querySelector('pre').textContent, b); });

// ---------- sidebar ----------
function dayGroup(ts) {
  const d = new Date(ts), now = new Date(), start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return ts >= start ? 'Today' : ts >= start - 864e5 ? 'Yesterday' : ts >= start - 7 * 864e5 ? 'Previous 7 days' : d.toLocaleString(undefined, { month: 'long', year: 'numeric' });
}
function renderHist() {
  const q = $('#hist-q').value.trim().toLowerCase();
  const chats = [...st().chats].sort((a, b) => (b.updated || 0) - (a.updated || 0))
    .filter(c => !q || c.title.toLowerCase().includes(q) || c.messages.some(m => String(m.content).toLowerCase().includes(q)));
  if (!chats.length) { $('#hist').innerHTML = `<div class="hist-empty">${q ? 'No chat matches.' : 'Your chats stay in this browser.'}</div>`; return; }
  let html = '', g = '';
  for (const c of chats) {
    const gg = dayGroup(c.updated || c.created); if (gg !== g) { g = gg; html += `<div class="side-h">${g}</div>`; }
    html += `<div class="hist-item${c.id === curId && mode === 'chat' ? ' on' : ''}" data-id="${c.id}" title="${esc(c.title)}"><span class="tt">${esc(c.title)}</span><span class="acts"><button data-rename aria-label="Rename"><svg><use href="#i-doc"/></svg></button><button data-del aria-label="Delete"><svg><use href="#i-trash"/></svg></button></span></div>`;
  }
  $('#hist').innerHTML = html;
}
$('#hist').addEventListener('click', e => {
  const it = e.target.closest('.hist-item'); if (!it) return;
  const c = st().chats.find(x => x.id === it.dataset.id); if (!c) return;
  if (e.target.closest('[data-del]')) {
    S.ui.modal({ title: 'Delete this chat?', body: `<p class="muted">“${esc(c.title)}” is removed from this browser. There is no copy anywhere else, so it can't be brought back.</p>`, actions: [{ label: 'Cancel', onClick: x => x() }, { label: 'Delete', primary: true, onClick: x => { store.update(s => { s.chats = s.chats.filter(z => z.id !== c.id); }); if (curId === c.id) setCur(null); x(); renderAll(); S.ui.toast('Chat deleted'); } }] });
    return;
  }
  if (e.target.closest('[data-rename]')) {
    const m = S.ui.modal({ title: 'Rename chat', body: `<label class="field"><span>Title</span><input class="inp" id="rn" maxlength="80" value="${esc(c.title)}"></label>`, actions: [{ label: 'Cancel', onClick: x => x() }, { label: 'Save', primary: true, onClick: x => { const v = $('#rn', m.el).value.trim(); if (v) { c.title = v; save(); renderHist(); renderChatTop(); } x(); } }] });
    $('#rn', m.el).addEventListener('keydown', ev => { if (ev.key === 'Enter') $('.modal-f .primary', m.el).click(); });
    return;
  }
  setCur(c.id); go('chat'); closeSide();
});
$('#hist-q').addEventListener('input', renderHist);
$('#new-chat').onclick = () => newChat();
function newChat() { if (abort) abort.abort(); setCur(null); go('chat'); closeSide(); setTimeout(() => $('#inp')?.focus(), 30); }

function renderSideStatus() {
  const s = st(), w = s.wallet;
  $('#sb-bal').textContent = D.usd(S.billing.spendable(), 2);
  $('#sb-credit').textContent = s.credit > 0 ? `+${D.usd(s.credit, 2)}` : '$0.00';
  $('#sb-wallet').innerHTML = w
    ? `<span class="sq t-lime" style="width:6px;height:6px"></span><span class="mono" title="${esc(w.address)}">${S.util.shortAddr(w.address)}${w.kind === 'demo' ? ' · demo' : ''}</span><button class="btn sm" data-disc>Disconnect</button>`
    : `<button class="btn sm primary" style="flex:1;justify-content:center" data-conn><svg><use href="#i-wallet"/></svg>Connect wallet</button>`;
}
$('#sb-wallet').addEventListener('click', e => { if (e.target.closest('[data-disc]')) S.wallet.disconnect(); if (e.target.closest('[data-conn]')) S.wallet.connect(); });
$('#modes').addEventListener('click', e => { const a = e.target.closest('[data-mode]'); if (!a) return; e.preventDefault(); go(a.dataset.mode); closeSide(); });
view.addEventListener('click', e => { if (e.target.closest('[data-burger]')) shell.classList.toggle('side-open'); });
document.addEventListener('click', e => { if (shell.classList.contains('side-open') && !e.target.closest('#side') && !e.target.closest('[data-burger]')) closeSide(); });

let lastWallet = st().wallet?.address;
store.on(() => {
  renderSideStatus();
  if (st().wallet?.address !== lastWallet) { lastWallet = st().wallet?.address; if (mode === 'settings') renderSettings(); }
  if (mode === 'chat') updateEstimate();
});

// ---------- routing ----------
function go(m) {
  mode = m;
  if (location.hash.slice(1) !== m) history.replaceState(null, '', location.pathname + location.search + '#' + m);
  $$('#modes [data-mode]').forEach(a => a.classList.toggle('on', a.dataset.mode === m));
  ({ chat: renderChat, agent: renderAgent, studio: renderStudio, connectors: renderConnectors, settings: renderSettings })[m]?.();
  renderHist();
}
function renderAll() { renderSideStatus(); go(mode); }

// ---------- model picker ----------
function pickerHTML(name, id = 'mp') {
  const m = modelOf(name);
  return `<div class="mp" id="${id}"><button class="mp-btn" data-mp><span class="sq" style="width:6px;height:6px;color:${m.sealed ? 'var(--teal)' : 'var(--violet)'}"></span><span class="nm">${esc(m.name)}</span><span class="pr">${priceLabel(m)}</span><svg><use href="#i-down"/></svg></button></div>`;
}
function openPicker(wrap, current, onPick) {
  if ($('.mp-pop', wrap)) { $('.mp-pop', wrap).remove(); return; }
  const pop = document.createElement('div'); pop.className = 'mp-pop';
  pop.innerHTML = `<label class="s"><svg><use href="#i-search"/></svg><input placeholder="Search ${CHAT_MODELS.length} chat models" autocomplete="off"></label><div class="mp-list"></div>`;
  wrap.appendChild(pop);
  const list = $('.mp-list', pop), input = $('input', pop);
  const draw = () => {
    const q = input.value.trim().toLowerCase();
    const items = CHAT_MODELS.filter(m => !q || (m.name + ' ' + m.maker).toLowerCase().includes(q) );
    const makers = [...new Set(items.map(m => m.maker))].sort((a, b) => (MAKER_ORDER.indexOf(a) + 99) % 99 - (MAKER_ORDER.indexOf(b) + 99) % 99);
    list.innerHTML = makers.map(mk => `<div class="mp-g">${mk}</div>` + items.filter(m => m.maker === mk).map(m =>
      `<button class="mp-it${m.name === current ? ' on' : ''}" data-pick="${esc(m.name)}"><b>${esc(m.name)} <span class="badge anon">Anonymized</span></b><span class="p">${priceLabel(m)}</span><small>${feeLabel(m)} · per 1M tokens, in / out</small><s>list ${D.listStr(m)}</s></button>`).join('')).join('') || '<div class="hist-empty">No model matches.</div>';
  };
  draw(); input.focus();
  input.addEventListener('input', draw);
  input.addEventListener('keydown', e => { if (e.key === 'Enter') $('.mp-it', list)?.click(); if (e.key === 'Escape') pop.remove(); });
  list.addEventListener('click', e => { const b = e.target.closest('[data-pick]'); if (!b) return; pop.remove(); onPick(b.dataset.pick); });
  setTimeout(() => document.addEventListener('click', function off(e) { if (!pop.contains(e.target) && !e.target.closest('[data-mp]')) { pop.remove(); document.removeEventListener('click', off); } }), 0);
}

// ---------- chat ----------
function chatModel() { return curChat()?.model || draftModel; }
function srcChip(name) {
  const s = S.engine.sourceFor(name);
  if (s === 'glim') return `<span class="chip src-chip live"><span class="sq" style="width:6px;height:6px"></span>Glim server</span>`;
  return s === 'demo' ? `<a class="chip src-chip demo" href="#settings" data-mode-link="settings" title="Add a key in Settings to get real answers">Demo mode</a>` : `<span class="chip src-chip live"><span class="sq" style="width:6px;height:6px"></span>${s === 'anthropic' ? 'Anthropic key' : 'Your endpoint'}</span>`;
}
function renderChat() {
  view.innerHTML = `<div class="view">
    <div class="vtop" id="ctop"></div>
    <div class="scroll" id="cscroll"><div class="msgs" id="msgs"></div></div>
    <div class="composer">
      <div class="comp-box">
        <textarea id="inp" rows="1" placeholder="Ask anything, privately"></textarea>
        <div class="comp-row"><span class="est" id="est"></span><span class="spacer"></span><button class="btn primary sm" id="send">Send</button></div>
      </div>
      <div class="comp-hint"><span>The model receives <b style="color:var(--text);font-weight:400">your question, and nothing else</b></span><span class="strips-r" style="display:flex;gap:12px"><span class="strip sm">wallet <i></i></span><span class="strip sm">IP <i></i></span><span class="strip sm">device <i></i></span><span>no copy kept</span></span></div>
    </div></div>`;
  renderChatTop(); renderMsgs();
  const inp = $('#inp');
  inp.addEventListener('input', () => { autosize(inp); updateEstimate(); });
  inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(inp.value); } });
  $('#send').onclick = () => busy ? abort?.abort() : send(inp.value);
  setBusy(busy); updateEstimate();
}
function renderChatTop() {
  const top = $('#ctop'); if (!top) return;
  const c = curChat(), name = chatModel(), m = modelOf(name);
  top.innerHTML = `${burger}${pickerHTML(name)}<span class="badge anon">Anonymized</span>${srcChip(name)}<span class="spacer"></span>
    ${c ? `<span class="muted mono hide-sm" style="font-size:11px">${D.usd(c.messages.reduce((n, x) => n + (x.meta?.cost || 0), 0), 4)} this chat</span>` : ''}
    <button class="icon-btn" id="csettings" aria-label="Chat settings" title="Chat settings"><svg><use href="#i-gear"/></svg></button>`;
  $('[data-mp]', top).onclick = () => openPicker($('#mp', top), name, n => { const ch = curChat(); if (ch) { ch.model = n; save(); } else draftModel = n; renderChatTop(); updateEstimate(); });
  $('[data-mode-link]', top)?.addEventListener('click', e => { e.preventDefault(); go('settings'); });
  $('#csettings').onclick = () => openChatSettings();
}
function openChatSettings() {
  const old = $('.pop', view); if (old) { old.remove(); return; }
  const c = curChat();
  const pop = document.createElement('div'); pop.className = 'pop';
  pop.innerHTML = `<label class="field"><span>System prompt for this chat</span><textarea class="inp" id="sys" placeholder="For example: answer briefly, in Indonesian.">${esc(c?.system || '')}</textarea><small>Sent with every message in this chat. Leave empty for none.</small></label>
    <div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn sm" data-close>Close</button><button class="btn sm primary" data-save>Save</button></div>`;
  $('.view', view).appendChild(pop);
  $('[data-close]', pop).onclick = () => pop.remove();
  $('[data-save]', pop).onclick = () => {
    const v = $('#sys', pop).value.trim(), ch = curChat() || createChat('New chat');
    ch.system = v; save(); pop.remove(); S.ui.toast(v ? 'System prompt saved for this chat' : 'System prompt cleared'); renderHist();
  };
}
function autosize(t) { t.style.height = 'auto'; t.style.height = Math.min(240, t.scrollHeight) + 'px'; }
function historyTokens(c) { return (c?.messages || []).reduce((n, x) => n + tokens(x.content), tokens(c?.system || '')); }
function updateEstimate() {
  const el = $('#est'); if (!el) return;
  const txt = $('#inp')?.value || '', name = chatModel();
  const tin = historyTokens(curChat()) + tokens(txt) + 8;
  const { cost, list } = S.engine.estimate(name, tin, 500);
  el.innerHTML = txt.trim() ? `≈ ${usd(cost)} <s>${usd(list)}</s> <span class="muted">with a 500-token reply</span>` : `<span class="muted">${D.priceStr(modelOf(name))} per 1M tokens · balance ${D.usd(S.billing.spendable(), 2)}</span>`;
}
function setBusy(b) {
  busy = b; const s = $('#send'); if (!s) return;
  s.textContent = b ? 'Stop' : 'Send'; s.classList.toggle('primary', !b); s.classList.toggle('danger', b);
}
function createChat(title) {
  const c = { id: uid('c_'), title: title || 'New chat', model: draftModel, system: '', messages: [], created: Date.now(), updated: Date.now() };
  store.update(s => s.chats.push(c)); setCur(c.id); return c;
}

function msgHTML(c, msg, idx) {
  const lastUser = c.messages.map(x => x.role).lastIndexOf('user'), lastAi = c.messages.map(x => x.role).lastIndexOf('assistant');
  if (msg.role === 'user') {
    return `<div class="m-user" data-i="${idx}"><div class="bub">${esc(msg.content)}</div><div class="m-acts"><button data-act="copy"><svg><use href="#i-copy"/></svg>Copy</button>${idx === lastUser && !busy ? '<button data-act="edit"><svg><use href="#i-doc"/></svg>Edit</button>' : ''}</div></div>`;
  }
  const mt = msg.meta || {}, m = modelOf(mt.model || c.model);
  return `<div class="m-ai" data-i="${idx}">
    <div class="who"><span class="sq"></span><span class="mn">${esc(mt.model || c.model)}</span><span class="badge anon">Anonymized</span>${mt.t ? `<span>· ${new Date(mt.t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>` : ''}</div>
    <div class="md">${md(msg.content)}</div>
    <div class="m-foot">${mt.cost != null ? `<span class="receipt">charged ${usd(mt.cost, 6)}, list ${usd(mt.list, 6)}</span>` : ''}
      ${mt.in != null ? `<span class="meta">${mt.in.toLocaleString()} in · ${mt.out.toLocaleString()} out · ${SRC[mt.source] || mt.source}</span>` : ''}
      <span class="m-acts"><button data-act="copy"><svg><use href="#i-copy"/></svg>Copy</button>${idx === lastAi && !busy ? '<button data-act="regen"><svg><use href="#i-arrow"/></svg>Regenerate</button>' : ''}${m.sealed ? '<button data-act="seal"><svg><use href="#i-lock"/></svg>Sealed record</button>' : ''}</span></div>
    ${m.sealed && mt.measurement ? `<div class="sealrec" hidden><span>enclave</span><b class="y">verified</b><span>measurement</span><b>${mt.measurement.slice(0, 8)}…${mt.measurement.slice(-4)}</b><span>host read</span><b class="y">no</b><span>glim read</span><b class="y">no</b><span>issued</span><b>${new Date(mt.t).toUTCString().replace(' GMT', ' UTC')}</b></div>` : ''}
  </div>`;
}
let fireflyRAF = 0;
function emptyHTML() {
  return `<div class="empty-chat"><canvas id="ff" width="440" height="300"></canvas><h1>Ask anything, <em>privately</em></h1>
    <p>Your question reaches the model under one pooled key, with your wallet, IP address and device removed. Nothing you send is kept.</p>
    <div class="sugg">
      <button data-sugg="Explain how a pooled API key protects my identity, in three short points."><b>Explain privacy</b>How a pooled key protects identity</button>
      <button data-sugg="Write a JavaScript fetch wrapper with a timeout and three retries with backoff."><b>Write code</b>A fetch wrapper with timeout and retries</button>
      <button data-sugg="Plan a relaxed three-day trip to Lisbon on a mid-range budget."><b>Plan a trip</b>Three relaxed days in Lisbon</button>
      <button data-sugg="Compare Postgres and SQLite for a small SaaS app, as a short table."><b>Compare</b>Postgres and SQLite for a small app</button>
    </div></div>`;
}
function drawFirefly() {
  cancelAnimationFrame(fireflyRAF);
  const cv = $('#ff'); if (!cv || !Glim.voxels) return;
  const ctx = cv.getContext('2d');
  const loop = now => {
    if (!cv.isConnected) return;
    const t = now / 1000; ctx.clearRect(0, 0, cv.width, cv.height);
    const g = ctx.createRadialGradient(220, 190, 0, 220, 190, 120); g.addColorStop(0, `rgba(204,255,0,${.09 + .06 * Math.sin(t * 2.2)})`); g.addColorStop(1, 'rgba(204,255,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 440, 300);
    ctx.save(); ctx.translate(220, 150 + Math.sin(t * 1.2) * 8); Glim.voxels(ctx, Glim.GLIM, 0, 0, 10, .72 + .28 * Math.cos(t * 2.4), { glow: 8 + 8 * (.5 + .5 * Math.sin(t * 2.2)) }); ctx.restore();
    fireflyRAF = requestAnimationFrame(loop);
  };
  fireflyRAF = requestAnimationFrame(loop);
}
function renderMsgs() {
  const box = $('#msgs'); if (!box) return;
  const c = curChat();
  if (!c || !c.messages.length) {
    box.innerHTML = emptyHTML(); box.style.height = '100%'; drawFirefly();
    box.onclick = e => { const b = e.target.closest('[data-sugg]'); if (b) { $('#inp').value = b.dataset.sugg; autosize($('#inp')); updateEstimate(); $('#inp').focus(); } };
    return;
  }
  box.style.height = ''; box.onclick = onMsgClick;
  box.innerHTML = c.messages.map((x, i) => msgHTML(c, x, i)).join('');
  scrollDown(true);
}
function scrollDown(force) { const s = $('#cscroll'); if (!s) return; if (force || s.scrollHeight - s.scrollTop - s.clientHeight < 160) s.scrollTop = s.scrollHeight; }
function onMsgClick(e) {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const c = curChat(), wrap = b.closest('[data-i]'), i = +wrap.dataset.i, msg = c.messages[i];
  const act = b.dataset.act;
  if (act === 'copy') S.ui.copy(msg.content, b);
  if (act === 'seal') { const r = $('.sealrec', wrap); if (r) r.hidden = !r.hidden; }
  if (act === 'regen' && !busy) { c.messages.splice(i, 1); save(); renderMsgs(); runReply(c); }
  if (act === 'edit' && !busy) {
    wrap.innerHTML = `<div class="edit-box"><textarea class="inp">${esc(msg.content)}</textarea><div class="rw"><button class="btn sm" data-ecancel>Cancel</button><button class="btn sm primary" data-esave>Save and send</button></div></div>`;
    const ta = $('textarea', wrap); ta.focus(); autosize(ta);
    $('[data-ecancel]', wrap).onclick = () => renderMsgs();
    $('[data-esave]', wrap).onclick = () => { const v = ta.value.trim(); if (!v) return; c.messages.splice(i); c.messages.push({ role: 'user', content: v, t: Date.now() }); c.updated = Date.now(); save(); renderMsgs(); runReply(c); };
  }
}

async function ensureWallet() {
  if (S.wallet.address()) return true;
  return !!(await S.wallet.connect());
}
async function send(text) {
  text = String(text || '').trim();
  if (!text || busy) return;
  if (!(await ensureWallet())) return;
  let c = curChat();
  if (!c) c = createChat(text.replace(/\s+/g, ' ').slice(0, 48));
  else if (!c.messages.length || c.title === 'New chat') c.title = text.replace(/\s+/g, ' ').slice(0, 48);
  c.messages.push({ role: 'user', content: text, t: Date.now() }); c.updated = Date.now(); save();
  const inp = $('#inp'); if (inp) { inp.value = ''; autosize(inp); }
  renderHist(); renderChatTop(); renderMsgs();
  await runReply(c);
}
async function runReply(c) {
  const box = $('#msgs');
  const m = modelOf(c.model);
  const el = document.createElement('div'); el.className = 'm-ai';
  el.innerHTML = `<div class="who"><span class="sq"></span><span class="mn">${esc(m.name)}</span><span class="badge anon">Anonymized</span><span>· holding the worst case…</span></div><div class="md"><span class="caret"></span></div>`;
  box.appendChild(el); scrollDown(true);
  abort = new AbortController(); setBusy(true); renderMsgsActs(false);
  const body = $('.md', el);
  let raf = 0, latest = '';
  try {
    const r = await S.engine.chat({
      model: m.name, system: c.system || undefined, signal: abort.signal, via: 'chat',
      messages: c.messages.map(x => ({ role: x.role, content: x.content })),
      connectors: (st().connectors || []).filter(x => x.enabled),
      onText: (d, full) => { latest = full; if (!raf) raf = requestAnimationFrame(() => { raf = 0; body.innerHTML = md(latest) + '<span class="caret"></span>'; scrollDown(); }); },
    });
    cancelAnimationFrame(raf);
    const meta = { model: m.name, cost: r.cost, list: r.list, in: r.usage.in, out: r.usage.out, source: r.source, t: Date.now(), held: r.held };
    if (m.sealed) meta.measurement = await sha256(r.text + meta.t);
    c.messages.push({ role: 'assistant', content: r.text, meta }); c.updated = Date.now(); save();
    abort = null; setBusy(false); renderMsgs(); renderChatTop(); renderHist();
  } catch (err) {
    cancelAnimationFrame(raf);
    el.remove();
    if (err.name === 'AbortError') { box.insertAdjacentHTML('beforeend', `<div class="m-note">Stopped. The hold was released in full, nothing was charged.</div>`); }
    else showError(err);
  } finally { abort = null; setBusy(false); renderMsgsActs(true); updateEstimate(); scrollDown(true); }
}
function renderMsgsActs() { /* actions re-render with renderMsgs; nothing to do mid-stream */ }
function showError(err) {
  const box = $('#msgs'), w = st().wallet;
  const insufficient = err.code === 'insufficient_balance';
  const div = document.createElement('div'); div.className = 'm-err';
  div.innerHTML = insufficient
    ? `<b>Top up to send this</b><p>${esc(err.message)}</p><div class="rw">${w?.kind === 'demo' ? '<button class="btn sm primary" data-demo>Add $5.00 demo credit</button>' : ''}<a class="btn sm" href="console.html#billing">Top up in Console</a></div>`
    : `<b>The request didn't go through</b><p>${esc(err.message || String(err))}</p><p class="muted" style="margin-top:6px;font-size:13px">The hold was released in full, nothing was charged.</p><div class="rw"><button class="btn sm" data-retry>Try again</button><button class="btn sm" data-set>Check settings</button></div>`;
  box.appendChild(div); scrollDown(true);
  div.addEventListener('click', e => {
    if (e.target.closest('[data-demo]')) { S.billing.deposit(5, 'Demo top-up'); S.ui.toast('Added $5.00 demo credit', 'ok'); div.remove(); }
    if (e.target.closest('[data-retry]')) { div.remove(); const c = curChat(); if (c && c.messages.at(-1)?.role === 'user') runReply(c); }
    if (e.target.closest('[data-set]')) go('settings');
  });
}

// ---------- Glim Agent ----------
function stepEstimate(i, n) { const tin = tokens(agent.task) + 250 + i * 700; return S.engine.estimate(agent.model, tin, 800); }
function renderAgent() {
  const a = agent, running = a.phase === 'running' || a.phase === 'planning';
  const total = a.steps.reduce((n, s, i) => n + stepEstimate(i, a.steps.length).cost, 0);
  const listTotal = a.steps.reduce((n, s, i) => n + stepEstimate(i, a.steps.length).list, 0);
  const charged = a.steps.reduce((n, s) => n + (s.cost || 0), 0) + (a.planCost || 0);
  view.innerHTML = `<div class="view"><div class="vtop">${burger}<h2>Glim Agent</h2><span class="chip c-lime">every step priced before Run</span><span class="spacer"></span>${srcChip(a.model)}</div>
  <div class="scroll"><div class="pad">
    <div class="vh"><h1>Give it a task, see the plan and its price, then press Run</h1><p>The agent asks the model you pick for a short plan. Each step shows what it should cost before anything runs, and each step's real cost appears beside it as it finishes.</p></div>
    <div class="ag-form">
      <textarea class="inp" id="ag-task" placeholder="For example: research three ways to cache API responses in a Node app and recommend one" ${running ? 'disabled' : ''}>${esc(a.task)}</textarea>
      <div class="rw"><select class="inp" id="ag-model" ${running ? 'disabled' : ''}>${groupedOptions(a.model)}</select><span class="spacer" style="flex:1"></span>
        ${a.steps.length && a.phase !== 'planning' ? `<button class="btn sm" id="ag-clear" ${running ? 'disabled' : ''}>Clear</button>` : ''}
        <button class="btn sm${a.steps.length ? '' : ' primary'}" id="ag-plan" ${running ? 'disabled' : ''}>${a.phase === 'planning' ? 'Planning…' : a.steps.length ? 'Plan again' : 'Make a plan'}</button></div>
    </div>
    ${a.error ? `<div class="m-err" style="margin-top:14px"><b>${a.error.insufficient ? 'Top up to run this' : 'The agent stopped'}</b><p>${esc(a.error.message)}</p>${a.error.insufficient && st().wallet?.kind === 'demo' ? '<div class="rw"><button class="btn sm primary" data-demo>Add $5.00 demo credit</button></div>' : ''}</div>` : ''}
    ${a.steps.length ? `<div class="ag-steps" id="ag-steps">${a.steps.map((s, i) => {
      const e = stepEstimate(i, a.steps.length);
      return `<div class="ag-step ${s.status || ''}" data-i="${i}"><div class="h"><span class="n">${s.status === 'done' ? '✓' : i + 1}</span><span class="t">${a.phase === 'ready' ? `<input value="${esc(s.title)}" data-edit="${i}">` : esc(s.title)}</span><span class="e">≈ ${usd(e.cost)}</span>${s.cost != null ? `<span class="c">${usd(s.cost)}</span>` : a.phase === 'ready' && a.steps.length > 1 ? `<button class="rm" data-rm="${i}" aria-label="Remove step"><svg><use href="#i-close"/></svg></button>` : '<span></span>'}</div>${s.output ? `<div class="o md">${md(s.output)}</div>` : ''}</div>`;
    }).join('')}</div>
    <div class="ag-bar"><span class="muted">${a.phase === 'done' ? `Done. Charged ${usd(charged)} in total, including the plan. Each step held its worst case and paid only what it used.` : a.phase === 'running' ? 'Running step by step…' : `Estimated ${usd(total)} for ${a.steps.length} steps, ${usd(listTotal)} at list. The plan itself cost ${usd(a.planCost || 0)}.`}</span>
      ${a.phase === 'running' ? '<button class="btn sm danger" id="ag-stop">Stop</button>' : a.phase === 'done' ? '<button class="btn sm" id="ag-copy">Copy results</button>' : `<button class="btn primary" id="ag-run">Run · ${usd(total)}</button>`}</div>` : `<div class="empty" style="margin-top:20px">Write a task and make a plan. Nothing is charged until the plan runs, except the short planning call.</div>`}
  </div></div></div>`;
  $('#ag-task').addEventListener('input', e => { a.task = e.target.value; });
  $('#ag-model').addEventListener('change', e => { a.model = e.target.value; renderAgent(); });
  $('#ag-plan')?.addEventListener('click', planAgent);
  $('#ag-clear')?.addEventListener('click', () => { agent = { task: a.task, model: a.model, steps: [], phase: 'idle', planCost: 0 }; renderAgent(); });
  $('#ag-run')?.addEventListener('click', runAgent);
  $('#ag-stop')?.addEventListener('click', () => abort?.abort());
  $('#ag-copy')?.addEventListener('click', e => S.ui.copy(a.steps.map((s, i) => `## ${i + 1}. ${s.title}\n\n${s.output || ''}`).join('\n\n'), e.currentTarget));
  view.querySelector('[data-demo]')?.addEventListener('click', () => { S.billing.deposit(5, 'Demo top-up'); a.error = null; S.ui.toast('Added $5.00 demo credit', 'ok'); renderAgent(); });
  $$('[data-edit]', view).forEach(inp => inp.addEventListener('input', () => { a.steps[+inp.dataset.edit].title = inp.value; }));
  $$('[data-rm]', view).forEach(b => b.addEventListener('click', () => { a.steps.splice(+b.dataset.rm, 1); renderAgent(); }));
}
function groupedOptions(sel) {
  const makers = [...new Set(CHAT_MODELS.map(m => m.maker))];
  return makers.map(mk => `<optgroup label="${mk}">${CHAT_MODELS.filter(m => m.maker === mk).map(m => `<option value="${esc(m.name)}" ${m.name === sel ? 'selected' : ''}>${esc(m.name)} · ${priceLabel(m)}</option>`).join('')}</optgroup>`).join('');
}
function parsePlan(text, task) {
  let steps = [];
  const j = text.match(/\[[\s\S]*?\]/);
  if (j) { try { const arr = JSON.parse(j[0]); if (Array.isArray(arr)) steps = arr.map(x => typeof x === 'string' ? x : x?.step || x?.title || '').filter(Boolean); } catch {} }
  if (steps.length < 2) steps = text.split('\n').map(l => l.match(/^\s*(?:\d+[.)]|[-*])\s+(.{6,})$/)?.[1]).filter(Boolean).map(s => s.replace(/\*\*/g, '').trim());
  steps = steps.filter(s => !/demo reply|settings|api key|openai-compatible|endpoint/i.test(s)).slice(0, 6);
  if (steps.length < 2) {
    const short = task.replace(/\s+/g, ' ').slice(0, 70);
    steps = ['Work out exactly what the task asks for and what a good answer looks like', `Do the main work: ${short}`, 'Check the result and write a short, clear summary'];
  }
  return steps.map(t => ({ title: t.slice(0, 140) }));
}
async function planAgent() {
  const a = agent; a.task = $('#ag-task').value.trim(); a.error = null;
  if (!a.task) { $('#ag-task').focus(); S.ui.toast('Write a task first'); return; }
  if (!(await ensureWallet())) return;
  a.phase = 'planning'; a.steps = []; a.planCost = 0; renderAgent();
  try {
    abort = new AbortController();
    const r = await S.engine.chat({ model: a.model, via: 'agent', signal: abort.signal, system: 'You plan tasks for an agent. Reply with only a JSON array of 3 to 5 short step descriptions, each under 15 words, in the order they should run. No other text.', messages: [{ role: 'user', content: `Task: ${a.task}` }] });
    a.planCost = r.cost; a.steps = parsePlan(r.text, a.task); a.phase = 'ready';
  } catch (e) { a.phase = 'idle'; if (e.name !== 'AbortError') a.error = { message: e.message, insufficient: e.code === 'insufficient_balance' }; }
  abort = null; renderAgent();
}
async function runAgent() {
  const a = agent; a.error = null;
  a.steps = a.steps.filter(s => s.title.trim());
  if (!a.steps.length) return;
  if (!(await ensureWallet())) return;
  a.phase = 'running'; a.steps.forEach(s => { s.status = ''; s.output = ''; s.cost = null; }); renderAgent();
  abort = new AbortController();
  const plan = a.steps.map((s, i) => `${i + 1}. ${s.title}`).join('\n');
  for (let i = 0; i < a.steps.length; i++) {
    const s = a.steps[i]; s.status = 'run'; renderAgent();
    const prev = a.steps.slice(0, i).map((p, k) => `### Step ${k + 1}: ${p.title}\n${p.output}`).join('\n\n');
    try {
      const r = await S.engine.chat({
        model: a.model, via: 'agent', signal: abort.signal,
        system: 'You are an agent carrying out one step of a plan. Reply with the result of the current step only, concisely, in Markdown.',
        messages: [{ role: 'user', content: `Task: ${a.task}\n\nPlan:\n${plan}\n\n${prev ? `Results so far:\n${prev}\n\n` : ''}Now do step ${i + 1}: ${s.title}` }],
        onText: (d, full) => { s.output = full; const el = $(`.ag-step[data-i="${i}"]`, view); if (el) { let o = $('.o', el); if (!o) { o = document.createElement('div'); o.className = 'o md'; el.appendChild(o); } o.innerHTML = md(full) + '<span class="caret"></span>'; } },
      });
      s.output = r.text; s.cost = r.cost; s.status = 'done';
    } catch (e) {
      s.status = 'err'; a.phase = 'ready';
      if (e.name !== 'AbortError') a.error = { message: e.message, insufficient: e.code === 'insufficient_balance' };
      else S.ui.toast('Stopped. The running step was released in full.');
      abort = null; renderAgent(); return;
    }
  }
  a.phase = 'done'; abort = null; renderAgent();
  S.ui.toast('Agent finished', 'ok');
}

// ---------- Studio ----------
const KIND = { image: ['Image', 'var(--pink)', 'i-image'], video: ['Video', 'var(--teal)', 'i-video'], music: ['Music', 'var(--orange)', 'i-music'] };
const DIMS = { '16:9': [640, 360], '9:16': [360, 640], '1:1': [480, 480] };
function studioUnits(kind) { const o = studioOpt[kind]; return kind === 'video' ? o.seconds : 1; }
function studioPrice(kind) { const m = D.byName(studioOpt[kind].model) || D.M.find(x => x.kind === kind), u = studioUnits(kind); return { cost: (m.pin || 0) * u, list: (m.lin ?? m.pin ?? 0) * u, units: u, m, soon: m.available === false }; }
const kindSoon = k => !D.M.some(m => m.kind === k && m.available !== false);
function renderStudio(keepPrompt) {
  const k = studioKind, [label, col] = KIND[k], o = studioOpt[k], p = studioPrice(k);
  const prompt = keepPrompt ?? ($('#st-prompt')?.value || '');
  const job = studioJob, jobBusy = job && (job.phase === 'held' || job.phase === 'gen');
  const models = D.M.filter(m => m.kind === k), soonK = kindSoon(k);
  view.innerHTML = `<div class="view"><div class="vtop">${burger}<h2>Studio</h2><div class="seg" id="st-tabs">${Object.entries(KIND).map(([kk, [l, c, ic]]) => `<button class="${kk === k ? 'on' : ''}" data-k="${kk}"><svg style="width:12px;height:12px;color:${c}"><use href="#${ic}"/></svg>${l}</button>`).join('')}</div><span class="spacer"></span></div>
  <div class="scroll"><div class="pad" style="max-width:1180px">
    <div class="vh"><h1>${k === 'image' ? 'Images' : k === 'video' ? 'Clips' : 'Songs'}, priced before you press generate</h1><p>You see what it costs first, the amount is held while the job runs, and you pay only for what actually arrives. Everything is saved to this browser.</p></div>
    <div class="st-grid" style="--k:${col}">
      <div class="st-form">
        <label class="field" style="margin:0"><span>Prompt</span><textarea class="inp" id="st-prompt" placeholder="${k === 'image' ? 'A lighthouse on a basalt cliff at dusk, long exposure, soft fog over the water' : k === 'video' ? 'A slow dolly shot along a row of server racks, status lights blinking in the dark' : 'A calm piano piece with a soft synth pad, slow tempo, late at night'}">${esc(prompt)}</textarea></label>
        <label class="field" style="margin:0"><span>Model</span><select class="inp" id="st-model" ${soonK ? 'disabled' : ''}>${models.map(m => `<option value="${esc(m.name)}" ${m.name === o.model ? 'selected' : ''}>${esc(m.name)} · ${m.available === false ? 'coming soon' : `${D.fmt(m.pin)} ${D.unit(m)} · list ${D.fmt(m.lin)} · ${feeLabel(m)}`}</option>`).join('')}</select></label>
        ${soonK ? `<div class="st-soon"><span class="chip soon">Coming soon</span><p>${k === 'video' ? 'Video' : 'Music'} on Glim is coming soon. Nothing is held or charged here until a ${k === 'video' ? 'video' : 'music'} provider is connected; images and chat work today.</p></div>` : ''}
        ${!soonK && k === 'video' ? `<div class="opt-row"><span>Length</span>${[4, 8].map(s => `<button class="opt${o.seconds === s ? ' on' : ''}" data-sec="${s}">${s} seconds</button>`).join('')}</div><div class="opt-row"><span>Shape</span>${Object.keys(DIMS).map(r => `<button class="opt${o.aspect === r ? ' on' : ''}" data-asp="${r}">${r.replace(':', ' by ')}</button>`).join('')}</div>` : ''}
        ${!soonK && k === 'music' ? `<div class="opt-row"><span>Length</span>${[15, 30].map(s => `<button class="opt${o.seconds === s ? ' on' : ''}" data-msec="${s}">${s} seconds</button>`).join('')}</div>` : ''}
        ${soonK ? '<div class="st-price"><div><b>Coming soon</b><small>not available yet</small></div><button class="btn primary" id="st-gen" disabled>Coming soon</button></div>' : `<div class="st-price"><div><b>${usd(p.cost)}</b><s>${p.m.lin != null ? usd(p.list) : ''}</s><small>${k === 'image' ? `about one image, list ${D.fmt(p.m.lin)} ${feeLabel(p.m)}${S.live?.enabled ? '; charged what the provider reports' : ''}` : k === 'video' ? `${p.units} seconds` : 'for one song'} · held, then settled</small></div>
          <button class="btn primary" id="st-gen" ${jobBusy ? 'disabled' : ''}>${jobBusy ? 'Generating…' : `Generate · ${usd(p.cost)}`}</button></div>`}
        ${job?.error ? `<p class="err">${esc(job.error)}</p>` : ''}
        ${job?.error && /balance/i.test(job.error) && st().wallet?.kind === 'demo' ? '<button class="btn sm" data-demo style="align-self:flex-start">Add $5.00 demo credit</button>' : ''}
      </div>
      <div class="st-job" style="--k:${job ? KIND[job.kind][1] : col}">
        <div class="three"><div>Held<b>${job ? usd(job.held) : '—'}</b></div><div>${job?.phase === 'done' ? 'Charged' : 'Generating'}<b id="st-pct">${job ? (job.phase === 'done' ? usd(job.cost) : Math.round(job.pct * 100) + '%') : '—'}</b></div><div>Then<b>${job?.phase === 'done' ? 'saved to this browser' : job?.phase === 'failed' ? 'released in full' : 'saved to this browser'}</b></div></div>
        <div class="st-prog"><em id="st-bar" style="width:${job ? job.pct * 100 : 0}%"></em></div>
        <div class="st-prev" id="st-prev">${job?.phase === 'done' ? previewHTML(job.kind, job.url) : job?.kind === 'video' && job.phase !== 'failed' ? '' : `<div class="ph"><canvas id="st-ph" width="400" height="240"></canvas>${job?.phase === 'gen' ? 'Generating…' : 'Your result appears here.'}</div>`}</div>
        ${job?.phase === 'done' ? `<div class="st-actions"><a class="btn sm" href="${job.url}" download="${fileName(job)}"><svg><use href="#i-download"/></svg>Download</a><button class="btn sm" data-again>Make another</button></div>` : ''}
      </div>
    </div>
    <div class="gal-h"><h3>Saved in this browser</h3><div class="seg" id="gal-f">${['all', 'image', 'video', 'music'].map(f => `<button class="${galFilter === f ? 'on' : ''}" data-f="${f}">${f === 'all' ? 'All' : KIND[f][0]}</button>`).join('')}</div></div>
    <div class="gal" id="gal"><div class="empty" style="grid-column:1/-1">Loading…</div></div>
  </div></div></div>`;
  $('#st-tabs').onclick = e => { const b = e.target.closest('[data-k]'); if (b && !jobBusy) { studioKind = b.dataset.k; if (studioJob?.phase !== 'gen') studioJob = null; renderStudio(''); } };
  if (!soonK) $('#st-model').onchange = e => { o.model = e.target.value; renderStudio(); };
  $('#gal-f').onclick = e => { const b = e.target.closest('[data-f]'); if (b) { galFilter = b.dataset.f; $$('#gal-f button').forEach(x => x.classList.toggle('on', x === b)); renderGallery(); } };
  if (job?.kind === 'video' && job.phase === 'gen' && job.canvas) $('#st-prev').appendChild(job.canvas);
  const ph = $('#st-ph'); if (ph) Glim.media.drawScene(ph.getContext('2d'), 400, 240, prompt || 'night sky over mountains', performance.now() / 1000);
  renderGallery();
}
view.addEventListener('click', e => { if (mode === 'studio') studioClicks(e); });
function studioClicks(e) {
  const t = e.target, o = studioOpt[studioKind];
  if (t.closest('[data-sec]')) { o.seconds = +t.closest('[data-sec]').dataset.sec; renderStudio(); }
  else if (t.closest('[data-asp]')) { o.aspect = t.closest('[data-asp]').dataset.asp; renderStudio(); }
  else if (t.closest('[data-msec]')) { o.seconds = +t.closest('[data-msec]').dataset.msec; renderStudio(); }
  else if (t.closest('#st-gen')) generate();
  else if (t.closest('[data-again]')) { studioJob = null; renderStudio(); $('#st-prompt').focus(); }
  else if (t.closest('[data-demo]')) { S.billing.deposit(5, 'Demo top-up'); studioJob = null; S.ui.toast('Added $5.00 demo credit', 'ok'); renderStudio(); }
}
const fileName = j => `glim-${j.kind}-${(j.prompt || 'untitled').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40)}.${j.kind === 'image' ? 'png' : j.kind === 'video' ? 'webm' : 'wav'}`;
function previewHTML(kind, url) { return kind === 'image' ? `<img src="${url}" alt="">` : kind === 'video' ? `<video src="${url}" controls autoplay loop muted playsinline></video>` : `<div style="width:100%;text-align:center"><div class="ph" style="margin-bottom:14px"><canvas id="st-ph" width="400" height="160"></canvas></div><audio src="${url}" controls autoplay></audio></div>`; }
function setProgress(p) { if (!studioJob) return; studioJob.pct = p; if (mode !== 'studio') return; const b = $('#st-bar'), t = $('#st-pct'); if (b) b.style.width = (p * 100).toFixed(1) + '%'; if (t && studioJob.phase === 'gen') t.textContent = Math.round(p * 100) + '%'; }
async function endpointImage(prompt, m) {
  const s = st().settings, base = s.oaiBase.replace(/\/+$/, '');
  const res = await fetch(base + '/images/generations', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + s.oaiKey }, body: JSON.stringify({ model: (s.oaiPrefix || '') + m.id, prompt, n: 1, size: '1024x1024', response_format: 'b64_json' }) });
  if (!res.ok) throw new Error(res.status + ' ' + res.statusText);
  const j = await res.json(), d = j.data?.[0];
  if (d?.b64_json) return await (await fetch('data:image/png;base64,' + d.b64_json)).blob();
  if (d?.url) return await (await fetch(d.url)).blob();
  throw new Error('No image in the response');
}
async function generate() {
  const kind = studioKind, prompt = $('#st-prompt').value.trim();
  if (kindSoon(kind)) { S.ui.toast(`${KIND[kind][0]} is coming soon.`); return; }
  if (!prompt) { $('#st-prompt').focus(); S.ui.toast('Write a prompt first'); return; }
  if (!(await ensureWallet())) return;
  const p = studioPrice(kind), o = studioOpt[kind];
  if (S.live.enabled) return generateLive(kind, prompt, p, o);
  let holdId;
  try { holdId = S.billing.hold(p.cost, { model: p.m.name, via: 'studio' }); }
  catch (e) { studioJob = { kind, phase: 'failed', pct: 0, held: 0, error: e.message, prompt }; renderStudio(prompt); return; }
  studioJob = { kind, phase: 'gen', pct: 0, held: p.cost, prompt, model: p.m.name };
  if (kind === 'video') { const [w, h] = DIMS[o.aspect]; const cv = document.createElement('canvas'); cv.width = w; cv.height = h; studioJob.canvas = cv; }
  renderStudio(prompt);
  let blob, source = 'demo';
  try {
    if (kind === 'image') {
      const s = st().settings; let fake = 0; const tick = setInterval(() => setProgress(Math.min(.9, fake += .07)), 90);
      try {
        if (s.oaiBase && s.oaiKey) { try { blob = await endpointImage(prompt, p.m); source = 'openai'; } catch (e) { S.ui.toast('Your endpoint could not make the image, so Glim made it here instead.'); } }
        if (!blob) { await new Promise(r => setTimeout(r, 700)); blob = await Glim.media.image(prompt); }
      } finally { clearInterval(tick); }
    } else if (kind === 'video') {
      const [w, h] = DIMS[o.aspect];
      blob = await Glim.media.video(prompt, { seconds: o.seconds, w, h, canvas: studioJob.canvas, onProgress: setProgress });
    } else {
      blob = await Glim.media.music(prompt, { seconds: o.seconds, onProgress: setProgress });
    }
  } catch (e) {
    S.billing.release(holdId);
    studioJob = { kind, phase: 'failed', pct: 0, held: p.cost, error: `${e.message} The hold was released in full.`, prompt };
    if (mode === 'studio') renderStudio(prompt); return;
  }
  S.billing.settle(holdId, p.cost, p.list, { model: p.m.name, kind, units: p.units, in: 0, out: 0, via: 'studio', source });
  const item = { id: uid('med_'), kind, prompt, model: p.m.name, blob, cost: p.cost, list: p.list, units: p.units, t: Date.now(), opts: { ...o } };
  try { await S.db.put('media', item); } catch (e) { S.ui.toast('Could not save to this browser: ' + e.message, 'bad'); }
  studioJob = { kind, phase: 'done', pct: 1, held: p.cost, cost: p.cost, prompt, model: p.m.name, url: URL.createObjectURL(blob) };
  if (mode === 'studio' && studioKind === kind) renderStudio(prompt); else S.ui.toast(`${KIND[kind][0]} ready in Studio`, 'ok');
}
// Live mode: the server holds, runs the job with its media provider, settles, and hands back the file.
async function generateLive(kind, prompt, p, o) {
  studioJob = { kind, phase: 'gen', pct: 0, held: p.cost, prompt, model: p.m.name };
  renderStudio(prompt);
  let r;
  try { r = await S.live.media({ kind, model: p.m, prompt, options: { ...o }, onProgress: setProgress }); }
  catch (e) {
    studioJob = { kind, phase: 'failed', pct: 0, held: 0, error: e.message, prompt };
    if (mode === 'studio') renderStudio(prompt); return;
  }
  const cost = +r.cost || p.cost;
  const item = { id: uid('med_'), kind, prompt, model: p.m.name, blob: r.blob, cost, list: p.list, units: p.units, t: Date.now(), opts: { ...o } };
  try { await S.db.put('media', item); } catch (e) { S.ui.toast('Could not save to this browser: ' + e.message, 'bad'); }
  studioJob = { kind, phase: 'done', pct: 1, held: r.held ?? p.cost, cost, prompt, model: p.m.name, url: URL.createObjectURL(r.blob) };
  if (mode === 'studio' && studioKind === kind) renderStudio(prompt); else S.ui.toast(`${KIND[kind][0]} ready in Studio`, 'ok');
}
const urls = new Map();
const urlFor = item => { if (!urls.has(item.id)) urls.set(item.id, URL.createObjectURL(item.blob)); return urls.get(item.id); };
async function renderGallery() {
  const g = $('#gal'); if (!g) return;
  let items = [];
  try { items = (await S.db.all('media')).sort((a, b) => b.t - a.t); } catch { g.innerHTML = '<div class="empty" style="grid-column:1/-1">This browser blocks local storage for media.</div>'; return; }
  items = items.filter(x => galFilter === 'all' || x.kind === galFilter);
  if (!$('#gal')) return;
  if (!items.length) { g.innerHTML = '<div class="empty" style="grid-column:1/-1">Nothing saved yet. What you generate stays in this browser, where you can download or delete it.</div>'; return; }
  g.innerHTML = items.map(x => `<div class="gcard" data-id="${x.id}"><div class="thumb"><span class="tag chip" style="color:${KIND[x.kind][1]}">${KIND[x.kind][0]}</span>${
    x.kind === 'image' ? `<img src="${urlFor(x)}" alt="" loading="lazy">` : x.kind === 'video' ? `<video src="${urlFor(x)}" muted loop playsinline preload="metadata"></video>` : `<div class="mus"><i>${[...Array(14)].map((_, i) => `<span style="height:${10 + (S.util.hash(x.id + i) % 40)}px"></span>`).join('')}</i><audio src="${urlFor(x)}" controls preload="none"></audio></div>`
  }</div><div class="b"><p>${esc(x.prompt)}</p><div class="m"><span>${esc(x.model)}</span><span>${usd(x.cost)}</span></div></div>
  <div class="acts"><a href="${urlFor(x)}" download="${fileName(x)}"><svg><use href="#i-download"/></svg>Download</a><button data-gdel><svg><use href="#i-trash"/></svg>Delete</button></div></div>`).join('');
  $$('video', g).forEach(v => { v.parentElement.addEventListener('mouseenter', () => v.play().catch(() => {})); v.parentElement.addEventListener('mouseleave', () => v.pause()); });
  g.onclick = async e => {
    const b = e.target.closest('[data-gdel]'); if (!b) return;
    const id = b.closest('.gcard').dataset.id;
    await S.db.del('media', id); if (urls.has(id)) { URL.revokeObjectURL(urls.get(id)); urls.delete(id); }
    S.ui.toast('Deleted from this browser'); renderGallery();
  };
}

// ---------- Connectors ----------
const safeName = s => String(s || '').toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
function renderConnectors() {
  const list = st().connectors || [], hasKey = S.live.enabled || !!st().settings.anthropicKey;
  view.innerHTML = `<div class="view"><div class="vtop">${burger}<h2>Connectors</h2><span class="spacer"></span><button class="btn sm primary" id="cn-add"><svg><use href="#i-plus"/></svg>Add MCP server</button></div>
  <div class="scroll"><div class="pad">
    <div class="vh"><h1>Your own MCP servers, with their tools</h1><p>Add the MCP servers you run. ${S.live.enabled ? 'When a Claude model answers, the Glim server passes every enabled server through the MCP connector, so the model can call its tools.' : 'When a Claude model answers with your Anthropic key, every enabled server is passed through the MCP connector, so the model can call its tools.'}</p></div>
    <div class="infobox">${hasKey ? '<b>Active.</b> Enabled servers go with every Claude message you send in Chat.' : '<b>Not active yet.</b> Connectors work with Claude models once you add an Anthropic API key in <a href="#settings" data-goset style="border-bottom:1px solid var(--edge-3)">Settings</a>. In demo mode they are saved but not called.'} The server must be reachable over public HTTPS. ${S.live.enabled ? 'Its token travels with your message to the Glim server, which forwards it only to Anthropic and does not store it.' : 'Its token is sent only to Anthropic, in the request.'}</div>
    <div class="conn">${list.length ? list.map(c => `<div class="conn-it" data-id="${c.id}"><span class="ic"><svg><use href="#i-plug"/></svg></span><div style="min-width:0"><b>${esc(c.name)}</b>${c.token ? ' <span class="badge">token</span>' : ''}<small>${esc(c.url)}</small></div>
      <div class="r"><label class="switch"><input type="checkbox" data-tog ${c.enabled ? 'checked' : ''}><span class="hide-sm">${c.enabled ? 'On' : 'Off'}</span></label><button class="icon-btn" data-edit aria-label="Edit"><svg><use href="#i-gear"/></svg></button><button class="icon-btn" data-del aria-label="Remove"><svg><use href="#i-trash"/></svg></button></div></div>`).join('')
      : '<div class="empty">No MCP servers yet. Add one with its URL, for example https://mcp.example.com/mcp.</div>'}</div>
  </div></div></div>`;
  $('#cn-add').onclick = () => connectorForm();
  $('[data-goset]', view)?.addEventListener('click', e => { e.preventDefault(); go('settings'); });
  $('.conn', view).onclick = e => {
    const it = e.target.closest('.conn-it'); if (!it) return;
    const c = st().connectors.find(x => x.id === it.dataset.id);
    if (e.target.closest('[data-edit]')) connectorForm(c);
    if (e.target.closest('[data-del]')) S.ui.modal({ title: 'Remove this server?', body: `<p class="muted">${esc(c.name)} is removed from Glim Chat. Your server itself is not touched.</p>`, actions: [{ label: 'Cancel', onClick: x => x() }, { label: 'Remove', primary: true, onClick: x => { store.update(s => { s.connectors = s.connectors.filter(z => z.id !== c.id); }); x(); renderConnectors(); S.ui.toast('Server removed'); } }] });
  };
  $$('[data-tog]', view).forEach(t => t.addEventListener('change', () => { const id = t.closest('.conn-it').dataset.id; store.update(s => { const c = s.connectors.find(x => x.id === id); c.enabled = t.checked; }); renderConnectors(); }));
}
function connectorForm(c) {
  const m = S.ui.modal({
    title: c ? 'Edit MCP server' : 'Add MCP server',
    body: `<label class="field"><span>Name</span><input class="inp" id="cn-name" value="${esc(c?.name || '')}" placeholder="github"><small>Letters, numbers, dashes. The model sees the tools under this name.</small></label>
      <label class="field"><span>Server URL</span><input class="inp mono" id="cn-url" value="${esc(c?.url || '')}" placeholder="https://mcp.example.com/mcp"></label>
      <label class="field"><span>Authorization token (optional)</span><input class="inp mono" id="cn-tok" type="password" value="${esc(c?.token || '')}" placeholder="Bearer token for the server"></label>
      <label class="switch"><input type="checkbox" id="cn-on" ${c?.enabled !== false ? 'checked' : ''}>Enabled</label><p class="err" id="cn-err"></p>`,
    actions: [{ label: 'Cancel', onClick: x => x() }, { label: c ? 'Save' : 'Add server', primary: true, onClick: x => {
      const name = safeName($('#cn-name', m.el).value), url = $('#cn-url', m.el).value.trim(), token = $('#cn-tok', m.el).value.trim(), enabled = $('#cn-on', m.el).checked;
      const err = $('#cn-err', m.el);
      if (!name) return err.textContent = 'Give the server a name.';
      if (!/^https:\/\/[^\s]+$/i.test(url)) return err.textContent = 'The URL must start with https://';
      if (st().connectors.some(z => z.name === name && z.id !== c?.id)) return err.textContent = 'Another server already uses this name.';
      store.update(s => { if (c) Object.assign(s.connectors.find(z => z.id === c.id), { name, url, token, enabled }); else s.connectors.push({ id: uid('mcp_'), name, url, token, enabled }); });
      x(); renderConnectors(); S.ui.toast(c ? 'Server saved' : 'Server added', 'ok');
    } }],
  });
}

// ---------- Settings ----------
function renderSettings() {
  const s = st(), set = s.settings, w = s.wallet;
  const cheapest = CHAT_MODELS.filter(m => m.maker !== 'Anthropic').sort((a, b) => a.pin - b.pin)[0];
  view.innerHTML = `<div class="view"><div class="vtop">${burger}<h2>Settings</h2><span class="spacer"></span></div>
  <div class="scroll"><div class="pad" style="max-width:860px">
    <div class="vh"><h1>Settings</h1><p>${S.live.enabled ? 'Your chats and media live only in this browser. The Glim server answers every model with its own pooled keys.' : 'Keys and history live only in this browser. A key is sent only to the provider it belongs to, never to Glim.'}</p></div>
    ${S.live.enabled ? `<div class="set-sec"><h3>Models<span class="chip c-lime">Glim server</span></h3><div class="in"><p class="live-note">This site is connected to a Glim server, which holds the provider keys. There is nothing to add here: every model on the catalog answers through the server, under one pooled key, without your wallet, IP address or device.</p></div></div>` : `<div class="set-sec"><h3>Claude models<span class="chip ${set.anthropicKey ? 'c-lime' : ''}">${set.anthropicKey ? 'Key saved' : 'Demo mode'}</span></h3><div class="in">
      <label class="field"><span>Anthropic API key</span><input class="inp mono" id="s-ak" type="password" autocomplete="off" placeholder="sk-ant-…" value="${esc(set.anthropicKey)}"><small>Every Claude model on the catalog answers through the official Anthropic SDK with this key.</small></label>
      <div class="btns"><button class="btn sm" data-test="anthropic">Test with Claude Haiku 5.5</button></div><div class="test-out" id="t-anthropic"></div></div></div>
    <div class="set-sec"><h3>Other models<span class="chip ${set.oaiBase && set.oaiKey ? 'c-lime' : ''}">${set.oaiBase && set.oaiKey ? 'Endpoint saved' : 'Demo mode'}</span></h3><div class="in">
      <div class="row2"><label class="field"><span>OpenAI-compatible base URL</span><input class="inp mono" id="s-ob" placeholder="https://openrouter.ai/api/v1" value="${esc(set.oaiBase)}"></label>
      <label class="field"><span>Endpoint key</span><input class="inp mono" id="s-ok" type="password" autocomplete="off" placeholder="sk-…" value="${esc(set.oaiKey)}"></label></div>
      <label class="field"><span>Model id prefix (optional)</span><input class="inp mono" id="s-op" placeholder="for example openai/" value="${esc(set.oaiPrefix)}"><small>Glim sends the prefix plus the catalog id, for example <code>${esc(set.oaiPrefix || '')}${cheapest.id}</code>. Without an Anthropic key, Claude models use this endpoint too.</small></label>
      <div class="btns"><button class="btn sm" data-test="openai">Test with ${esc(cheapest.name)}</button></div><div class="test-out" id="t-openai"></div></div></div>`}
    <div class="set-sec"><h3>Defaults</h3><div class="in"><label class="field" style="margin:0"><span>Model for new chats</span><select class="inp" id="s-dm">${groupedOptions(set.defaultModel)}</select></label></div></div>
    <div style="display:flex;justify-content:flex-end;margin:-4px 0 18px"><button class="btn primary" id="s-save">Save settings</button></div>
    <div class="set-sec"><h3>Account</h3><div class="in">
      ${w ? `<div class="kv" style="border-top:0">Wallet <b class="mono">${S.util.shortAddr(w.address)}${w.kind === 'demo' ? ' (demo)' : ''}</b></div><div class="kv">Stored as <b class="mono">${w.hash ? w.hash.slice(0, 10) + '…' : 'a hash on the Glim server'}</b></div><div class="kv">Balance <b>${D.usd(s.balance, 2)}</b></div><div class="kv">Holder Credit <b class="t-lime">${D.usd(s.credit, 2)}</b></div>
        <div class="btns" style="margin-top:14px">${w.kind === 'demo' ? '<button class="btn sm primary" id="s-demo">Add $5.00 demo credit</button>' : ''}<a class="btn sm" href="console.html#billing">Top up in Console</a><button class="btn sm" id="s-disc">Disconnect</button></div>`
      : `<p class="muted" style="margin-bottom:12px">Connect a wallet to send messages. No email, no password, no form.</p><button class="btn sm primary" id="s-conn"><svg><use href="#i-wallet"/></svg>Connect wallet</button>`}
    </div></div>
    <div class="set-sec"><h3>History in your browser</h3><div class="in">
      <p class="muted" style="margin-bottom:14px;font-size:14px">${s.chats.length} chat${s.chats.length === 1 ? '' : 's'} and <span id="s-mc">…</span> saved here. Export them to keep a copy, or wipe them.</p>
      <div class="btns"><button class="btn sm" id="s-exp"><svg><use href="#i-download"/></svg>Export JSON</button><label class="btn sm" style="cursor:pointer"><svg><use href="#i-plus"/></svg>Import JSON<input type="file" accept="application/json,.json" id="s-imp" hidden></label><button class="btn sm danger" id="s-wipe"><svg><use href="#i-trash"/></svg>Wipe history</button></div>
    </div></div>
  </div></div></div>`;
  S.db.all('media').then(a => { const el = $('#s-mc'); if (el) el.textContent = `${a.length} media file${a.length === 1 ? '' : 's'}`; }).catch(() => {});
  const val = id => $(id)?.value.trim() ?? '';
  const collect = () => S.live.enabled ? { defaultModel: $('#s-dm').value } : ({ anthropicKey: val('#s-ak'), oaiBase: val('#s-ob'), oaiKey: val('#s-ok'), oaiPrefix: val('#s-op'), defaultModel: $('#s-dm').value });
  const persist = () => { const v = collect(); if (v.oaiBase && !/^https?:\/\//i.test(v.oaiBase)) { S.ui.toast('The base URL must start with https://', 'bad'); return false; } store.update(s => Object.assign(s.settings, v)); draftModel = curChat() ? draftModel : v.defaultModel; return true; };
  $('#s-save').onclick = () => { if (persist()) { S.ui.toast('Settings saved', 'ok'); renderSettings(); } };
  $$('[data-test]', view).forEach(b => b.onclick = () => testProvider(b.dataset.test, collect, persist));
  $('#s-demo')?.addEventListener('click', () => { S.billing.deposit(5, 'Demo top-up'); S.ui.toast('Added $5.00 demo credit', 'ok'); renderSettings(); });
  $('#s-disc')?.addEventListener('click', () => S.wallet.disconnect());
  $('#s-conn')?.addEventListener('click', () => S.wallet.connect());
  $('#s-exp').onclick = exportAll;
  $('#s-imp').onchange = e => importAll(e.target.files[0]);
  $('#s-wipe').onclick = () => S.ui.modal({ title: 'Wipe history?', body: `<p class="muted">Every chat and every saved image, clip and song is deleted from this browser. Keys, wallet and balance stay. This can't be undone.</p>`, actions: [{ label: 'Cancel', onClick: x => x() }, { label: 'Wipe everything', primary: true, onClick: async x => { store.update(s => { s.chats = []; }); setCur(null); try { await S.db.clear('media'); } catch {} x(); S.ui.toast('History wiped'); renderAll(); } }] });
}
async function testProvider(kind, collect, persist) {
  const out = $('#t-' + kind), v = collect();
  out.className = 'test-out';
  if (kind === 'anthropic' && !v.anthropicKey) { out.className = 'test-out bad'; out.textContent = 'Add an Anthropic API key first.'; return; }
  if (kind === 'openai' && !(v.oaiBase && v.oaiKey)) { out.className = 'test-out bad'; out.textContent = 'Add a base URL and a key first.'; return; }
  if (!persist()) return;
  if (!(await ensureWallet())) return;
  const model = kind === 'anthropic' ? 'Claude Haiku 5.5' : CHAT_MODELS.filter(m => m.maker !== 'Anthropic').sort((a, b) => a.pin - b.pin)[0].name;
  out.textContent = `Asking ${model}…`;
  try {
    const r = await S.engine.chat({ model, via: 'settings', messages: [{ role: 'user', content: 'Reply with the single word: ok' }] });
    out.className = 'test-out ' + (r.source === kind ? 'ok' : 'bad');
    out.textContent = r.source === kind ? `Works. ${model} replied “${r.text.trim().slice(0, 60)}”, charged ${usd(r.cost, 6)}.` : `Answered in ${r.source} mode, not through this provider. Check the fields above.`;
  } catch (e) { out.className = 'test-out bad'; out.textContent = e.message; }
}
async function exportAll() {
  const s = st();
  let media = []; try { media = (await S.db.all('media')).map(({ blob, ...x }) => ({ ...x, bytes: blob?.size })); } catch {}
  const data = { app: 'glim-chat', version: 1, exportedAt: new Date().toISOString(), wallet: s.wallet?.address || null, chats: s.chats, connectors: s.connectors.map(({ token, ...c }) => c), media };
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  a.download = `glim-chat-export-${new Date().toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  S.ui.toast('Export downloaded', 'ok');
}
async function importAll(file) {
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (!Array.isArray(data.chats)) throw new Error('This file has no chats in it.');
    let added = 0;
    store.update(s => { for (const c of data.chats) { if (!c?.id || !Array.isArray(c.messages) || s.chats.some(z => z.id === c.id)) continue; s.chats.push({ id: c.id, title: String(c.title || 'Imported chat'), model: D.byName(c.model) ? c.model : 'Claude Sonnet 5.5', system: c.system || '', messages: c.messages.filter(m => m && (m.role === 'user' || m.role === 'assistant')).map(m => ({ role: m.role, content: String(m.content ?? ''), meta: m.meta, t: m.t })), created: c.created || Date.now(), updated: c.updated || Date.now() }); added++; } });
    S.ui.toast(`Imported ${added} chat${added === 1 ? '' : 's'}`, 'ok'); renderAll();
  } catch (e) { S.ui.toast('Import failed: ' + e.message, 'bad'); }
}

// ---------- keyboard ----------
document.addEventListener('keydown', e => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); newChat(); }
  if (e.key === 'Escape' && abort) abort.abort();
});
addEventListener('hashchange', () => { const h = location.hash.slice(1); if (h && h !== mode && ['chat', 'agent', 'studio', 'connectors', 'settings'].includes(h)) go(h); });

// ---------- boot ----------
(function boot() {
  const p = new URLSearchParams(location.search), qMode = p.get('mode'), qModel = p.get('model'), q = p.get('q');
  const h = location.hash.slice(1);
  if (curId && !curChat()) setCur(null);
  renderSideStatus();
  if (qMode && qMode !== 'chat' && KIND[qMode]) {
    studioKind = qMode; if (qModel && D.byName(qModel)?.kind === qMode) studioOpt[qMode].model = qModel;
    go('studio');
    if (q) { $('#st-prompt').value = q; pending = 'studio'; }
  } else {
    if (qModel && D.byName(qModel)?.kind === 'chat') { draftModel = qModel; if (q) setCur(null); }
    go(['agent', 'studio', 'connectors', 'settings'].includes(h) && !q ? h : 'chat');
    if (q) pending = 'chat';
  }
  if (p.toString()) history.replaceState(null, '', location.pathname + '#' + mode);
  if (pending === 'chat') send(q); else if (pending === 'studio' && !kindSoon(studioKind)) generate();
})();
})();
