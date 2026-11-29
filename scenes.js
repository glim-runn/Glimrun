/* Glim — dot-matrix canvas engine + scenes.
   Every scene draws normal canvas shapes into a low-resolution buffer (1 px = 1 "cell"),
   which is then upscaled and masked by a dot pattern, plus a soft bloom. Voxel sprites
   are drawn crisp on top in an overlay pass. */
(() => {
const DPR = Math.min(2, window.devicePixelRatio || 1);
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

// ---------- noise ----------
function hash(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
function noise1(x) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(hash(i), hash(i + 1), u); }
function fbm1(x) { return noise1(x) * .55 + noise1(x * 2.1 + 9) * .28 + noise1(x * 4.3 + 3) * .17; }
function hash2(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
function noise2(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  return lerp(lerp(hash2(ix, iy), hash2(ix + 1, iy), ux), lerp(hash2(ix, iy + 1), hash2(ix + 1, iy + 1), ux), uy);
}
function rand(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
const shade = (hex, f) => { const n = parseInt(hex.slice(1), 16); const c = v => clamp(Math.round(v * f), 0, 255); return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`; };

const C = { lime: '#ccff00', violet: '#a78bfa', pink: '#f472b6', teal: '#2ee6c8', orange: '#fb923c', blue: '#60a5fa', white: '#ededed', grey: '#85858c' };

// ---------- engine ----------
class DotScene {
  constructor(canvas, draw, o = {}) {
    this.c = canvas; this.draw = draw; this.o = Object.assign({ cell: 4, dot: .62, glow: .3, bloom: 6 }, o);
    this.ctx = canvas.getContext('2d');
    this.low = document.createElement('canvas'); this.lctx = this.low.getContext('2d');
    this.dots = document.createElement('canvas'); this.dctx = this.dots.getContext('2d');
    this.blur = document.createElement('canvas'); this.bctx = this.blur.getContext('2d');
    this.state = {}; this.visible = false; this.drawn = false;
    this.resize();
  }
  resize() {
    const r = this.c.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    if (w === this.w && h === this.h) return;
    this.w = w; this.h = h;
    const cell = this.o.cell, cd = Math.max(1, Math.round(cell * DPR));
    this.cd = cd;
    this.c.width = Math.round(w * DPR); this.c.height = Math.round(h * DPR);
    this.lw = Math.ceil(w / cell); this.lh = Math.ceil(h / cell);
    this.low.width = this.lw; this.low.height = this.lh;
    this.dots.width = this.lw * cd; this.dots.height = this.lh * cd;
    const b = this.o.bloom;
    this.blur.width = Math.max(1, Math.ceil(this.lw / b)); this.blur.height = Math.max(1, Math.ceil(this.lh / b));
    const p = document.createElement('canvas'); p.width = p.height = cd;
    const pc = p.getContext('2d'); pc.fillStyle = '#fff';
    const ds = Math.max(1, Math.round(cd * this.o.dot)); pc.fillRect(0, 0, ds, ds);
    this.pattern = this.dctx.createPattern(p, 'repeat');
    this.state = {}; this.drawn = false;
  }
  frame(t) {
    const { lctx, dctx, ctx, lw, lh } = this;
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.clearRect(0, 0, lw, lh);
    lctx.globalAlpha = 1; lctx.globalCompositeOperation = 'source-over';
    this.draw(lctx, lw, lh, t, this.state, this);
    // dots
    dctx.globalCompositeOperation = 'source-over';
    dctx.clearRect(0, 0, this.dots.width, this.dots.height);
    dctx.imageSmoothingEnabled = false;
    dctx.drawImage(this.low, 0, 0, this.dots.width, this.dots.height);
    dctx.globalCompositeOperation = 'destination-in';
    dctx.fillStyle = this.pattern; dctx.fillRect(0, 0, this.dots.width, this.dots.height);
    // compose
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.c.width, this.c.height);
    if (this.o.glow > 0) {
      this.bctx.clearRect(0, 0, this.blur.width, this.blur.height);
      this.bctx.imageSmoothingEnabled = true;
      this.bctx.drawImage(this.low, 0, 0, this.blur.width, this.blur.height);
      ctx.imageSmoothingEnabled = true; ctx.globalAlpha = this.o.glow;
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(this.blur, 0, 0, this.dots.width, this.dots.height);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    }
    ctx.drawImage(this.dots, 0, 0);
    if (this.o.overlay) { ctx.setTransform(DPR, 0, 0, DPR, 0, 0); this.o.overlay(ctx, this.w, this.h, t, this.state, this); }
    this.drawn = true;
  }
}

// ---------- scheduler ----------
const scenes = [];
const io = new IntersectionObserver(es => es.forEach(e => { const s = e.target.__scene; if (s) s.visible = e.isIntersecting; }), { rootMargin: '120px' });
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
function mount(canvas, draw, o) {
  const s = new DotScene(canvas, draw, o); canvas.__scene = s; scenes.push(s); io.observe(canvas);
  return s;
}
let t0 = performance.now();
function loop(now) {
  const t = (now - t0) / 1000;
  for (const s of scenes) {
    if (!s.visible) continue;
    if ((s.o.static || reduce) && s.drawn) continue;
    s.frame(s.o.static ? 0 : t);
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => scenes.forEach(s => s.resize()), 120); });

// mouse (normalized -1..1) for parallax
const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
addEventListener('pointermove', e => { mouse.tx = e.clientX / innerWidth * 2 - 1; mouse.ty = e.clientY / innerHeight * 2 - 1; });
function tickMouse() { mouse.x += (mouse.tx - mouse.x) * .04; mouse.y += (mouse.ty - mouse.y) * .04; }

// ---------- voxel sprites ----------
// Mascot: a firefly. w = light wing, d = wing shadow, b = body, e = eye, g = glowing tail, a = antenna
const mirror = half => half.map(r => r + [...r.slice(0, -1)].reverse().join(''));
const GLIM = mirror([
  '....a.........',
  '.....a........',
  '......a.......',
  '.......a..bbbb',
  'wwww....abbbbb',
  'wwwwww...beeeb',
  'wwwwwwww.beeeb',
  '.wwwwwwwwdbbbb',
  '..wwwwwwwwdbbb',
  '...wwwwwwwdbbb',
  '....wwwwwwwdbb',
  '.....dwwwwwdbb',
  '......ddwwwdgg',
  '........ddwdgg',
  '...........ggg',
  '............gg',
  '.............g',
]);
const MINI = mirror(['.a...', 'w.abb', 'wwbeb', '.wwbb', '..wbg', '....g']);
const PAL = { w: '#e6e6ea', d: '#8c8c95', b: '#5d5d66', e: '#ffa08a', g: '#ffa08a', a: '#cfcfd6' };

function voxels(ctx, rows, cx, cy, s, flap, opts = {}) {
  const pal = opts.pal || PAL, n = rows[0].length, mid = (n - 1) / 2, depth = s * .32;
  const cells = [];
  for (let y = 0; y < rows.length; y++) for (let x = 0; x < n; x++) {
    const ch = rows[y][x]; if (ch === '.') continue;
    let dx = x - mid;
    if (ch === 'w' || ch === 'd') dx *= flap;                     // wings fold
    let lift = (ch === 'w' || ch === 'd') ? Math.abs(x - mid) * (1 - flap) * .35 : 0;
    cells.push([cx + dx * s - s / 2, cy + (y - rows.length / 2) * s - lift * s, ch]);
  }
  // extrusion (back faces)
  for (const [px, py, ch] of cells) { ctx.fillStyle = shade(pal[ch], .32); ctx.fillRect(px + depth, py + depth, s - 1, s - 1); }
  for (const [px, py, ch] of cells) {
    const col = pal[ch];
    if (ch === 'g' || ch === 'e') { ctx.shadowColor = col; ctx.shadowBlur = opts.glow || 14; } else ctx.shadowBlur = 0;
    ctx.fillStyle = col; ctx.fillRect(px, py, s - 1, s - 1);
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(px, py, s - 1, Math.max(1, s * .14));
    ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fillRect(px + s - 1 - Math.max(1, s * .16), py, Math.max(1, s * .16), s - 1);
  }
}

// ---------- low-res drawing helpers ----------
function rect(c, x, y, w, h, col) { c.fillStyle = col; c.fillRect(x, y, w, h); }
function box(c, x, y, w, h, d, col, a = 1) { // oblique 3D box, front face at (x,y)
  c.fillStyle = rgba(col, .55 * a); c.beginPath(); c.moveTo(x, y); c.lineTo(x + d, y - d); c.lineTo(x + w + d, y - d); c.lineTo(x + w, y); c.fill();
  c.fillStyle = rgba(col, .3 * a); c.beginPath(); c.moveTo(x + w, y); c.lineTo(x + w + d, y - d); c.lineTo(x + w + d, y + h - d); c.lineTo(x + w, y + h); c.fill();
  c.fillStyle = rgba(col, .8 * a); c.fillRect(x, y, w, h);
}
function grid(c, W, H, hy, col, t, o = {}) { // perspective floor
  const vx = o.vx ?? W / 2, n = o.rows || 12, a = o.a ?? .35;
  c.strokeStyle = rgba(col, a); c.lineWidth = 1;
  const sp = (t * (o.speed ?? .15)) % 1;
  for (let i = 0; i < n; i++) { const k = (i + sp) / n, y = hy + (H - hy) * k * k; c.globalAlpha = k; c.beginPath(); c.moveTo(0, y | 0); c.lineTo(W, y | 0); c.stroke(); }
  c.globalAlpha = 1;
  const m = o.cols || 16;
  for (let i = -m; i <= m; i++) { c.beginPath(); c.moveTo(vx + i * 2, hy); c.lineTo(vx + i * W / m * 1.6, H); c.stroke(); }
}
function ring(c, x, y, r, w, col, a = 1) { c.strokeStyle = rgba(col, a); c.lineWidth = w; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); }
function glowAt(c, x, y, r, col, a) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0)); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
function text(c, s, x, y, size, col, o = {}) { c.font = `${o.w || 600} ${size}px ${o.f || '"IBM Plex Mono", monospace'}`; c.textAlign = o.al || 'center'; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(s, x, y); }

// ================= HERO =================
function heroDraw(c, W, H, t, s) {
  tickMouse();
  if (!s.init) {
    const r = rand(7); s.init = 1;
    s.stars = Array.from({ length: Math.round(W * H / 260) }, () => [r() * W, r() * H * .75, r(), r() * TAU]);
    s.spark = Array.from({ length: 22 }, () => [r() * W, r() * H * .5 + 4, r() * TAU, .6 + r() * 1.2]);
    s.dash = Array.from({ length: 6 }, (_, i) => [r() * H * .3 + 10, r() * .6 + .2, r() * W * .4]);
    // mountain ridges (3 layers)
    s.layers = [0, 1, 2].map(L => {
      const arr = new Float32Array(W + 40);
      for (let x = 0; x < W + 40; x++) {
        const u = x / W, edge = Math.pow(Math.abs(u - .5) * 2, 1.6);
        const base = H * (.62 - L * .03) - edge * H * (.2 - L * .03);
        arr[x] = base - fbm1(x * (.018 + L * .01) + L * 40) * H * (.22 - L * .05) - fbm1(x * .09 + L * 7) * H * .03;
      }
      return arr;
    });
    // moon (pre-rendered, cell space)
    const R = Math.round(Math.min(W, H) * .1), m = document.createElement('canvas');
    m.width = m.height = R * 2 + 2; const mc = m.getContext('2d');
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
      const d = Math.hypot(x, y) / R; if (d > 1) continue;
      const cr = noise2(x * .13 + 3, y * .13) * .7 + noise2(x * .45, y * .45 + 9) * .3; const crater = noise2(x * .22 + 40, y * .22 + 7) > .68 ? .45 : 1;
      const light = (1 - d * d * .5) * (.45 + cr * .7) * crater * (x < 0 ? 1 : 1 - x / R * .3);
      const L2 = clamp(light, 0, 1); mc.fillStyle = `rgba(${110 + 100 * L2 | 0},${85 + 95 * L2 | 0},${190 + 65 * L2 | 0},${.45 + .55 * L2})`;
      mc.fillRect(x + R + 1, y + R + 1, 1, 1);
    }
    s.moon = m; s.R = R;
  }
  const px = mouse.x, py = mouse.y;
  // stars
  for (const [x, y, k, ph] of s.stars) { const a = .15 + .5 * Math.max(0, Math.sin(t * (1 + k * 2) + ph)) * k; rect(c, (x + px * 2) | 0, y | 0, 1, 1, `rgba(220,220,235,${a})`); }
  // drifting dashed lines
  for (const [y, sp, len] of s.dash) {
    const off = (t * 6 * sp) % 2;
    for (let x = -2 + off; x < len; x += 2) rect(c, x | 0, y | 0, 1, 1, `rgba(200,200,210,${.35 * (1 - x / len)})`);
  }
  // moon
  const mx = W * .68 + px * 4, my = H * .17 + py * 2;
  glowAt(c, mx, my, s.R * 1.7, C.violet, .14);
  c.drawImage(s.moon, (mx - s.R) | 0, (my - s.R) | 0);
  // sparkles
  for (const [x, y, ph, sp] of s.spark) {
    const a = Math.max(0, Math.sin(t * sp + ph)); if (a < .05) continue;
    const X = (x + px * 3) | 0, Y = y | 0;
    rect(c, X, Y, 1, 1, rgba('#ff9bd0', a)); c.fillStyle = rgba(C.pink, a * .7);
    c.fillRect(X - 1, Y, 1, 1); c.fillRect(X + 1, Y, 1, 1); c.fillRect(X, Y - 1, 1, 1); c.fillRect(X, Y + 1, 1, 1);
    if (a > .7) { c.fillStyle = rgba(C.pink, (a - .7) * 1.5); c.fillRect(X - 2, Y, 1, 1); c.fillRect(X + 2, Y, 1, 1); }
  }
  // mountains, back to front: dim fill + topographic contour lines + bright ridge
  const cols = ['#5b46a8', '#7a63d0', '#9b86f0'];
  s.layers.forEach((arr, L) => {
    const sh = (px * (4 + L * 6) + 20) | 0, ra = .45 + L * .25;
    for (let x = 0; x < W; x++) {
      const y = arr[x + sh] | 0, slope = arr[x + sh + 1] - arr[Math.max(0, x + sh - 1)];
      const lit = clamp(.55 - slope * .5, .2, 1);
      c.fillStyle = rgba(cols[L], .13 * lit); c.fillRect(x, y, 1, H - y);
      rect(c, x, y, 1, 1, rgba('#d4c9ff', ra));
      for (let k = 3; k < 46; k += 3) { const a = (.42 - k / 120) * lit; if (a > .02) rect(c, x, y + k + ((L + x * .02) % 1 > .5 ? 1 : 0), 1, 1, rgba(cols[L], a)); }
      if (slope < -.6) rect(c, x, y + 1, 1, 1, rgba('#d4c9ff', ra * .6));
    }
  });
  // occasional rising dots in the valley
  for (let i = 0; i < 18; i++) { const ph = (t * .05 + i * .137) % 1; rect(c, (W * (.2 + .6 * hash(i))) | 0, (H * (.9 - ph * .4)) | 0, 1, 1, rgba(C.violet, .5 * (1 - ph))); }
  // warm glow bottom-left
  glowAt(c, W * .1, H * .7, W * .07, C.orange, .25);
  // darken behind title
  const v = c.createRadialGradient(W / 2, H * .62, 0, W / 2, H * .62, W * .42);
  v.addColorStop(0, 'rgba(0,0,0,.75)'); v.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = v; c.fillRect(0, 0, W, H);
  const b = c.createLinearGradient(0, H * .78, 0, H); b.addColorStop(0, 'rgba(0,0,0,0)'); b.addColorStop(1, '#000');
  c.fillStyle = b; c.fillRect(0, 0, W, H);
}
function heroOverlay(ctx, w, h, t, s) {
  const S = clamp(w / 120, 6, 11);
  // small flyers
  if (!s.fly) { const r = rand(3); s.fly = Array.from({ length: 7 }, (_, i) => ({ x: r(), y: .08 + r() * .3, sp: .015 + r() * .02, ph: r() * TAU, sz: .32 + r() * .14, dir: i % 2 ? 1 : -1 })); }
  for (const f of s.fly) {
    const u = ((f.x + t * f.sp * f.dir) % 1 + 1) % 1;
    const x = (u * 1.2 - .1) * w + mouse.x * 10, y = f.y * h + Math.sin(t * 1.3 + f.ph) * 14;
    const flap = .55 + .45 * Math.abs(Math.cos(t * 7 + f.ph));
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(t + f.ph) * .25);
    voxels(ctx, MINI, 0, 0, S * f.sz * 1.5, flap, { glow: 6, pal: Object.assign({}, PAL, { g: '#b9b9c2', e: '#ffa08a' }) }); ctx.restore();
  }
  // mascot
  const flap = .72 + .28 * Math.cos(t * 2.4);
  const mx = w / 2 + mouse.x * -8, my = h * .25 + Math.sin(t * 1.2) * 8 + mouse.y * -5;
  ctx.save(); ctx.translate(mx, my); ctx.rotate(Math.sin(t * .8) * .04);
  // tail light halo
  const pulse = .5 + .5 * Math.sin(t * 2.2);
  const g = ctx.createRadialGradient(0, S * 6, 0, 0, S * 6, S * 14);
  g.addColorStop(0, `rgba(255,160,138,${.08 + .08 * pulse})`); g.addColorStop(1, 'rgba(255,160,138,0)');
  ctx.fillStyle = g; ctx.fillRect(-S * 14, -S * 8, S * 28, S * 28);
  voxels(ctx, GLIM, 0, 0, S, flap, { glow: 6 + 10 * pulse });
  ctx.restore();
}

// ================= TILE ICONS (hero floating tiles) =================
const ICONS = {
  burst(c, W, H, t) { const cx = W / 2, cy = H / 2; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + t * .3, r1 = 3, r2 = 8 + 4 * Math.abs(Math.sin(t * 2 + i)); c.strokeStyle = rgba(C.orange, .9); c.beginPath(); c.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); c.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2); c.stroke(); } },
  knot(c, W, H, t) { const cx = W / 2, cy = H / 2; for (let i = 0; i < 3; i++) { c.strokeStyle = rgba(C.violet, .9); c.lineWidth = 1.4; c.beginPath(); c.ellipse(cx, cy, 10, 5, i / 3 * Math.PI + t * .6, 0, TAU); c.stroke(); } },
  star(c, W, H, t) { const cx = W / 2, cy = H / 2, k = 1 + .12 * Math.sin(t * 2); c.fillStyle = rgba(C.violet, .95); c.beginPath(); for (let i = 0; i < 8; i++) { const r = (i % 2 ? 3 : 11) * k, a = i / 8 * TAU - Math.PI / 2; c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } c.fill(); },
  bars(c, W, H, t) { for (let i = 0; i < 4; i++) { const h = 6 + i * 3 + 2 * Math.sin(t * 3 + i); rect(c, 6 + i * 6, H - 5 - h, 3, h, rgba(C.teal, .95)); } },
  tri(c, W, H, t) { const cx = W / 2, cy = H / 2 + 1; c.strokeStyle = rgba(C.pink, .95); c.lineWidth = 2; c.beginPath(); c.moveTo(cx, cy - 10); c.lineTo(cx + 11, cy + 8); c.lineTo(cx - 11, cy + 8); c.closePath(); c.stroke(); rect(c, cx - 3, cy + 1, 6, 3, rgba(C.pink, .9 * (.5 + .5 * Math.sin(t * 3)))); },
  wave(c, W, H, t) { for (let i = 0; i < 9; i++) { const h = 4 + 10 * Math.abs(Math.sin(t * 2.5 + i * .8)); rect(c, 4 + i * 3, H / 2 - h / 2, 2, h, rgba(C.orange, .95)); } },
};

// ================= SECTION SCENES =================
const S = {};
S.footer = (c, W, H, t) => { glowAt(c, W * .62, H * .45, 30, C.orange, .25); glowAt(c, W * .35, H * .15, 20, C.violet, .25); glowAt(c, W * .45, H * .75, 18, C.pink, .2); for (let i = 0; i < 40; i++) rect(c, (hash(i) * W) | 0, (hash(i + 99) * H) | 0, 1, 1, `rgba(200,200,220,${.12 + .2 * Math.max(0, Math.sin(t + i))})`); };

S.catLead = (c, W, H, t) => {
  grid(c, W, H, H * .55, C.teal, t, { a: .28, rows: 10 });
  // desk slab
  box(c, W * .12, H * .42, W * .7, H * .05, 14, '#bdbdc4', .9);
  rect(c, W * .14, H * .47, 2, H * .12, 'rgba(180,180,190,.5)'); rect(c, W * .78, H * .47, 2, H * .12, 'rgba(180,180,190,.5)');
  // sign
  box(c, W * .2, H * .12, W * .55, H * .22, 8, '#d9d9e0', .95);
  text(c, 'glim', W * .475, H * .23, Math.round(H * .13), 'rgba(10,10,14,.95)', { w: 700 });
  const sx = W * .2 + ((t * 18) % (W * .55)); rect(c, sx | 0, H * .12, 1, H * .22, 'rgba(204,255,0,.55)');
  // floating cards
  for (let i = 0; i < 6; i++) { const x = W * .12 + i * W * .12, y = H * .66 + Math.sin(t * 1.4 + i) * 2 + (i % 2) * 6; box(c, x, y, W * .08, W * .08, 5, C.teal, .7); rect(c, x + W * .025, y + W * .025, W * .03, W * .03, rgba('#062', .9)); }
};
S.catChat = (c, W, H, t) => { for (let j = 0; j < 7; j++) for (let i = 0; i < 12; i++) { const k = Math.sin(t * 2 - i * .4 - j * .5) * .5 + .5; const x = 6 + i * 6 + j * 2, y = 10 + j * 5 - k * 2; box(c, x, y, 4, 3, 2, C.violet, .4 + k * .6); } grid(c, W, H, H * .85, C.violet, t, { a: .2, rows: 4 }); };
S.catImage = (c, W, H, t) => {
  const g = c.createLinearGradient(0, 0, 0, H * .65); g.addColorStop(0, '#2a1250'); g.addColorStop(1, '#e0609a'); c.fillStyle = g; c.fillRect(0, 0, W, H * .65);
  const sx = W * .5, sy = H * .52; c.fillStyle = '#ffb066'; c.beginPath(); c.arc(sx, sy, H * .22, Math.PI, 0); c.fill();
  for (let k = 0; k < 6; k++) rect(c, 0, (sy - k * 3 - ((t * 3) % 3)) | 0, W, 1, 'rgba(42,18,80,.85)');
  c.fillStyle = '#1a0b33'; c.beginPath(); c.moveTo(0, H * .62); for (let x = 0; x <= W; x += 2) c.lineTo(x, H * .62 - fbm1(x * .08) * H * .2); c.lineTo(W, H); c.lineTo(0, H); c.fill();
  for (let y = H * .68; y < H; y += 2) rect(c, sx - H * .25 + Math.sin(t * 2 + y) * 2, y | 0, H * .5 * (1 - (y - H * .68) / (H * .4)), 1, rgba(C.orange, .55));
};
S.catVideo = (c, W, H, t) => {
  for (let i = 0; i < 5; i++) { const x = 4 + i * (W - 8) / 5; c.strokeStyle = rgba(C.teal, .7); c.strokeRect(x + .5, H * .2 + .5, (W - 8) / 5 - 2, H * .5); for (let k = 0; k < 6; k++) rect(c, x + 2, H * .25 + k * 3, ((W - 8) / 5 - 6) * (.3 + hash(i * 9 + k) * .7), 1, rgba(C.teal, .45)); }
  for (let x = 0; x < W; x += 3) { rect(c, x, H * .14, 2, 2, rgba(C.teal, .5)); rect(c, x, H * .74, 2, 2, rgba(C.teal, .5)); }
  const p = ((t * .12) % 1) * W; rect(c, p | 0, H * .08, 1, H * .78, rgba(C.lime, .9)); rect(c, (p - 1) | 0, H * .08, 3, 2, C.lime);
};
S.catMusic = (c, W, H, t) => { c.strokeStyle = rgba(C.orange, .95); c.lineWidth = 2.4; c.beginPath(); for (let x = 0; x <= W; x++) { const y = H * .45 + Math.sin(x * .12 + t * 2) * H * .18 + Math.sin(x * .05 - t) * H * .08; x ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); c.lineWidth = 1; c.strokeStyle = rgba(C.orange, .3); c.beginPath(); for (let x = 0; x <= W; x++) { const y = H * .6 + Math.sin(x * .1 + t * 1.6 + 1) * H * .12; x ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); const mx = W * .45; rect(c, mx - 1, H * .45 + Math.sin(mx * .12 + t * 2) * H * .18 + Math.sin(mx * .05 - t) * H * .08 - 1, 3, 3, C.lime); };

S.credit = (c, W, H, t) => {
  const cx = W / 2, cy = H * .36;
  for (let i = 0; i < 6; i++) { const r = H * (.15 + i * .045); c.setLineDash([3, 2]); c.lineDashOffset = (i % 2 ? 1 : -1) * t * 8; ring(c, cx, cy, r, i === 3 ? 3 : 1.5, C.blue, .75 - i * .08); }
  c.setLineDash([]);
  rect(c, cx - H * .11, cy - H * .07, H * .22, H * .14, 'rgba(20,10,40,.95)');
  // mascot face
  const face = ['..x....x..', 'x.xxxxxx.x', 'xxx.xx.xxx', '.xxxxxxxx.', '..xx..xx..'];
  face.forEach((r, y) => [...r].forEach((ch, x) => { if (ch === 'x') rect(c, (cx - 10 + x * 2) | 0, (cy - 5 + y * 2) | 0, 2, 2, rgba(C.pink, .7 + .3 * Math.sin(t * 3))); }));
  // rails
  c.strokeStyle = rgba('#cfcfd6', .5); c.beginPath(); c.ellipse(cx, H * .62, W * .42, H * .06, 0, 0, Math.PI); c.stroke();
  for (let i = 0; i < 9; i++) { const a = i / 8 * Math.PI; rect(c, cx + Math.cos(a) * W * .42 - 1, H * .62 + Math.sin(a) * H * .06 - 1, 2, 2, 'rgba(200,200,210,.7)'); }
  rect(c, cx - .5, H * .02, 1, cy - H * .2, 'rgba(200,200,210,.4)');
  // credit drops into boxes
  const k = (t * .6) % 1; rect(c, cx - 1, cy + H * .1 + k * H * .3, 3, 3, rgba(C.lime, 1 - k));
  for (let i = 0; i < 4; i++) { const x = W * .12 + i * W * .2; box(c, x, H * .8, W * .15, H * .14, 7, C.teal, .55); c.strokeStyle = rgba('#e8fff9', .8); c.strokeRect(x + W * .045 + .5, H * .84 + .5, W * .06, H * .05); }
  for (let i = 0; i < 2; i++) { rect(c, W * (.22 + i * .2), H * .7, 4, 4, rgba(C.lime, .8)); }
};

S.key = (c, W, H, t) => {
  box(c, W * .12, H * .14, W * .76, H * .13, 8, '#d0d0d6', .9);
  text(c, 'glim_7f3a9c41e2b8d0…72fs', W * .5, H * .205, Math.max(6, Math.round(H * .065)), 'rgba(20,20,24,.95)', { w: 500 });
  rect(c, W * .5 - .5, 0, 1, H * .14, 'rgba(200,200,210,.5)');
  const cols = [C.teal, C.teal, C.teal, C.lime, C.teal, C.teal, C.teal, C.teal];
  for (let i = 0; i < 8; i++) { const x = W * .14 + i * W * .095, sw = Math.sin(t * 1.6 + i * .7) * 2; rect(c, x + 4, H * .27, 1, H * .12 + i % 3 * 3, 'rgba(200,200,210,.45)'); box(c, x + sw, H * .4 + i % 3 * 3, W * .065, W * .06, 3, cols[i], .65); }
  box(c, W * .35, H * .78, W * .3, H * .1, 6, C.pink, .5);
};
S.identity = (c, W, H, t) => {
  c.save(); c.translate(W * .5, H * .55); c.transform(1, -.3, .9, .35, 0, 0);
  rect(c, -W * .3, -H * .4, W * .6, H * .6, rgba(C.violet, .55)); c.strokeStyle = rgba('#d8ccff', .8); c.strokeRect(-W * .3, -H * .4, W * .6, H * .6);
  for (let i = 0; i < 4; i++) rect(c, -W * .25 + i * W * .12, -H * .3, W * .08, H * .06, rgba('#2a1650', .9));
  c.restore();
  const k = (t * .4) % 1; box(c, W * .6, H * (.1 + k * .3), W * .14, H * .1, 4, '#d0d0d6', 1 - k);
  rect(c, W * .5, H * .15, 1, H * .3, rgba(C.pink, .4 + .4 * Math.sin(t * 4)));
};
S.vault = (c, W, H, t) => {
  const cx = W * .5, cy = H * .5, R = H * .36;
  c.fillStyle = rgba(C.teal, .25); c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.fill();
  ring(c, cx, cy, R, 3, C.teal, .9); ring(c, cx, cy, R * .78, 1, C.teal, .6);
  for (let i = 0; i < 24; i++) { const a = i / 24 * TAU + t * .25; rect(c, cx + Math.cos(a) * R * .9, cy + Math.sin(a) * R * .9, 2, 2, rgba('#c8fff4', .8)); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU - t * .5; c.strokeStyle = rgba('#d0d0d8', .85); c.lineWidth = 2; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * R * .55, cy + Math.sin(a) * R * .55); c.stroke(); }
  ring(c, cx, cy, R * .2, 3, '#d0d0d8', .9);
  rect(c, 0, cy - 2, cx - R, 4, 'rgba(200,200,210,.35)'); rect(c, cx + R, cy - 2, W, 4, 'rgba(200,200,210,.35)');
};
S.laptop = (c, W, H, t) => {
  c.strokeStyle = rgba(C.pink, .9); c.lineWidth = 1.5; c.strokeRect(W * .25, H * .12, W * .45, H * .5);
  for (let i = 0; i < 5; i++) { const on = ((t * 1.2) | 0) % 6 > i; if (on) rect(c, W * (i % 2 ? .42 : .29), H * (.18 + i * .08), W * .24, H * .04, rgba(i % 2 ? C.pink : '#f9d0e6', .55)); }
  c.fillStyle = rgba(C.pink, .45); c.beginPath(); c.moveTo(W * .25, H * .62); c.lineTo(W * .7, H * .62); c.lineTo(W * .8, H * .74); c.lineTo(W * .15, H * .74); c.fill();
  box(c, W * .74, H * .52, W * .1, H * .1, 5, C.violet, .8);
};
S.sdk = (c, W, H, t) => {
  text(c, '</>', W * .25, H * .35, Math.round(H * .34), rgba(C.violet, .9), { w: 800 });
  text(c, 'BASE_URL', W * .55, H * .22, Math.round(H * .08), 'rgba(230,230,240,.9)', { w: 500 });
  c.strokeStyle = rgba(C.violet, .8); c.lineWidth = 2; c.beginPath(); c.moveTo(W * .42, H * .4); c.bezierCurveTo(W * .6, H * .4, W * .6, H * .5, W * .78, H * .52); c.stroke();
  const k = (t * .5) % 1; rect(c, lerp(W * .42, W * .78, k), lerp(H * .4, H * .52, k) - 1, 3, 3, C.lime);
  box(c, W * .78, H * .46, W * .1, H * .12, 5, C.teal, .8);
  text(c, 'DEFAULT', W * .85, H * .08, Math.round(H * .06), 'rgba(200,200,210,.5)', { w: 500 });
  text(c, 'GLIMPOINT', W * .84, H * .32, Math.round(H * .06), 'rgba(200,200,210,.6)', { w: 500 });
  ['CLAUDE', 'GPT', 'GEMINI', 'GROK'].forEach((s, i) => text(c, s, W * (.18 + i * .2), H * .8, Math.round(H * .06), rgba(C.teal, .45), { w: 500 }));
};
S.held = (c, W, H, t) => {
  grid(c, W, H, H * .75, '#888888', t, { a: .15, rows: 4 });
  box(c, W * .12, H * .38, W * .6, H * .2, 12, C.violet, .8);
  box(c, W * .02, H * .35, W * .1, H * .26, 10, '#d8d8de', .9);
  box(c, W * .72, H * .3, W * .1, H * .32, 10, '#d8d8de', .9);
  for (let i = 0; i < 3; i++) box(c, W * (.84 + i * .03), H * (.36 + i * .02), W * .03, H * .2, 6, '#b0b0b8', .7);
  const k = (t * .25) % 1; rect(c, W * .12 + k * W * .58, H * .36, 4, H * .24, rgba(C.lime, .9));
  text(c, 'HOLD', W * .78, H * .47, 5, 'rgba(30,30,36,.9)', { w: 600 });
};
S.usdc = (c, W, H, t) => {
  box(c, W * .02, H * .36, W * .96, H * .3, 14, C.blue, .7);
  for (let i = 0; i < 4; i++) { const x = W * (.22 + i * .17), a = t * 2 + i; ring(c, x, H * .51, H * .09, 2, '#cfe2ff', .8); rect(c, x + Math.cos(a) * H * .06 - 1, H * .51 + Math.sin(a) * H * .06 - 1, 2, 2, '#fff'); if (i % 2) rect(c, x - 3, H * .48, 6, 6, rgba(C.lime, .9)); }
  box(c, W * .82, H * .14, W * .14, H * .5, 8, '#d0d0d8', .9);
  for (let i = 0; i < 5; i++) rect(c, W * .84, H * (.2 + i * .07), W * .1, 2, 'rgba(30,30,40,.8)');
};

S.how = (c, W, H, t) => {
  const cx = W * .5, cy = H * .62, R = H * .55;
  glowAt(c, cx, cy, R * 1.2, C.blue, .15);
  c.fillStyle = rgba('#1f3d78', .9); c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.fill();
  ring(c, cx, cy, R, 3, C.blue, .9); ring(c, cx, cy, R * .93, 1, C.blue, .6);
  for (let i = 0; i < 14; i++) { c.strokeStyle = rgba('#9cc4ff', .55); c.lineWidth = 2; c.beginPath(); for (let k = 0; k <= 40; k++) { const u = k / 40, a = i / 14 * TAU + t * .35 + u * 2.4, r = R * .85 * u; k ? c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r) : c.moveTo(cx, cy); } c.stroke(); }
  ring(c, cx, cy, R * .12, 2, '#cfe2ff', .9);
  // laptop left
  c.strokeStyle = rgba(C.pink, .85); c.lineWidth = 1.5; c.strokeRect(W * .04, H * .25, W * .16, H * .3);
  for (let y = H * .28; y < H * .52; y += 3) rect(c, W * .05, y, W * .14, 1, rgba(C.pink, .3));
  c.fillStyle = rgba(C.pink, .5); c.beginPath(); c.moveTo(W * .04, H * .55); c.lineTo(W * .2, H * .55); c.lineTo(W * .23, H * .62); c.lineTo(W * .01, H * .62); c.fill();
  // server right
  box(c, W * .8, H * .18, W * .14, H * .4, 10, C.teal, .7);
  for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) rect(c, W * .82 + j * W * .03, H * (.22 + i * .055), W * .02, 2, rgba('#062a24', .9));
  // wire + packets
  rect(c, W * .23, H * .42, W * .57, 1, 'rgba(200,200,210,.35)');
  for (let i = 0; i < 3; i++) { const k = ((t * .22) + i / 3) % 1, x = W * .23 + k * W * .57; const col = x < cx - R * .3 ? C.pink : C.lime; rect(c, x | 0, (H * .42 - 1) | 0, 3, 3, col); if (x < cx - R * .3) { rect(c, x - 4, H * .42 - 4, 2, 2, rgba(C.violet, .8)); rect(c, x - 7, H * .42 + 3, 2, 2, rgba(C.blue, .8)); } }
};

S.corridor = (c, W, H, t) => {
  const vx = W / 2, vy = H * .45;
  for (let side = -1; side <= 1; side += 2) for (let i = 0; i < 9; i++) {
    const z1 = 1 - i / 9, z2 = 1 - (i + .85) / 9;
    const x1 = vx + side * W * .55 * z1, x2 = vx + side * W * .55 * z2;
    const top1 = vy - H * .55 * z1, bot1 = vy + H * .55 * z1, top2 = vy - H * .55 * z2, bot2 = vy + H * .55 * z2;
    c.fillStyle = rgba(C.teal, .25 + .4 * z1); c.beginPath(); c.moveTo(x1, top1); c.lineTo(x2, top2); c.lineTo(x2, bot2); c.lineTo(x1, bot1); c.fill();
    for (let r = 0; r < 10; r++) { const u = r / 10; const yA = lerp(top1, bot1, u + .05), yB = lerp(top2, bot2, u + .05); const on = hash(i * 31 + r * 7 + side * 3 + Math.floor(t * 2)) > .7; c.strokeStyle = on ? rgba(C.lime, .9) : rgba('#063', .8); c.beginPath(); c.moveTo(x1, yA); c.lineTo(x2, yB); c.stroke(); }
  }
  rect(c, vx - 4, vy - 2, 8, 4, 'rgba(230,230,240,.6)');
};
S.lighthouse = (c, W, H, t) => {
  for (let i = 0; i < 30; i++) rect(c, (hash(i) * W) | 0, (hash(i + 7) * H * .5) | 0, 1, 1, 'rgba(220,220,240,.5)');
  const lx = W * .2, ly = H * .18, a = Math.sin(t * .6) * .35;
  c.save(); c.translate(lx, ly); c.rotate(a);
  const g = c.createLinearGradient(0, 0, W * .8, 0); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.lineTo(W * .85, -H * .08); c.lineTo(W * .85, H * .08); c.fill(); c.restore();
  c.save(); c.translate(lx, ly); c.rotate(a + Math.PI); c.fillStyle = 'rgba(255,255,255,.25)'; c.beginPath(); c.moveTo(0, 0); c.lineTo(W * .3, -H * .04); c.lineTo(W * .3, H * .04); c.fill(); c.restore();
  rect(c, lx - 3, ly - 4, 6, 7, '#ffe0f0');
  for (let y = ly + 3; y < H * .5; y++) { const w = 6 + (y - ly) * .12; rect(c, lx - w / 2, y, w, 1, rgba(C.pink, ((y | 0) % 6 < 3) ? .95 : .6)); }
  c.fillStyle = rgba(C.pink, .65); c.beginPath(); c.moveTo(0, H * .48); for (let x = 0; x <= W * .5; x += 2) c.lineTo(x, H * .48 - fbm1(x * .2) * 6); c.lineTo(W * .5, H * .62); c.lineTo(W * .4, H); c.lineTo(0, H); c.fill();
  for (let i = 0; i < 6; i++) { const y = H * (.55 + i * .05); rect(c, W * .38 + Math.sin(t * .5 + i) * 6, y, W * .62, 1 + (i % 2), rgba(i % 2 ? C.violet : '#c6b6ff', .35 + .1 * i)); }
};
S.turntable = (c, W, H, t) => {
  const cx = W * .45, cy = H * .5;
  c.save(); c.translate(cx, cy); c.scale(1, .5);
  c.fillStyle = rgba(C.orange, .75); c.beginPath(); c.arc(0, 0, H * .7, 0, TAU); c.fill();
  for (let r = 6; r < H * .7; r += 2.5) ring(c, 0, 0, r, .6, '#5a2a08', .6);
  const a = t * 1.8; c.strokeStyle = 'rgba(255,220,180,.7)'; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, H * .45, a, a + .6); c.stroke(); c.beginPath(); c.arc(0, 0, H * .3, a + Math.PI, a + Math.PI + .5); c.stroke();
  c.fillStyle = '#2a1404'; c.beginPath(); c.arc(0, 0, H * .12, 0, TAU); c.fill(); c.restore();
  c.strokeStyle = 'rgba(210,210,220,.9)'; c.lineWidth = 2; c.beginPath(); c.moveTo(W * .88, H * .12); c.lineTo(W * .82, H * .5); c.lineTo(W * .66, H * .56); c.stroke();
  ring(c, W * .88, H * .12, 4, 2, '#d0d0d8', .9);
};
S.hourglass = (c, W, H, t) => {
  const cx = W * .25, top = H * .1, bot = H * .9, mid = H * .5, w = W * .16;
  c.strokeStyle = rgba(C.violet, .9); c.lineWidth = 2; c.beginPath(); c.moveTo(cx - w, top); c.lineTo(cx + w, top); c.lineTo(cx + 2, mid); c.lineTo(cx + w, bot); c.lineTo(cx - w, bot); c.lineTo(cx - 2, mid); c.closePath(); c.stroke();
  const k = (t * .05) % 1;
  c.fillStyle = rgba(C.violet, .7); c.beginPath(); const ty = lerp(top + 4, mid - 2, k); const tw = (mid - ty) / (mid - top) * w; c.moveTo(cx - tw, ty); c.lineTo(cx + tw, ty); c.lineTo(cx, mid); c.fill();
  const by = lerp(bot - 2, mid + 8, k); c.beginPath(); c.moveTo(cx - w + 2, bot - 1); c.lineTo(cx + w - 2, bot - 1); c.lineTo(cx, by); c.fill();
  for (let i = 0; i < 6; i++) { const u = ((t * 1.5 + i / 6) % 1); rect(c, cx, mid + u * (by - mid), 1, 1, '#e9e2ff'); }
  rect(c, cx - w - 4, top - 4, w * 2 + 8, 3, '#d0d0d8'); rect(c, cx - w - 4, bot + 1, w * 2 + 8, 3, '#d0d0d8');
  // rail + coins
  rect(c, W * .45, H * .22, W * .5, 2, 'rgba(200,200,210,.6)');
  for (let x = W * .45; x < W * .95; x += 4) rect(c, x, H * .25, 1, 3, 'rgba(200,200,210,.4)');
  for (let i = 0; i < 4; i++) { const x = W * (.5 + i * .12), y = H * .72; c.fillStyle = 'rgba(200,200,210,.55)'; c.beginPath(); c.ellipse(x, y, 7, 3, 0, 0, TAU); c.fill(); rect(c, x - 7, y, 14, 4 + i * 2, 'rgba(160,160,170,.45)'); }
  rect(c, W * .6, H * .2, 1, H * .5, 'rgba(200,200,210,.4)');
};
S.fan = (c, W, H, t) => {
  box(c, W * .08, H * .3, W * .78, H * .5, 14, C.blue, .7);
  for (let i = 0; i < 8; i++) rect(c, W * .1 + i * W * .05, H * .34, W * .035, H * .05, 'rgba(10,20,50,.85)');
  const cx = W * .55, cy = H * .58, R = H * .17;
  c.fillStyle = 'rgba(5,20,30,.9)'; c.beginPath(); c.arc(cx, cy, R + 2, 0, TAU); c.fill();
  for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + t * 3; c.fillStyle = rgba(C.teal, .85); c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, R, a, a + .45); c.fill(); }
  ring(c, cx, cy, R + 2, 2, '#cfe2ff', .8); rect(c, cx - 2, cy - 2, 4, 4, '#e0f7ff');
  rect(c, W * .62, H * .4, W * .15, H * .05, rgba(C.lime, .7));
  rect(c, 0, H * .85, W, 2, 'rgba(200,200,210,.3)');
};
S.rocket = (c, W, H, t) => {
  const shake = Math.sin(t * 40) * .4, cx = W * .38 + shake;
  // tower
  for (let y = H * .08; y < H * .9; y += 6) { c.strokeStyle = rgba(C.teal, .7); c.strokeRect(W * .55 + .5, y + .5, W * .12, 6); c.beginPath(); c.moveTo(W * .55, y); c.lineTo(W * .67, y + 6); c.stroke(); }
  rect(c, W * .52, H * .3, W * .04, 2, rgba(C.teal, .7)); rect(c, W * .52, H * .55, W * .04, 2, rgba(C.teal, .7));
  // rocket body
  const top = H * .06, bw = W * .12;
  c.fillStyle = rgba(C.blue, .8); c.beginPath(); c.moveTo(cx, top); c.quadraticCurveTo(cx + bw * .6, top + H * .1, cx + bw / 2, top + H * .22); c.lineTo(cx + bw / 2, H * .78); c.lineTo(cx - bw / 2, H * .78); c.lineTo(cx - bw / 2, top + H * .22); c.quadraticCurveTo(cx - bw * .6, top + H * .1, cx, top); c.fill();
  for (let y = top + H * .25; y < H * .78; y += 8) rect(c, cx - bw / 2, y, bw, 1, 'rgba(10,25,60,.8)');
  ring(c, cx, H * .32, bw * .2, 2, '#cfe2ff', .9);
  c.fillStyle = rgba(C.blue, .6); c.beginPath(); c.moveTo(cx - bw / 2, H * .66); c.lineTo(cx - bw, H * .82); c.lineTo(cx - bw / 2, H * .78); c.fill(); c.beginPath(); c.moveTo(cx + bw / 2, H * .66); c.lineTo(cx + bw, H * .82); c.lineTo(cx + bw / 2, H * .78); c.fill();
  // smoke
  for (let i = 0; i < 26; i++) { const k = (t * .25 + i / 26) % 1, side = i % 2 ? 1 : -1; const x = cx + side * (k * W * .3 + hash(i) * 6), y = H * .84 - k * H * .12 + hash(i + 5) * 6, r = 3 + k * 9; c.fillStyle = rgba(i % 3 ? C.orange : '#ffb37a', .6 * (1 - k)); c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
  rect(c, 0, H * .9, W, 2, 'rgba(200,200,210,.35)');
};
S.snake = (c, W, H, t) => {
  for (let r = 0; r < 3; r++) { const n = 10 + ((t * 3 + r * 4) | 0) % 6; for (let i = 0; i < n; i++) box(c, W * .32 + i * 5, H * (.3 + r * .16), 4, 5, 2, C.teal, .7); }
  const s = ['..x', '.xx', 'xx.', 'x..']; const k = Math.sin(t * 2) * 2;
  for (let i = 0; i < 4; i++) s.forEach((r, y) => [...r].forEach((ch, x) => { if (ch === 'x') box(c, W * .05 + i * 6 + x * 3 + k, H * (.42 + y * .06) + (i % 2) * -4, 3, 3, 1, C.lime, .9); }));
  glowAt(c, W * .3, H * .9, W * .25, C.teal, .12);
};
S.ring = (c, W, H, t) => {
  const cx = W / 2, cy = H * .62, R = Math.min(W * .42, H * .62);
  glowAt(c, cx, cy, R * 1.2, C.teal, .08);
  const segs = 72;
  for (let i = 0; i < segs; i++) {
    const a = i / segs * TAU + t * .04;
    for (let k = 0; k < 4; k++) {
      const r = R + k * R * .07 - R * .1;
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      const lum = .3 + .5 * Math.max(0, Math.sin(a * 3 + t * .8 + k)) * (k === 1 || k === 2 ? 1 : .5);
      c.save(); c.translate(x, y); c.rotate(a);
      rect(c, -R * .03, -R * .045, R * .06, R * .09, rgba(C.teal, lum));
      c.restore();
    }
  }
  for (let i = 0; i < 60; i++) { const a = hash(i) * TAU + t * .05, r = R * (1.1 + hash(i + 3) * .25); rect(c, cx + Math.cos(a) * r, cy + Math.sin(a) * r, 1, 1, rgba(C.teal, .3 + .4 * Math.max(0, Math.sin(t * 2 + i)))); }
  const v = c.createRadialGradient(cx, H * .35, 0, cx, H * .35, R * .9); v.addColorStop(0, 'rgba(0,0,0,.85)'); v.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = v; c.fillRect(0, 0, W, H);
};

// maker glyphs (static, tiny)
const MAKER = {
  Anthropic: (c, W, H) => { text(c, 'A', W / 2, H / 2 + 1, H, rgba('#d97757', .95), { w: 800 }); },
  Google: (c, W, H) => { ring(c, W / 2, H / 2, H * .32, 2.5, C.blue, .95); rect(c, W / 2, H / 2 - 1, H * .32, 2.5, C.blue); },
  OpenAI: (c, W, H) => { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; ring(c, W / 2 + Math.cos(a) * 3, H / 2 + Math.sin(a) * 3, 3, 1, '#d97757', .9); } },
  xAI: (c, W, H) => { c.strokeStyle = rgba(C.teal, .95); c.lineWidth = 2; c.beginPath(); c.moveTo(3, 3); c.lineTo(W - 3, H - 3); c.moveTo(W - 3, 3); c.lineTo(3, H - 3); c.stroke(); },
  DeepSeek: (c, W, H) => { c.fillStyle = rgba(C.violet, .9); c.beginPath(); c.ellipse(W / 2, H / 2 + 1, W * .36, H * .22, 0, 0, TAU); c.fill(); rect(c, W * .75, H * .25, 2, 4, C.violet); },
  Moonshot: (c, W, H) => { c.fillStyle = rgba(C.violet, .9); c.beginPath(); c.arc(W / 2, H / 2, H * .36, 0, TAU); c.fill(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(W / 2 + 4, H / 2 - 3, H * .32, 0, TAU); c.fill(); c.globalCompositeOperation = 'source-over'; },
  Alibaba: (c, W, H) => { c.fillStyle = rgba(C.teal, .9); c.beginPath(); c.moveTo(2, H * .7); c.lineTo(W / 2, H * .25); c.lineTo(W - 2, H * .7); c.fill(); },
  Zhipu: (c, W, H) => { text(c, 'Z', W / 2, H / 2 + 1, H, rgba(C.violet, .95), { w: 800 }); },
  Kuaishou: (c, W, H) => { box(c, 3, 6, W - 8, H - 9, 2, C.teal, .9); },
  ByteDance: (c, W, H) => { [3, 7, 5, 9].forEach((h, i) => rect(c, 2 + i * 3.5, H - 2 - h, 2, h, rgba(C.teal, .9))); },
  Suno: (c, W, H) => { for (let i = 0; i < 5; i++) rect(c, 2 + i * 2.6, H / 2 - (2 + (i % 3) * 2), 1.5, 4 + (i % 3) * 4, rgba(C.orange, .95)); },
  MiniMax: (c, W, H) => { [4, 8, 10, 6, 3].forEach((h, i) => rect(c, 2 + i * 2.6, H / 2 - h / 2, 1.5, h, rgba(C.pink, .95))); },
  'Black Forest Labs': (c, W, H) => { c.fillStyle = rgba('#ededed', .9); c.beginPath(); c.moveTo(W / 2, 2); c.lineTo(W - 2, H - 2); c.lineTo(2, H - 2); c.fill(); },
  PixVerse: (c, W, H) => { for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if ((i + j) % 2 === 0) rect(c, 2 + i * 4, 2 + j * 4, 3, 3, rgba(C.pink, .9)); },
  Mistral: (c, W, H) => { const cols = [C.orange, '#ffb37a', C.orange, '#d95f0e']; for (let r = 0; r < 4; r++) for (let i = 0; i < 5; i++) if (r === 0 ? i % 4 === 0 : r === 1 ? i !== 2 : true) rect(c, 2 + i * 2.4, 2 + r * 2.8, 2, 2.4, rgba(cols[r], .95)); },
  Meta: (c, W, H) => { c.strokeStyle = rgba(C.blue, .95); c.lineWidth = 2; c.beginPath(); c.ellipse(W * .32, H / 2, W * .18, H * .26, 0, 0, TAU); c.moveTo(W * .86, H / 2); c.ellipse(W * .68, H / 2, W * .18, H * .26, 0, 0, TAU); c.stroke(); },
  _default: (c, W, H) => { for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) rect(c, 2 + i * 4, 2 + j * 4, 3, 3, rgba(C.violet, .35 + ((i + j) % 2) * .55)); },
};

window.Glim = { mount, heroDraw, heroOverlay, ICONS, S, MAKER, voxels, GLIM, PAL };
})();
