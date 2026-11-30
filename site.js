/* Glim shared runtime (window.Glim.site). Loaded on every page after data.js.
 *
 * Page contract:
 *   <nav data-site-nav></nav>            -> replaced by the shared nav
 *   <footer data-site-footer></footer>   -> replaced by the shared footer
 *   <body data-page="chat">              -> marks the active nav link
 *
 * API (all on window.Glim.site):
 *   store.get() / store.set(patch) / store.update(fn) / store.on(fn)   localStorage state ("glim.v1")
 *   wallet.connect() -> Promise<address|null> (opens a picker), wallet.disconnect(), wallet.address()
 *   billing.spendable(), billing.deposit(usd, note), billing.hold(usd, meta) -> id,
 *     billing.settle(id, chargeUsd, listUsd, usageRow), billing.release(id), billing.accrueHolderCredit()
 *   keys.create(name) -> {secret, key}, keys.revoke(id), keys.verify(secret) -> key|null
 *   engine.chat({model, messages, system, onText, signal, via, keyId, connectors}) -> {text, usage, cost, list, source}
 *   engine.estimate(model, inTokens, outTokens) -> {cost, list}
 *   db.put(store, value) / db.get(store, id) / db.all(store) / db.del(store, id) / db.clear(store)   IndexedDB ("media")
 *   live.enabled / live.refresh() / live.media({kind, model, prompt, options, onProgress, signal}) / live.request(path, opts)
 *     live mode: config.js sets GLIM_CONFIG.api; data comes from the Glim server (see API.md)
 *   config -> window.GLIM_CONFIG (api, links, contracts)
 *   ui.toast(msg, kind), ui.modal({title, body, actions}) -> {close, el}, ui.copy(text, btn)
 *   util.$, util.$$, util.esc, util.uid, util.shortAddr, util.tokens(text), util.ago(ts), util.hash(str)
 */
(() => {
const D = window.GlimData;
// ---------- mode: demo (browser only) or live (Glim server, see API.md) ----------
const CFG = window.GLIM_CONFIG || { api: '', links: {}, contracts: {} };
CFG.links = CFG.links || {}; CFG.contracts = CFG.contracts || {};
const LIVE = !!CFG.api;
const X_HANDLE = (() => { const m = String(CFG.links.x || '').match(/(?:x|twitter)\.com\/@?([A-Za-z0-9_]{1,15})\/?$/i); return m ? '@' + m[1] : 'X'; })();
const API_BASE = !LIVE ? '' : CFG.api === '/' ? '' : String(CFG.api).replace(/\/+$/, '');
class ApiError extends Error { constructor(msg, status, code) { super(msg); this.status = status; this.code = code; } }
async function api(path, { method = 'GET', body, signal } = {}) {
  let res;
  try {
    res = await fetch(API_BASE + path, { method, signal, credentials: 'include', headers: body !== undefined ? { 'Content-Type': 'application/json' } : {}, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch (e) {
    if (e?.name === 'AbortError') throw e;
    throw new ApiError(`Can't reach the Glim server${API_BASE ? ' at ' + API_BASE : ''}. Check your connection and try again.`, 0, 'network_error');
  }
  if (!res.ok) {
    let j = null; try { j = await res.json(); } catch {}
    const err = j?.error || {};
    throw new ApiError(err.message || `The Glim server answered ${res.status} ${res.statusText}.`, res.status, err.code || err.type || '');
  }
  if (res.status === 204) return null;
  const ct = res.headers.get('content-type') || '';
  return ct.includes('json') ? res.json() : res.text();
}
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const uid = (p = '') => p + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const shortAddr = a => a ? a.slice(0, 6) + '…' + a.slice(-4) : '';
const tokens = t => Math.max(1, Math.ceil(String(t || '').length / 4));
const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const ago = ts => { const s = (Date.now() - ts) / 1000; return s < 60 ? 'just now' : s < 3600 ? Math.floor(s / 60) + 'm ago' : s < 86400 ? Math.floor(s / 3600) + 'h ago' : Math.floor(s / 86400) + 'd ago'; };
const hex = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, '0')).join('');
async function sha256(s) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }

// ---------- icon sprite (shared by every page) ----------
const SPRITE = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<symbol id="i-chat" viewBox="0 0 16 16"><path fill="none" stroke="currentColor" stroke-width="1.5" d="M2 2.5h12v8H7l-3 3v-3H2z"/><path stroke="currentColor" d="M5 5.5h6M5 7.5h4"/></symbol>
<symbol id="i-image" viewBox="0 0 16 16"><rect x="1.75" y="1.75" width="12.5" height="12.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path fill="none" stroke="currentColor" stroke-width="1.5" d="M2 12l4-4 3 3 2-2 3 3"/></symbol>
<symbol id="i-video" viewBox="0 0 16 16"><rect x="1.75" y="1.75" width="12.5" height="12.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path fill="currentColor" d="M6 5l5 3-5 3z"/></symbol>
<symbol id="i-music" viewBox="0 0 16 16"><path fill="none" stroke="currentColor" stroke-width="1.5" d="M6 12V3l8-1.5V10"/><rect x="2" y="10.5" width="4" height="3" fill="currentColor"/><rect x="10" y="9" width="4" height="3" fill="currentColor"/></symbol>
<symbol id="i-key" viewBox="0 0 16 16"><circle cx="4.5" cy="8" r="2.8" fill="none" stroke="currentColor" stroke-width="1.5"/><path stroke="currentColor" stroke-width="1.5" d="M7.3 8H15M12 8v3M14.5 8v2"/></symbol>
<symbol id="i-down" viewBox="0 0 10 10"><path fill="none" stroke="currentColor" stroke-width="1.3" d="M2 3.5l3 3 3-3"/></symbol>
<symbol id="i-arrow" viewBox="0 0 16 16"><path fill="none" stroke="currentColor" stroke-width="1.5" d="M1 8h13M9 3l5 5-5 5"/></symbol>
<symbol id="i-lock" viewBox="0 0 16 16"><rect x="2.5" y="7" width="11" height="7.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path fill="none" stroke="currentColor" stroke-width="1.5" d="M5 7V4.5a3 3 0 016 0V7"/></symbol>
<symbol id="i-wallet" viewBox="0 0 16 16"><path fill="none" stroke="currentColor" stroke-width="1.5" d="M1.75 3.75h12.5v9.5H1.75zM10 8.5h4.25"/></symbol>
<symbol id="i-bolt" viewBox="0 0 16 16"><path fill="currentColor" d="M9 1L3 9h4l-1 6 6-8H8z"/></symbol>
<symbol id="i-plug" viewBox="0 0 16 16"><path fill="none" stroke="currentColor" stroke-width="1.5" d="M5 1v4M11 1v4M3.5 5h9v3a4.5 4.5 0 01-9 0zM8 12.5V15"/></symbol>
<symbol id="i-coin" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" stroke-width="1.5"/><path stroke="currentColor" stroke-width="1.5" d="M8 4.5v7M5.8 6.2h3.6a1.3 1.3 0 010 2.6H6.6a1.3 1.3 0 000 2.6h3.6"/></symbol>
<symbol id="i-flame" viewBox="0 0 16 16"><path fill="currentColor" d="M8 1c1 3 4 4.5 4 8.2A4 4 0 014 9.2C4 7 5.5 6 6 4c.8 1 1.5 1.6 2 1.8C8.4 4.6 8.3 2.6 8 1z"/></symbol>
<symbol id="i-q" viewBox="0 0 16 16"><path fill="none" stroke="currentColor" stroke-width="1.5" d="M1.75 1.75h12.5v10H9l-3 2.5v-2.5H1.75z"/><path stroke="currentColor" stroke-width="1.5" d="M5 5.5h6M5 8h3"/></symbol>
<symbol id="i-x" viewBox="0 0 16 16"><path fill="currentColor" d="M12.2 1.5h2.3L9.5 7.2l5.9 7.3h-4.6L7.2 9.8l-4.1 4.7H.8l5.4-6.1L.6 1.5h4.7l3.3 4.3zM11.4 13.2h1.3L4.7 2.7H3.3z"/></symbol>
<symbol id="i-gh" viewBox="0 0 16 16"><path fill="currentColor" d="M8 .2a8 8 0 00-2.5 15.6c.4 0 .5-.2.5-.4v-1.4c-2.2.5-2.7-1-2.7-1-.4-.9-.9-1.2-.9-1.2-.7-.5.1-.5.1-.5.8.1 1.2.8 1.2.8.7 1.2 1.9.9 2.3.7.1-.5.3-.9.5-1.1-1.8-.2-3.6-.9-3.6-4 0-.9.3-1.6.8-2.1-.1-.2-.4-1 .1-2.1 0 0 .7-.2 2.2.8a7.6 7.6 0 014 0c1.5-1 2.2-.8 2.2-.8.4 1.1.2 1.9.1 2.1.5.6.8 1.3.8 2.1 0 3.1-1.9 3.8-3.6 4 .3.3.6.8.6 1.5v2.2c0 .2.1.5.6.4A8 8 0 008 .2z"/></symbol>
<symbol id="i-mail" viewBox="0 0 16 16"><path fill="none" stroke="currentColor" stroke-width="1.5" d="M1.75 3.25h12.5v9.5H1.75zM2 3.5l6 5 6-5"/></symbol>
<symbol id="i-plus" viewBox="0 0 16 16"><path stroke="currentColor" stroke-width="1.5" d="M8 2v12M2 8h12"/></symbol>
<symbol id="i-copy" viewBox="0 0 16 16"><rect x="5" y="5" width="9" height="9" fill="none" stroke="currentColor" stroke-width="1.5"/><path fill="none" stroke="currentColor" stroke-width="1.5" d="M3 11V2h9"/></symbol>
<symbol id="i-trash" viewBox="0 0 16 16"><path fill="none" stroke="currentColor" stroke-width="1.5" d="M2 4h12M6 4V2h4v2M3.5 4l1 10h7l1-10"/></symbol>
<symbol id="i-search" viewBox="0 0 16 16"><circle cx="7" cy="7" r="4.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path stroke="currentColor" stroke-width="1.5" d="M10.5 10.5L14 14"/></symbol>
<symbol id="i-gear" viewBox="0 0 16 16"><circle cx="8" cy="8" r="2.3" fill="none" stroke="currentColor" stroke-width="1.5"/><path fill="none" stroke="currentColor" stroke-width="1.5" d="M8 1v2.2M8 12.8V15M1 8h2.2M12.8 8H15M3 3l1.6 1.6M11.4 11.4L13 13M13 3l-1.6 1.6M4.6 11.4L3 13"/></symbol>
<symbol id="i-menu" viewBox="0 0 16 16"><path stroke="currentColor" stroke-width="1.5" d="M2 4h12M2 8h12M2 12h12"/></symbol>
<symbol id="i-close" viewBox="0 0 16 16"><path stroke="currentColor" stroke-width="1.5" d="M3 3l10 10M13 3L3 13"/></symbol>
<symbol id="i-download" viewBox="0 0 16 16"><path fill="none" stroke="currentColor" stroke-width="1.5" d="M8 2v9M4 7l4 4 4-4M2 14h12"/></symbol>
<symbol id="i-play" viewBox="0 0 16 16"><path fill="currentColor" d="M4 2.5l9 5.5-9 5.5z"/></symbol>
<symbol id="i-stop" viewBox="0 0 16 16"><rect x="3.5" y="3.5" width="9" height="9" fill="currentColor"/></symbol>
<symbol id="i-check" viewBox="0 0 16 16"><path fill="none" stroke="currentColor" stroke-width="1.8" d="M2.5 8.5l3.5 3.5 7.5-8"/></symbol>
<symbol id="i-doc" viewBox="0 0 16 16"><path fill="none" stroke="currentColor" stroke-width="1.5" d="M3 1.75h7l3 3v9.5H3zM10 1.75V5h3M5.5 8h5M5.5 10.5h5"/></symbol>
</defs></svg>`;
if (!document.getElementById('i-chat')) document.body.insertAdjacentHTML('afterbegin', SPRITE);

// ---------- logo ----------
const LOGO = ['.x.....x.', 'x.xxxxx.x', 'xxx.x.xxx', '.xxxxxxx.', '..xxlxx..', '....l....'];
const LOGO_SVG = `<svg viewBox="0 0 18 12" aria-hidden="true">${LOGO.flatMap((r, y) => [...r].map((c, x) => c === '.' ? '' : `<rect x="${x * 2}" y="${y * 2}" width="1.7" height="1.7" style="fill:${c === 'l' ? 'var(--accent)' : 'var(--text)'}"/>`)).join('')}</svg>`;
function paintLogos(root = document) { $$('[data-logo]', root).forEach(s => { s.outerHTML = LOGO_SVG; }); }

// ---------- store ----------
const KEY = LIVE ? 'glim.live.v1' : 'glim.v1'; // live mode keeps its local data (chats, connectors) apart from demo data
const DEFAULT = () => ({ wallet: null, balance: 0, credit: 0, holdings: 0, lastAccrual: 0, ledger: [], holds: {}, keys: [], usage: [], chats: [], connectors: [], settings: { anthropicKey: '', oaiBase: '', oaiKey: '', oaiPrefix: '', imageBase: '', defaultModel: 'Claude Sonnet 5.5' } });
let state;
try { state = Object.assign(DEFAULT(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { state = DEFAULT(); }
state.settings = Object.assign(DEFAULT().settings, state.settings || {});
const subs = new Set();
const store = {
  get: () => state,
  set(patch) { Object.assign(state, patch); this.save(); },
  update(fn) { fn(state); this.save(); },
  save() {
    state.ledger = state.ledger.slice(-800); state.usage = state.usage.slice(-3000);
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { console.warn('Glim: could not save state', e); }
    subs.forEach(f => { try { f(state); } catch (e) { console.error(e); } });
  },
  on(fn) { subs.add(fn); return () => subs.delete(fn); },
  wipe() { state = DEFAULT(); this.save(); },
};
addEventListener('storage', e => { if (e.key === KEY) { try { state = Object.assign(DEFAULT(), JSON.parse(e.newValue || '{}')); subs.forEach(f => f(state)); } catch {} } });

// ---------- ui ----------
const ui = {
  toast(msg, kind = '') {
    let box = $('#glim-toasts');
    if (!box) { box = document.createElement('div'); box.id = 'glim-toasts'; document.body.appendChild(box); }
    const t = document.createElement('div'); t.className = 'toast ' + kind; t.innerHTML = msg; box.appendChild(t);
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, 3200);
  },
  modal({ title, body, actions = [], wide = false }) {
    const wrap = document.createElement('div'); wrap.className = 'modal-wrap';
    wrap.innerHTML = `<div class="modal${wide ? ' wide' : ''}" role="dialog" aria-modal="true"><div class="modal-h"><b>${title}</b><button class="icon-btn" data-x aria-label="Close"><svg><use href="#i-close"/></svg></button></div><div class="modal-b"></div><div class="modal-f"></div></div>`;
    const b = $('.modal-b', wrap); if (typeof body === 'string') b.innerHTML = body; else if (body) b.appendChild(body);
    const f = $('.modal-f', wrap);
    actions.forEach(a => { const btn = document.createElement('button'); btn.className = 'btn' + (a.primary ? ' primary' : ''); btn.innerHTML = a.label; btn.onclick = () => a.onClick?.(close, wrap); f.appendChild(btn); });
    if (!actions.length) f.remove();
    const close = () => { wrap.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = e => { if (e.key === 'Escape') close(); };
    wrap.addEventListener('click', e => { if (e.target === wrap || e.target.closest('[data-x]')) close(); });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(wrap);
    setTimeout(() => $('input,textarea,select,button.primary', wrap)?.focus(), 30);
    return { close, el: wrap };
  },
  async copy(text, btn) {
    try { await navigator.clipboard.writeText(text); } catch { const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); }
    if (btn) { const o = btn.innerHTML; btn.innerHTML = 'Copied'; setTimeout(() => btn.innerHTML = o, 1200); } else ui.toast('Copied');
  },
};

// ---------- wallet ----------
const wallet = {
  address: () => state.wallet?.address || null,
  connect() {
    return new Promise(resolve => {
      const has = !!window.ethereum;
      const m = ui.modal({
        title: 'Connect a wallet',
        body: `<p class="muted" style="margin-bottom:16px">Sign one message to sign in. No email, no password, no form. Your wallet is stored only as a hash.</p>
          <div class="wallet-opts">
            <button class="wallet-opt" data-w="injected" ${has ? '' : 'disabled'}><svg><use href="#i-wallet"/></svg><span><b>Browser wallet</b><small>${has ? 'MetaMask, Rabby, Coinbase Wallet or any injected wallet' : 'No browser wallet found. Install MetaMask or Rabby, then reload this page.'}</small></span></button>
            ${LIVE ? '' : `<button class="wallet-opt" data-w="demo"><svg><use href="#i-key"/></svg><span><b>Demo wallet</b><small>A throwaway wallet made in this browser, with $5.00 of demo credit</small></span></button>`}
          </div><p class="err" id="wallet-err"></p>
          <p class="muted" style="margin-top:14px;font-size:12px">By connecting you agree to the <a href="terms.html" target="_blank">Terms</a> and <a href="privacy.html" target="_blank">Privacy Policy</a>.</p>`,
      });
      m.el.addEventListener('click', async e => {
        const b = e.target.closest('[data-w]'); if (!b) return;
        try {
          b.disabled = true;
          const addr = LIVE ? await signInLive() : b.dataset.w === 'injected' ? await signInInjected() : await signInDemo();
          m.close(); resolve(addr);
        } catch (err) { $('#wallet-err', m.el).textContent = err?.message || String(err); b.disabled = false; }
      });
      m.el.addEventListener('click', e => { if (e.target === m.el || e.target.closest('[data-x]')) resolve(null); });
    });
  },
  async disconnect() {
    if (LIVE) { try { await api('/api/auth/logout', { method: 'POST' }); } catch (e) { liveError(e); } clearLive(); }
    else store.update(s => { s.wallet = null; });
    ui.toast('Wallet disconnected');
  },
  async require() { return wallet.address() || await wallet.connect(); },
};
const signMessage = nonce => `Sign in to Glim\n\nThis signature proves you own this wallet. It costs nothing and sends no transaction.\n\nNonce: ${nonce}\nIssued: ${new Date().toISOString()}`;
async function signInInjected() {
  const eth = window.ethereum;
  const [addr] = await eth.request({ method: 'eth_requestAccounts' });
  const nonce = hex(8), msg = signMessage(nonce);
  const sig = await eth.request({ method: 'personal_sign', params: [msg, addr] });
  await finishSignIn(addr, 'injected', sig);
  return addr;
}
// Live sign-in: the server issues a single-use message, the wallet signs it, the server verifies the signature.
async function signInLive() {
  const eth = window.ethereum;
  if (!eth) throw new Error('No browser wallet found. Install MetaMask or Rabby, then reload this page.');
  const [addr] = await eth.request({ method: 'eth_requestAccounts' });
  const { message } = await api('/api/auth/nonce', { method: 'POST', body: { address: addr } });
  const signature = await eth.request({ method: 'personal_sign', params: [message, addr] });
  await api('/api/auth/verify', { method: 'POST', body: { address: addr, signature } });
  await live.refresh();
  ui.toast(`Signed in as <b>${shortAddr(addr)}</b>`, 'ok');
  return addr;
}
async function signInDemo() {
  const addr = '0x' + hex(20);
  await finishSignIn(addr, 'demo', '0x' + hex(65));
  if (!state.ledger.some(l => l.wallet === addr && l.type === 'deposit')) billing.deposit(5, 'Welcome demo credit', addr);
  return addr;
}
async function finishSignIn(addr, kind, sig) {
  const h = await sha256(addr.toLowerCase());
  const deposit = '0x' + (await sha256('deposit:' + h)).slice(0, 40);
  store.update(s => { s.wallet = { address: addr, kind, hash: h, sig: sig.slice(0, 20) + '…', signedAt: Date.now(), deposit }; });
  ui.toast(`Signed in as <b>${shortAddr(addr)}</b>`, 'ok');
}

// ---------- billing (holds, then settles) ----------
const r6 = v => Math.round(v * 1e6) / 1e6;
const billing = {
  spendable: () => r6(state.balance + state.credit),
  deposit(usd, note = 'USDC deposit', walletAddr) {
    if (LIVE) throw new Error('In live mode, balance only grows from USDC sent to your deposit address.');
    store.update(s => { s.balance = r6(s.balance + usd); s.ledger.push({ id: uid('tx_'), t: Date.now(), type: 'deposit', amount: usd, note, wallet: walletAddr || s.wallet?.address }); });
  },
  hold(usd, meta = {}) {
    if (usd > billing.spendable() + 1e-9) { const e = new Error(`Your balance is ${D.usd(billing.spendable(), 4)}, and this call holds up to ${D.usd(usd, 4)}. Top up in Glim Console.`); e.code = 'insufficient_balance'; throw e; }
    const id = uid('hold_');
    store.update(s => { s.holds[id] = { amount: usd, t: Date.now(), ...meta }; s.ledger.push({ id, t: Date.now(), type: 'hold', amount: usd, note: meta.model || '' }); });
    return id;
  },
  settle(id, charge, list, row) {
    store.update(s => {
      const h = s.holds[id]; if (!h) return; delete s.holds[id];
      charge = Math.min(r6(charge), h.amount);
      const fromCredit = Math.min(s.credit, charge);
      s.credit = r6(s.credit - fromCredit); s.balance = r6(s.balance - (charge - fromCredit));
      s.ledger.push({ id: uid('tx_'), t: Date.now(), type: 'charge', amount: charge, list, note: h.model || '', hold: id });
      if (h.amount - charge > 0) s.ledger.push({ id: uid('tx_'), t: Date.now(), type: 'release', amount: r6(h.amount - charge), note: h.model || '', hold: id });
      if (row) s.usage.push({ t: Date.now(), cost: charge, list, ...row });
    });
  },
  release(id) {
    store.update(s => { const h = s.holds[id]; if (!h) return; delete s.holds[id]; s.ledger.push({ id: uid('tx_'), t: Date.now(), type: 'release', amount: h.amount, note: (h.model || '') + ' (failed, released in full)', hold: id }); });
  },
  // Holder Credit: each elapsed top-of-hour pays holders of >= $20 of $GLIM a share of the swap tax pool.
  // Demo model: the hourly pool share is 0.04% of the wallet's $GLIM value.
  accrueHolderCredit() {
    if (LIVE) return 0; // the server pays Holder Credit every hour
    const now = Date.now(), hour = 3600e3, last = state.lastAccrual || now;
    const hours = Math.floor(now / hour) - Math.floor(last / hour);
    if (hours <= 0) { if (!state.lastAccrual) store.set({ lastAccrual: now }); return 0; }
    const per = state.holdings >= 20 ? r6(state.holdings * 0.0004) : 0, paid = r6(per * Math.min(hours, 24 * 30));
    store.update(s => { s.lastAccrual = now; if (paid > 0) { s.credit = r6(s.credit + paid); s.ledger.push({ id: uid('tx_'), t: now, type: 'credit', amount: paid, note: `Holder Credit, ${hours} hour${hours > 1 ? 's' : ''}` }); } });
    return paid;
  },
};

// ---------- API keys ----------
const keys = {
  async create(name = 'Untitled key') {
    if (LIVE) { const r = await api('/api/keys', { method: 'POST', body: { name } }); await live.refresh(); return r; }
    const secret = 'glim_' + hex(24);
    const key = { id: uid('key_'), name, prefix: secret.slice(0, 9), last4: secret.slice(-4), hash: await sha256(secret), created: Date.now(), lastUsed: null, revoked: false, spend: 0 };
    store.update(s => s.keys.push(key));
    return { secret, key };
  },
  async revoke(id) {
    if (LIVE) { await api('/api/keys/' + encodeURIComponent(id), { method: 'DELETE' }); await live.refresh(); return; }
    store.update(s => { const k = s.keys.find(k => k.id === id); if (k) k.revoked = true; }); },
  async verify(secret) { const h = await sha256(secret || ''); return state.keys.find(k => k.hash === h && !k.revoked) || null; },
};


// ---------- live mode: server state mirror, chat stream, media jobs ----------
let lastErrToast = 0;
function liveError(e) {
  if (!LIVE) return;
  const now = Date.now(); if (now - lastErrToast < 15000) return; lastErrToast = now;
  ui.toast(esc(e?.message || 'The Glim server did not answer.'), 'bad');
}
function clearLive() {
  store.update(s => { s.wallet = null; s.balance = 0; s.credit = 0; s.holdings = 0; s.glimTokens = 0; s.keys = []; s.usage = []; s.ledger = []; s.holds = {}; });
}
const live = {
  enabled: LIVE, base: API_BASE, config: null, request: api,
  async init() {
    if (!LIVE) return;
    try { live.config = await api('/api/config'); } catch (e) { liveError(e); }
    await live.refresh();
    setInterval(() => { if (state.wallet && document.visibilityState === 'visible') live.refresh(); }, 30e3);
  },
  // Mirror /api/me plus the account lists into the store, so pages read live data the same way they read demo data.
  async refresh() {
    if (!LIVE) return;
    let me;
    try { me = await api('/api/me'); }
    catch (e) { if (e.status === 401 || e.status === 403) { if (state.wallet) clearLive(); } else liveError(e); return; }
    const [k, u, l, h] = await Promise.all(['/api/keys', '/api/usage', '/api/ledger', '/api/holds'].map(p => api(p).catch(e => { liveError(e); return null; })));
    store.update(s => {
      s.wallet = { address: me.address, kind: 'live', deposit: me.depositAddress, signedAt: s.wallet?.signedAt || Date.now() };
      s.balance = +me.balance || 0; s.credit = +me.credit || 0; s.holdings = +me.holdings || 0; s.glimTokens = +me.glimTokens || 0; s.lastSweep = me.lastSweep || null;
      if (k) s.keys = k; if (u) s.usage = u; if (l) s.ledger = l;
      if (h) s.holds = Object.fromEntries(h.map(x => [x.id, x]));
    });
  },
  // POST /api/chat and read the SSE stream: OpenAI chunks, then `event: glim` with the settled numbers.
  async chat({ m, messages, system, onText, signal, connectors, via }) {
    let res;
    try {
      res = await fetch(API_BASE + '/api/chat', { method: 'POST', signal, credentials: 'include', headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
        body: JSON.stringify({ model: m.id, messages: messages.map(x => ({ role: x.role, content: x.content })), ...(system ? { system } : {}), connectors: (connectors || []).filter(c => c.enabled && c.url), via }) });
    } catch (e) { if (e?.name === 'AbortError') throw e; throw new ApiError(`Can't reach the Glim server${API_BASE ? ' at ' + API_BASE : ''}.`, 0, 'network_error'); }
    if (!res.ok) { let j = null; try { j = await res.json(); } catch {} const err = j?.error || {}; throw new ApiError(err.message || `The Glim server answered ${res.status}.`, res.status, err.code || ''); }
    const reader = res.body.getReader(), dec = new TextDecoder();
    let buf = '', text = '', meta = null, ev = 'message';
    const handle = (event, data) => {
      if (data === '[DONE]') return;
      let j; try { j = JSON.parse(data); } catch { return; }
      if (event === 'glim') { meta = j; return; }
      if (event === 'error' || j.error) throw new ApiError(j.error?.message || j.message || 'The model stopped with an error.', 502, j.error?.code || 'upstream_error');
      const d = j.choices?.[0]?.delta?.content; if (d) { text += d; onText?.(d, text); }
    };
    for (;;) {
      const { value, done } = await reader.read(); if (done) break;
      buf += dec.decode(value, { stream: true });
      let i; while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).replace(/\r$/, ''); buf = buf.slice(i + 1);
        if (!line) { ev = 'message'; continue; }
        if (line.startsWith('event:')) { ev = line.slice(6).trim(); continue; }
        if (line.startsWith('data:')) handle(ev, line.slice(5).trim());
      }
    }
    if (buf.trim().startsWith('data:')) handle(ev, buf.trim().slice(5).trim());
    return { text, meta };
  },
  // Media jobs: POST /api/media, poll GET /api/media/:id, then fetch the file.
  async media({ kind, model, prompt, options = {}, onProgress, signal }) {
    const m = typeof model === 'string' ? D.byName(model) || D.byId(model) : model;
    let job;
    try { job = await api('/api/media', { method: 'POST', body: { kind, model: m?.id || model, prompt, options }, signal }); }
    catch (e) {
      if (e.status === 503 || e.code === 'provider_not_configured') throw new ApiError(`This Glim server has no ${kind} provider set up yet, so ${kind}s can't be made here. Nothing was charged.`, 503, 'provider_not_configured');
      throw e;
    }
    for (;;) {
      if (signal?.aborted) { const a = new Error('Stopped.'); a.name = 'AbortError'; throw a; }
      const j = await api('/api/media/' + encodeURIComponent(job.id), { signal });
      onProgress?.(Math.max(0, Math.min(1, +j.progress || (j.status === 'done' ? 1 : 0))));
      if (j.status === 'done') {
        // The server serves the finished file at /api/media/:id/file.
        const url = API_BASE + '/api/media/' + encodeURIComponent(job.id) + '/file';
        const f = await fetch(url, { credentials: 'include' });
        if (!f.ok) throw new ApiError('The finished file could not be downloaded.', f.status, 'download_failed');
        const blob = await f.blob();
        await live.refresh();
        return { blob, mime: j.mime || blob.type, cost: j.cost ?? job.held, held: job.held };
      }
      if (j.status === 'failed') { await live.refresh(); throw new ApiError(j.error || 'The job failed. Its hold was released in full.', 502, 'job_failed'); }
      await new Promise(r => setTimeout(r, 1200));
    }
  },
};

// ---------- inference engine ----------
const SDK_URL = 'https://cdn.jsdelivr.net/npm/@anthropic-ai/sdk@1.7.0/+esm';
let sdkPromise;
const loadSDK = () => (sdkPromise ||= import(SDK_URL).then(m => m.default || m.Anthropic));
// Models that take the server-side refusal fallback (routes a declined request to a fallback model in the same call).
const FALLBACK_MODELS = new Set(['claude-fable-5-2', 'claude-fable-5-1', 'claude-opus-5-5', 'claude-opus-5', 'claude-sonnet-5-5']);
const MAX_OUT = 16000; // per-call output cap, also the worst case a call holds

function estimate(model, tin, tout) {
  const m = typeof model === 'string' ? D.byName(model) || D.byId(model) : model;
  if (!m) return { cost: 0, list: 0 };
  if (m.kind !== 'chat') return { cost: m.pin * tin, list: (m.lin ?? m.pin) * tin };
  return { cost: (tin * m.pin + tout * m.pout) / 1e6, list: (tin * m.lin + tout * m.lout) / 1e6 };
}
function sourceFor(m) {
  if (LIVE) return 'glim';
  const st = state.settings;
  if (m.anthropicId && st.anthropicKey) return 'anthropic';
  if (st.oaiBase && st.oaiKey) return 'openai';
  return 'demo';
}

async function chatAnthropic({ m, messages, system, onText, signal, connectors }) {
  const Anthropic = await loadSDK();
  const client = new Anthropic({ apiKey: state.settings.anthropicKey, dangerouslyAllowBrowser: true });
  const params = { model: m.anthropicId, max_tokens: MAX_OUT, messages: messages.map(x => ({ role: x.role, content: x.content })) };
  if (system) params.system = system;
  const betas = [];
  if (FALLBACK_MODELS.has(m.anthropicId)) { betas.push('server-side-fallback-2026-07-01'); params.fallbacks = 'default'; }
  const mcp = (connectors || []).filter(c => c.enabled && c.url);
  if (mcp.length) {
    betas.push('mcp-client-2025-11-20');
    params.mcp_servers = mcp.map(c => ({ type: 'url', url: c.url, name: c.name, ...(c.token ? { authorization_token: c.token } : {}) }));
    params.tools = mcp.map(c => ({ type: 'mcp_toolset', mcp_server_name: c.name }));
  }
  const stream = betas.length ? client.beta.messages.stream({ ...params, betas }, { signal }) : client.messages.stream(params, { signal });
  let text = '';
  for await (const ev of stream) {
    if (ev.type === 'content_block_delta' && ev.delta.type === 'text_delta') { text += ev.delta.text; onText?.(ev.delta.text, text); }
  }
  const msg = await stream.finalMessage();
  if (msg.stop_reason === 'refusal') {
    const note = `\n\n_The model declined this request${msg.stop_details?.category ? ` (${msg.stop_details.category})` : ''}._`;
    text += note; onText?.(note, text);
  }
  return { text, usage: { in: msg.usage.input_tokens + (msg.usage.cache_read_input_tokens || 0) + (msg.usage.cache_creation_input_tokens || 0), out: msg.usage.output_tokens }, servedBy: msg.model };
}

async function chatOpenAI({ m, messages, system, onText, signal }) {
  const st = state.settings, base = st.oaiBase.replace(/\/+$/, '');
  // OpenRouter-style endpoints take the provider id (e.g. anthropic/claude-sonnet-5.5); an optional prefix is only for custom gateways.
  const model = (st.oaiPrefix || '') + (m.upstreamId || m.anthropicId || m.id);
  const res = await fetch(base + '/chat/completions', {
    method: 'POST', signal,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + st.oaiKey },
    body: JSON.stringify({ model, stream: true, stream_options: { include_usage: true }, messages: [...(system ? [{ role: 'system', content: system }] : []), ...messages] }),
  });
  if (!res.ok) { const e = new Error(`${res.status} ${res.statusText}: ${(await res.text()).slice(0, 300)}`); e.status = res.status; throw e; }
  const reader = res.body.getReader(), dec = new TextDecoder();
  let buf = '', text = '', usage = null;
  for (;;) {
    const { value, done } = await reader.read(); if (done) break;
    buf += dec.decode(value, { stream: true });
    let i; while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (!line.startsWith('data:')) continue;
      const data = line.slice(5).trim(); if (data === '[DONE]') continue;
      try { const j = JSON.parse(data); const d = j.choices?.[0]?.delta?.content; if (d) { text += d; onText?.(d, text); } if (j.usage) usage = j.usage; } catch {}
    }
  }
  return { text, usage: usage ? { in: usage.prompt_tokens, out: usage.completion_tokens } : null };
}

function demoReply(q, m) {
  const topic = q.replace(/\s+/g, ' ').trim().slice(0, 90) || 'your question';
  return `This is a **demo reply** from ${m.name}, priced as if it were real. Glim ran the whole path in your browser: it held the worst case, removed your identity, and settled only what the reply used.

You asked about: *${topic}*

To get a real answer from the model, open **Settings** and add your own key:

- **Anthropic API key**: every Claude model answers through the official Anthropic SDK.
- **OpenAI-compatible endpoint** (for example an OpenRouter base URL and key): every other model on the catalog answers through it.

Your key stays in this browser and is sent only to the provider you choose.`;
}
async function chatDemo({ m, messages, onText, signal }) {
  const q = [...messages].reverse().find(x => x.role === 'user')?.content || '';
  const full = demoReply(typeof q === 'string' ? q : '', m);
  let text = '';
  for (const w of full.split(/(\s+)/)) {
    if (signal?.aborted) { const e = new Error('Stopped'); e.name = 'AbortError'; throw e; }
    text += w; onText?.(w, text);
    await new Promise(r => setTimeout(r, 12 + Math.random() * 18));
  }
  return { text, usage: null };
}

const engine = {
  estimate,
  sourceFor: name => sourceFor(D.byName(name) || D.byId(name)),
  async chat({ model, messages, system, onText, signal, via = 'chat', keyId = null, connectors }) {
    const m = D.byName(model) || D.byId(model);
    if (!m || m.kind !== 'chat') throw new Error('Pick a chat model.');
    if (LIVE) {
      // The server holds the worst case, calls the provider with its pooled key, settles, and reports the numbers.
      let r;
      try { r = await live.chat({ m, messages, system, onText, signal, connectors, via }); }
      catch (e) {
        live.refresh();
        if (signal?.aborted || e?.name === 'AbortError' || e?.code === 'client_closed') { const a = new Error('Stopped. Glim charges only what the model had already written.'); a.name = 'AbortError'; throw a; }
        if (e.code === 'insufficient_balance' || e.status === 402) { const b = new Error(e.message || 'Your balance is too low for this call. Top up in Glim Console.'); b.code = 'insufficient_balance'; throw b; }
        throw e;
      }
      await live.refresh();
      const meta = r.meta || {};
      const usage = meta.usage || { in: 0, out: tokens(r.text) };
      return { text: r.text, usage, cost: +meta.cost || 0, list: +meta.list || 0, held: +meta.held || 0, source: meta.source || 'glim', model: m.name, servedBy: meta.servedBy };
    }
    const inTok = messages.reduce((n, x) => n + tokens(typeof x.content === 'string' ? x.content : JSON.stringify(x.content)), tokens(system || '')) + 8;
    const worst = estimate(m, inTok, MAX_OUT).cost;
    const holdId = billing.hold(worst, { model: m.name, via });
    const source = sourceFor(m);
    let r;
    try {
      r = await (source === 'anthropic' ? chatAnthropic : source === 'openai' ? chatOpenAI : chatDemo)({ m, messages, system, onText, signal, connectors });
    } catch (e) {
      billing.release(holdId);
      if (signal?.aborted || e?.name === 'AbortError') { const a = new Error('Stopped before any charge.'); a.name = 'AbortError'; throw a; }
      throw e;
    }
    const usage = r.usage || { in: inTok, out: tokens(r.text) };
    const { cost, list } = estimate(m, usage.in, usage.out);
    billing.settle(holdId, cost, list, { model: m.name, kind: 'chat', in: usage.in, out: usage.out, via, keyId, source });
    if (keyId) store.update(s => { const k = s.keys.find(k => k.id === keyId); if (k) { k.lastUsed = Date.now(); k.spend = r6((k.spend || 0) + cost); } });
    return { text: r.text, usage, cost, list, held: worst, source, model: m.name, servedBy: r.servedBy };
  },
};

// ---------- IndexedDB (media files) ----------
let dbp;
const openDB = () => (dbp ||= new Promise((res, rej) => { const r = indexedDB.open('glim', 1); r.onupgradeneeded = () => { ['media'].forEach(n => r.result.objectStoreNames.contains(n) || r.result.createObjectStore(n, { keyPath: 'id' })); }; r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
const tx = async (name, mode, fn) => { const db = await openDB(); return new Promise((res, rej) => { const t = db.transaction(name, mode), s = t.objectStore(name), q = fn(s); t.oncomplete = () => res(q?.result); t.onerror = () => rej(t.error); }); };
const db = {
  put: (n, v) => tx(n, 'readwrite', s => s.put(v)),
  get: (n, id) => tx(n, 'readonly', s => s.get(id)),
  all: (n) => tx(n, 'readonly', s => s.getAll()),
  del: (n, id) => tx(n, 'readwrite', s => s.delete(id)),
  clear: (n) => tx(n, 'readwrite', s => s.clear()),
};

// ---------- nav + footer ----------
const NAV = [
  ['Products', 'chat|console|docs', [['chat.html', 'Glim Chat', 'Every model in one private chat'], ['console.html', 'Glim Console', 'API keys, usage, billing and the Playground'], ['docs.html', 'Glim Docs', 'The quickstart, tutorials and the full API'], ['docs.html#mcp-server', 'MCP server', "Add Glim's models to the AI apps you use"], ['thesis.html#privacy', 'Privacy', 'Your wallet, IP and device stay with us']]],
  ['Developers', 'status|changelog|stats', [['console.html', 'Glim Console', 'Usage, billing, the Playground'], ['console.html#keys', 'API keys', 'One Glim API key for many models'], ['docs.html', 'Docs', 'The quickstart and the full API reference'], ['changelog.html', 'Changelog', "Every change you'd notice, newest first"], ['status.html', 'Status', 'Whether every part of Glim answers'], ['stats.html', 'Glim Stats', 'Glim in numbers, live']]],
  ['Learn', 'about|pricing|whitepaper|blog|roadmap|thesis', [['about.html', 'About', 'What Glim is, what we build and how'], ['pricing.html', 'Pricing', "Every model's price beside its list price"], ['whitepaper.html', 'Whitepaper', 'The design in ten pages'], ['blog.html', 'Blog', 'How Glim works, by the people who build it'], ['docs.html#tutorial-first-app', 'Tutorials', 'Build with Glim step by step'], ['roadmap.html', 'Roadmap', 'What runs today, what we build next'], ['thesis.html', 'Thesis', 'AI should cost less and know less about you']]],
];
function navHTML(page) {
  const w = state.wallet;
  return `<a class="logo" href="index.html" aria-label="Glim home"><svg data-logo></svg>glim</a>
  <span class="mode-badge${LIVE ? ' live' : ''}" title="${LIVE ? 'Live: connected to the Glim server' : 'Demo: everything runs in this browser, nothing is sent to a server'}">${LIVE ? 'Live' : 'Demo'}</span>
  <div class="nav-links">
    ${NAV.map(([label, pages, items]) => `<div class="nav-item${pages.split('|').includes(page) ? ' active' : ''}"><button>${label} <svg><use href="#i-down"/></svg></button><div class="menu">${items.map(([h, b, s]) => `<a href="${h}"><b>${b}</b><span>${s}</span></a>`).join('')}</div></div>`).join('')}
    <div class="nav-item${page === 'pricing' ? ' active' : ''}"><a href="console.html#models">Models <span class="arr">↗</span></a></div>
    <div class="nav-item${page === 'token' ? ' active' : ''}"><a href="token.html">Token</a></div>
  </div>
  <div class="nav-right">
    ${w ? `<div class="nav-item acct"><button class="btn"><span class="sq t-lime" style="width:6px;height:6px"></span><span class="mono">${shortAddr(w.address)}</span><span class="muted mono" data-bal>${D.usd(billing.spendable())}</span></button>
      <div class="menu acct-menu"><a href="console.html"><b>Glim Console</b><span>Keys, usage and billing</span></a><a href="console.html#billing"><b>Top up</b><span>USDC to your own deposit address</span></a><a href="#" data-disconnect><b>Disconnect</b><span>Sign out of this browser</span></a></div></div>`
      : `<a class="btn hide-sm" href="console.html">Console <span class="arr">↗</span></a>`}
    <a class="icon-btn nav-social" href="${esc(CFG.links.x || 'https://x.com/glimrun')}" target="_blank" rel="noopener" aria-label="Glim on X" title="${esc(X_HANDLE)} on X"><svg><use href="#i-x"/></svg></a>
    <a class="icon-btn nav-social" href="${esc(CFG.links.github || 'https://github.com/')}" target="_blank" rel="noopener" aria-label="Glim on GitHub" title="Glim on GitHub"><svg><use href="#i-gh"/></svg></a>
    <a class="btn primary" href="chat.html"><svg><use href="#i-chat"/></svg><span class="hide-xs">Open Glim Chat</span></a>
    <button class="icon-btn nav-burger" aria-label="Menu"><svg><use href="#i-menu"/></svg></button>
  </div>`;
}
// The drawer lives outside <nav>: the nav's backdrop-filter would make it the containing block
// of any position:fixed child and squash the drawer to the nav's own 68px.
function drawerHTML() {
  const w = state.wallet;
  const acct = w
    ? `<div class="drawer-g"><h5>Wallet <span class="mono">${shortAddr(w.address)}</span> · <span class="mono" data-bal>${D.usd(billing.spendable())}</span></h5><a href="console.html">Glim Console</a><a href="console.html#billing">Top up</a><a href="#" data-disconnect>Disconnect</a></div>`
    : `<div class="drawer-g"><h5>Wallet</h5><a href="#" data-connect>Connect a wallet</a><a href="console.html">Glim Console</a></div>`;
  return `<div class="drawer-in">${NAV.map(([l, , items]) => `<div class="drawer-g"><h5>${l}</h5>${items.map(([h, b]) => `<a href="${h}">${b}</a>`).join('')}</div>`).join('')}<div class="drawer-g"><h5>More</h5><a href="console.html#models">Models</a><a href="token.html">Token</a></div>${acct}</div>`;
}
function setDrawer(open) {
  const nav = $('.nav'), d = $('#site-drawer'), btn = $('.nav-burger');
  if (!nav || !d) return;
  nav.classList.toggle('open', open); d.classList.toggle('open', open);
  document.documentElement.classList.toggle('drawer-lock', open);
  if (btn) { btn.setAttribute('aria-expanded', open); btn.setAttribute('aria-label', open ? 'Close menu' : 'Menu'); btn.innerHTML = `<svg><use href="#${open ? 'i-close' : 'i-menu'}"/></svg>`; }
}
const FOOT = [
  ['Products', [['chat.html', 'Glim Chat', 't-violet'], ['console.html', 'Glim Console', 't-teal'], ['docs.html', 'Glim Docs', 't-blue'], ['roadmap.html', 'Glim Code', 't-pink', 1], ['roadmap.html', 'Glim Browser', 't-blue', 1]]],
  ['Developers', [['console.html', 'Glim Console', 't-teal'], ['docs.html', 'Docs', 't-blue'], ['docs.html#quickstart', 'Quickstart', 't-lime'], ['docs.html#errors', 'Errors', 't-orange'], ['changelog.html', 'Changelog', 't-violet'], ['status.html', 'Status', 't-teal'], ['stats.html', 'Stats', 't-blue']]],
  ['Learn', [['about.html', 'About', 't-violet'], ['thesis.html', 'Thesis', 't-pink'], ['whitepaper.html', 'Whitepaper', 't-blue'], ['pricing.html', 'Pricing', 't-orange'], ['token.html', 'Token', 't-blue'], ['roadmap.html', 'Roadmap', 't-orange'], ['blog.html', 'Blog', 't-teal']]],
];
function footHTML() {
  return `<canvas class="scene footbg" data-scene="footer"></canvas>
  <div class="foot">
    <div><a class="logo" href="index.html"><svg data-logo></svg>glim</a>
      <p class="about">Glim is private AI inference, priced in the open: every model at its list price plus a 10% fee, where the model sees your question and never you.</p>
      <div class="socials"><a href="${esc(CFG.links.x || 'https://x.com/')}" target="_blank" rel="noopener"><svg style="width:12px;height:12px"><use href="#i-x"/></svg>${esc(X_HANDLE)}</a><a href="${esc(CFG.links.github || 'https://github.com/')}" target="_blank" rel="noopener"><svg style="width:12px;height:12px"><use href="#i-gh"/></svg>GitHub</a><a href="mailto:${esc(CFG.links.email || '')}"><svg style="width:12px;height:12px"><use href="#i-mail"/></svg>${esc(CFG.links.email || '')}</a></div></div>
    <div class="ident"><div><span>identity</span>glim</div><div><span>category</span>Private AI inference</div><div><span>chain</span>Elysium</div></div>
    ${FOOT.map(([h, items]) => `<div class="fcol"><h5>${h}</h5>${items.map(([href, t, c, soon]) => `<a href="${href}"><span class="sq ${c}"></span>${t}${soon ? ' <span class="soon">soon</span>' : ''}</a>`).join('')}</div>`).join('')}
  </div>
  <div class="copy">© 2026 Glim · <a href="terms.html">Terms</a> · <a href="privacy.html">Privacy</a></div>`;
}
function renderChrome() {
  const page = document.body.dataset.page || '';
  const nav = $('[data-site-nav]');
  if (nav) {
    nav.className = 'nav'; nav.innerHTML = navHTML(page); paintLogos(nav);
    let d = $('#site-drawer');
    if (!d) {
      d = document.createElement('div'); d.id = 'site-drawer'; d.className = 'drawer';
      d.setAttribute('aria-label', 'Site menu');
      nav.insertAdjacentElement('afterend', d);
      d.addEventListener('click', e => {
        if (e.target.closest('[data-disconnect]')) { e.preventDefault(); setDrawer(false); wallet.disconnect(); return; }
        if (e.target.closest('[data-connect]')) { e.preventDefault(); setDrawer(false); wallet.connect(); return; }
        if (e.target.closest('a')) setDrawer(false);
      });
      document.addEventListener('keydown', e => { if (e.key === 'Escape') setDrawer(false); });
      addEventListener('resize', () => { if (innerWidth > 1100) setDrawer(false); });
    }
    d.innerHTML = drawerHTML();
    const btn = $('.nav-burger', nav);
    btn.setAttribute('aria-controls', 'site-drawer'); btn.setAttribute('aria-expanded', 'false');
    btn.onclick = () => setDrawer(!d.classList.contains('open'));
    if (!nav.dataset.bound) { nav.dataset.bound = 1; nav.addEventListener('click', e => { if (e.target.closest('[data-disconnect]')) { e.preventDefault(); wallet.disconnect(); } }); }
  }
  const f = $('[data-site-footer]');
  if (f && !f.dataset.done) { f.dataset.done = 1; f.innerHTML = footHTML(); paintLogos(f); if (window.Glim?.mount) window.Glim.mount($('canvas', f), window.Glim.S.footer, { cell: 5, glow: .32 }); }
}
let lastWallet = state.wallet?.address;
store.on(s => {
  if ((s.wallet?.address) !== lastWallet) { lastWallet = s.wallet?.address; renderChrome(); }
  $$('[data-bal]').forEach(el => el.textContent = D.usd(billing.spendable()));
});

// ---------- links and addresses from config.js ----------
// Pages keep their original placeholder markup; this swaps in the owner's values from one place.
const PLACEHOLDER = { email: 'dev@glim.example', x: 'https://x.com/', github: 'https://github.com/', glim: '0x0000000000000000000000000000000000000000' };
function applyLinks(root = document) {
  const L = CFG.links, C = CFG.contracts;
  if (L.email) $$('a[href="mailto:' + PLACEHOLDER.email + '"]', root).forEach(a => {
    a.href = 'mailto:' + L.email;
    a.childNodes.forEach(n => { if (n.nodeType === 3 && n.textContent.includes(PLACEHOLDER.email)) n.textContent = n.textContent.replace(PLACEHOLDER.email, L.email); });
  });
  if (L.x) $$('a[href="' + PLACEHOLDER.x + '"]', root).forEach(a => {
    a.href = L.x;
    a.childNodes.forEach(n => { if (n.nodeType === 3 && /@glim\b/.test(n.textContent)) n.textContent = n.textContent.replace(/@glim\b/, X_HANDLE); });
  });
  if (L.github) $$('a[href="' + PLACEHOLDER.github + '"]', root).forEach(a => { a.href = L.github; });
  if (C.glim) $$('#contract, [data-contract]', root).forEach(el => { if (el.textContent.trim() === PLACEHOLDER.glim || el.hasAttribute('data-contract')) el.textContent = TOKEN_LIVE ? C.glim : 'Announced at launch'; });
  if (!TOKEN_LIVE) $$('#copy, #copy-contract', root).forEach(b => { b.disabled = true; b.title = 'The contract address is announced at launch'; });
}
// $GLIM is live only once config.js holds a real contract address. Pages show [data-live] or [data-soon] blocks accordingly.
const TOKEN_LIVE = /^0x[0-9a-fA-F]{40}$/.test(CFG.contracts?.glim || '') && !/^0x0{40}$/.test(CFG.contracts.glim);
document.documentElement.classList.add(TOKEN_LIVE ? 'token-live' : 'token-soon');
window.GLIM_TOKEN_LIVE = TOKEN_LIVE;

// ---------- reveal (shared) ----------
function reveal(root = document) {
  const ro = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); ro.unobserve(e.target); } }), { threshold: .08 });
  $$('.reveal:not(.in)', root).forEach(el => ro.observe(el));
}

renderChrome();
paintLogos();
applyLinks();
billing.accrueHolderCredit();
setInterval(() => billing.accrueHolderCredit(), 60e3);
reveal();

window.Glim = window.Glim || {};
window.Glim.site = { store, wallet, billing, keys, engine, db, ui, reveal, paintLogos, applyLinks, live, config: CFG, util: { $, $$, esc, uid, shortAddr, tokens, ago, hash, hex, sha256 }, MAX_OUT };
live.init();
})();
