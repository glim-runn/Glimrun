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
  [['PAIR', 'GLIM / HYPE'], ['CHAIN', 'Elysium'], ['LAUNCHPAD', 'Montra']].forEach(([k, v2], i) => row(sx + 60, base + 545 + i * 56, sw - 120, k, v2, { alpha: seg(t, 1.6 + i * .2, 1.9 + i * .2) }));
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


// ================= BATCH 2: posts 20-29 =================
const MLOGO = {};
const logosReady = Promise.all(Object.entries(typeof MAKER_SVG === 'object' ? MAKER_SVG : {}).map(([k, src]) => new Promise(r => { const im = new Image(); im.onload = () => { MLOGO[k] = im; r(); }; im.onerror = r; im.src = src; })));
function mlogo(name, x, y, s, alpha = 1) { const im = MLOGO[name.toLowerCase()]; if (!im) return; ctx.save(); ctx.globalAlpha *= alpha; ctx.drawImage(im, x, y, s, s); ctx.restore(); }
function box(x, y, w, h, o = {}) { ctx.save(); ctx.globalAlpha *= o.alpha ?? 1; ctx.fillStyle = o.fill || C.slip; ctx.shadowColor = 'rgba(60,50,30,.12)'; ctx.shadowBlur = o.shadow ?? 24; ctx.shadowOffsetY = 10; ctx.fillRect(x, y, w, h); ctx.restore(); if (o.stroke) { ctx.save(); ctx.globalAlpha *= o.alpha ?? 1; ctx.strokeStyle = o.stroke; ctx.lineWidth = o.lw || 2; ctx.strokeRect(x + 1, y + 1, w - 2, h - 2); ctx.restore(); } }
function strike(x, y, w, p) { if (p <= 0) return; ctx.save(); ctx.strokeStyle = C.red; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w * p, y); ctx.stroke(); ctx.restore(); }
function sub(s, x, y, a = 1, size = 34) { txt(s, x, y, { font: F.sans, weight: 500, size, color: C.ink2, alpha: a }); }

// 20 (image): makers wall
const MAKER_ROWS = [['Anthropic', 11, 'Fable · Opus · Sonnet · Haiku'], ['Google', 7, 'Gemini 4 · Nano Banana'], ['OpenAI', 5, 'GPT-6.2 · GPT-6 · GPT Image'], ['xAI', 2, 'Grok 4.7 · Grok 4.20'], ['DeepSeek', 2, 'V4 Pro · V4.1 Flash'], ['Alibaba', 2, 'Qwen4 Max · Qwen3.8 Flash'], ['Moonshot', 2, 'Kimi K3.1 Pro · Kimi K3'], ['Zhipu', 2, 'GLM 5.3 Prime · Flash'], ['Mistral', 2, 'Large 4 · Small 4'], ['Meta', 2, 'Llama 4 Maverick · Scout'], ['MiniMax', 2, 'M3 · M3.1 Flash']];
function p20() {
  caption([[['39 ', C.red], ['models.', C.ink]], ['11 makers.'], [['One key.', C.red]]], 150, 250, 0, 99, { size: 110 });
  sub('Chat and image models from every major lab,', 156, 610); sub('behind one wallet sign-in and one balance.', 156, 656);
  txt('glim.run', 156, 760, { font: F.mono, weight: 600, size: 30, ls: 6 });
  const gx = 930, gy = 150, cw = 410, ch = 112, g = 16;
  MAKER_ROWS.forEach(([n, c, d], i) => {
    const col = i % 2, rowi = Math.floor(i / 2), x = gx + col * (cw + g), y = gy + rowi * (ch + g);
    box(x, y, cw, ch);
    mlogo(n, x + 26, y + 30, 52);
    txt(n, x + 100, y + 52, { font: F.sans, weight: 500, size: 30 });
    txt(`${c} model${c > 1 ? 's' : ''}`, x + cw - 24, y + 52, { font: F.mono, weight: 600, size: 20, color: C.red, align: 'right' });
    txt(d, x + 100, y + 86, { font: F.mono, weight: 500, size: 16, color: C.ink3 });
  });
}

// 21 (image): no sign-up
function p21() {
  caption([['No email.'], ['No password.'], [['No card.', C.red]]], 150, 230, 0, 99, { size: 110 });
  sub('Sign in by signing one message', 156, 590); sub('with your wallet. It costs nothing', 156, 636); sub('and sends no transaction.', 156, 682);
  const sx = 1010, sy = 120, sw = 760, sh = 420;
  slip(sx, sy, sw, sh); slipHead(sx + 46, sy + 64, 'A TYPICAL SIGN-UP', 'what most AI apps ask for');
  perf(sy + 118, 1, sx + 36, sx + sw - 36);
  ['Full name', 'Email address', 'Phone number', 'Password', 'Credit card'].forEach((f, i) => { const y = sy + 170 + i * 50; txt(f, sx + 46, y, { font: F.mono, weight: 500, size: 24, color: C.ink2 }); ctx.strokeStyle = C.line; ctx.lineWidth = 2; ctx.strokeRect(sx + 330, y - 28, 384, 38); strike(sx + 40, y - 8, sw - 80, 1); });
  const ty = 590; slip(sx, ty, sw, 380); slipHead(sx + 46, ty + 64, 'GLIM SIGN-IN', 'the whole form');
  perf(ty + 118, 1, sx + 36, sx + sw - 36);
  ['Sign in to Glim', 'This signature proves you own this wallet.', 'It costs nothing and sends no transaction.'].forEach((l, i) => txt(l, sx + 46, ty + 172 + i * 44, { font: F.mono, weight: i ? 500 : 600, size: i ? 22 : 26 }));
  stamp(sx + sw - 160, ty + 330, 0, 99, 'SIGNED', null, { size: 36, rot: -8 });
}

// 22 (image): history on your device
function p22() {
  caption([['Your chats live'], [['on your device.', C.red]]], 150, 230, 0, 99, { size: 110 });
  sub('Glim Chat keeps your history in your own browser.', 156, 430); sub('Export it or wipe it whenever you want.', 156, 476);
  // browser window
  const bx = 150, by = 560, bw = 820, bh = 400;
  box(bx, by, bw, bh); ctx.fillStyle = '#e4e4dc'; ctx.fillRect(bx, by, bw, 44);
  [0, 1, 2].forEach(i => { ctx.fillStyle = i ? '#b9b9b0' : C.red; ctx.fillRect(bx + 18 + i * 22, by + 16, 12, 12); });
  txt('YOUR BROWSER  ·  this device only', bx + 110, by + 29, { font: F.mono, weight: 600, size: 16, ls: 3, color: C.ink2 });
  ['Pitch deck outline', 'Contract summary', 'Trip to Lisbon', 'SQL for monthly report', 'Birthday poem'].forEach((c, i) => { const y = by + 100 + i * 52; ctx.fillStyle = i ? 'rgba(22,22,19,.05)' : 'rgba(210,63,39,.10)'; ctx.fillRect(bx + 24, y - 30, 470, 42); txt(c, bx + 44, y - 2, { font: F.sans, weight: 500, size: 22, color: C.ink }); });
  [['Export', C.ink], ['Wipe', C.red]].forEach(([l, col], i) => { const x = bx + 540, y = by + 90 + i * 70; ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.strokeRect(x, y, 240, 50); txt(l, x + 120, y + 33, { font: F.mono, weight: 600, size: 22, ls: 4, color: col, align: 'center' }); });
  txt('stored in localStorage', bx + 540, by + 300, { font: F.mono, weight: 500, size: 18, color: C.ink3 });
  // server slip
  const sx = 1100, sy = 300, sw = 670, sh = 560;
  slip(sx, sy, sw, sh); slipHead(sx + 46, sy + 64, 'GLIM SERVER', 'what it keeps of your chats');
  perf(sy + 118, 1, sx + 36, sx + sw - 36);
  [['Prompts', 'NOT STORED'], ['Replies', 'NOT STORED'], ['Chat history', 'NOT STORED'], ['Usage row', 'model, tokens, cost']].forEach(([k, v], i) => { const y = sy + 180 + i * 70; row(sx + 46, y, sw - 92, k, v, { vs: i < 3 ? 26 : 22, color: i < 3 ? C.red : C.ink2 }); if (i < 3) perf(y + 26, .55, sx + 36, sx + sw - 36); });
  txt('usage rows: 90 days, then daily totals', sx + 46, sy + sh - 40, { font: F.mono, weight: 500, size: 18, color: C.ink3 });
}

// 23 (image): image models
const IMG_ROWS = [['Nano Banana Pro', 'Google', '0.155', '0.170'], ['Nano Banana 2', 'Google', '0.077', '0.085'], ['Nano Banana 2.1', 'Google', '0.039', '0.043'], ['Nano Banana 2 Lite', 'Google', '0.039', '0.043'], ['GPT-5.4 Image 2', 'OpenAI', '0.039', '0.043'], ['GPT-5 Image Mini', 'OpenAI', '0.010', '0.011']];
function p23() {
  caption([['Images too.'], [['From $0.011', C.red]], [['a picture.', C.red]]], 150, 210, 0, 99, { size: 96 });
  sub('Six image models, same wallet,', 156, 450, 1, 30); sub('same balance, same +10% receipt.', 156, 492, 1, 30);
  // printed picture
  printDots((c, w, h) => { const x0 = Math.floor(w * .08), y0 = Math.floor(h * .5), pw = Math.floor(w * .38), ph = Math.floor(h * .38);
    for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) { const u = x / pw, v = y / ph, hill = .62 + Math.sin(u * 7) * .05 + noise2(u * 6, 3) * .12, sun = Math.hypot(u - .72, v - .3) < .12;
      let a = 0, col = '22,22,19'; if (sun) { a = .8; col = '210,63,39'; } else if (v > hill) { a = .35 + (v - hill) * 1.2; } else { a = .06 + noise2(u * 12, v * 12) * .12; col = '90,63,201'; }
      c.fillStyle = `rgba(${col},${Math.min(.9, a)})`; c.fillRect(x0 + x, y0 + y, 1, 1); } });
  ctx.strokeStyle = 'rgba(22,22,19,.25)'; ctx.lineWidth = 2; ctx.strokeRect(W * .08, H * .5, W * .38, H * .38);
  txt('"sunset over the hills, risograph print"', 156, H * .5 + H * .38 + 40, { font: F.mono, weight: 500, size: 20, color: C.ink3 });
  const sx = 1010, sy = 140, sw = 760, sh = 800;
  slip(sx, sy, sw, sh); slipHead(sx + 46, sy + 64, 'IMAGE MODELS', 'USD per image, estimate');
  txt('LIST', sx + 520, sy + 150, { font: F.mono, weight: 500, size: 17, ls: 3, color: C.ink3, align: 'right' });
  txt('ON GLIM', sx + sw - 46, sy + 150, { font: F.mono, weight: 500, size: 17, ls: 3, color: C.ink3, align: 'right' });
  perf(sy + 172, 1, sx + 36, sx + sw - 36);
  IMG_ROWS.forEach(([n, mk, l, g], i) => { const y = sy + 240 + i * 86; mlogo(mk, sx + 46, y - 32, 40); txt(n, sx + 104, y - 4, { font: F.mono, weight: 600, size: 25 }); txt(mk.toUpperCase(), sx + 104, y + 22, { font: F.mono, weight: 500, size: 14, ls: 3, color: C.ink3 });
    txt('$' + l, sx + 520, y, { font: F.mono, weight: 500, size: 24, color: C.ink2, align: 'right' }); txt('$' + g, sx + sw - 46, y, { font: F.mono, weight: 600, size: 28, align: 'right' }); if (i < 5) perf(y + 42, .5, sx + 36, sx + sw - 36); });
  txt('billed from the provider’s reported usage, +10%', sx + 46, sy + sh - 34, { font: F.mono, weight: 500, size: 18, color: C.ink3 });
}

// 24 (image): anatomy of a receipt
function p24() {
  caption([['Every reply'], [['comes with a receipt.', C.red]]], 150, 200, 0, 99, { size: 100 });
  const sx = 1060, sy = 110, sw = 700, sh = 860;
  slip(sx, sy, sw, sh); slipHead(sx + 46, sy + 64, 'RECEIPT', '#000231  ·  30.11.2026 16:26');
  perf(sy + 118, 1, sx + 36, sx + sw - 36);
  const R = [['MODEL', 'claude-fable-5.2'], ['SERVED BY', 'anthropic/claude-fable-5.2'], ['TOKENS', '352 in · 106 out'], ['HELD', '$0.707098'], ['LIST PRICE', '$0.007056'], ['GLIM FEE', '+10%'], ['YOU PAID', '$0.007762'], ['RELEASED', '$0.699336'], ['IDENTITY', 'REMOVED']];
  const ys = R.map((_, i) => sy + 180 + i * 72);
  R.forEach(([k, v], i) => { const big = k === 'YOU PAID'; row(sx + 46, ys[i], sw - 92, k, v, { vs: big ? 36 : 24, color: k === 'IDENTITY' || k === 'GLIM FEE' ? C.red : C.ink }); if (i < R.length - 1) perf(ys[i] + 28, .5, sx + 36, sx + sw - 36); });
  const notes = [[2, 'Exact token counts, from the provider.'], [3, 'The worst case, held before the model starts.'], [4, 'What the maker charges.'], [6, 'List plus 10%. Nothing hidden.'], [7, 'Returned the moment the reply ends.'], [8, 'The model never saw who asked.']];
  notes.forEach(([i, n], k) => { const y = 400 + k * 92, ty = ys[i] - 8;
    txt(n, 156, y, { font: F.sans, weight: 500, size: 30, color: C.ink }); ctx.fillStyle = C.red; ctx.fillRect(140, y - 26, 6, 32);
    ctx.save(); ctx.strokeStyle = 'rgba(210,63,39,.55)'; ctx.lineWidth = 2; ctx.setLineDash([6, 6]); ctx.beginPath(); ctx.moveTo(156 + measure(n, { font: F.sans, weight: 500, size: 30 }) + 20, y - 10); ctx.lineTo(sx + 30, ty); ctx.stroke(); ctx.restore(); });
}

// 25 (video 15s): same question, five models
const FIVE = [['Claude Sonnet 5.5', 'Anthropic', '$0.003740'], ['GPT-6.2 Sol', 'OpenAI', '$0.003740'], ['Gemini 4 Hydrogen', 'Google', '$0.002805'], ['Grok 4.7', 'xAI', '$0.002420'], ['DeepSeek V4 Pro', 'DeepSeek', '$0.000693']];
function v25(t) {
  const v = vis(t, .2, 12.3); if (v > 0) {
    ctx.save(); ctx.globalAlpha = v;
    caption([['Same question.'], [['Five models.', C.red]]], 150, 180, .3, t, { size: 92, out: 11.9 });
    const q = 'Explain a pooled API key in one line.', n = Math.floor(seg(t, 1, 2.6) * q.length);
    box(150, 340, W - 300, 84, { stroke: 'rgba(22,22,19,.25)' }); txt('YOU', 180, 393, { font: F.mono, weight: 600, size: 22, ls: 4, color: C.red }); txt(q.slice(0, n), 270, 395, { font: F.sans, weight: 500, size: 34 });
    FIVE.forEach(([m, mk, c], i) => { const y = 470 + i * 102, p = eo(seg(t, 3 + i * .9, 3.5 + i * .9)); if (p <= 0) return;
      ctx.save(); ctx.globalAlpha *= p; box(150, y, W - 300, 86); mlogo(mk, 180, y + 21, 44); txt(m, 250, y + 54, { font: F.sans, weight: 500, size: 30 });
      const bw = 640 * eo(seg(t, 3.3 + i * .9, 4.6 + i * .9)); for (let k = 0; k < 3; k++) { ctx.fillStyle = 'rgba(22,22,19,.14)'; ctx.fillRect(640, y + 24 + k * 16, Math.max(0, bw - k * 120), 8); }
      const cp = seg(t, 4.4 + i * .9, 4.7 + i * .9); txt(c, W - 180, y + 56, { font: F.mono, weight: 600, size: 32, align: 'right', alpha: cp, color: i === 4 ? C.red : C.ink }); ctx.restore(); });
    txt('200 tokens in · 300 out · list price + 10% · identity removed every time', 156, 1000, { font: F.mono, weight: 500, size: 20, color: C.ink3, alpha: seg(t, 8.5, 9) });
    ctx.restore();
  }
  endCard(t, 12.4, 'Every model.', 'One balance.', 'glim.run/chat', 'switch models mid-conversation');
  wipes(t, [12.3]);
}

// 26 (video 15s): from $0.000064 a message
const CHEAP = [['Claude Fable 5', 0.033], ['GPT-6.2 Astra', 0.0264], ['Claude Sonnet 5.5', 0.0066], ['Gemini 4 Hydrogen', 0.00495], ['Grok 4.7', 0.0044], ['DeepSeek V4 Pro', 0.001317], ['Claude Haiku 5.5', 0.00033], ['GLM 5.3 Flash', 0.0000644]];
function v26(t) {
  const v = vis(t, .2, 12.3); if (v > 0) {
    ctx.save(); ctx.globalAlpha = v;
    txt('ONE MESSAGE  ·  500 TOKENS IN, 500 OUT', 156, 170, { font: F.mono, weight: 600, size: 24, ls: 5, color: C.ink2, alpha: seg(t, .3, .7) });
    const k = Math.min(CHEAP.length - 1, Math.floor(seg(t, .8, 7.5) * CHEAP.length)), cur = CHEAP[k];
    const big = cur[1] < .001 ? '$' + cur[1].toFixed(6) : '$' + cur[1].toFixed(4);
    txt(big, 150, 380, { font: F.mono, weight: 600, size: 130, color: k === CHEAP.length - 1 ? C.red : C.ink, alpha: seg(t, .6, 1) });
    txt(cur[0], 156, 470, { font: F.sans, weight: 500, size: 40, color: C.ink2, alpha: seg(t, .6, 1) });
    const bx = 156, by = 560, bw = W - 312, mx = Math.log10(0.05), mn = Math.log10(0.00003);
    CHEAP.forEach(([n, c], i) => { const y = by + i * 52, p = seg(t, .8 + i * (6.7 / CHEAP.length), 1.4 + i * (6.7 / CHEAP.length)); if (p <= 0) return;
      const w = bw * .62 * (Math.log10(c) - mn) / (mx - mn) * eo(p); ctx.fillStyle = i === CHEAP.length - 1 ? C.red : i === k ? C.ink : 'rgba(22,22,19,.25)'; ctx.fillRect(bx + 330, y - 22, w, 26);
      txt(n, bx, y, { font: F.mono, weight: 500, size: 22, color: C.ink2, alpha: p }); txt(c < .001 ? '$' + c.toFixed(6) : '$' + c.toFixed(4), bx + 340 + w, y, { font: F.mono, weight: 600, size: 20, alpha: p }); });
    txt('Glim prices, list + 10%, 30 Nov 2026 (log scale)', 156, 1000, { font: F.mono, weight: 500, size: 18, color: C.ink3, alpha: seg(t, 7.5, 8) });
    caption([[['From $0.000064', C.red]], ['a message.']], 1110, 300, 8.3, t, { size: 88, out: 11.9 });
    ctx.restore();
  }
  endCard(t, 12.4, 'Pay per message.', 'No subscription.', 'glim.run', 'top up with USDC · no minimum');
  wipes(t, [12.3]);
}

// 27 (video 15s): prices follow providers daily
const DAILY = [['Claude Sonnet 5.5', '2.00 / 10.00', '2.20 / 11.00'], ['GPT-6.2 Sol', '2.00 / 10.00', '2.20 / 11.00'], ['Gemini 4 Hydrogen', '1.50 / 7.50', '1.65 / 8.25'], ['DeepSeek V4 Pro', '0.888 / 1.51', '0.977 / 1.66'], ['MiniMax M3.1 Flash', '0.15 / 0.60', '0.165 / 0.66'], ['GLM 5.3 Flash', '0.036 / 0.082', '0.039 / 0.090']];
function v27(t) {
  const v = vis(t, .2, 12.3); if (v > 0) {
    ctx.save(); ctx.globalAlpha = v;
    caption([['Providers change'], ['their prices.'], [['We follow, daily.', C.red]]], 150, 250, .3, t, { size: 96, out: 11.9 });
    sub('Every night Glim checks each model', 156, 540, seg(t, 1.2, 1.6), 30); sub('against the provider’s list price.', 156, 582, seg(t, 1.3, 1.7), 30); sub('A higher real cost? You pay that + 10%.', 156, 624, seg(t, 1.4, 1.8), 30);
    const hh = Math.floor(seg(t, 1, 3.4) * 41), clock = `01:${String(hh).padStart(2, '0')} UTC`;
    txt('PRICE CHECK', 156, 760, { font: F.mono, weight: 600, size: 22, ls: 6, color: C.ink2, alpha: seg(t, 1, 1.4) });
    txt(clock, 150, 860, { font: F.mono, weight: 600, size: 96, alpha: seg(t, 1, 1.4) });
    const sx = 1000, sy = 150, sw = 780, sh = 760; slip(sx, sy, sw, sh); slipHead(sx + 46, sy + 64, 'NIGHTLY PRICE CHECK', 'list → on Glim, USD per 1M tokens');
    perf(sy + 118, 1, sx + 36, sx + sw - 36);
    DAILY.forEach(([n, l, g], i) => { const y = sy + 190 + i * 92, p = seg(t, 3.5 + i * .55, 3.8 + i * .55); if (p <= 0) return;
      const upd = i === 4, flash = upd ? seg(t, 7.2, 7.5) * (1 - seg(t, 8.6, 9.4)) : 0;
      if (flash > 0) { ctx.fillStyle = `rgba(210,63,39,${.12 * flash})`; ctx.fillRect(sx + 20, y - 40, sw - 40, 78); }
      txt(n, sx + 46, y, { font: F.mono, weight: 600, size: 24, alpha: p }); txt(l + '  →  ' + g, sx + 46, y + 30, { font: F.mono, weight: 500, size: 19, color: C.ink2, alpha: p });
      const ok = seg(t, 3.9 + i * .55, 4.1 + i * .55); txt(upd && t > 7.2 ? 'UPDATED' : '✓ MATCHES', sx + sw - 46, y + 14, { font: F.mono, weight: 600, size: 20, ls: 3, color: upd && t > 7.2 ? C.red : C.ink3, align: 'right', alpha: ok });
      if (i < DAILY.length - 1) perf(y + 50, .5 * p, sx + 36, sx + sw - 36); });
    ctx.restore();
    stamp(1640, 870, 9.4, t, 'NEVER BELOW COST', null, { size: 32, rot: -7 });
  }
  endCard(t, 12.4, 'Priced in the open.', 'Checked every night.', 'glim.run/pricing', 'list price + 10% · on every receipt');
  wipes(t, [12.3]);
}

// 28 (video 15s): image generation
function v28(t) {
  const v = vis(t, .2, 12.3); if (v > 0) {
    ctx.save(); ctx.globalAlpha = v;
    const q = 'a lighthouse at dusk, risograph print', n = Math.floor(seg(t, .6, 2.4) * q.length);
    caption([['Ask for'], [['a picture.', C.red]]], 150, 190, .3, t, { size: 96, out: 11.9 });
    box(150, 360, 780, 84, { stroke: 'rgba(22,22,19,.25)' }); txt('PROMPT', 180, 412, { font: F.mono, weight: 600, size: 20, ls: 4, color: C.red }); txt(q.slice(0, n), 300, 414, { font: F.sans, weight: 500, size: 30 });
    // print the image line by line
    const pr = seg(t, 2.8, 7.2);
    printDots((c, w, h) => { const x0 = Math.floor(w * .54), y0 = Math.floor(h * .14), pw = Math.floor(w * .38), ph = Math.floor(h * .56), rows = Math.floor(ph * pr);
      for (let y = 0; y < rows; y++) for (let x = 0; x < pw; x++) { const u = x / pw, vv = y / ph, horizon = .66, sea = vv > horizon, tower = Math.abs(u - .3) < .035 && vv > .3 && vv < horizon, lamp = Math.hypot(u - .3, vv - .28) < .045, beam = vv > .22 && vv < .34 && u > .3 && Math.abs(vv - .28) < (u - .3) * .25;
        let a = .05 + noise2(u * 10, vv * 10) * .1, col = '90,63,201';
        if (sea) { a = .25 + Math.sin(u * 40 + vv * 30) * .1 + (vv - horizon) * .8; col = '90,63,201'; }
        if (beam) { a = .35; col = '210,63,39'; } if (tower) { a = .85; col = '22,22,19'; } if (lamp) { a = .9; col = '210,63,39'; }
        c.fillStyle = `rgba(${col},${Math.min(.9, a)})`; c.fillRect(x0 + x, y0 + y, 1, 1); } }, 1);
    ctx.strokeStyle = 'rgba(22,22,19,.25)'; ctx.lineWidth = 2; ctx.strokeRect(W * .54, H * .14, W * .38, H * .56);
    if (pr > 0 && pr < 1) { ctx.fillStyle = C.red; ctx.fillRect(W * .54, H * .14 + H * .56 * pr - 2, W * .38, 4); }
    // receipt
    const ry = 520, rp = seg(t, 7.4, 7.8); if (rp > 0) { ctx.save(); ctx.globalAlpha *= rp; slip(150, ry, 780, 380); slipHead(196, ry + 64, 'RECEIPT', 'nano-banana-2.1 · 1 image');
      perf(ry + 118, 1, 186, 894);
      [['HELD', '$0.216975'], ['LIST (ESTIMATE)', '$0.0387'], ['YOU PAID (ESTIMATE)', '$0.04257']].forEach(([k, vv], i) => row(196, ry + 180 + i * 62, 688, k, vv, { vs: i === 2 ? 32 : 26, alpha: seg(t, 7.8 + i * .3, 8.1 + i * .3), color: i === 2 ? C.red : C.ink }));
      txt('final cost comes from the provider’s reported usage, +10%', 196, ry + 352, { font: F.mono, weight: 500, size: 17, color: C.ink3 }); ctx.restore(); }
    ctx.restore();
  }
  endCard(t, 12.4, 'Images too.', 'Six models, one balance.', 'glim.run/chat', 'Nano Banana · GPT Image · from $0.011');
  wipes(t, [12.3]);
}

// 29 (video 15s): curl and go
const CURL = ['curl https://glim.run/v1/chat/completions \\', '  -H "Authorization: Bearer $GLIM_API_KEY" \\', '  -H "Content-Type: application/json" \\', '  -d \'{"model": "deepseek-v4-pro",', '       "messages": [{"role": "user", "content": "Hi"}]}\''];
const RESP = ['{', '  "model": "deepseek-v4-pro",', '  "choices": [{ "message": { "content": "Hi! How can I help?" } }],', '  "usage": { "prompt_tokens": 31, "completion_tokens": 142 },', '  "glim": { "cost": 0.000266, "list": 0.000242, "held": 0.026552 }', '}'];
function v29(t) {
  const v = vis(t, .2, 12.3); if (v > 0) {
    ctx.save(); ctx.globalAlpha = v;
    caption([['One request.'], [['One receipt.', C.red]]], 150, 150, .3, t, { size: 80, out: 11.9 });
    const px = 150, py = 300, pw = W - 300, ph = 690;
    ctx.save(); ctx.shadowColor = 'rgba(60,50,30,.18)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 18; ctx.fillStyle = '#1b1b18'; ctx.fillRect(px, py, pw, ph); ctx.restore();
    ctx.fillStyle = '#2a2a26'; ctx.fillRect(px, py, pw, 46); [0, 1, 2].forEach(i => { ctx.fillStyle = i ? '#8a8a82' : C.red; ctx.fillRect(px + 22 + i * 24, py + 17, 12, 12); });
    txt('terminal', px + pw / 2, py + 30, { font: F.mono, weight: 500, size: 17, ls: 2, color: '#aaa9a0', align: 'center' });
    const total = CURL.reduce((a, l) => a + l.length + 1, 0); let budget = Math.floor(seg(t, .9, 4.8) * total);
    CURL.forEach((l, i) => { const n = Math.max(0, Math.min(l.length, budget)); budget -= l.length + 1; const y = py + 100 + i * 40;
      txt((i ? '' : '$ ') + l.slice(0, n), px + 36, y, { font: F.mono, weight: 500, size: 25, color: i === 0 ? '#ecebe4' : '#cfcdc4' }); });
    RESP.forEach((l, i) => { const p = seg(t, 5.4 + i * .3, 5.6 + i * .3); if (p <= 0) return; const y = py + 340 + i * 44, g = l.includes('"glim"');
      if (g) { ctx.fillStyle = `rgba(210,63,39,${.3 * seg(t, 7.4, 7.8)})`; ctx.fillRect(px + 24, y - 32, pw - 48, 44); }
      txt(l, px + 36, y, { font: F.mono, weight: g ? 600 : 500, size: 25, color: g ? '#ffb4a3' : '#ecebe4', alpha: p }); });
    const lp = seg(t, 8, 8.4);
    txt('cost = list + 10%   ·   held = worst case, released after the reply', px + 36, py + ph - 30, { font: F.mono, weight: 500, size: 20, color: '#aaa9a0', alpha: lp });
    ctx.restore();
  }
  endCard(t, 12.4, 'OpenAI-compatible.', 'Receipts built in.', 'glim.run/v1', 'docs: glim.run/docs');
  wipes(t, [12.3]);
}


// ================= BATCH 3: token-live posts 30-33 (contract via ?ca=) =================
const CAx = CA || '0x0000000000000000000000000000000000000000';
const caShort = CAx.slice(0, 8) + '…' + CAx.slice(-6);
function caLine(x, y, size, alpha = 1, color = C.ink) { txt(CAx, x, y, { font: F.mono, weight: 600, size, color, alpha }); }

// 30: only one $GLIM
function v30(t) {
  const v = vis(t, .2, 12.3); if (v > 0) {
    ctx.save(); ctx.globalAlpha = v;
    caption([['Only one'], [['$GLIM.', C.red]]], 150, 260, .3, t, { size: 130, out: 11.9 });
    sub('Fake tokens copy names, not addresses.', 156, 470, seg(t, 1, 1.4) * (1 - seg(t, 11.9, 12.3)));
    sub('Check the contract before you buy.', 156, 516, seg(t, 1.2, 1.6) * (1 - seg(t, 11.9, 12.3)));
    const sx = 980, sy = 170, sw = 800, feed = eo(seg(t, .6, 2.2)), sh = 120 + feed * 620;
    slip(sx, sy, sw, sh); ctx.save(); ctx.beginPath(); ctx.rect(sx, sy, sw, sh); ctx.clip();
    slipHead(sx + 46, sy + 66, 'OFFICIAL CONTRACT', '$GLIM on Elysium');
    perf(sy + 120, 1, sx + 36, sx + sw - 36);
    const n = Math.floor(seg(t, 2, 4.2) * CAx.length);
    txt(CAx.slice(0, 21), sx + 46, sy + 190, { font: F.mono, weight: 600, size: 34 }); txt(CAx.slice(21, 42), sx + 46, sy + 236, { font: F.mono, weight: 600, size: 34 });
    ctx.fillStyle = C.slip; const cut = n < 21 ? [sx + 46 + measure(CAx.slice(0, n), { font: F.mono, weight: 600, size: 34 }), sy + 160, 900, 90] : [sx + 46 + measure(CAx.slice(21, n), { font: F.mono, weight: 600, size: 34 }), sy + 206, 900, 44];
    ctx.fillRect(...cut); if (n < 21) ctx.fillRect(sx + 40, sy + 206, 760, 44);
    perf(sy + 280, 1, sx + 36, sx + sw - 36);
    [['Shown on glim.run/token', 4.6], ['Pinned on @glimrun', 5.4], ['Chain: Elysium 99901', 6.2], ['Pair: GLIM / HYPE on Montra', 7.0]].forEach(([l, t0], i) => { const p = seg(t, t0, t0 + .3); const y = sy + 350 + i * 66;
      txt('✓', sx + 46, y, { font: F.mono, weight: 600, size: 30, color: C.red, alpha: p }); txt(l, sx + 96, y, { font: F.mono, weight: 500, size: 26, alpha: p }); });
    ctx.restore();
    stamp(sx + sw - 200, sy + sh - 70, 8.2, t, 'OFFICIAL', null, { size: 40, rot: -8 });
    txt('Any other "$GLIM" is not ours.', 156, 700, { font: F.disp, weight: 700, size: 56, color: C.red, alpha: seg(t, 8.8, 9.3) * (1 - seg(t, 11.9, 12.3)) });
    ctx.restore();
  }
  endCard(t, 12.4, 'Copy it from', 'glim.run/token.', caShort, 'never from a DM or a reply');
  wipes(t, [12.3]);
}

// 31: where the fee goes
function v31(t) {
  const v = vis(t, .2, 12.3); if (v > 0) {
    ctx.save(); ctx.globalAlpha = v;
    caption([['Where the'], [['swap fee goes.', C.red]]], 150, 230, .3, t, { size: 120, out: 11.9 });
    sub('Every $GLIM swap on Montra pays a fee: 3% today, never below 1.3%.', 156, 400, seg(t, 1, 1.4) * (1 - seg(t, 11.9, 12.3)));
    const parts = [[.5, 'LIQUIDITY', 'paid to the pool', C.ink2], [.4, 'MONTRA', 'protocol fee', C.ink], [2.1, 'GLIM', 'servers, models, team', C.red]];
    const bx = 150, bw = W - 300, by = 500, bh = 120, gap = 10, usable = bw - gap * 2;
    let x = bx;
    parts.forEach(([pct, lab, s2, col], i) => {
      const w = usable * pct / 3, p = eo(seg(t, 1.8 + i * .6, 2.6 + i * .6));
      ctx.fillStyle = 'rgba(22,22,19,.08)'; ctx.fillRect(x, by, w, bh);
      ctx.save(); ctx.beginPath(); ctx.rect(x, by, w * p, bh); ctx.clip(); ctx.fillStyle = col; for (let k = 0; k < w; k += 6) ctx.fillRect(x + k, by, 4, bh); ctx.restore();
      const lp = seg(t, 2.3 + i * .6, 2.6 + i * .6), lx = bx + i * (bw / 3);
      ctx.save(); ctx.globalAlpha *= lp; ctx.fillStyle = col; ctx.fillRect(lx, by + bh + 50, 22, 22); ctx.restore();
      txt(pct + '%', lx + 40, by + bh + 76, { font: F.mono, weight: 600, size: 60, color: col, alpha: lp });
      txt(lab, lx, by + bh + 140, { font: F.mono, weight: 600, size: 26, ls: 5, alpha: lp });
      txt(s2, lx, by + bh + 178, { font: F.mono, weight: 500, size: 22, color: C.ink3, alpha: lp });
      x += w + gap;
    });
    txt('The Glim share keeps private AI running: servers, model providers and the people who build it.', 156, 960, { font: F.sans, weight: 500, size: 30, color: C.ink2, alpha: seg(t, 5, 5.5) * (1 - seg(t, 11.9, 12.3)) });
    ctx.restore();
    stamp(1600, 330, 6, t, '3% TODAY', 'MINIMUM 1.3%', { size: 40, rot: -8 });
  }
  endCard(t, 12.4, 'Every swap', 'funds private AI.', 'glim.run/token', 'split as reported by Montra');
  wipes(t, [12.3]);
}

// 32: Glim in 15 seconds
function v32(t) {
  const beats = [[.3, 3.1, '01', 'Sign in with', 'a wallet.'], [3.2, 6.1, '02', 'Ask any of', '39 models.'], [6.2, 9.1, '03', 'Your identity', 'stays with us.'], [9.2, 12.2, '04', 'Pay list price', '+ 10%.']];
  beats.forEach(([a, b, n, l1, l2], i) => {
    const v = vis(t, a, b, .3, .3); if (v <= 0) return;
    ctx.save(); ctx.globalAlpha = v;
    txt(n, 154, 300, { font: F.mono, weight: 600, size: 40, ls: 8, color: C.red });
    caption([[l1], [[l2, C.red]]], 150, 440, a + .1, t, { size: 120, out: b - .35 });
    const SX = 1010, SY = 200, SW = 760;
    if (i === 0) { slip(SX, SY, SW, 520); slipHead(SX + 46, SY + 66, 'SIGNATURE REQUEST', 'no email · no password · no card'); perf(SY + 120, 1, SX + 36, SX + SW - 36);
      ['Sign in to Glim', 'This signature proves you own', 'this wallet. It costs nothing.'].forEach((l, k) => txt(l, SX + 46, SY + 200 + k * 50, { font: F.mono, weight: k ? 500 : 600, size: k ? 26 : 30, alpha: seg(t, a + .4 + k * .3, a + .7 + k * .3) }));
      stamp(SX + SW - 180, SY + 430, a + 1.6, t, 'SIGNED', null, { size: 44, rot: -8 }); }
    if (i === 1) { const names = MAKER_ROWS.map(r => r[0]); names.forEach((m, k) => { const col = k % 3, rw = Math.floor(k / 3), x = SX + col * 260, y = SY + rw * 130, p = eo(seg(t, a + .3 + k * .1, a + .6 + k * .1)); if (p <= 0) return;
        ctx.save(); ctx.globalAlpha *= p; box(x, y, 240, 110); mlogo(m, x + 20, y + 30, 48); txt(m, x + 84, y + 64, { font: F.sans, weight: 500, size: 24 }); ctx.restore(); }); }
    if (i === 2) { slip(SX, SY, SW, 520); slipHead(SX + 46, SY + 66, 'WHAT THE MODEL SEES', 'after Glim'); perf(SY + 120, 1, SX + 36, SX + SW - 36);
      [['PROMPT', 'your question', 0], ['WALLET', 'NOT SENT', 1], ['IP ADDRESS', 'NOT SENT', 1], ['DEVICE', 'NOT SENT', 1]].forEach(([k, val, red], j) => row(SX + 46, SY + 200 + j * 70, SW - 92, k, val, { color: red ? C.red : C.ink, alpha: seg(t, a + .4 + j * .3, a + .7 + j * .3) }));
      stamp(SX + SW - 230, SY + 470, a + 1.8, t, 'IDENTITY REMOVED', null, { size: 32, rot: -7 }); }
    if (i === 3) { slip(SX, SY, SW, 520); slipHead(SX + 46, SY + 66, 'RECEIPT', 'claude-sonnet-5.5'); perf(SY + 120, 1, SX + 36, SX + SW - 36);
      [['LIST PRICE', '$0.006280'], ['GLIM FEE', '+10%'], ['YOU PAID', '$0.006908']].forEach(([k, val], j) => row(SX + 46, SY + 200 + j * 80, SW - 92, k, val, { vs: j === 2 ? 44 : 28, color: j === 1 ? C.red : C.ink, alpha: seg(t, a + .4 + j * .35, a + .7 + j * .35) }));
      txt('no subscription · no minimum · USDC', SX + 46, SY + 470, { font: F.mono, weight: 500, size: 22, color: C.ink3, alpha: seg(t, a + 1.6, a + 2) }); }
    ctx.restore();
  });
  endCard(t, 12.4, 'Private AI,', 'priced in the open.', 'glim.run', '$GLIM live on Montra  ·  ' + caShort);
  wipes(t, [3.15, 6.15, 9.15, 12.3]);
}

// 33: how to buy $GLIM
function v33(t) {
  const v = vis(t, .2, 12.3); if (v > 0) {
    ctx.save(); ctx.globalAlpha = v;
    caption([['How to get'], [['$GLIM.', C.red]]], 150, 230, .3, t, { size: 120, out: 11.9 });
    const steps = [['01', 'Have HYPE on Elysium', 'for the swap and for gas'], ['02', 'Open Montra', 'montramarkets.xyz'], ['03', 'Paste the official contract', caShort + '  ·  from glim.run/token'], ['04', 'Swap HYPE for GLIM', 'check the amount, then confirm']];
    steps.forEach(([n, a, b2], i) => { const y = 400 + i * 140, p = eo(seg(t, 1.2 + i * 1.6, 1.7 + i * 1.6)); if (p <= 0) return;
      ctx.save(); ctx.globalAlpha *= p; box(150, y, W - 300, 116); txt(n, 190, y + 72, { font: F.mono, weight: 600, size: 40, color: C.red }); txt(a, 300, y + 56, { font: F.sans, weight: 500, size: 38 }); txt(b2, 300, y + 94, { font: F.mono, weight: 500, size: 22, color: C.ink3 });
      if (seg(t, 1.9 + i * 1.6, 2.1 + i * 1.6) > 0) txt('✓', W - 200, y + 74, { font: F.mono, weight: 600, size: 44, color: C.red, alpha: seg(t, 1.9 + i * 1.6, 2.1 + i * 1.6) });
      ctx.restore(); });
    txt('Not financial advice. Crypto can lose all of its value.', 156, 990, { font: F.mono, weight: 500, size: 22, color: C.ink2, alpha: seg(t, 8, 8.5) * (1 - seg(t, 11.9, 12.3)) });
    ctx.restore();
  }
  endCard(t, 12.4, '$GLIM on Montra.', 'Pair: GLIM / HYPE.', caShort, 'only the contract on glim.run/token is ours');
  wipes(t, [12.3]);
}


// ================= BATCH 4: website features, posts 40-44 =================
function win(x, y, w, h, url, o = {}) {
  box(x, y, w, h, { shadow: 30 });
  ctx.fillStyle = '#e4e4dc'; ctx.fillRect(x, y, w, 50);
  [0, 1, 2].forEach(i => { ctx.fillStyle = i ? '#b9b9b0' : C.red; ctx.fillRect(x + 20 + i * 24, y + 19, 12, 12); });
  ctx.fillStyle = C.slip; ctx.fillRect(x + 110, y + 11, Math.min(560, w - 140), 28);
  txt(url, x + 126, y + 31, { font: F.mono, weight: 500, size: 17, color: C.ink2 });
}
function navCol(x, y, items, on, alpha = 1) { items.forEach((it, i) => { const yy = y + i * 54; if (i === on) { ctx.fillStyle = 'rgba(210,63,39,.10)'; ctx.fillRect(x, yy - 34, 230, 46); ctx.fillStyle = C.red; ctx.fillRect(x, yy - 34, 4, 46); }
  txt(it, x + 22, yy - 4, { font: F.sans, weight: 500, size: 22, color: i === on ? C.red : C.ink2, alpha }); }); }
const headline = (t, a, l1, l2, out = 11.9) => caption([[l1], [[l2, C.red]]], 150, 200, a, t, { size: 96, out });

// 40: Glim Console tour
function v40(t) {
  const v = vis(t, .2, 12.3); if (v > 0) {
    ctx.save(); ctx.globalAlpha = v;
    headline(t, .3, 'Glim Console.', 'Your control room.');
    const X = 150, Y = 330, Wd = W - 300, Hd = 680;
    win(X, Y, Wd, Hd, 'glim.run/console');
    const tabs = ['Overview', 'API keys', 'Usage', 'Billing', 'Models', 'Playground'], on = Math.min(5, Math.floor(seg(t, 1.2, 11) * 6));
    navCol(X + 30, Y + 120, tabs, on);
    const cx = X + 300, cy = Y + 90, cw = Wd - 340;
    const panels = [
      () => { [['Balance', '$1.99'], ['Spend this month', '$0.0123'], ['Glim fee this month', '$0.001118']].forEach(([k, val], i) => { box(cx + i * (cw / 3), cy, cw / 3 - 16, 150); txt(k, cx + i * (cw / 3) + 24, cy + 46, { font: F.sans, weight: 500, size: 20, color: C.ink3 }); txt(val, cx + i * (cw / 3) + 24, cy + 116, { font: F.disp, size: 60 }); }); },
      () => { ['production  ·  glim_7f3a…  ·  last used 2 min ago', 'laptop  ·  glim_e4d2…  ·  last used yesterday'].forEach((k, i) => { box(cx, cy + i * 90, cw, 72); txt(k, cx + 24, cy + i * 90 + 46, { font: F.mono, weight: 500, size: 22 }); txt('Revoke', cx + cw - 24, cy + i * 90 + 46, { font: F.mono, weight: 600, size: 20, color: C.red, align: 'right' }); }); },
      () => { [['claude-sonnet-5.5', '1,240 / 380', '$0.006908'], ['deepseek-v4-pro', '31 / 142', '$0.000266'], ['gpt-6.2-sol', '410 / 220', '$0.003322']].forEach(([m, tk, c], i) => { const y = cy + 40 + i * 64; txt(m, cx, y, { font: F.mono, weight: 600, size: 24 }); txt(tk, cx + cw * .55, y, { font: F.mono, weight: 500, size: 22, color: C.ink2 }); txt(c, cx + cw, y, { font: F.mono, weight: 600, size: 24, align: 'right' }); perf(y + 22, .5, cx, cx + cw); }); },
      () => { [['deposit', '+2.000000'], ['hold', '0.707098'], ['charge', '−0.007762'], ['release', '+0.699336']].forEach(([k, a2], i) => { const y = cy + 40 + i * 64; txt(k.toUpperCase(), cx, y, { font: F.mono, weight: 600, size: 22, ls: 3, color: k === 'charge' ? C.red : C.ink2 }); txt(a2, cx + cw, y, { font: F.mono, weight: 600, size: 24, align: 'right' }); perf(y + 22, .5, cx, cx + cw); }); },
      () => { ['Claude Sonnet 5.5  $2.20 / $11.00', 'GPT-6.2 Sol  $2.20 / $11.00', 'Gemini 4 Hydrogen  $1.65 / $8.25', 'DeepSeek V4 Pro  $0.977 / $1.66'].forEach((m, i) => { box(cx + (i % 2) * (cw / 2), cy + Math.floor(i / 2) * 100, cw / 2 - 16, 82); txt(m, cx + (i % 2) * (cw / 2) + 22, cy + Math.floor(i / 2) * 100 + 50, { font: F.mono, weight: 500, size: 20 }); }); },
      () => { box(cx, cy, cw, 90, { stroke: 'rgba(22,22,19,.2)' }); txt('Write a haiku about receipts.', cx + 24, cy + 56, { font: F.sans, weight: 500, size: 26 }); box(cx, cy + 110, cw, 170); ['Paper slips at dusk,', 'every cent in quiet ink,', 'nothing kept of me.'].forEach((l, i) => txt(l, cx + 24, cy + 160 + i * 40, { font: F.sans, weight: 500, size: 24, alpha: seg(t, 9.8 + i * .3, 10.1 + i * .3) })); },
    ];
    ctx.save(); ctx.globalAlpha *= clamp((seg(t, 1.2, 11) * 6 - on) * 4); panels[on](); ctx.restore();
    txt(tabs[on].toUpperCase(), cx, Y + Hd - 40, { font: F.mono, weight: 600, size: 20, ls: 5, color: C.ink3 });
    ctx.restore();
  }
  endCard(t, 12.4, 'Keys, usage, billing.', 'One console.', 'glim.run/console', 'sign in with your wallet');
  wipes(t, [12.3]);
}

// 41: API keys
function v41(t) {
  const v = vis(t, .2, 12.3); if (v > 0) {
    ctx.save(); ctx.globalAlpha = v;
    headline(t, .3, 'One key.', 'Shown once.');
    sub('Glim stores keys only as a hash. Revoke one any time.', 156, 400, seg(t, 1, 1.4) * (1 - seg(t, 11.9, 12.3)), 32);
    const X = 150, Y = 470, Wd = W - 300;
    const key = 'glim_7f3a9c21e4d0b8a6f5c3d2e1a0b9c8d7e6f5a4b3c2d1e0f9', n = Math.floor(seg(t, 1.8, 3.6) * key.length);
    if (t < 7.4) { box(X, Y, Wd, 230, { stroke: 'rgba(210,63,39,.5)' }); txt('NEW KEY  ·  production', X + 36, Y + 56, { font: F.mono, weight: 600, size: 22, ls: 4, color: C.red });
      txt(key.slice(0, n), X + 36, Y + 130, { font: F.mono, weight: 600, size: 34 });
      txt('Copy it now. You won’t see it again.', X + 36, Y + 192, { font: F.sans, weight: 500, size: 26, color: C.ink2, alpha: seg(t, 3.8, 4.2) });
      stamp(X + Wd - 200, Y + 60, 4.4, t, 'SHOWN ONCE', null, { size: 34, rot: -8 }); }
    const hp = seg(t, 7.4, 7.8); if (hp > 0) { ctx.save(); ctx.globalAlpha *= hp; slip(X, Y, Wd, 470); slipHead(X + 46, Y + 66, 'WHAT GLIM STORES', 'for this key'); perf(Y + 120, 1, X + 36, X + Wd - 36);
      [['NAME', 'production'], ['PREFIX', 'glim_7f3a'], ['LAST 4', '…e0f9'], ['SECRET', 'SHA-256 hash only']].forEach(([k, val], i) => row(X + 46, Y + 190 + i * 64, Wd - 92, k, val, { color: i === 3 ? C.red : C.ink, alpha: seg(t, 7.8 + i * .3, 8.1 + i * .3) }));
      ctx.restore(); stamp(X + Wd / 2, Y + 440, 9.6, t, 'REVOKE ANY TIME', null, { size: 28, rot: -5 }); }
    ctx.restore();
  }
  endCard(t, 12.4, 'One key for', 'every model.', 'glim.run/console', 'OpenAI-compatible  ·  glim.run/v1');
  wipes(t, [12.3]);
}

// 42: Usage
function v42(t) {
  const v = vis(t, .2, 12.3); if (v > 0) {
    ctx.save(); ctx.globalAlpha = v;
    headline(t, .3, 'Every call,', 'on the record.');
    sub('Tokens, cost and the list price beside it. Never the prompt, never the reply.', 156, 400, seg(t, 1, 1.4) * (1 - seg(t, 11.9, 12.3)), 30);
    const X = 150, Y = 470, Wd = W - 300; box(X, Y, Wd, 520);
    const cols = [['TIME', 0], ['MODEL', 150], ['TOKENS IN / OUT', 640], ['LIST', 1080], ['YOU PAID', Wd - 72]];
    cols.forEach(([h, dx], i) => txt(h, X + 36 + dx, Y + 56, { font: F.mono, weight: 500, size: 18, ls: 3, color: C.ink3, align: i === 4 ? 'right' : 'left' }));
    perf(Y + 80, 1, X + 24, X + Wd - 24);
    const R = [['16:26', 'claude-fable-5.2', '352 / 106', '$0.007056', '$0.007762'], ['16:24', 'claude-sonnet-5.5', '1,240 / 380', '$0.006280', '$0.006908'], ['16:21', 'deepseek-v4-pro', '31 / 142', '$0.000242', '$0.000266'], ['16:18', 'gpt-6.2-sol', '410 / 220', '$0.003020', '$0.003322'], ['16:12', 'glm-5.3-flash', '500 / 500', '$0.000059', '$0.000065']];
    R.forEach((r, i) => { const y = Y + 140 + i * 72, p = seg(t, 1.6 + i * .6, 1.9 + i * .6); if (p <= 0) return;
      cols.forEach(([, dx], j) => txt(r[j], X + 36 + dx, y, { font: F.mono, weight: j === 4 ? 600 : 500, size: 24, color: j === 3 ? C.ink3 : C.ink, alpha: p, align: j === 4 ? 'right' : 'left' }));
      if (i < R.length - 1) perf(y + 26, .45 * p, X + 24, X + Wd - 24); });
    const fp = seg(t, 5.4, 5.8); txt('PROMPT: not stored   ·   REPLY: not stored   ·   rows kept 90 days, then daily totals', X + 36, Y + 500, { font: F.mono, weight: 600, size: 20, color: C.red, alpha: fp });
    ctx.restore();
    stamp(1640, 330, 6.2, t, 'NO CONTENT KEPT', null, { size: 32, rot: -8 });
  }
  endCard(t, 12.4, 'See every cent.', 'Export it any time.', 'glim.run/console', 'usage · billing ledger · CSV export');
  wipes(t, [12.3]);
}

// 43: Status
function v43(t) {
  const v = vis(t, .2, 12.3); if (v > 0) {
    ctx.save(); ctx.globalAlpha = v;
    headline(t, .3, 'Is Glim up?', 'Check it yourself.');
    sub('Live checks run from your own browser. Nothing on the page is simulated.', 156, 400, seg(t, 1, 1.4) * (1 - seg(t, 11.9, 12.3)), 30);
    const X = 150, Y = 470, Wd = W - 300, ok = seg(t, 2, 2.4);
    ctx.save(); ctx.globalAlpha *= ok; ctx.fillStyle = 'rgba(47,125,58,.08)'; ctx.fillRect(X, Y, Wd, 100); ctx.strokeStyle = 'rgba(47,125,58,.45)'; ctx.lineWidth = 2; ctx.strokeRect(X + 1, Y + 1, Wd - 2, 98);
    ctx.fillStyle = '#2f7d3a'; ctx.beginPath(); ctx.arc(X + 50, Y + 50, 10 + Math.sin(t * 5) * 2, 0, 7); ctx.fill();
    txt('All systems answering', X + 84, Y + 62, { font: F.sans, weight: 500, size: 34 }); txt('refreshes every 60 s', X + Wd - 30, Y + 60, { font: F.mono, weight: 500, size: 20, color: C.ink3, align: 'right' }); ctx.restore();
    const R = [['Gateway', 'ok · 1 ms'], ['Database', 'ok · 1 ms'], ['Upstream models', 'ok · 1,342 ms'], ['This site · round trip, from your browser', `${Math.round(40 + 20 * noise1(t * 2))} ms`], ['SDK CDN · round trip, from your browser', `${Math.round(70 + 30 * noise1(t * 2 + 9))} ms`]];
    R.forEach(([k, s2], i) => { const y = Y + 170 + i * 66, p = seg(t, 3 + i * .5, 3.3 + i * .5); if (p <= 0) return;
      txt(k, X + 36, y, { font: F.mono, weight: 500, size: 24, alpha: p }); txt(s2, X + Wd - 36, y, { font: F.mono, weight: 600, size: 24, color: i < 3 ? '#2f7d3a' : C.ink, align: 'right', alpha: p }); perf(y + 24, .45 * p, X + 24, X + Wd - 24); });
    txt('uptime history starts at launch, 29 November 2026', X + 36, Y + 520, { font: F.mono, weight: 500, size: 20, color: C.ink3, alpha: seg(t, 6, 6.4) });
    ctx.restore();
  }
  endCard(t, 12.4, 'Open status,', 'no guessing.', 'glim.run/status', 'checked from your browser and from our server');
  wipes(t, [12.3]);
}

// 44: Stats
function v44(t) {
  const v = vis(t, .2, 12.3); if (v > 0) {
    ctx.save(); ctx.globalAlpha = v;
    headline(t, .3, 'Glim in numbers.', 'Real ones only.');
    sub('Straight from the live price list and the server. Nothing modelled.', 156, 400, seg(t, 1, 1.4) * (1 - seg(t, 11.9, 12.3)), 30);
    const K = [['Models you can use', 39, ''], ['Makers', 11, ''], ['Glim fee', 10, '%'], ['Coming soon', 3, '']];
    const X = 150, Y = 470, cw = (W - 300) / 4;
    K.forEach(([k, n, suf], i) => { const x = X + i * cw, p = seg(t, 1.4 + i * .3, 1.7 + i * .3); box(x, Y, cw - 14, 190, { alpha: p });
      ctx.save(); ctx.globalAlpha *= p; ctx.fillStyle = [C.red, C.violet, C.ink, C.ink3][i]; ctx.fillRect(x, Y, cw - 14, 4); ctx.restore();
      txt(k, x + 26, Y + 50, { font: F.sans, weight: 500, size: 22, color: C.ink3, alpha: p }); txt(Math.round(n * eo(seg(t, 1.6 + i * .3, 3 + i * .3))) + suf, x + 26, Y + 150, { font: F.disp, size: 96, alpha: p }); });
    // price scatter: provider list vs Glim price (+10%), log scale
    const gx = X, gy = 700, gw = W - 300, gh = 290; box(gx, gy, gw, gh);
    const pts = [0.0356, 0.051, 0.1, 0.15, 0.192, 0.253, 0.3, 0.35, 0.7, 0.825, 0.888, 1.25, 1.425, 1.5, 1.68, 2, 3, 4, 5, 8, 10];
    const lx = v2 => gx + 60 + (Math.log10(v2) - Math.log10(.03)) / (Math.log10(12) - Math.log10(.03)) * (gw - 120);
    const ly = v2 => gy + gh - 40 - (Math.log10(v2) - Math.log10(.03)) / (Math.log10(14) - Math.log10(.03)) * (gh - 80);
    const lp = seg(t, 4, 5.2); ctx.save(); ctx.strokeStyle = 'rgba(22,22,19,.35)'; ctx.setLineDash([8, 8]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(lx(.03), ly(.033)); ctx.lineTo(lx(.03) + (lx(12) - lx(.03)) * lp, ly(.033) + (ly(13.2) - ly(.033)) * lp); ctx.stroke(); ctx.restore();
    pts.forEach((p2, i) => { const a = seg(t, 5 + i * .12, 5.2 + i * .12); if (a <= 0) return; ctx.fillStyle = `rgba(210,63,39,${a})`; ctx.fillRect(lx(p2) - 6, ly(p2 * 1.1) - 6, 12, 12); });
    txt('every chat model sits on the line: list price + 10%', gx + 30, gy + 40, { font: F.mono, weight: 500, size: 20, color: C.ink2, alpha: seg(t, 5, 5.4) });
    ctx.restore();
  }
  endCard(t, 12.4, 'Open numbers.', 'Open prices.', 'glim.run/stats', 'catalog · network · your own usage');
  wipes(t, [12.3]);
}

const POSTS = {
  40: { title: 'GLIM CONSOLE', dur: 15, draw: v40, cues: { ticks: [[.6, 1.6]], stamps: [], whoosh: [12.3], pings: [2.8, 4.4, 6.0, 7.6, 9.3], beatFrom: 1.6, end: 12.4 } },
  41: { title: 'API KEYS', dur: 15, draw: v41, cues: { ticks: [[.6, 1.6], [1.8, 3.6]], stamps: [4.4, 9.6], whoosh: [12.3], pings: [7.8, 8.1, 8.4, 8.7], beatFrom: 1.6, end: 12.4 } },
  42: { title: 'USAGE', dur: 15, draw: v42, cues: { ticks: [[.6, 1.6]], stamps: [6.2], whoosh: [12.3], pings: [1.6, 2.2, 2.8, 3.4, 4.0], beatFrom: 1.6, end: 12.4 } },
  43: { title: 'STATUS', dur: 15, draw: v43, cues: { ticks: [[.6, 1.6]], stamps: [], whoosh: [12.3], pings: [3.0, 3.5, 4.0, 4.5, 5.0], beatFrom: 1.6, end: 12.4 } },
  44: { title: 'STATS', dur: 15, draw: v44, cues: { ticks: [[.6, 1.6]], stamps: [], whoosh: [12.3], pings: [1.4, 1.7, 2.0, 2.3], beatFrom: 1.6, end: 12.4 } },
  30: { title: 'OFFICIAL CONTRACT', dur: 15, draw: v30, cues: { ticks: [[.6, 2.2], [2, 4.2]], stamps: [8.2], whoosh: [12.3], pings: [4.6, 5.4, 6.2, 7.0], beatFrom: 2.2, end: 12.4 } },
  31: { title: 'WHERE THE FEE GOES', dur: 15, draw: v31, cues: { ticks: [[.6, 1.8]], stamps: [6], whoosh: [12.3], pings: [2.3, 2.9, 3.5], beatFrom: 1.8, end: 12.4 } },
  32: { title: 'GLIM IN 15 SECONDS', dur: 15, draw: v32, cues: { ticks: [[.6, 1.6]], stamps: [1.9, 8.0], whoosh: [3.15, 6.15, 9.15, 12.3], pings: [3.5, 3.7, 3.9, 4.1, 9.6, 9.95, 10.3], beatFrom: 1.9, end: 12.4 } },
  33: { title: 'HOW TO GET $GLIM', dur: 15, draw: v33, cues: { ticks: [[.6, 1.2]], stamps: [], whoosh: [12.3], pings: [1.9, 3.5, 5.1, 6.7], beatFrom: 1.2, end: 12.4 } },
  20: { title: '39 MODELS  ·  11 MAKERS', dur: 1, still: true, draw: () => p20() },
  21: { title: 'NO SIGN-UP', dur: 1, still: true, draw: () => p21() },
  22: { title: 'YOUR CHATS, YOUR DEVICE', dur: 1, still: true, draw: () => p22() },
  23: { title: 'IMAGE MODELS', dur: 1, still: true, draw: () => p23() },
  24: { title: 'ANATOMY OF A RECEIPT', dur: 1, still: true, draw: () => p24() },
  25: { title: 'SAME QUESTION, FIVE MODELS', dur: 15, draw: v25, cues: { ticks: [[.6, 2.4]], stamps: [], whoosh: [12.3], pings: [4.4, 5.3, 6.2, 7.1, 8.0], beatFrom: 2.8, end: 12.4 } },
  26: { title: 'COST PER MESSAGE', dur: 15, draw: v26, cues: { ticks: [[.6, 2.4]], stamps: [8.3], whoosh: [12.3], pings: [1.6, 2.4, 3.3, 4.1, 5.0, 5.8, 6.6, 7.4], beatFrom: 2.8, end: 12.4 } },
  27: { title: 'NIGHTLY PRICE CHECK', dur: 15, draw: v27, cues: { ticks: [[.6, 2.4]], stamps: [9.4], whoosh: [12.3], pings: [3.9, 4.45, 5.0, 5.55, 6.1, 6.65, 7.2], beatFrom: 2.8, end: 12.4 } },
  28: { title: 'IMAGE MODELS', dur: 15, draw: v28, cues: { ticks: [[.6, 2.4], [2.8, 7.2]], stamps: [], whoosh: [12.3], pings: [7.8, 8.1, 8.4], beatFrom: 2.8, end: 12.4 } },
  29: { title: 'API', dur: 15, draw: v29, cues: { ticks: [[.9, 4.8]], stamps: [], whoosh: [12.3], pings: [5.4, 7.4], beatFrom: 4.8, end: 12.4 } },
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
  await logosReady;
  await Promise.all(['700 100px "Archivo Narrow"', '600 30px "IBM Plex Mono"', '500 30px "IBM Plex Mono"', '500 30px "IBM Plex Sans"'].map(f => document.fonts.load(f)));
  render(0);
})();
window.render = render; window.soundtrack = soundtrack; window.POST = { dur: DUR, still: !!P.still };
