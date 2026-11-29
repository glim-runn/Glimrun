/* Helpers for the long-form pages (docs, whitepaper, thesis, about).
 * window.GlimPage = { hero(canvas, name), highlight(root), copyButtons(root), spy(targets, onActive), progress(bar) } */
(() => {
const TAU = Math.PI * 2;
const C = { lime: '#ccff00', violet: '#a78bfa', pink: '#f472b6', teal: '#2ee6c8', orange: '#fb923c', blue: '#60a5fa' };
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
const hsh = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const rect = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
const glow = (c, x, y, r, col, a) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0)); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
const vignette = (c, W, H) => { const v = c.createRadialGradient(W / 2, H * .55, 0, W / 2, H * .55, W * .45); v.addColorStop(0, 'rgba(0,0,0,.8)'); v.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = v; c.fillRect(0, 0, W, H); };

const SCENES = {
  // Docs: columns of code lines scrolling upward like a terminal wall.
  docs(c, W, H, t) {
    const cols = Math.max(4, Math.floor(W / 34));
    for (let k = 0; k < cols; k++) {
      const x0 = 3 + k * (W / cols), speed = 2 + hsh(k) * 4;
      for (let i = 0; i < Math.ceil(H / 3) + 2; i++) {
        const row = i + Math.floor(t * speed), y = ((i * 3 - (t * speed * 3) % 3) | 0);
        const len = (hsh(row * 7 + k * 31) * (W / cols - 6)) | 0, indent = (hsh(row + k) * 3 | 0) * 2;
        const col = hsh(row * 3 + k) > .86 ? C.lime : hsh(row * 5 + k) > .7 ? C.violet : C.teal;
        rect(c, x0 + indent, y, Math.max(2, len - indent), 1, rgba(col, .18 + .25 * hsh(row + k * 9)));
      }
    }
    glow(c, W * .5, H * .2, W * .3, C.teal, .12);
    vignette(c, W, H);
  },
  // Whitepaper: blueprint grid with a rotating wireframe cube.
  whitepaper(c, W, H, t) {
    for (let x = 0; x < W; x += 8) rect(c, x, 0, 1, H, 'rgba(96,165,250,.12)');
    for (let y = 0; y < H; y += 8) rect(c, 0, y, W, 1, 'rgba(96,165,250,.12)');
    const cx = W * .5, cy = H * .5, s = Math.min(W, H) * .32, a = t * .35, b = .55;
    const P = [-1, 1].flatMap(x => [-1, 1].flatMap(y => [-1, 1].map(z => [x, y, z])));
    const pr = ([x, y, z]) => { const X = x * Math.cos(a) - z * Math.sin(a), Z = x * Math.sin(a) + z * Math.cos(a); const Y = y * Math.cos(b) - Z * Math.sin(b); return [cx + X * s, cy + Y * s]; };
    c.strokeStyle = rgba(C.blue, .9); c.lineWidth = 1;
    P.forEach((p, i) => P.forEach((q, j) => { if (j > i && p.filter((v, k) => v !== q[k]).length === 1) { const A = pr(p), B = pr(q); c.beginPath(); c.moveTo(A[0], A[1]); c.lineTo(B[0], B[1]); c.stroke(); } }));
    P.forEach(p => { const A = pr(p); rect(c, A[0] - 1, A[1] - 1, 3, 3, C.lime); });
    vignette(c, W, H);
  },
  // Thesis: a crowd of people (the pool); their identity dots drift off, while questions (lime) leave as one stream.
  thesis(c, W, H, t) {
    const n = Math.max(8, Math.floor(W / 14)), base = H * .97;
    for (let i = 0; i < n; i++) {
      const x = (i + .5) * W / n, sc = .7 + hsh(i) * .5, y = base - hsh(i + 1) * 8;
      c.fillStyle = rgba(C.violet, .75); c.beginPath(); c.arc(x, y - 14 * sc, 3.2 * sc, 0, TAU); c.fill();
      c.beginPath(); c.ellipse(x, y, 5.5 * sc, 7 * sc, 0, Math.PI, 0); c.fill();
      for (let k = 0; k < 4; k++) {
        const ph = (t * .12 + hsh(i * 4 + k)) % 1, dx = Math.sin(i + k + ph * 3) * ph * 26;
        rect(c, (x + dx) | 0, (y - 18 * sc - ph * H * .45) | 0, 1, 1, rgba(k % 2 ? C.pink : C.violet, .7 * (1 - ph)));
      }
      const q = (t * .35 + hsh(i + 7)) % 1;
      if (q < .5) { const k = q / .5; rect(c, (x + (W * .5 - x) * k) | 0, (y - 20 - k * H * .35) | 0, 2, 2, rgba(C.lime, .9 * Math.sin(k * Math.PI))); }
    }
    glow(c, W * .5, H * .4, W * .08, C.lime, .25);
    for (let i = 0; i < 8; i++) { const k = (t * .4 + i / 8) % 1; rect(c, (W * .5 - 1) | 0, (H * .4 - k * H * .4) | 0, 3, 2, rgba(C.lime, 1 - k)); }
    const v = c.createRadialGradient(W / 2, H * .45, 0, W / 2, H * .45, W * .32); v.addColorStop(0, 'rgba(0,0,0,.55)'); v.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = v; c.fillRect(0, 0, W, H);
  },
  // About: a swarm of fireflies over rolling hills.
  about(c, W, H, t) {
    for (let L = 0; L < 3; L++) {
      for (let x = 0; x < W; x++) {
        const y = H * (.7 + L * .08) - (Math.sin(x * (.02 + L * .01) + L * 2 + t * .05) * .5 + .5) * H * (.18 - L * .04);
        rect(c, x, y | 0, 1, 1, rgba(C.teal, .5 + L * .15));
        for (let k = 3; k < 30; k += 4) rect(c, x, (y + k) | 0, 1, 1, rgba(C.teal, .25 - k / 140));
      }
    }
    for (let i = 0; i < 60; i++) {
      const x = W * hsh(i) + Math.sin(t * .6 + i) * 10, y = H * (.15 + hsh(i + 2) * .5) + Math.cos(t * .8 + i * 1.3) * 6;
      const a = .3 + .7 * Math.max(0, Math.sin(t * 2 + i));
      glow(c, x, y, 5, C.lime, .18 * a); rect(c, x | 0, y | 0, 1, 1, rgba(C.lime, a));
    }
    vignette(c, W, H);
  },
  // About cards: product glyphs
  chat(c, W, H, t) { for (let i = 0; i < 5; i++) { const on = ((t * 1.3) | 0) % 6 > i; if (on) rect(c, i % 2 ? W * .35 : W * .12, H * (.12 + i * .16), W * .5, H * .1, rgba(i % 2 ? C.violet : '#d8ccff', .7)); } },
  console(c, W, H, t) { for (let i = 0; i < 14; i++) { const h = H * (.15 + .6 * Math.abs(Math.sin(i * .7 + t))); rect(c, W * .08 + i * W * .062, H * .9 - h, W * .04, h, rgba(i === 13 ? C.lime : C.teal, .75)); } },
  docsGlyph(c, W, H, t) { c.font = `800 ${Math.round(H * .45)}px "IBM Plex Mono", monospace`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = rgba(C.blue, .9); c.fillText('{ }', W / 2, H / 2); const k = (t % 1.2) > .6; if (k) rect(c, W * .62, H * .38, 2, H * .24, C.lime); },
  code(c, W, H, t) { c.font = `700 ${Math.round(H * .3)}px "IBM Plex Mono", monospace`; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = rgba(C.pink, .85); c.fillText('>_', W * .15, H * .5); if ((t % 1) > .5) rect(c, W * .55, H * .35, W * .06, H * .3, C.pink); },
  browser(c, W, H, t) { c.strokeStyle = rgba(C.blue, .85); c.strokeRect(W * .1 + .5, H * .15 + .5, W * .8, H * .7); rect(c, W * .1, H * .15, W * .8, H * .12, rgba(C.blue, .5)); for (let i = 0; i < 3; i++) rect(c, W * (.14 + i * .05), H * .19, 2, 2, '#fff'); const k = (t * .3) % 1; rect(c, W * .15, H * (.35 + k * .4), W * .7 * (1 - k * .3), 1, rgba(C.lime, .8)); },
};

function hero(canvas, name, opts) { if (!canvas || !window.Glim?.mount) return; window.Glim.mount(canvas, SCENES[name], Object.assign({ cell: 4, glow: .3 }, opts)); }

// ---- tiny syntax highlighter for pre.code-block[data-lang]
const KW = { js: /\b(const|let|var|await|async|function|return|import|from|export|default|new|if|else|for|of|try|catch|throw|class|true|false|null)\b/, py: /\b(import|from|as|def|return|for|in|if|else|elif|print|with|True|False|None|async|await|class|try|except)\b/, bash: /\b(curl|export|npm|pip|npx|claude|mcp|add)\b/, json: /\b(true|false|null)\b/ };
const escH = s => s.replace(/[&<>]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[ch]);
function highlightText(src, lang) {
  const kw = KW[lang] || KW.js;
  const re = new RegExp([
    lang === 'py' || lang === 'bash' ? '(#[^\\n]*)' : '(\\/\\/[^\\n]*)',
    '("(?:[^"\\\\\\n]|\\\\.)*"|\'(?:[^\'\\\\\\n]|\\\\.)*\'|`(?:[^`\\\\]|\\\\.)*`)',
    '(\\b\\d+(?:\\.\\d+)?\\b)',
    '(' + kw.source + ')',
  ].join('|'), 'g');
  let out = '', last = 0, m;
  while ((m = re.exec(src))) {
    out += escH(src.slice(last, m.index));
    const cls = m[1] ? 'tok-c' : m[2] ? 'tok-s' : m[3] ? 'tok-n' : 'tok-k';
    out += `<span class="${cls}">${escH(m[0])}</span>`; last = re.lastIndex;
  }
  return out + escH(src.slice(last));
}
function highlight(root = document) {
  root.querySelectorAll('pre.code-block[data-lang]:not([data-hl])').forEach(pre => {
    pre.dataset.hl = 1; const src = pre.textContent.replace(/^\n/, '').replace(/\s+$/, '');
    pre.dataset.src = src; pre.innerHTML = highlightText(src, pre.dataset.lang);
  });
}
function copyButtons(root = document) {
  root.querySelectorAll('pre.code-block:not([data-cb])').forEach(pre => {
    pre.dataset.cb = 1;
    const b = document.createElement('button'); b.className = 'copy-btn'; b.type = 'button'; b.textContent = 'Copy';
    b.onclick = () => window.Glim.site.ui.copy(pre.dataset.src || pre.textContent.replace(/Copy$/, ''), b);
    pre.appendChild(b);
  });
}
// scroll-spy: calls onActive(el) with the last target whose top is above the line
function spy(targets, onActive, offset = 120) {
  let cur = null, tick = false;
  const run = () => {
    tick = false; let a = targets[0];
    for (const el of targets) { if (el.getBoundingClientRect().top - offset <= 0) a = el; else break; }
    if ((innerHeight + scrollY) >= document.documentElement.scrollHeight - 4) a = targets[targets.length - 1];
    if (a !== cur) { cur = a; onActive(a); }
  };
  addEventListener('scroll', () => { if (!tick) { tick = true; requestAnimationFrame(run); } }, { passive: true });
  addEventListener('resize', run); run();
  return run;
}
function progress(bar) {
  const f = () => { const h = document.documentElement.scrollHeight - innerHeight; bar.style.transform = `scaleX(${h > 0 ? Math.min(1, scrollY / h) : 0})`; };
  addEventListener('scroll', f, { passive: true }); f();
}
window.GlimPage = { hero, highlight, copyButtons, spy, progress, SCENES };
})();
