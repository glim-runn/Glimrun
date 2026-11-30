#!/usr/bin/env node
// Render one post from posts.html to PNG (stills) or MP4 with sound (videos). Needs Playwright + ffmpeg.
//   node brand/render-post.js 11 --ca 0xYourContract     -> brand/glim-token-live.mp4
//   node brand/render-post.js 3                           -> brand/post-3.mp4
const { chromium } = require('playwright');
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const post = process.argv[2] || '2', caI = process.argv.indexOf('--ca'), ca = caI > 0 ? process.argv[caI + 1] : '';
if (ca && !/^0x[0-9a-fA-F]{40}$/.test(ca)) { console.error('--ca must be a 0x... contract address'); process.exit(1); }
(async () => {
  const b = await chromium.launch(), p = await b.newPage();
  await p.goto('file://' + path.join(__dirname, 'posts.html') + '?p=' + post + (ca ? '&ca=' + ca : ''), { waitUntil: 'networkidle' });
  await p.evaluate(() => window.ready);
  const info = await p.evaluate(() => window.POST), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'glim-post-'));
  const tok = { 11: 'glim-token-live', 12: 'glim-token-live-15s', 13: 'glim-token-live-15s-simple' }[post];
  const named = { 30: 'x-glim-official-contract', 31: 'x-glim-where-the-fee-goes', 32: 'x-glim-in-15-seconds', 33: 'x-glim-how-to-get', 40: 'x-web-1-console', 41: 'x-web-2-api-keys', 42: 'x-web-3-usage', 43: 'x-web-4-status', 44: 'x-web-5-stats' }[post];
  const out = path.join(__dirname, named ? named + '.mp4' : tok ? tok + (ca ? '' : '-DRAFT') + '.mp4' : `post-${post}.${info.still ? 'png' : 'mp4'}`);
  if (info.still) {
    const d = await p.evaluate(() => { render(0); return document.getElementById('c').toDataURL('image/png'); });
    fs.writeFileSync(out, Buffer.from(d.split(',')[1], 'base64'));
  } else {
    for (let i = 0; i < info.dur * 30; i++) {
      const d = await p.evaluate(t => { render(t); return document.getElementById('c').toDataURL('image/jpeg', .94); }, i / 30);
      fs.writeFileSync(path.join(tmp, `f${String(i).padStart(4, '0')}.jpg`), Buffer.from(d.split(',')[1], 'base64'));
    }
    const wav = await p.evaluate(async () => { const u = await soundtrack(); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); });
    fs.writeFileSync(path.join(tmp, 'audio.wav'), Buffer.from(wav, 'base64'));
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', '30', '-i', path.join(tmp, 'f%04d.jpg'), '-i', path.join(tmp, 'audio.wav'), '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-c:a', 'aac', '-b:a', '192k', '-shortest', out]);
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log('wrote', out);
  await b.close();
})();
