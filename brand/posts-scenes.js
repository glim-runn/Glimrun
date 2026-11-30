// Glim X posts 2-6. Appended after the shared engine taken from launch-video.html (paper, text, slips, stamps, voxels, logo).
// Each post: { title, dur, still, render(t), cues }. Stills render their final state.
const Q = new URLSearchParams(location.search), PN = +(Q.get('p') || 2);

// ---------- shared pieces ----------
function chromeP(t, title, dur, still) {
  perf(54); perf(H - 56);
  txt('GLIM  ·  ' + title, 60, 38, { font: F.mono, weight: 600, size: 18, ls: 4, color: C.ink2 });
  txt('@glimrun', W - 60, 38, { font: F.mono, weight: 600, size: 18, ls: 3, color: C.ink2, align: 'right' });
  txt('IDENTITY: REMOVED   ·   CONTENT: NOT KEPT', 60, H - 22, { font: F.mono, weight: 500, size: 16, ls: 4, color: C.ink3 });
  if (still) { txt('glim.run', W - 60, H - 22, { font: F.mono, weight: 600, size: 16, ls: 3, color: C.ink2, align: 'right' }); return; }
  const s = Math.floor(Math.min(t, dur)), f = Math.floor((Math.min(t, dur) - s) * 100);
  txt(`00:${String(s).padStart(2, '0')}.${String(f).padStart(2, '0')} / 00:${String(dur).padStart(2, '0')}`, W - 60, H - 22, { font: F.mono, weight: 500, size: 16, ls: 3, color: C.ink3, align: 'right' });
}
function wipes(t, list) { list.forEach(tt => { const p = seg(t, tt, tt + .45); if (p > 0 && p < 1) { const y = eio(p) * (H + 40) - 20; ctx.fillStyle = C.paper; ctx.fillRect(0, y - 26, W, 26); perf(y, 1); } }); }
const vis = (t, a, b, fi = .4, fo = .4) => seg(t, a, a + fi) * (1 - seg(t, b - fo, b));
function row(x, y, w, k, v, o = {}) {
  txt(k, x, y, { font: F.mono, weight: 500, size: o.ks || 24, ls: 3, color: C.ink2, alpha: o.alpha ?? 1 });
  txt(v, x + w, y, { font: F.mono, weight: 600, size: o.vs || 28, align: 'right', color: o.color || C.ink, alpha: o.alpha ?? 1 });
}
function slipHead(x, y, title, sub) {
  txt(title, x, y, { font: F.mono, weight: 600, size: 28, ls: 5 });
  if (sub) txt(sub, x, y + 38, { font: F.mono, weight: 500, size: 20, ls: 2, color: C.ink3 });
}
function endCard(t, t0, l1, l2, chip, small) {
  const a = seg(t, t0, t0 + .45); if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  logo(W / 2 - 30, 300, 12, t0 - .2, Math.max(t, t0 + .6));
  txt(l1, W / 2, 540, { size: 120, align: 'center', alpha: eo(seg(t, t0 + .2, t0 + .7)) });
  txt(l2, W / 2, 660, { size: 120, align: 'center', color: C.red, alpha: eo(seg(t, t0 + .4, t0 + .9)) });
  const hp = seg(t, t0 + .8, t0 + 1.2), lw = measure(chip, { font: F.mono, weight: 600, size: 34, ls: 6 }) + 70;
  ctx.globalAlpha *= hp;
  ctx.fillStyle = C.ink; ctx.fillRect(W / 2 - lw / 2, 740, lw, 76);
  txt(chip, W / 2, 790, { font: F.mono, weight: 600, size: 34, ls: 6, color: C.paper, align: 'center' });
  if (small) txt(small, W / 2, 880, { font: F.mono, weight: 500, size: 24, ls: 3, color: C.ink2, align: 'center' });
  ctx.restore();
}

// ================= POST 2 (image): what the model sees =================
function post2() {
  caption([['The model sees your question.'], [['Never ', C.red], ['you.', C.red]]], 150, 230, 0, 99, { size: 104 });
  const y0 = 400, w = 740, h = 580, xa = 150, xb = W - 150 - w;
  slip(xa, y0, w, h); slip(xb, y0, w, h);
  slipHead(xa + 50, y0 + 70, 'WHAT YOU SEND', 'your request, as it leaves you');
  slipHead(xb + 50, y0 + 70, 'WHAT THE MODEL SEES', 'the same request, after Glim');
  perf(y0 + 130, 1, xa + 40, xa + w - 40); perf(y0 + 130, 1, xb + 40, xb + w - 40);
  const A = [['PROMPT', 'summarise this contract'], ['MODEL', 'claude-sonnet-5.5'], ['WALLET', '0x8f3a…4c21'], ['IP ADDRESS', '203.0.113.7'], ['DEVICE', 'iPhone · Safari 19'], ['LOCATION', 'New York, US']];
  A.forEach(([k, v], i) => {
    const y = y0 + 190 + i * 58;
    row(xa + 50, y, w - 100, k, v, { vs: 26 });
    if (i < 2) row(xb + 50, y, w - 100, k, v, { vs: 26 });
    else if (i === 2) row(xb + 50, y, w - 100, 'CALLER', 'Glim (pooled key)', { vs: 26 });
    else row(xb + 50, y, w - 100, k, 'NOT SENT', { vs: 24, color: C.red });
    if (i < A.length - 1) { perf(y + 24, .6, xa + 40, xa + w - 40); perf(y + 24, .6, xb + 40, xb + w - 40); }
  });
  // wallet line on the right is also not sent: mark the swap with a small note
  txt('your wallet, IP and device stay with Glim', xb + 50, y0 + h - 34, { font: F.mono, weight: 500, size: 19, ls: 1, color: C.ink3 });
  txt('every request carries all of this', xa + 50, y0 + h - 34, { font: F.mono, weight: 500, size: 19, ls: 1, color: C.ink3 });
  // the door in the middle
  const mx = W / 2, my = y0 + h / 2;
  ctx.save(); ctx.fillStyle = C.red; ctx.beginPath(); ctx.moveTo(mx - 34, my - 30); ctx.lineTo(mx + 26, my); ctx.lineTo(mx - 34, my + 30); ctx.closePath(); ctx.fill(); ctx.restore();
  txt('GLIM', mx - 4, my + 70, { font: F.mono, weight: 600, size: 20, ls: 5, color: C.red, align: 'center' });
  stamp(W - 330, 330, 0, 99, 'IDENTITY REMOVED', 'NO COPY KEPT', { size: 30, rot: -8 });
}

// ================= POST 3 (video 16 s): three steps =================
function stepCaption(t, a, b, n, l1, l2, sub) {
  const v = vis(t, a, b, .5, .4); if (v <= 0) return;
  ctx.save(); ctx.globalAlpha = v;
  txt(n, 154, 300, { font: F.mono, weight: 600, size: 40, ls: 8, color: C.red });
  ctx.restore();
  caption([[l1], [[l2, C.red]]], 150, 440, a + .15, t, { size: 120, out: b - .45 });
  txt(sub, 156, 640, { font: F.sans, weight: 500, size: 36, color: C.ink2, alpha: seg(t, a + .7, a + 1.1) * (1 - seg(t, b - .45, b)) });
}
function post3(t) {
  const SX = 1010, SY = 190, SW = 760;
  // step 1: sign in
  { const v = vis(t, .3, 5.05); if (v > 0) {
    ctx.save(); ctx.globalAlpha = v; const feed = eo(seg(t, .4, 2.2)), h = 120 + feed * 560;
    slip(SX, SY, SW, h); ctx.save(); ctx.beginPath(); ctx.rect(SX, SY, SW, h); ctx.clip();
    slipHead(SX + 50, SY + 70, 'SIGNATURE REQUEST', 'glim.run · wallet sign-in');
    perf(SY + 130, 1, SX + 40, SX + SW - 40);
    ['Sign in to Glim', '', 'This signature proves you own', 'this wallet. It costs nothing and', 'sends no transaction.'].forEach((l, i) => {
      const p = seg(t, 1 + i * .25, 1.3 + i * .25); txt(l.slice(0, Math.floor(p * l.length)), SX + 50, SY + 200 + i * 48, { font: F.mono, weight: i ? 500 : 600, size: i ? 26 : 30 });
    });
    perf(SY + 470, .7, SX + 40, SX + SW - 40);
    row(SX + 50, SY + 530, SW - 100, 'EMAIL', 'none', { alpha: seg(t, 2.4, 2.7) });
    row(SX + 50, SY + 590, SW - 100, 'PASSWORD', 'none', { alpha: seg(t, 2.6, 2.9) });
    ctx.restore(); stamp(SX + SW - 170, SY + 425, 3.2, t, 'SIGNED', null, { size: 40, rot: -9 }); ctx.restore();
  } }
  stepCaption(t, .3, 5.05, 'STEP 01', 'Sign in with', 'a wallet.', 'No email. No password. One signature.');
  // step 2: top up
  { const v = vis(t, 5.25, 10.05); if (v > 0) {
    ctx.save(); ctx.globalAlpha = v; const feed = eo(seg(t, 5.3, 7)), h = 120 + feed * 560;
    slip(SX, SY, SW, h); ctx.save(); ctx.beginPath(); ctx.rect(SX, SY, SW, h); ctx.clip();
    slipHead(SX + 50, SY + 70, 'DEPOSIT', 'your own address, yours alone');
    perf(SY + 130, 1, SX + 40, SX + SW - 40);
    [['NETWORK', 'HyperEVM'], ['TOKEN', 'USDC'], ['TO', '0x51c2…9e04'], ['AMOUNT', '20.00 USDC']].forEach(([k, v2], i) => {
      const p = seg(t, 5.9 + i * .3, 6.2 + i * .3); row(SX + 50, SY + 200 + i * 66, SW - 100, k, v2, { alpha: p }); perf(SY + 226 + i * 66, .6 * p, SX + 40, SX + SW - 40);
    });
    const conf = Math.min(12, Math.floor(seg(t, 7.4, 8.4) * 12));
    row(SX + 50, SY + 480, SW - 100, 'CONFIRMATIONS', `${conf} / 12`, { alpha: seg(t, 7.2, 7.5) });
    row(SX + 50, SY + 560, SW - 100, 'BALANCE', t > 8.5 ? '+ $20.00' : '$0.00', { vs: 34, color: t > 8.5 ? C.red : C.ink, alpha: seg(t, 7.3, 7.6) });
    ctx.restore(); stamp(SX + 230, SY + 640, 8.55, t, 'CREDITED', null, { size: 40, rot: -7 }); ctx.restore();
  } }
  stepCaption(t, 5.25, 10.05, 'STEP 02', 'Top up', 'with USDC.', 'On HyperEVM, to an address that is yours alone.');
  // step 3: ask
  { const v = vis(t, 10.25, 14.25); if (v > 0) {
    ctx.save(); ctx.globalAlpha = v; const feed = eo(seg(t, 10.3, 11.9)), h = 120 + feed * 560;
    slip(SX, SY, SW, h); ctx.save(); ctx.beginPath(); ctx.rect(SX, SY, SW, h); ctx.clip();
    slipHead(SX + 50, SY + 70, 'RECEIPT', 'claude-sonnet-5.5 · identity removed');
    perf(SY + 130, 1, SX + 40, SX + SW - 40);
    [['TOKENS', '1,240 in · 380 out'], ['LIST PRICE', '$0.006280'], ['GLIM FEE', '+10%  $0.000628']].forEach(([k, v2], i) => {
      const p = seg(t, 10.9 + i * .35, 11.2 + i * .35); row(SX + 50, SY + 210 + i * 70, SW - 100, k, v2, { alpha: p, color: i === 2 ? C.red : C.ink }); perf(SY + 236 + i * 70, .6 * p, SX + 40, SX + SW - 40);
    });
    const p = seg(t, 12.1, 12.4);
    txt('YOU PAID', SX + 50, SY + 470, { font: F.mono, weight: 600, size: 28, ls: 4, alpha: p });
    txt('$0.006908', SX + SW - 50, SY + 480, { font: F.mono, weight: 600, size: 56, align: 'right', alpha: p });
    txt('prompt and reply: not kept', SX + 50, SY + 580, { font: F.mono, weight: 500, size: 22, ls: 1, color: C.ink3, alpha: seg(t, 12.4, 12.7) });
    ctx.restore(); ctx.restore();
  } }
  stepCaption(t, 10.25, 14.25, 'STEP 03', 'Ask any', 'model.', 'It sees your question. Never you.');
  endCard(t, 14.3, 'Private AI,', 'in three steps.', 'glim.run', '39 models  ·  wallet sign-in  ·  USDC on HyperEVM');
  wipes(t, [5.05, 10.05, 14.15]);
}

// ================= POST 4 (image): price list =================
const PRICE_ROWS = [["Claude Opus 5.5","Anthropic","4.00 / 20.00","4.40 / 22.00"],["Claude Sonnet 5.5","Anthropic","2.00 / 10.00","2.20 / 11.00"],["Claude Haiku 5.5","Anthropic","0.10 / 0.50","0.11 / 0.55"],["GPT-6.2 Sol","OpenAI","2.00 / 10.00","2.20 / 11.00"],["GPT-6 Luna","OpenAI","0.10 / 0.50","0.11 / 0.55"],["Gemini 4 Hydrogen","Google","1.50 / 7.50","1.65 / 8.25"],["Grok 4.7","xAI","2.00 / 6.00","2.20 / 6.60"],["DeepSeek V4 Pro","DeepSeek","0.888 / 1.51","0.977 / 1.66"],["Kimi K3.1 Pro","Moonshot","0.253 / 8.80","0.278 / 9.68"],["Llama 4 Maverick","Meta","0.35 / 1.00","0.385 / 1.10"]];
function post4() {
  caption([['Every price,'], [['in the open.', C.red]]], 150, 300, 0, 99, { size: 124 });
  ['The maker’s list price, plus a 10% fee.', 'Shown before you send,', 'printed on every receipt.'].forEach((l, i) => txt(l, 156, 505 + i * 46, { font: F.sans, weight: 500, size: 32, color: C.ink2 }));
  // big +10%
  const pw = txt('+', 140, 850, { size: 180, color: C.red }), nw = txt('10', 150 + pw, 850, { size: 220 });
  txt('%', 160 + pw + nw, 850, { size: 110, color: C.red });
  txt('USD per 1M tokens, input / output  ·  30 Nov 2026', 156, 920, { font: F.mono, weight: 500, size: 20, ls: 1, color: C.ink3 });
  const sx = 900, sy = 110, sw = 870, sh = 860;
  slip(sx, sy, sw, sh);
  slipHead(sx + 46, sy + 66, 'PRICED IN THE OPEN', '33 chat models · 6 image models · 11 makers');
  const cx = [sx + 46, sx + 470, sx + sw - 46];
  txt('MODEL', cx[0], sy + 160, { font: F.mono, weight: 500, size: 17, ls: 3, color: C.ink3 });
  txt('LIST', cx[1] + 130, sy + 160, { font: F.mono, weight: 500, size: 17, ls: 3, color: C.ink3, align: 'right' });
  txt('ON GLIM', cx[2], sy + 160, { font: F.mono, weight: 500, size: 17, ls: 3, color: C.ink3, align: 'right' });
  perf(sy + 180, 1, sx + 36, sx + sw - 36);
  PRICE_ROWS.forEach(([m, mk, l, g], i) => {
    const y = sy + 236 + i * 60;
    txt(m, cx[0], y, { font: F.mono, weight: 600, size: 23 });
    txt(mk.toUpperCase(), cx[0], y + 22, { font: F.mono, weight: 500, size: 13, ls: 3, color: C.ink3 });
    txt(l, cx[1] + 130, y, { font: F.mono, weight: 500, size: 22, color: C.ink2, align: 'right' });
    txt(g, cx[2], y, { font: F.mono, weight: 600, size: 24, align: 'right' });
    if (i < PRICE_ROWS.length - 1) perf(y + 34, .5, sx + 36, sx + sw - 36);
  });
  txt('full list: glim.run/pricing', sx + sw / 2, sy + sh - 26, { font: F.mono, weight: 600, size: 20, ls: 2, color: C.ink2, align: 'center' });
}

// ================= POST 5 (video 16 s): one key =================
const CODE = [['from openai import OpenAI', 0], ['', 0], ['client = OpenAI(', 0], ['    base_url="https://glim.run/v1",', 1], ['    api_key="glim_••••••••3f9a",', 0], [')', 0], ['', 0], ['r = client.chat.completions.create(', 0], ['    model="@@",', 2], ['    messages=[{"role": "user", "content": "Hi"}],', 0], [')', 0]];
const SWAP = [['claude-sonnet-5.5', 'Anthropic', 6.2], ['gpt-6.2-sol', 'OpenAI', 7.8], ['gemini-4-hydrogen', 'Google', 9.4], ['grok-4.7', 'xAI', 11.0], ['deepseek-v4-pro', 'DeepSeek', 12.6]];
function post5(t) {
  const v = vis(t, .2, 14.2);
  if (v > 0) {
    ctx.save(); ctx.globalAlpha = v;
    caption([['One key.'], [['Every model.', C.red]]], 150, 330, .4, t, { size: 124, out: 13.8 });
    txt('OpenAI-compatible. Change one line.', 156, 545, { font: F.sans, weight: 500, size: 36, color: C.ink2, alpha: seg(t, 1.2, 1.6) * (1 - seg(t, 13.8, 14.2)) });
    // panel
    const px = 820, py = 170, pw = 960, ph = 600;
    ctx.save(); ctx.shadowColor = 'rgba(60,50,30,.18)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 18; ctx.fillStyle = '#1b1b18'; ctx.fillRect(px, py, pw, ph); ctx.restore();
    ctx.fillStyle = '#2a2a26'; ctx.fillRect(px, py, pw, 50);
    [0, 1, 2].forEach(i => { ctx.fillStyle = ['#d23f27', '#8a8a82', '#8a8a82'][i]; ctx.fillRect(px + 24 + i * 26, py + 19, 12, 12); });
    txt('app.py', px + pw / 2, py + 33, { font: F.mono, weight: 500, size: 18, ls: 2, color: '#aaa9a0', align: 'center' });
    const typed = seg(t, .8, 4.6), total = CODE.reduce((n, [l]) => n + l.replace('@@', SWAP[0][0]).length + 1, 0);
    let budget = Math.floor(typed * total), cur = 0;
    const idx = SWAP.reduce((k, s, i) => (t >= s[2] ? i : k), 0), sw = seg(t, SWAP[idx][2], SWAP[idx][2] + .5);
    CODE.forEach(([l, kind], i) => {
      const y = py + 110 + i * 42;
      let line = l;
      if (kind === 2) line = l.replace('@@', SWAP[idx][0]);
      const n = Math.max(0, Math.min(line.length, budget)); budget -= line.length + 1;
      let shown = line.slice(0, n);
      const col = kind === 1 ? '#f0a08f' : '#ecebe4';
      if (kind === 2 && n === line.length) {
        const pre = '    model="', w0 = txt(pre, px + 40, y, { font: F.mono, weight: 500, size: 25, color: '#ecebe4' });
        const name = SWAP[idx][0], k = idx ? Math.floor(eo(sw) * name.length) : name.length;
        ctx.fillStyle = 'rgba(210,63,39,.35)'; if (idx && sw < 1) ctx.fillRect(px + 40 + w0 - 4, y - 26, measure(name.slice(0, k), { font: F.mono, weight: 500, size: 25 }) + 8, 34);
        const w1 = txt(name.slice(0, k), px + 40 + w0, y, { font: F.mono, weight: 600, size: 25, color: '#ffb4a3' });
        txt('",', px + 40 + w0 + w1, y, { font: F.mono, weight: 500, size: 25, color: '#ecebe4' });
      } else txt(shown, px + 40, y, { font: F.mono, weight: 500, size: 25, color: col });
      if (n > 0 && n < line.length && Math.floor(t * 3) % 2 === 0) { const cw = measure(shown, { font: F.mono, weight: 500, size: 25 }); ctx.fillStyle = '#ecebe4'; ctx.fillRect(px + 42 + cw, y - 24, 13, 30); }
    });
    // response strip
    const rp = seg(t, 5.2, 5.6);
    if (rp > 0) {
      const ry = py + ph + 40; slip(px, ry, pw, 110);
      txt('200 OK', px + 40, ry + 66, { font: F.mono, weight: 600, size: 28, color: C.red, alpha: rp });
      txt(`answered by ${SWAP[idx][1]}  ·  receipt attached  ·  identity removed`, px + 190, ry + 64, { font: F.mono, weight: 500, size: 22, color: C.ink2, alpha: rp * (idx ? clamp(sw * 2) : 1) });
    }
    ctx.restore();
  }
  endCard(t, 14.25, 'One key.', '39 models.', 'glim.run/v1', 'OpenAI-compatible  ·  pay per call in USDC');
  wipes(t, [14.1]);
}

// ================= POST 6 (video 16 s): hold, charge, release =================
const LEDGER = [['HOLD', 'worst case: a 16,000-token reply', '−$0.707098', 2.2], ['CHARGE', '352 in · 106 out · list $0.007056 + 10%', '−$0.007762', 6.6], ['RELEASE', 'the rest goes straight back', '+$0.699336', 8.6]];
function money6(v) { return '$' + v.toFixed(6); }
function post6(t) {
  const v = vis(t, .2, 13.9);
  if (v > 0) {
    ctx.save(); ctx.globalAlpha = v;
    caption([['Pay for what'], [['you used.', C.red]]], 150, 330, .4, t, { size: 124, out: 13.5 });
    txt('Every call holds its worst case,', 156, 548, { font: F.sans, weight: 500, size: 34, color: C.ink2, alpha: seg(t, 1.1, 1.5) * (1 - seg(t, 13.5, 13.9)) });
    txt('charges the real cost, and releases the rest.', 156, 596, { font: F.sans, weight: 500, size: 34, color: C.ink2, alpha: seg(t, 1.3, 1.7) * (1 - seg(t, 13.5, 13.9)) });
    // balance meter
    const held = t < 2.2 ? 0 : t < 8.6 ? 0.707098 : 0, spent = t < 6.6 ? 0 : 0.007762;
    const avail = 2 - spent - held;
    const mx = 150, my = 700, mw = 640;
    txt('AVAILABLE', mx, my, { font: F.mono, weight: 600, size: 22, ls: 4, color: C.ink2, alpha: seg(t, 1.5, 1.9) * (1 - seg(t, 13.5, 13.9)) });
    txt(money6(avail), mx, my + 74, { font: F.mono, weight: 600, size: 64, color: held ? C.red : C.ink, alpha: seg(t, 1.5, 1.9) * (1 - seg(t, 13.5, 13.9)) });
    const ba = seg(t, 1.5, 1.9) * (1 - seg(t, 13.5, 13.9));
    ctx.save(); ctx.globalAlpha *= ba;
    ctx.strokeStyle = 'rgba(22,22,19,.35)'; ctx.lineWidth = 2; ctx.strokeRect(mx, my + 110, mw, 34);
    const hp = t < 2.2 ? 0 : t < 8.6 ? eo(seg(t, 2.2, 2.8)) : 1 - eo(seg(t, 8.6, 9.2));
    ctx.fillStyle = C.ink; ctx.fillRect(mx + 3, my + 113, (mw - 6) * (avail + held) / 2, 28);
    ctx.fillStyle = C.red; ctx.fillRect(mx + 3 + (mw - 6) * (2 - .707098 - spent) / 2, my + 113, (mw - 6) * .707098 / 2 * hp, 28);
    txt(t >= 2.2 && t < 8.6 ? 'held for this call' : 'your balance', mx, my + 180, { font: F.mono, weight: 500, size: 20, ls: 2, color: t >= 2.2 && t < 8.6 ? C.red : C.ink3 });
    ctx.restore();
    // ledger slip
    const sx = 900, sy = 130, sw = 880, feed = eo(seg(t, .6, 2)), sh = 120 + feed * 720;
    slip(sx, sy, sw, sh); ctx.save(); ctx.beginPath(); ctx.rect(sx, sy, sw, sh); ctx.clip();
    slipHead(sx + 50, sy + 70, 'LEDGER', 'one chat call · claude-fable-5.2');
    perf(sy + 130, 1, sx + 40, sx + sw - 40);
    row(sx + 50, sy + 196, sw - 100, 'BALANCE', '$2.000000', { alpha: seg(t, 1.2, 1.5) });
    LEDGER.forEach(([k, d, a2, t0], i) => {
      const y = sy + 290 + i * 120, p = seg(t, t0, t0 + .35); if (p <= 0) return;
      perf(y - 56, .6 * p, sx + 40, sx + sw - 40);
      txt(k, sx + 50, y, { font: F.mono, weight: 600, size: 30, ls: 4, color: i === 2 ? C.ink : C.red, alpha: p });
      txt(a2, sx + sw - 50, y, { font: F.mono, weight: 600, size: 34, align: 'right', alpha: p });
      txt(d, sx + 50, y + 40, { font: F.mono, weight: 500, size: 20, ls: 1, color: C.ink3, alpha: p });
    });
    // streaming tokens between hold and charge
    const sp = seg(t, 3.2, 6.4);
    if (sp > 0 && t < 6.6) { const n = Math.floor(sp * 106); txt(`streaming reply · ${n} tokens`, sx + 50, sy + 430, { font: F.mono, weight: 500, size: 22, color: C.ink2 }); }
    const fp = seg(t, 10, 10.35);
    if (fp > 0) { perf(sy + 600, fp, sx + 40, sx + sw - 40); row(sx + 50, sy + 670, sw - 100, 'NEW BALANCE', '$1.992238', { vs: 40, alpha: fp }); }
    ctx.restore();
    stamp(sx + sw - 230, sy + 770, 10.6, t, 'SETTLED', null, { size: 40, rot: -7 });
    ctx.restore();
  }
  endCard(t, 14, 'Held. Used.', 'The rest, released.', 'glim.run', 'list price + 10%  ·  every call, on a receipt');
  wipes(t, [13.9]);
}


// ================= ARTICLE IMAGES =================
// 7: cover, drawn inside the 5:2 band y 156..924 (cropped after export)
function art7() {
  const y0 = 156;
  ctx.save(); ctx.fillStyle = 'rgba(22,22,19,.06)'; ctx.restore();
  logo(250, y0 + 150, 13, 0, 99);
  txt('glim', 400, y0 + 205, { size: 140 });
  txt('Your question.', 150, y0 + 420, { size: 150 });
  txt('Never your identity.', 150, y0 + 570, { size: 150, color: C.red });
  txt('Private AI inference, priced in the open.  ·  glim.run', 156, y0 + 680, { font: F.mono, weight: 600, size: 28, ls: 3, color: C.ink2 });
  // mascot on a printed moon
  printDots((c, w, h) => {
    const mx = w * .79, my = h * .44, R = h * .2;
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const d = Math.hypot(x, y) / R; if (d > 1) continue;
      const n = noise2(x * .16 + 3, y * .16) * .7 + noise2(x * .45, y * .45 + 9) * .3;
      c.fillStyle = `rgba(90,63,201,${(.18 + n * .4) * (1 - d * .3)})`; c.fillRect((mx + x) | 0, (my + y) | 0, 1, 1); }
  });
  voxels(GLIM, 1500, 470, 17, .9);
  stamp(1530, 760, 0, 99, 'IDENTITY REMOVED', 'NO COPY KEPT', { size: 30, rot: -8 });
}
// 8: how a request travels
function art8() {
  caption([['How a request travels.']], 150, 220, 0, 99, { size: 100 });
  txt('Left to right: what each step holds. Your identity stops at Glim.', 156, 290, { font: F.sans, weight: 500, size: 32, color: C.ink2 });
  const B = [
    ['YOU', ['prompt', 'wallet', 'IP address', 'device'], [0, 1, 1, 1]],
    ['GLIM', ['checks your balance', 'holds the worst case', 'strips identity', 'pooled provider key'], [0, 0, 1, 0]],
    ['PROVIDER', ['OpenRouter', 'or Anthropic', 'sees: prompt only', 'caller: Glim'], [0, 0, 0, 0]],
    ['MODEL', ['Claude · GPT', 'Gemini · Grok', 'DeepSeek · Qwen', '39 models in all'], [0, 0, 0, 0]],
  ];
  const bw = 360, gap = 80, x0 = (W - (4 * bw + 3 * gap)) / 2, y = 400, bh = 380;
  B.forEach(([h, lines, red], i) => {
    const x = x0 + i * (bw + gap);
    slip(x, y, bw, bh);
    txt(h, x + 36, y + 64, { font: F.mono, weight: 600, size: 30, ls: 6, color: i === 1 ? C.red : C.ink });
    perf(y + 92, 1, x + 26, x + bw - 26);
    lines.forEach((l, k) => txt(l, x + 36, y + 150 + k * 56, { font: F.mono, weight: red[k] ? 600 : 500, size: 24, color: red[k] ? C.red : C.ink2 }));
    if (i < 3) { const ax = x + bw + 14, ay = y + bh / 2; ctx.fillStyle = C.red; ctx.beginPath(); ctx.moveTo(ax, ay - 18); ctx.lineTo(ax + 44, ay); ctx.lineTo(ax, ay + 18); ctx.closePath(); ctx.fill(); }
  });
  // return path
  const ry = y + bh + 90, xa = x0 + bw / 2, xb = x0 + 3 * (bw + gap) + bw / 2;
  ctx.strokeStyle = C.ink; ctx.lineWidth = 3; ctx.setLineDash([12, 10]);
  ctx.beginPath(); ctx.moveTo(xb, y + bh + 20); ctx.lineTo(xb, ry); ctx.lineTo(xa, ry); ctx.lineTo(xa, y + bh + 30); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = C.ink; ctx.beginPath(); ctx.moveTo(xa - 16, y + bh + 44); ctx.lineTo(xa, y + bh + 16); ctx.lineTo(xa + 16, y + bh + 44); ctx.closePath(); ctx.fill();
  const lab = 'ANSWER + RECEIPT  ·  settled to the micro-dollar  ·  nothing kept';
  const lw = measure(lab, { font: F.mono, weight: 600, size: 22, ls: 3 }) + 40;
  ctx.fillStyle = C.paper; ctx.fillRect(W / 2 - lw / 2, ry - 22, lw, 44);
  txt(lab, W / 2, ry + 8, { font: F.mono, weight: 600, size: 22, ls: 3, align: 'center' });
}
// 10: what we keep
function art10() {
  caption([['What we keep.'], [['What we never keep.', C.red]]], 150, 200, 0, 99, { size: 96 });
  const y0 = 330, w = 780, h = 590, xa = 150, xb = W - 150 - w;
  slip(xa, y0, w, h); slip(xb, y0, w, h);
  slipHead(xa + 46, y0 + 66, 'KEPT', 'the minimum to run your account');
  slipHead(xb + 46, y0 + 66, 'NEVER STORED', 'not on disk, not in logs');
  perf(y0 + 122, 1, xa + 36, xa + w - 36); perf(y0 + 122, 1, xb + 36, xb + w - 36);
  const K = [['Wallet address', 'as a SHA-256 hash'], ['Deposits', 'tx hash, amount, block'], ['API keys', 'hash only, until revoked'], ['Usage rows', '90 days, then daily totals'], ['Error logs', 'no content, 7 days']];
  const N = [['Your prompts', 'sent to the model, then gone'], ['Model replies', 'streamed to you, not saved'], ['Generated images', 'held 1 hour for download'], ['IP address', 'rate limits, in memory only'], ['Name, email, card', 'never asked for']];
  [[K, xa, C.ink], [N, xb, C.red]].forEach(([L, x, col]) => L.forEach(([a, b2], i) => {
    const y = y0 + 186 + i * 86;
    txt(a, x + 46, y, { font: F.mono, weight: 600, size: 27, color: col });
    txt(b2, x + 46, y + 34, { font: F.mono, weight: 500, size: 20, ls: 1, color: C.ink3 });
    if (i < L.length - 1) perf(y + 54, .55, x + 36, x + w - 36);
  }));
  txt('Your chat history lives in your browser. Export or wipe it any time.', W / 2, y0 + h + 58, { font: F.sans, weight: 500, size: 28, color: C.ink2, align: 'center' });
}


// ================= TOKEN LAUNCH VIDEO (22 s). Contract address via ?ca=0x... =================
const CA = (Q.get('ca') || '').trim();
const fmtInt = n => Math.round(n).toLocaleString('en-US');
function tok1(t) {
  const v = vis(t, .3, 5.1); if (v <= 0) return;
  ctx.save(); ctx.globalAlpha = v;
  const cx = W / 2, sw = 1000, sx = cx - sw / 2, sy = 150, feed = eo(seg(t, .4, 2.2)), sh = 100 + feed * 640;
  slip(sx, sy, sw, sh);
  ctx.fillStyle = C.ink; ctx.fillRect(sx - 30, sy - 30, sw + 60, 34); ctx.fillStyle = '#2c2c28'; ctx.fillRect(sx - 30, sy, sw + 60, 6);
  ctx.save(); ctx.beginPath(); ctx.rect(sx, sy + 6, sw, sh); ctx.clip();
  const base = sy + sh - 740;
  txt('GLIM  ·  TOKEN LAUNCH', cx, base + 90, { font: F.mono, weight: 600, size: 28, ls: 8, align: 'center' });
  perf(base + 125, 1, sx + 40, sx + sw - 40);
  txt('$GLIM', cx, base + 420, { size: 300, align: 'center' });
  perf(base + 480, 1, sx + 40, sx + sw - 40);
  [['PAIR', 'GLIM / USDC'], ['CHAIN', 'Elysium'], ['LAUNCHPAD', 'Montra']].forEach(([k, v2], i) => row(sx + 60, base + 545 + i * 56, sw - 120, k, v2, { alpha: seg(t, 1.6 + i * .2, 1.9 + i * .2) }));
  ctx.restore();
  stamp(cx + 420, sy + 120, 2.6, t, 'LIVE NOW', null, { size: 60, rot: -9 });
  ctx.restore();
  const fp = eio(seg(t, 2.8, 4.8)), mx = lerp(-200, W + 200, fp), my = 900 - Math.sin(fp * Math.PI) * 120;
  if (fp > 0 && fp < 1) voxels(GLIM, mx, my, 11, .72 + .28 * Math.cos(t * 10));
}
function tok2(t) {
  const v = vis(t, 5.2, 10.05); if (v <= 0) return;
  ctx.save(); ctx.globalAlpha = v;
  caption([['The token'], [['behind the meter.', C.red]]], 150, 330, 5.35, t, { size: 120, out: 9.6 });
  txt('Every model on Glim, one token behind it.', 156, 530, { font: F.sans, weight: 500, size: 34, color: C.ink2, alpha: seg(t, 6, 6.4) * (1 - seg(t, 9.6, 10)) });
  const n = 1e9 * eo(seg(t, 5.8, 8));
  txt('SUPPLY', 156, 680, { font: F.mono, weight: 600, size: 26, ls: 6, color: C.ink2, alpha: seg(t, 5.7, 6) });
  txt(fmtInt(n), 150, 820, { font: F.mono, weight: 600, size: 120, alpha: seg(t, 5.7, 6) });
  const chips = ['FIXED SUPPLY', 'NO MINTING', 'LIQUIDITY LOCKED AT LAUNCH'];
  let x = 156; chips.forEach((c, i) => { const p = seg(t, 8.1 + i * .25, 8.4 + i * .25); if (p <= 0) return; const w = measure(c, { font: F.mono, weight: 600, size: 22, ls: 4 }) + 36;
    ctx.save(); ctx.globalAlpha *= p; ctx.strokeStyle = i === 2 ? C.red : C.ink; ctx.lineWidth = 2; ctx.strokeRect(x, 880, w, 52); txt(c, x + 18, 915, { font: F.mono, weight: 600, size: 22, ls: 4, color: i === 2 ? C.red : C.ink }); ctx.restore(); x += w + 16; });
  // right: printed coin of dots
  printDots((c, w, h) => { const mx = w * .76, my = h * .5, R = h * .26, sp = t * .6;
    for (let y = -R; y <= R; y++) for (let x2 = -R; x2 <= R; x2++) { const d = Math.hypot(x2, y) / R; if (d > 1) continue;
      const ring = d > .86 ? .9 : .35 + noise2(x2 * .2 + sp, y * .2) * .35; c.fillStyle = `rgba(90,63,201,${ring})`; c.fillRect((mx + x2) | 0, (my + y) | 0, 1, 1); } }, seg(t, 5.4, 6));
  txt('$', W * .76, H * .5 + 90, { size: 300, align: 'center', color: C.slip, alpha: seg(t, 5.8, 6.3) });
  ctx.restore();
}
function tok3(t) {
  const v = vis(t, 10.25, 14.65); if (v <= 0) return;
  ctx.save(); ctx.globalAlpha = v;
  caption([[['3% ', C.red], ['on every swap.', C.ink]]], 150, 300, 10.4, t, { size: 130, out: 14.2 });
  txt('Fixed in the contract. Nobody can change the rate or the split.', 156, 390, { font: F.sans, weight: 500, size: 34, color: C.ink2, alpha: seg(t, 11, 11.4) * (1 - seg(t, 14.2, 14.6)) });
  const parts = [[.25, 'BURNED', 'supply only goes down', C.ink], [.75, 'HOLDER CREDIT', 'paid every hour', C.red], [2, 'DEVELOPMENT', 'servers, models, team', C.violet]];
  const bx = 150, bw = W - 300, by = 520, bh = 110, gap = 10, tot = 3, usable = bw - gap * 2;
  let x = bx;
  parts.forEach(([pct, lab, sub, col], i) => {
    const w = usable * pct / tot, p = eo(seg(t, 11.3 + i * .45, 11.9 + i * .45));
    ctx.fillStyle = 'rgba(22,22,19,.08)'; ctx.fillRect(x, by, w, bh);
    ctx.save(); ctx.beginPath(); ctx.rect(x, by, w * p, bh); ctx.clip();
    ctx.fillStyle = col; for (let k = 0; k < w; k += 6) ctx.fillRect(x + k, by, 4, bh);
    ctx.restore();
    const lp = seg(t, 11.7 + i * .45, 12 + i * .45), lx = bx + i * (bw / 3);
    ctx.save(); ctx.globalAlpha *= lp; ctx.fillStyle = col; ctx.fillRect(lx, by + bh + 46, 22, 22); ctx.restore();
    txt(pct + '%', lx + 40, by + bh + 70, { font: F.mono, weight: 600, size: 56, color: col, alpha: lp });
    txt(lab, lx, by + bh + 130, { font: F.mono, weight: 600, size: 24, ls: 4, alpha: lp });
    txt(sub, lx, by + bh + 166, { font: F.mono, weight: 500, size: 20, ls: 1, color: C.ink3, alpha: lp });
    x += w + gap;
  });
  ctx.restore();
}
function tok4(t) {
  const v = vis(t, 14.85, 18.65); if (v <= 0) return;
  ctx.save(); ctx.globalAlpha = v;
  caption([['Hold $GLIM.'], [['Earn credit every hour.', C.red]]], 150, 300, 15, t, { size: 110, out: 18.2 });
  txt('Wallets holding about $20 or more share 0.75% of every swap.', 156, 495, { font: F.sans, weight: 500, size: 32, color: C.ink2, alpha: seg(t, 15.6, 16) * (1 - seg(t, 18.2, 18.6)) });
  txt('Paid each hour as platform credit, spendable on any model.', 156, 541, { font: F.sans, weight: 500, size: 32, color: C.ink2, alpha: seg(t, 15.8, 16.2) * (1 - seg(t, 18.2, 18.6)) });
  // 24 hour cells lighting up
  const cx0 = 156, cy = 640, cw = 60, cg = 10, lit = Math.floor(seg(t, 15.6, 18) * 24);
  for (let i = 0; i < 24; i++) {
    const x = cx0 + (i % 12) * (cw + cg), y = cy + Math.floor(i / 12) * (cw + cg);
    ctx.fillStyle = i < lit ? C.red : 'rgba(22,22,19,.08)'; ctx.fillRect(x, y, cw, cw);
  }
  txt('SWEEP', 1120, 700, { font: F.mono, weight: 600, size: 22, ls: 6, color: C.ink2 });
  txt('EVERY HOUR', 1120, 790, { font: F.mono, weight: 600, size: 64 });
  txt('top of the hour, on Glim', 1120, 835, { font: F.mono, weight: 500, size: 22, color: C.ink3 });
  ctx.restore();
}
function tok5(t) {
  const t0 = 18.8, a = seg(t, t0, t0 + .45); if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  logo(W / 2 - 30, 250, 12, t0 - .2, Math.max(t, t0 + .6));
  txt('$GLIM is live.', W / 2, 470, { size: 140, align: 'center', alpha: eo(seg(t, t0 + .2, t0 + .7)) });
  txt('On Montra, on Elysium.', W / 2, 590, { size: 100, align: 'center', color: C.red, alpha: eo(seg(t, t0 + .4, t0 + .9)) });
  const label = CA ? 'CA  ' + CA : 'CA  ·  POSTED ON @glimrun';
  const fs = CA ? 30 : 32, lw = measure(label, { font: F.mono, weight: 600, size: fs, ls: CA ? 2 : 6 }) + 70, hp = seg(t, t0 + .8, t0 + 1.2);
  ctx.globalAlpha *= hp;
  ctx.fillStyle = C.ink; ctx.fillRect(W / 2 - lw / 2, 680, lw, 76);
  txt(label, W / 2, 730, { font: F.mono, weight: 600, size: fs, ls: CA ? 2 : 6, color: C.paper, align: 'center' });
  txt('Only trust the contract posted by @glimrun and on glim.run/token.  Not financial advice.', W / 2, 830, { font: F.mono, weight: 500, size: 22, ls: 1, color: C.ink2, align: 'center' });
  txt('glim.run', W / 2, 900, { font: F.mono, weight: 600, size: 30, ls: 6, align: 'center' });
  ctx.restore();
  stamp(W / 2 + 560, 330, 19.6, t, 'LIVE', null, { size: 56, rot: -10 });
}
function tokenVideo(t) { tok1(t); tok2(t); tok3(t); tok4(t); tok5(t); wipes(t, [5.05, 10.1, 14.7, 18.65]); }


// 15-second cut of the token video: same scenes, re-timed; the hourly-credit scene is skipped.
const K15 = [[0, 0], [4.4, 5.05], [7.4, 10.05], [10.6, 14.65], [10.6001, 18.65], [15, 22]];
function map15(t) { for (let i = 1; i < K15.length; i++) { const [a, A] = K15[i - 1], [b, B] = K15[i]; if (t <= b) return A + (B - A) * (t - a) / (b - a); } return 22; }
function tokenVideo15(t) { const T = map15(t); tok1(T); tok2(T); tok3(T); tok5(T); wipes(T, [5.05, 10.1, 18.65]); }


// Simple 15-second token video: receipt + LIVE NOW, one big line, end card with the contract address.
function simpleMid(t) {
  const v = vis(t, 4.9, 9.4, .3, .4); if (v <= 0) return;
  ctx.save(); ctx.globalAlpha = v;
  const p1 = eo(seg(t, 5, 5.6)), p2 = eo(seg(t, 5.5, 6.1));
  txt('$GLIM', W / 2, 520 + (1 - p1) * 40, { size: 330, align: 'center', alpha: p1 });
  txt('IS LIVE.', W / 2, 760 + (1 - p2) * 40, { size: 200, align: 'center', color: C.red, alpha: p2 });
  txt('MONTRA  ·  ELYSIUM', W / 2, 880, { font: F.mono, weight: 600, size: 32, ls: 10, color: C.ink2, align: 'center', alpha: seg(t, 6.3, 6.8) });
  ctx.restore();
  const fp = eio(seg(t, 5.2, 8.8)), mx = lerp(-200, W + 200, fp), my = 230 + Math.sin(fp * Math.PI * 2) * 40;
  if (fp > 0 && fp < 1) voxels(GLIM, mx, my, 12, .72 + .28 * Math.cos(t * 10));
}
function tokenSimple(t) {
  if (t < 5.05) tok1(t * 5.1 / 4.8);
  simpleMid(t);
  if (t >= 9.2) tok5(18.65 + (t - 9.2) * (3.35 / 5.8));
  wipes(t, [4.85, 9.25]);
}

const POSTS = {
  2: { title: 'WHAT THE MODEL SEES', dur: 1, still: true, draw: () => post2() },
  3: { title: 'THREE STEPS', dur: 16, draw: post3, cues: { ticks: [[.4, 2.2], [5.3, 7], [10.3, 11.9]], stamps: [3.2, 8.55], whoosh: [5.05, 10.05, 14.15], pings: [7.4, 7.6, 7.8, 8.0, 8.2], beatFrom: 5.2, end: 14.3 } },
  4: { title: 'PRICED IN THE OPEN', dur: 1, still: true, draw: () => post4() },
  5: { title: 'ONE KEY', dur: 16, draw: post5, cues: { ticks: [[.8, 4.6]], stamps: [], whoosh: [14.1], pings: SWAP.slice(1).map(s => s[2]), beatFrom: 5.2, end: 14.25 } },
  13: { title: '$GLIM  ·  LIVE', dur: 15, draw: tokenSimple, cues: { ticks: [[.4, 2.1]], stamps: [2.45, 5.5, 10.7], whoosh: [4.85, 9.25], pings: [6.3, 6.45], beatFrom: 2.45, end: 9.25 } },
  12: { title: '$GLIM  ·  LIVE', dur: 15, draw: tokenVideo15, cues: { ticks: [[.35, 1.9]], stamps: [2.27, 11.85], whoosh: [4.4, 7.4, 10.6], pings: [6.23, 6.38, 6.53, 8.27, 8.58, 8.9], beatFrom: 2.27, end: 10.6 } },
  11: { title: '$GLIM  ·  LIVE', dur: 22, draw: tokenVideo, cues: { ticks: [[.4, 2.2]], stamps: [2.6, 19.6], whoosh: [5.05, 10.1, 14.7, 18.65], pings: [8.1, 8.35, 8.6, 11.3, 11.75, 12.2], beatFrom: 2.6, end: 18.8 } },
  7: { title: 'ARTICLE', dur: 1, still: true, nochrome: true, draw: () => art7() },
  8: { title: 'HOW A REQUEST TRAVELS', dur: 1, still: true, draw: () => art8() },
  9: { title: 'HOLD · CHARGE · RELEASE', dur: 1, still: true, draw: () => post6(12.5) },
  10: { title: 'WHAT WE KEEP', dur: 1, still: true, draw: () => art10() },
  6: { title: 'HOLD · CHARGE · RELEASE', dur: 16, draw: post6, cues: { ticks: [[.6, 2]], stamps: [10.6], whoosh: [13.9], pings: [2.2, 6.6, 8.6, 10], beatFrom: 2.2, end: 14 } },
};
const P = POSTS[PN];
DUR = P.dur;
function render(t) {
  if (P.still) t = 99;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(paper, 0, 0);
  P.draw(t);
  if (!P.nochrome) chromeP(t, P.title, P.dur, P.still);
  if (!P.still) {
    const fin = seg(t, 0, .35); if (fin < 1) { ctx.fillStyle = `rgba(241,241,236,${1 - fin})`; ctx.fillRect(0, 0, W, H); }
    const fo = seg(t, DUR - .5, DUR); if (fo > 0) { ctx.fillStyle = `rgba(241,241,236,${fo * .0})`; ctx.fillRect(0, 0, W, H); }
  }
}

// ---------- soundtrack from cues (OfflineAudioContext, 48 kHz stereo) ----------
async function soundtrack() {
  const cu = P.cues, rate = 48000, ac = new OfflineAudioContext(2, rate * DUR, rate);
  const master = ac.createGain(); master.gain.value = .9;
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; master.connect(comp); comp.connect(ac.destination);
  const verb = ac.createConvolver(); { const len = rate * 2.2, b = ac.createBuffer(2, len, rate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (hash(i * .37 + c) * 2 - 1) * Math.pow(1 - i / len, 3); } verb.buffer = b; }
  const wet = ac.createGain(); wet.gain.value = .22; verb.connect(wet); wet.connect(master);
  const noiseBuf = (() => { const b = ac.createBuffer(1, rate, rate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = hash(i * .731) * 2 - 1; return b; })();
  const tone = (f, t, dur, type, vol, o = {}) => {
    const osc = ac.createOscillator(), g = ac.createGain(), lp = ac.createBiquadFilter();
    osc.type = type; osc.frequency.setValueAtTime(f, t); if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    lp.type = 'lowpass'; lp.frequency.value = o.lp || 6000;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + (o.att || .01)); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    osc.connect(lp); lp.connect(g); g.connect(master); if (o.verb) g.connect(verb);
    osc.start(t); osc.stop(t + dur + .05);
  };
  const noise = (t, dur, vol, o = {}) => {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; f.type = o.type || 'bandpass'; f.frequency.setValueAtTime(o.f || 3000, t); if (o.fto) f.frequency.exponentialRampToValueAtTime(o.fto, t + dur); f.Q.value = o.q || 1;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + (o.att || .003)); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(master); if (o.verb) g.connect(verb);
    s.start(t, hash(t) * .5); s.stop(t + dur + .05);
  };
  const BPM = 100, beat = 60 / BPM, note = m => 440 * Math.pow(2, (m - 69) / 12);
  const chords = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]];
  for (let b = 0; b * beat * 4 < DUR; b++) {
    const t0 = b * beat * 4, ch = chords[b % 4];
    ch.forEach(m => tone(note(m), t0, beat * 4.2, 'sawtooth', t0 < cu.beatFrom ? .022 : .035, { lp: 1200, att: .4, verb: true }));
    if (t0 >= cu.beatFrom - .1) tone(note(ch[0] - 24), t0, beat * 3.8, 'triangle', .13, { lp: 400 });
  }
  for (let t = cu.beatFrom; t < cu.end; t += beat) {
    const k = Math.round((t - cu.beatFrom) / beat);
    tone(140, t, .22, 'sine', .5, { to: 42 });
    if (k % 2) noise(t, .12, .11, { type: 'highpass', f: 1800 });
    noise(t + beat / 2, .04, .05, { type: 'highpass', f: 8000 });
  }
  cu.ticks.forEach(([a, b]) => { for (let t = a; t < b; t += 1 / 25) if (hash(t * 91) > .2) noise(t, .012, .09, { f: 4200 + hash(t) * 1500, q: 6 }); });
  cu.stamps.forEach(t => { tone(160, t, .45, 'sine', .9, { to: 38 }); noise(t, .18, .45, { type: 'lowpass', f: 900 }); noise(t, .5, .08, { f: 500, verb: true }); });
  cu.whoosh.forEach(t => noise(t - .1, .7, .22, { f: 400, fto: 6000, q: .8, att: .25, verb: true }));
  cu.pings.forEach((t, i) => tone(note(81 + [0, 3, 5, 7, 10, 12][i % 6]), t, .35, 'sine', .11, { verb: true }));
  [48, 55, 60, 64, 67].forEach(m => tone(note(m), cu.end, DUR - cu.end, 'triangle', .07, { lp: 3000, att: .3, verb: true }));
  for (let i = 0; i < 8; i++) tone(note(84 + [0, 4, 7, 12, 16][i % 5]), cu.end + .1 + i * .07, .4, 'sine', .06, { verb: true });
  master.gain.setValueAtTime(.9, DUR - 1); master.gain.linearRampToValueAtTime(0, DUR);
  const buf = await ac.startRendering();
  const ch = 2, len = buf.length, dv = new DataView(new ArrayBuffer(44 + len * ch * 2)), ws = (o, s) => [...s].forEach((c, i) => dv.setUint8(o + i, c.charCodeAt(0)));
  ws(0, 'RIFF'); dv.setUint32(4, 36 + len * ch * 2, true); ws(8, 'WAVE'); ws(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, ch, true);
  dv.setUint32(24, rate, true); dv.setUint32(28, rate * ch * 2, true); dv.setUint16(32, ch * 2, true); dv.setUint16(34, 16, true); ws(36, 'data'); dv.setUint32(40, len * ch * 2, true);
  const L = buf.getChannelData(0), R = buf.getChannelData(1); let o = 44;
  for (let i = 0; i < len; i++) for (const d of [L, R]) { const v = Math.max(-1, Math.min(1, d[i])); dv.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true); o += 2; }
  return new Uint8Array(dv.buffer);
}

window.ready = (async () => {
  await Promise.all(['700 100px "Archivo Narrow"', '600 30px "IBM Plex Mono"', '500 30px "IBM Plex Mono"', '500 30px "IBM Plex Sans"'].map(f => document.fonts.load(f)));
  render(0);
})();
window.render = render; window.soundtrack = soundtrack; window.POST = { dur: DUR, still: !!P.still };
