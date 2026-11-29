/* Helpers for the info pages (token, roadmap, changelog, status, stats, blog). window.Kit */
(() => {
const TAU = Math.PI * 2;
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
const C = { lime: '#ccff00', violet: '#a78bfa', pink: '#f472b6', teal: '#2ee6c8', orange: '#fb923c', blue: '#60a5fa' };
const rect = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
const glow = (c, x, y, r, col, a) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0)); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
const stars = (c, W, H, t, n = 80) => { for (let i = 0; i < n; i++) rect(c, (hash(i) * W) | 0, (hash(i + 50) * H) | 0, 1, 1, `rgba(220,220,240,${.15 + .45 * Math.max(0, Math.sin(t * (1 + hash(i + 9) * 2) + i))})`); };
const ridge = (c, W, H, t, col, base, amp, k) => { for (let x = 0; x < W; x++) { const y = (H * base - (Math.sin(x * .035 + k) * .5 + Math.sin(x * .011 + k * 2) * .5 + 1) * H * amp) | 0; rect(c, x, y, 1, 1, rgba(col, .7)); for (let j = 3; j < 30; j += 3) rect(c, x, y + j, 1, 1, rgba(col, .35 - j / 100)); } };
const vignette = (c, W, H) => { const v = c.createRadialGradient(W / 2, H * .55, 0, W / 2, H * .55, W * .45); v.addColorStop(0, 'rgba(0,0,0,.8)'); v.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = v; c.fillRect(0, 0, W, H); };

const HERO = {
  coin(c, W, H, t) {
    stars(c, W, H, t); ridge(c, W, H, t, C.violet, .95, .18, 1);
    const cx = W * .5, cy = H * .42, R = Math.min(W, H) * .22, sx = Math.abs(Math.cos(t * .8));
    glow(c, cx, cy, R * 2, C.blue, .18);
    c.save(); c.translate(cx, cy); c.scale(Math.max(.08, sx), 1);
    c.fillStyle = rgba(C.blue, .55); c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fill();
    c.strokeStyle = rgba('#cfe2ff', .9); c.lineWidth = 2; c.beginPath(); c.arc(0, 0, R * .82, 0, TAU); c.stroke();
    c.font = `800 ${Math.round(R)}px "IBM Plex Mono", monospace`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = rgba('#e8f1ff', .95); c.fillText('G', 0, 2);
    c.restore();
    for (let i = 0; i < 14; i++) { const k = (t * .2 + i / 14) % 1; rect(c, (W * (.1 + .8 * hash(i + 3))) | 0, (H * (1 - k)) | 0, 2, 2, rgba(i % 3 ? C.lime : C.blue, .8 * (1 - k))); }
    vignette(c, W, H);
  },
  pulse(c, W, H, t) {
    stars(c, W, H, t, 50);
    for (let r = 0; r < 4; r++) for (let x = 0; x < W; x++) { const y = H * (.3 + r * .16) + (x % 60 > 50 && x % 60 < 56 ? -Math.sin((x % 60 - 50) / 6 * Math.PI) * H * .08 : 0); const lit = ((x / W) - (t * .15 + r * .2)) % 1; rect(c, x, y | 0, 1, 1, rgba(r % 2 ? C.teal : C.lime, .15 + (lit < 0 ? lit + 1 : lit) * .6)); }
    vignette(c, W, H);
  },
  bars(c, W, H, t) {
    stars(c, W, H, t, 40);
    const n = 46; for (let i = 0; i < n; i++) { const h = H * (.12 + .45 * (Math.sin(i * .37 + t * .9) * .5 + .5) * (.5 + hash(i) * .6)); const x = W * .04 + i * (W * .92 / n); const g = c.createLinearGradient(0, H - h, 0, H); g.addColorStop(0, rgba(i % 7 === 3 ? C.lime : C.violet, .85)); g.addColorStop(1, rgba(C.violet, .05)); c.fillStyle = g; c.fillRect(x | 0, (H * .92 - h) | 0, Math.max(2, (W * .92 / n) - 2) | 0, h | 0); }
    vignette(c, W, H);
  },
  pages(c, W, H, t) {
    stars(c, W, H, t, 60);
    for (let i = 0; i < 9; i++) { const k = (t * .06 + i / 9) % 1, x = W * (.1 + k * .8), y = H * (.25 + Math.sin(i * 1.7) * .15), w = W * .08, h = H * .3;
      c.strokeStyle = rgba(i % 2 ? C.orange : C.violet, .7 * Math.sin(k * Math.PI)); c.strokeRect(x | 0, y | 0, w | 0, h | 0);
      for (let l = 0; l < 5; l++) rect(c, x + 3, y + 4 + l * 4, w * (.4 + hash(i * 5 + l) * .5), 1, rgba('#ededed', .4 * Math.sin(k * Math.PI))); }
    ridge(c, W, H, t, C.orange, 1, .12, 3); vignette(c, W, H);
  },
  blog(c, W, H, t) {
    stars(c, W, H, t, 90); ridge(c, W, H, t, C.teal, .98, .2, 5); ridge(c, W, H, t, C.violet, 1.05, .16, 2);
    const mx = W * .72, my = H * .25, R = H * .12; glow(c, mx, my, R * 2.4, C.pink, .2); c.fillStyle = rgba(C.pink, .6); c.beginPath(); c.arc(mx, my, R, 0, TAU); c.fill();
    vignette(c, W, H);
  },
  roadmap(c, W, H, t) { stars(c, W, H, t, 70); window.Glim.S.rocket(c, W, H, t); },
};

function mountHero(el, kind) {
  const bg = document.createElement('div'); bg.className = 'bg';
  const cv = document.createElement('canvas'); cv.className = 'scene'; bg.appendChild(cv); el.prepend(bg);
  window.Glim.mount(cv, HERO[kind] || HERO.pages, { cell: 4, glow: .32 });
}

function countUp(el, to, { dur = 1400, dec = 0, prefix = '', suffix = '' } = {}) {
  const t0 = performance.now();
  const step = now => { const k = Math.min(1, (now - t0) / dur), v = to * (1 - Math.pow(1 - k, 3)); el.textContent = prefix + v.toLocaleString(undefined, { minimumFractionDigits: dec, maximumFractionDigits: dec }) + suffix; if (k < 1) requestAnimationFrame(step); };
  const io = new IntersectionObserver(es => { if (es[0].isIntersecting) { io.disconnect(); requestAnimationFrame(step); } }); io.observe(el);
}
function sweepLeft() { const d = new Date(); return 3600 - (d.getMinutes() * 60 + d.getSeconds()); }
const mmss = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
function setupCanvas(cv) { const dpr = Math.min(2, devicePixelRatio || 1), r = cv.getBoundingClientRect(); cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); return { c, w: r.width, h: r.height }; }
function copyBlock(root = document) { root.querySelectorAll('pre.code-block').forEach(p => { if (p.querySelector('.copy-btn')) return; const b = document.createElement('button'); b.className = 'copy-btn'; b.textContent = 'Copy'; b.onclick = () => window.Glim.site.ui.copy(p.innerText.replace(/Copy$/, '').trim(), b); p.appendChild(b); }); }

window.Kit = { HERO, mountHero, countUp, sweepLeft, mmss, rng, setupCanvas, copyBlock, C, rgba, hash };
})();
