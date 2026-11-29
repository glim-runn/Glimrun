// The real catalog: every price is the list price plus the 10% Glim fee, routes are set, Claude falls back to OpenRouter.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { makeApp, json, signIn, readSSE, mockUpstream } from './helpers.js';
import { providerFor } from '../src/catalog.js';
import { createUpstreamProvider } from '../src/providers/upstream.js';

test('catalog: Glim price is the list price + 10%, never below cost, and every model has a route', () => {
  const { catalog } = makeApp();
  assert.equal(catalog.fee, 0.1);
  const live = catalog.models.filter(m => m.available);
  assert.ok(live.length >= 30, 'at least 30 purchasable models');
  for (const m of live) {
    assert.ok(['anthropic', 'upstream'].includes(m.route), m.name);
    assert.ok(m.upstreamId, `${m.name} has an OpenRouter id`);
    assert.ok(m.pin >= m.lin * 1.1 - 1e-9 && m.pin <= m.lin * 1.1 + 1e-6, `${m.name} in: ${m.pin} vs ${m.lin}`);
    if (m.kind === 'chat') assert.ok(m.pout >= m.lout * 1.1 - 1e-9 && m.pout <= m.lout * 1.1 + 1e-6, `${m.name} out`);
    assert.equal(m.sealed, false);
  }
  for (const m of catalog.models.filter(m => m.kind === 'chat' && m.maker === 'Anthropic')) {
    assert.equal(m.route, 'anthropic'); assert.match(m.anthropicId, /^claude-[a-z]+-\d(-\d)?$/); assert.match(m.upstreamId, /^anthropic\//);
  }
  const soon = catalog.models.filter(m => !m.available);
  assert.ok(soon.length >= 1 && soon.every(m => ['video', 'music'].includes(m.kind) && m.pin == null && m.route === 'soon'));
  assert.equal(catalog.withFee(0.02), 0.022);
  assert.equal(catalog.withFee(0.0000001), 0.000001); // rounded up to a micro-dollar, never below cost
});

test('routing: Claude prefers the Anthropic key and falls back to OpenRouter; coming-soon models have no provider', () => {
  const { catalog } = makeApp();
  const sonnet = catalog.find('claude-sonnet-5.5'), gpt = catalog.find('gpt-6.2-sol'), veo = catalog.find('veo-3.1');
  const A = { name: 'anthropic' }, U = { name: 'upstream', image() {} };
  assert.equal(providerFor(sonnet, { anthropic: A, upstream: U }), A);
  assert.equal(providerFor(sonnet, { upstream: U }), U);
  assert.equal(providerFor(sonnet, {}), null);
  assert.equal(providerFor(gpt, { anthropic: A }), null);
  assert.equal(providerFor(veo, { anthropic: A, upstream: U, media: { name: 'media' } }), null);
  assert.equal(catalog.find('anthropic/claude-sonnet-5.5'), sonnet, 'OpenRouter ids resolve too');
});

test('Claude without an Anthropic key goes to OpenRouter as anthropic/... and is billed list + 10%', async () => {
  const up = await mockUpstream({ reply: 'Via OpenRouter.', usage: { prompt_tokens: 2000, completion_tokens: 1000 } });
  try {
    const ctx = makeApp({ providers: { upstream: createUpstreamProvider({ base: up.base, key: 'pooled-key' }) } });
    const s = await signIn(ctx); ctx.billing.deposit(s.user.id, 1);
    const ev = await readSSE(await ctx.app.request('/api/chat', json('POST', { model: 'Claude Sonnet 5.5', messages: [{ role: 'user', content: 'hi' }] }, { cookie: s.cookie })));
    assert.equal(up.seen[0].body.model, 'anthropic/claude-sonnet-5.5');
    const g = ev.find(e => e.event === 'glim').json;
    assert.equal(g.cost, 0.0154); assert.equal(g.list, 0.014); assert.equal(g.source, 'upstream');
    const cfg = await (await ctx.app.request('/api/config')).json();
    assert.ok(cfg.models.includes('claude-sonnet-5.5')); assert.ok(!cfg.models.includes('veo-3.1')); assert.equal(cfg.fee, 0.1);
  } finally { await up.close(); }
});

// OpenRouter-style image generation: chat/completions with modalities, images returned as data URLs, usage.cost in USD.
async function imageUpstream({ cost = 0.039, images = 1 } = {}) {
  const seen = [];
  const png = Buffer.from('89504e470d0a1a0a0000', 'hex');
  const s = http.createServer((req, res) => {
    let raw = ''; req.on('data', d => raw += d); req.on('end', () => {
      seen.push({ url: req.url, headers: req.headers, body: raw && JSON.parse(raw) });
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({
        model: 'google/gemini-3.1-flash-image',
        choices: [{ message: { role: 'assistant', content: '', images: Array.from({ length: images }, () => ({ type: 'image_url', image_url: { url: 'data:image/png;base64,' + png.toString('base64') } })) } }],
        usage: { prompt_tokens: 12, completion_tokens: 1290, completion_tokens_details: { image_tokens: 1290 }, cost },
      }));
    });
  });
  await new Promise(r => s.listen(0, '127.0.0.1', r));
  return { base: `http://127.0.0.1:${s.address().port}`, seen, png, close: () => new Promise(r => s.close(r)) };
}

test('images through OpenRouter: held worst case, charged the reported cost + 10%, file served', async () => {
  const up = await imageUpstream({ cost: 0.039 });
  try {
    const ctx = makeApp({ providers: { upstream: createUpstreamProvider({ base: up.base, key: 'pooled-key' }) } });
    const a = await signIn(ctx); ctx.billing.deposit(a.user.id, 2);
    const job = await (await ctx.app.request('/api/media', json('POST', { kind: 'image', model: 'nano-banana-2', prompt: 'a lighthouse' }, { cookie: a.cookie }))).json();
    assert.ok(job.held > 0.3 && job.held < 0.5, `held ${job.held}`); // 6000 image tokens x $60/1M + prompt/text, +10%
    let done; for (let i = 0; i < 100; i++) { done = await (await ctx.app.request('/api/media/' + job.id, { headers: { cookie: a.cookie } })).json(); if (done.status !== 'running') break; await new Promise(r => setTimeout(r, 10)); }
    assert.equal(done.status, 'done'); assert.equal(done.cost, 0.0429);
    const file = await ctx.app.request(done.url, { headers: { cookie: a.cookie } });
    assert.deepEqual(Buffer.from(await file.arrayBuffer()), up.png);
    assert.equal(ctx.billing.funds(a.user.id).balance, 1.9571);
    const body = up.seen[0].body;
    assert.equal(up.seen[0].url, '/chat/completions');
    assert.equal(body.model, 'google/gemini-3.1-flash-image'); assert.deepEqual(body.modalities, ['image', 'text']);
    assert.equal(up.seen[0].headers.authorization, 'Bearer pooled-key'); assert.ok(!('cookie' in up.seen[0].headers));

    const { secret } = await (await ctx.app.request('/api/keys', json('POST', { name: 'i' }, { cookie: a.cookie }))).json();
    const r = await (await ctx.app.request('/v1/images/generations', json('POST', { model: 'nano-banana-2', prompt: 'x' }, { authorization: 'Bearer ' + secret }))).json();
    assert.equal(r.data.length, 1); assert.equal(Buffer.from(r.data[0].b64_json, 'base64').toString('hex'), up.png.toString('hex'));
    assert.equal(r.glim.cost, 0.0429); assert.equal(r.glim.list, 0.039);
  } finally { await up.close(); }
});

test('images without a reported cost are priced from token usage', async () => {
  const up = await imageUpstream({ cost: null });
  try {
    const ctx = makeApp({ providers: { upstream: createUpstreamProvider({ base: up.base, key: 'k' }) } });
    const a = await signIn(ctx); ctx.billing.deposit(a.user.id, 1);
    const { secret } = await (await ctx.app.request('/api/keys', json('POST', { name: 'i' }, { cookie: a.cookie }))).json();
    const r = await (await ctx.app.request('/v1/images/generations', json('POST', { model: 'nano-banana-2', prompt: 'x' }, { authorization: 'Bearer ' + secret }))).json();
    // 12 prompt tokens x $0.50/1M + 1290 image tokens x $60/1M = $0.077406 list; +10% = $0.085147 (rounded up)
    assert.equal(r.glim.list, 0.077406); assert.equal(r.glim.cost, 0.085147);
  } finally { await up.close(); }
});
