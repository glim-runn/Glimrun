/* Glim media studio (window.Glim.media). Generates real files in the browser for demo mode:
 *   image(prompt, {size}) -> Promise<Blob png>               dot-matrix scene drawn from the prompt
 *   video(prompt, {seconds, onProgress, canvas}) -> Promise<Blob webm>   recorded from a live canvas
 *   music(prompt, {seconds, onProgress}) -> Promise<Blob wav>           rendered with OfflineAudioContext
 *   palette(prompt) -> colours chosen from the words in the prompt
 * Every generator is deterministic for a given prompt. */
(() => {
const TAU = Math.PI * 2;
const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const rng = seed => { let s = seed || 1; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); };
const n1 = (x, r) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f), h = k => { const v = Math.sin((k + r) * 127.1) * 43758.5; return v - Math.floor(v); }; return h(i) * (1 - u) + h(i + 1) * u; };

const MOODS = [
  [/sunset|dusk|warm|fire|desert|autumn|orange/i, ['#1a0b33', '#e0609a', '#ffb066', '#fb923c']],
  [/ocean|sea|water|rain|night|blue|ice|winter/i, ['#020a1f', '#1f3d78', '#60a5fa', '#bfe0ff']],
  [/forest|tree|green|jungle|garden|server|matrix/i, ['#021411', '#0b4f43', '#2ee6c8', '#ccff00']],
  [/space|star|galaxy|moon|purple|dream|neon/i, ['#07031a', '#3b2a80', '#a78bfa', '#f472b6']],
  [/city|street|cyber|robot|tech|code/i, ['#050510', '#2a1650', '#60a5fa', '#f472b6']],
];
function palette(prompt) { for (const [re, p] of MOODS) if (re.test(prompt)) return p; const r = rng(hash(prompt)); return MOODS[Math.floor(r() * MOODS.length)][1]; }

// Draw one frame of a prompt's scene at time t into ctx (w x h), dot-matrix style.
function drawScene(ctx, w, h, prompt, t = 0) {
  const p = palette(prompt), seed = hash(prompt), r = rng(seed);
  const cell = Math.max(3, Math.round(w / 170)), lw = Math.ceil(w / cell), lh = Math.ceil(h / cell);
  const low = drawScene.low || (drawScene.low = document.createElement('canvas'));
  low.width = lw; low.height = lh; const c = low.getContext('2d');
  const sky = c.createLinearGradient(0, 0, 0, lh * .7); sky.addColorStop(0, p[0]); sky.addColorStop(1, p[1]);
  c.fillStyle = sky; c.fillRect(0, 0, lw, lh);
  for (let i = 0; i < 70; i++) { const a = .3 + .7 * Math.abs(Math.sin(t * 1.5 + i)); c.fillStyle = `rgba(255,255,255,${a * .7})`; c.fillRect((r() * lw) | 0, (r() * lh * .5) | 0, 1, 1); }
  const sx = lw * (.25 + r() * .5), sy = lh * (.3 + r() * .15), sr = lh * (.1 + r() * .08);
  const g = c.createRadialGradient(sx, sy, 0, sx, sy, sr * 3); g.addColorStop(0, p[3] + 'aa'); g.addColorStop(1, p[3] + '00'); c.fillStyle = g; c.fillRect(0, 0, lw, lh);
  c.fillStyle = p[2]; c.beginPath(); c.arc(sx, sy, sr, 0, TAU); c.fill();
  for (let k = 0; k < 5; k++) { c.fillStyle = p[0]; c.fillRect(0, (sy + k * 3 - (t * 4) % 3) | 0, lw, 1); }
  for (let L = 0; L < 3; L++) {
    c.fillStyle = L === 2 ? p[0] : `rgba(0,0,0,${.35 + L * .2})`;
    c.beginPath(); c.moveTo(0, lh);
    for (let x = 0; x <= lw; x++) c.lineTo(x, lh * (.55 + L * .08) - n1(x * (.03 + L * .02) + t * .3 * (L + 1), seed % 97 + L * 13) * lh * (.25 - L * .05));
    c.lineTo(lw, lh); c.fill();
    c.fillStyle = p[2] + '88';
    for (let x = 0; x <= lw; x += 1) { const y = lh * (.55 + L * .08) - n1(x * (.03 + L * .02) + t * .3 * (L + 1), seed % 97 + L * 13) * lh * (.25 - L * .05); if (L < 2) c.fillRect(x, y | 0, 1, 1); }
  }
  for (let y = lh * .82; y < lh; y += 2) { c.fillStyle = p[2] + '55'; c.fillRect(sx - (lh - y) * .8 + Math.sin(t * 2 + y) * 3, y | 0, (lh - y) * 1.6, 1); }
  ctx.save(); ctx.imageSmoothingEnabled = false; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h);
  ctx.drawImage(low, 0, 0, lw * cell, lh * cell);
  ctx.globalCompositeOperation = 'destination-in';
  const pat = document.createElement('canvas'); pat.width = pat.height = cell; const pc = pat.getContext('2d'); pc.fillStyle = '#fff'; pc.fillRect(0, 0, Math.max(1, cell - 1), Math.max(1, cell - 1));
  ctx.fillStyle = ctx.createPattern(pat, 'repeat'); ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'destination-over'; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

function image(prompt, { size = 768 } = {}) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  drawScene(cv.getContext('2d'), size, size, prompt, hash(prompt) % 100 / 10);
  return new Promise(res => cv.toBlob(res, 'image/png'));
}

function video(prompt, { seconds = 8, onProgress, canvas, w = 640, h = 360 } = {}) {
  const cv = canvas || document.createElement('canvas'); cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d');
  const mime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(m => window.MediaRecorder?.isTypeSupported?.(m));
  return new Promise((resolve, reject) => {
    if (!mime || !cv.captureStream) { reject(new Error('This browser cannot record video.')); return; }
    const rec = new MediaRecorder(cv.captureStream(30), { mimeType: mime, videoBitsPerSecond: 2.5e6 });
    const chunks = []; rec.ondataavailable = e => e.data.size && chunks.push(e.data);
    rec.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));
    rec.start(250);
    const t0 = performance.now();
    const step = () => {
      const t = (performance.now() - t0) / 1000;
      drawScene(ctx, w, h, prompt, t);
      onProgress?.(Math.min(1, t / seconds));
      if (t < seconds) requestAnimationFrame(step); else rec.stop();
    };
    step();
  });
}

function wav(buffer) {
  const ch = buffer.numberOfChannels, len = buffer.length, rate = buffer.sampleRate, out = new DataView(new ArrayBuffer(44 + len * ch * 2));
  const ws = (o, s) => [...s].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
  ws(0, 'RIFF'); out.setUint32(4, 36 + len * ch * 2, true); ws(8, 'WAVE'); ws(12, 'fmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true);
  out.setUint16(22, ch, true); out.setUint32(24, rate, true); out.setUint32(28, rate * ch * 2, true); out.setUint16(32, ch * 2, true); out.setUint16(34, 16, true); ws(36, 'data'); out.setUint32(40, len * ch * 2, true);
  const data = [...Array(ch)].map((_, i) => buffer.getChannelData(i));
  let o = 44; for (let i = 0; i < len; i++) for (let c = 0; c < ch; c++) { const v = Math.max(-1, Math.min(1, data[c][i])); out.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true); o += 2; }
  return new Blob([out], { type: 'audio/wav' });
}

async function music(prompt, { seconds = 24, onProgress } = {}) {
  const r = rng(hash(prompt)), rate = 44100;
  const slow = /calm|slow|piano|night|ambient|soft|sleep/i.test(prompt), fast = /fast|dance|upbeat|drum|energetic|party/i.test(prompt);
  const bpm = slow ? 68 + r() * 10 : fast ? 118 + r() * 12 : 88 + r() * 14, beat = 60 / bpm;
  const minor = /sad|dark|night|rain|minor|moody/i.test(prompt) || r() < .4;
  const root = 48 + Math.floor(r() * 7), scale = minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11];
  const prog = minor ? [0, 5, 2, 6] : [0, 4, 5, 3];
  const f = m => 440 * Math.pow(2, (m - 69) / 12);
  const note = deg => root + scale[((deg % 7) + 7) % 7] + 12 * Math.floor(deg / 7);
  const ctx = new OfflineAudioContext(2, Math.ceil(rate * seconds), rate);
  const master = ctx.createGain(); master.gain.value = .5;
  const comp = ctx.createDynamicsCompressor(); master.connect(comp); comp.connect(ctx.destination);
  // simple feedback delay for space
  const dl = ctx.createDelay(1), fb = ctx.createGain(), wet = ctx.createGain(); dl.delayTime.value = beat * .75; fb.gain.value = .35; wet.gain.value = .3;
  dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(master);
  const voice = (freq, t, dur, type, vol, toDelay) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
    o.type = type; o.frequency.value = freq; lp.type = 'lowpass'; lp.frequency.value = type === 'sawtooth' ? 1400 : 4000;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(.03, dur * .2)); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(lp); lp.connect(g); g.connect(master); if (toDelay) g.connect(dl);
    o.start(t); o.stop(t + dur + .05);
  };
  const bars = Math.ceil(seconds / (beat * 4));
  for (let b = 0; b < bars; b++) {
    const t0 = b * beat * 4, deg = prog[b % 4];
    [0, 2, 4].forEach(k => voice(f(note(deg + k)), t0, beat * 4, 'sawtooth', .035, false));        // pad
    voice(f(note(deg) - 12), t0, beat * 2, 'triangle', .16, false); voice(f(note(deg) - 12), t0 + beat * 2, beat * 2, 'triangle', .13, false); // bass
    for (let s = 0; s < 8; s++) { if (r() < (slow ? .55 : .8)) voice(f(note(deg + [0, 2, 4, 7, 4, 2, 9, 7][(s + b) % 8]) + 12), t0 + s * beat / 2, beat * (slow ? 1.6 : .5), 'sine', .12, true); } // keys
    if (!slow) for (let s = 0; s < 4; s++) { const n = ctx.createBufferSource(), bf = ctx.createBuffer(1, rate * .05, rate), d = bf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3); n.buffer = bf; const g = ctx.createGain(); g.gain.value = s % 2 ? .25 : .12; n.connect(g); g.connect(master); n.start(t0 + s * beat + beat / 2); }
  }
  master.gain.setValueAtTime(.5, seconds - 2); master.gain.linearRampToValueAtTime(0, seconds);
  let p = 0; const tick = setInterval(() => onProgress?.(Math.min(.95, p += .08)), 80);
  const buf = await ctx.startRendering(); clearInterval(tick); onProgress?.(1);
  return wav(buf);
}

window.Glim = window.Glim || {};
window.Glim.media = { image, video, music, palette, drawScene };
})();
