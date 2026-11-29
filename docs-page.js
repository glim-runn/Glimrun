/* Glim Docs: nav, TOC + scroll-spy, search, language tabs, models table, prev/next. */
(() => {
const { $, $$, esc } = window.Glim.site.util;
const D = window.GlimData, P = window.GlimPage;
const body = $('#docs-body'), sections = $$('.doc', body), nav = $('#docs-nav');

P.hero($('#docs-canvas'), 'docs');

// ---------- models table + sealed list (before highlight/search index) ----------
const LIST_SRC = { Anthropic: 'platform.claude.com', Google: 'ai.google.dev', OpenAI: 'openai.com/api/pricing', xAI: 'x.ai/api', DeepSeek: 'api-docs.deepseek.com', Moonshot: 'platform.moonshot.ai', Alibaba: 'alibabacloud.com', Zhipu: 'bigmodel.cn', Kuaishou: 'klingai.com', ByteDance: 'byteplus.com', Suno: 'suno.com', MiniMax: 'minimax.io', 'Black Forest Labs': 'bfl.ai', PixVerse: 'pixverse.ai' };
function renderModels() {
  const q = $('#model-q').value.toLowerCase().trim(), k = $('#model-kind').value;
  const rows = D.M.filter(m => (!k || m.kind === k) && (!q || [m.name, m.id, m.maker, m.kind].join(' ').toLowerCase().includes(q)));
  $('#model-table tbody').innerHTML = rows.map(m => `<tr>
    <td><span style="display:inline-flex;gap:8px;align-items:center"><svg style="width:12px;height:12px;color:${D.KC[m.kind]}"><use href="#${D.KI[m.kind]}"/></svg>${esc(m.name)}</span>${m.sealed ? ' <span class="pill live">Sealed</span>' : ''}</td>
    <td><code>${m.id}</code> <button class="icon-btn" style="width:24px;height:24px" data-copy="${m.id}" aria-label="Copy id"><svg style="width:11px;height:11px"><use href="#i-copy"/></svg></button></td>
    <td>${m.kind}</td><td>${esc(m.maker)}</td>
    <td class="num">${D.priceStr(m)}</td><td class="num muted">${m.lin == null ? '—' : D.listStr(m)}</td>
    <td class="num">${m.off ? `<span class="t-violet">-${m.off}%</span>` : '—'}</td></tr>`).join('') || `<tr><td colspan="7" class="muted">No model matches.</td></tr>`;
  $('#model-count').textContent = `${rows.length} of ${D.M.length} models. List prices checked ${D.LIST_CHECKED}; sources: ${[...new Set(rows.map(m => LIST_SRC[m.maker]).filter(Boolean))].slice(0, 6).join(', ')}${rows.length > 6 ? '…' : ''}.`;
}
$('#model-q').addEventListener('input', renderModels); $('#model-kind').addEventListener('change', renderModels);
$('#model-table').addEventListener('click', e => { const b = e.target.closest('[data-copy]'); if (b) window.Glim.site.ui.copy(b.dataset.copy, b); });
renderModels();
$('#sealed-list').innerHTML = D.M.filter(m => m.sealed).map(m => `<code>${m.id}</code>`).join(', ');

// ---------- code: highlight + copy ----------
P.highlight(body); P.copyButtons(body);

// ---------- language tabs (choice remembered across the page and visits) ----------
const LANGS = { curl: 'cURL', py: 'Python', ts: 'TypeScript' };
let lang = 'curl'; try { lang = localStorage.getItem('glim.docs.lang') || 'curl'; } catch {}
$$('.lang-tabs').forEach(g => {
  const pres = $$('pre[data-for]', g);
  const bar = document.createElement('div'); bar.className = 'lt-bar';
  bar.innerHTML = pres.map(p => `<button type="button" data-l="${p.dataset.for}">${LANGS[p.dataset.for]}</button>`).join('') + (g.hasAttribute('data-try') ? `<a class="try" href="console.html#playground">Try it ↗</a>` : '');
  g.prepend(bar);
});
function setLang(l, save) {
  lang = l; if (save) try { localStorage.setItem('glim.docs.lang', l); } catch {}
  $$('.lang-tabs').forEach(g => {
    const pres = $$('pre[data-for]', g), has = pres.some(p => p.dataset.for === l), pick = has ? l : pres[0].dataset.for;
    pres.forEach(p => p.hidden = p.dataset.for !== pick);
    $$('.lt-bar button', g).forEach(b => b.classList.toggle('on', b.dataset.l === pick));
  });
}
body.addEventListener('click', e => {
  const b = e.target.closest('.lt-bar button'); if (!b) return;
  const before = b.getBoundingClientRect().top;
  setLang(b.dataset.l, true);
  scrollBy(0, b.getBoundingClientRect().top - before); // keep the clicked tab under the pointer
});
setLang(lang);

// ---------- left nav ----------
const groups = [...new Set(sections.map(s => s.dataset.group))];
nav.innerHTML = groups.map(g => `<h5>${g}</h5>` + sections.filter(s => s.dataset.group === g).map(s => `<a href="#${s.id}" data-sec="${s.id}">${esc(s.dataset.title)}</a>`).join('')).join('');
$('#docs-menu').onclick = () => nav.classList.toggle('open');
nav.addEventListener('click', e => { if (e.target.closest('a')) nav.classList.remove('open'); });

// ---------- prev / next ----------
sections.forEach((s, i) => {
  const p = sections[i - 1], n = sections[i + 1];
  const div = document.createElement('div'); div.className = 'pn';
  div.innerHTML = (p ? `<a href="#${p.id}" class="prev"><small>← Previous</small><b>${esc(p.dataset.title)}</b></a>` : '') + (n ? `<a href="#${n.id}" class="next"><small>Next →</small><b>${esc(n.dataset.title)}</b></a>` : '');
  s.appendChild(div);
});

// ---------- TOC + scroll-spy ----------
const toc = $('#toc'); let curSec = null, tocLinks = [];
function buildToc(sec) {
  curSec = sec; $('#toc-sec').textContent = sec.dataset.group + ' · ' + sec.dataset.title;
  const hs = $$('h3[id]', sec);
  toc.innerHTML = hs.map(h => `<a href="#${h.id}" data-h="${h.id}">${esc(h.textContent)}</a>`).join('') || '<span class="muted" style="font-size:12px">This section has no subsections.</span>';
  tocLinks = $$('a', toc);
  $$('a', nav).forEach(a => a.classList.toggle('on', a.dataset.sec === sec.id));
  const on = $('a.on', nav); if (on && nav.scrollHeight > nav.clientHeight) { const r = on.getBoundingClientRect(), nr = nav.getBoundingClientRect(); if (r.top < nr.top || r.bottom > nr.bottom) on.scrollIntoView({ block: 'nearest' }); }
}
P.spy(sections, sec => buildToc(sec));
let ht = false;
addEventListener('scroll', () => {
  if (ht) return; ht = true;
  requestAnimationFrame(() => {
    ht = false; if (!curSec) return;
    let a = null; for (const h of $$('h3[id]', curSec)) { if (h.getBoundingClientRect().top < 140) a = h.id; }
    tocLinks.forEach(l => l.classList.toggle('on', l.dataset.h === a));
  });
}, { passive: true });

// ---------- search ----------
const index = [];
const textOf = el => el.dataset?.src || [...el.childNodes].map(n => n.nodeType === 3 ? n.textContent : n.nodeType === 1 && !n.matches('.copy-btn,.lt-bar') ? textOf(n) + ' ' : '').join('');
sections.forEach(s => {
  const parts = []; let cur = { id: s.id, title: s.dataset.title, sec: s.dataset.title, group: s.dataset.group, text: '' };
  for (const el of s.children) {
    if (el.tagName === 'H3' && el.id) { parts.push(cur); cur = { id: el.id, title: el.textContent, sec: s.dataset.title, group: s.dataset.group, text: '' }; }
    else if (!el.classList.contains('pn')) cur.text += ' ' + textOf(el);
  }
  parts.push(cur); parts.forEach(p => { p.text = p.text.replace(/\s+/g, ' ').trim(); index.push(p); });
});
const qIn = $('#docs-q'), res = $('#docs-res'); let sel = 0, hits = [];
const hl = (s, words) => { let out = esc(s); words.forEach(w => { if (w.length > 1) out = out.replace(new RegExp('(' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig'), '<mark>$1</mark>'); }); return out; };
function search() {
  const q = qIn.value.trim().toLowerCase();
  if (!q) { res.classList.remove('open'); return; }
  const words = q.split(/\s+/).filter(Boolean);
  hits = index.map(p => {
    const t = p.title.toLowerCase(), x = p.text.toLowerCase();
    if (!words.every(w => t.includes(w) || x.includes(w) || p.sec.toLowerCase().includes(w))) return null;
    let score = 0; words.forEach(w => { if (t.includes(w)) score += 10; if (t.startsWith(w)) score += 5; score += Math.min(5, x.split(w).length - 1); });
    return { p, score };
  }).filter(Boolean).sort((a, b) => b.score - a.score).slice(0, 12);
  sel = 0;
  res.innerHTML = hits.length ? hits.map(({ p }, i) => {
    const x = p.text, at = Math.max(0, x.toLowerCase().indexOf(words[0]) - 40), snip = (at ? '…' : '') + x.slice(at, at + 120) + (x.length > at + 120 ? '…' : '');
    return `<a href="#${p.id}" class="${i === 0 ? 'sel' : ''}"><b>${hl(p.title, words)}</b><small>${esc(p.group)} · ${esc(p.sec)}</small><small>${hl(snip, words)}</small></a>`;
  }).join('') : `<div class="none">No results for “${esc(qIn.value)}”. Try “stream”, “402” or “mcp”.</div>`;
  res.classList.add('open');
}
qIn.addEventListener('input', search);
qIn.addEventListener('focus', search);
qIn.addEventListener('keydown', e => {
  const as = $$('a', res);
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!as.length) return; sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + as.length) % as.length; as.forEach((a, i) => a.classList.toggle('sel', i === sel)); as[sel].scrollIntoView({ block: 'nearest' }); }
  else if (e.key === 'Enter') { e.preventDefault(); as[sel]?.click(); }
  else if (e.key === 'Escape') { res.classList.remove('open'); qIn.blur(); }
});
res.addEventListener('click', e => { const a = e.target.closest('a'); if (!a) return; res.classList.remove('open'); qIn.blur(); flash(a.getAttribute('href').slice(1)); });
document.addEventListener('click', e => { if (!e.target.closest('.docs-search')) res.classList.remove('open'); });
addEventListener('keydown', e => {
  if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); qIn.focus(); qIn.select(); }
});
function flash(id) {
  const el = document.getElementById(id); if (!el) return;
  el.style.transition = 'background .6s'; el.style.background = 'rgba(46,230,200,.12)';
  setTimeout(() => el.style.background = '', 900);
}
if (location.hash) { const id = decodeURIComponent(location.hash.slice(1)); setTimeout(() => { document.getElementById(id)?.scrollIntoView(); }, 60); }
})();
