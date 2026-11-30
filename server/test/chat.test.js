import test from 'node:test';
import assert from 'node:assert/strict';
import { makeApp, json, signIn, readSSE, mockUpstream, fakeAnthropic } from './helpers.js';
import { createUpstreamProvider } from '../src/providers/upstream.js';
import { createAnthropicProvider } from '../src/providers/anthropic.js';

async function withKey(ctx, usd = 5) {
  const s = await signIn(ctx);
  ctx.billing.deposit(s.user.id, usd);
  const { secret } = await (await ctx.app.request('/api/keys', json('POST', { name: 't' }, { cookie: s.cookie }))).json();
  return { ...s, secret, auth: { authorization: 'Bearer ' + secret } };
}

test('a provider cost above the catalog price is charged at that cost plus the Glim fee (never below cost)', async () => {
  // Catalog says $0.022 at list for this call; the provider reports $0.05 (its price rose since data.js was refreshed).
  const up = await mockUpstream({ reply: 'Pricier now.', usage: { prompt_tokens: 1000, completion_tokens: 2000, cost: 0.05 } });
  try {
    const ctx = makeApp({ providers: { upstream: createUpstreamProvider({ base: up.base, key: 'pooled-key' }) } });
    const k = await withKey(ctx);
    const res = await ctx.app.request('/v1/chat/completions', json('POST', { model: 'gpt-6.2-sol', stream: true, messages: [{ role: 'user', content: 'hi' }] }, k.auth));
    const last = (await readSSE(res)).filter(e => e.json?.usage).at(-1).json;
    assert.equal(last.glim.list, 0.05);
    assert.equal(last.glim.cost, 0.055);
    assert.deepEqual(up.seen[0].body.usage, { include: true });
  } finally { await up.close(); }
});

test('a provider cost below the catalog price keeps the catalog price', async () => {
  const up = await mockUpstream({ reply: 'Cheaper now.', usage: { prompt_tokens: 1000, completion_tokens: 2000, cost: 0.01 } });
  try {
    const ctx = makeApp({ providers: { upstream: createUpstreamProvider({ base: up.base, key: 'pooled-key' }) } });
    const k = await withKey(ctx);
    const res = await ctx.app.request('/v1/chat/completions', json('POST', { model: 'gpt-6.2-sol', stream: true, messages: [{ role: 'user', content: 'hi' }] }, k.auth));
    const last = (await readSSE(res)).filter(e => e.json?.usage).at(-1).json;
    assert.equal(last.glim.cost, 0.0242);
    assert.equal(last.glim.list, 0.022);
  } finally { await up.close(); }
});

test('/v1/chat/completions streams OpenAI chunks from the upstream and bills by usage', async () => {
  const up = await mockUpstream({ reply: 'One two three.', usage: { prompt_tokens: 1000, completion_tokens: 2000 } });
  try {
    const ctx = makeApp({ providers: { upstream: createUpstreamProvider({ base: up.base, key: 'pooled-key', prefix: 'legacy/' }) } });
    const k = await withKey(ctx);
    const res = await ctx.app.request('/v1/chat/completions', json('POST', { model: 'gpt-6.2-sol', stream: true, messages: [{ role: 'user', content: 'hi' }] }, k.auth));
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type'), /text\/event-stream/);
    const ev = await readSSE(res);
    const text = ev.filter(e => e.json?.choices?.[0]?.delta?.content).map(e => e.json.choices[0].delta.content).join('');
    assert.equal(text, 'One two three.');
    assert.equal(ev.at(-1).data, '[DONE]');
    const last = ev.filter(e => e.json?.usage).at(-1).json;
    assert.deepEqual(last.usage, { prompt_tokens: 1000, completion_tokens: 2000, total_tokens: 3000 });
    // GPT-6.2 Sol lists at $2 / $10 per 1M; Glim charges +10%: $2.20 / $11. 1000 in + 2000 out = $0.0242 (list $0.022)
    assert.equal(last.glim.cost, 0.0242);
    assert.equal(last.glim.list, 0.022);
    // routed by the catalog's OpenRouter id; the legacy prefix is not applied
    assert.equal(up.seen[0].body.model, 'openai/gpt-6.2-sol');
    assert.deepEqual(up.seen[0].body.stream_options, { include_usage: true });
    const usage = await (await ctx.app.request('/api/usage', { headers: { cookie: k.cookie } })).json();
    assert.equal(usage[0].cost, 0.0242); assert.equal(usage[0].list, 0.022); assert.equal(usage[0].via, 'api'); assert.equal(usage[0].source, 'upstream');
    const me = await (await ctx.app.request('/api/me', { headers: { cookie: k.cookie } })).json();
    assert.equal(me.balance, 4.9758);
  } finally { await up.close(); }
});

test('non-streaming /v1/chat/completions returns one completion with usage and the Glim receipt', async () => {
  const up = await mockUpstream({ reply: 'Short answer.' });
  try {
    const ctx = makeApp({ providers: { upstream: createUpstreamProvider({ base: up.base, key: 'k' }) } });
    const k = await withKey(ctx);
    const r = await (await ctx.app.request('/v1/chat/completions', json('POST', { model: 'Grok 4.7', messages: [{ role: 'user', content: 'hi' }] }, k.auth))).json();
    assert.equal(r.object, 'chat.completion');
    assert.equal(r.choices[0].message.content, 'Short answer.');
    assert.ok(r.usage.total_tokens > 0 && r.glim.cost > 0 && r.glim.held >= r.glim.cost);
  } finally { await up.close(); }
});

test('privacy: no client IP, user agent, cookie, wallet or Glim key reaches the upstream', async () => {
  const up = await mockUpstream();
  try {
    const ctx = makeApp({ providers: { upstream: createUpstreamProvider({ base: up.base, key: 'pooled-key' }) } });
    const k = await withKey(ctx);
    const spy = { 'x-forwarded-for': '203.0.113.7', 'x-real-ip': '203.0.113.7', 'user-agent': 'SecretBrowser/9.9', cookie: k.cookie, ...k.auth };
    await (await ctx.app.request('/v1/chat/completions', json('POST', { model: 'gpt-6.2-sol', messages: [{ role: 'user', content: 'hi' }] }, spy))).text();
    await readSSE(await ctx.app.request('/api/chat', json('POST', { model: 'gpt-6.2-sol', messages: [{ role: 'user', content: 'hi' }] }, spy)));
    assert.equal(up.seen.length, 2);
    for (const s of up.seen) {
      const all = JSON.stringify(s).toLowerCase();
      for (const leak of ['203.0.113.7', 'secretbrowser', 'glim_session', k.secret, k.account.address.toLowerCase(), k.account.address.slice(2).toLowerCase()]) assert.ok(!all.includes(leak.toLowerCase()), `leaked ${leak}`);
      assert.equal(s.headers.authorization, 'Bearer pooled-key');
      assert.deepEqual(Object.keys(s.body).sort(), ['messages', 'model', 'stream', 'stream_options', 'usage']);
      assert.deepEqual(s.body.usage, { include: true }); // asks the provider for its cost; carries nothing about the user
    }
  } finally { await up.close(); }
});

test('/api/chat streams chunks, then a glim event with cost, then [DONE]', async () => {
  const up = await mockUpstream({ reply: 'Hello there.' });
  try {
    const ctx = makeApp({ providers: { upstream: createUpstreamProvider({ base: up.base, key: 'k' }) } });
    const k = await withKey(ctx);
    const ev = await readSSE(await ctx.app.request('/api/chat', json('POST', { model: 'kimi-k3', messages: [{ role: 'user', content: 'hey' }] }, { cookie: k.cookie })));
    const g = ev.find(e => e.event === 'glim');
    assert.ok(g && g.json.cost > 0 && g.json.held >= g.json.cost && g.json.source === 'upstream');
    assert.equal(ev.at(-1).data, '[DONE]');
  } finally { await up.close(); }
});

test('Claude models go through the Anthropic SDK with the refusal fallback on Sonnet 5.5', async () => {
  const fake = fakeAnthropic({ text: 'Claude says hi.', usage: { input_tokens: 2000, output_tokens: 1000 } });
  const ctx = makeApp({ providers: { anthropic: createAnthropicProvider({ client: fake }) } });
  const k = await withKey(ctx);
  const ev = await readSSE(await ctx.app.request('/api/chat', json('POST', { model: 'claude-sonnet-5.5', system: 'Be brief.', messages: [{ role: 'user', content: 'hi' }], connectors: [{ name: 'gh', url: 'https://mcp.example.com/sse', enabled: true }] }, { cookie: k.cookie })));
  const text = ev.filter(e => e.json?.choices?.[0]?.delta?.content).map(e => e.json.choices[0].delta.content).join('');
  assert.equal(text, 'Claude says hi.');
  const call = fake.calls[0];
  assert.equal(call.kind, 'beta');
  assert.equal(call.params.model, 'claude-sonnet-5-5');
  assert.equal(call.params.max_tokens, 16000);
  assert.equal(call.params.system, 'Be brief.');
  assert.equal(call.params.fallbacks, 'default');
  assert.deepEqual(call.params.betas, ['server-side-fallback-2026-07-01', 'mcp-client-2025-11-20']);
  assert.deepEqual(call.params.tools, [{ type: 'mcp_toolset', mcp_server_name: 'gh' }]);
  // Sonnet 5.5 lists at $2 / $10 per 1M; Glim charges $2.20 / $11: 2000 in + 1000 out = $0.0154 (list $0.014)
  assert.equal(ev.find(e => e.event === 'glim').json.cost, 0.0154);
  assert.equal(ev.find(e => e.event === 'glim').json.list, 0.014);
});

test('Claude Haiku 4.5 uses the plain messages stream (no fallback) and refusals are reported', async () => {
  const fake = fakeAnthropic({ text: 'Partial', stop: 'refusal' });
  const ctx = makeApp({ providers: { anthropic: createAnthropicProvider({ client: fake }) } });
  const k = await withKey(ctx);
  const r = await (await ctx.app.request('/v1/chat/completions', json('POST', { model: 'claude-haiku-4.5', messages: [{ role: 'system', content: 'S' }, { role: 'user', content: 'x' }] }, k.auth))).json();
  assert.equal(fake.calls[0].kind, 'messages');
  assert.equal(fake.calls[0].params.fallbacks, undefined);
  assert.equal(fake.calls[0].params.system, 'S');
  assert.match(r.choices[0].message.content, /declined this request \(cyber\)/);
});

test('errors: 402 when the hold exceeds the balance, 404 unknown model, 503 unconfigured provider', async () => {
  const fake = fakeAnthropic();
  const ctx = makeApp({ providers: { anthropic: createAnthropicProvider({ client: fake }) } });
  const k = await withKey(ctx, 0.01);
  const call = model => ctx.app.request('/v1/chat/completions', json('POST', { model, messages: [{ role: 'user', content: 'x' }] }, k.auth));
  const r402 = await call('claude-fable-5'); // worst case 16,000 out x $55/1M = $0.88 > $0.01
  assert.equal(r402.status, 402); assert.equal((await r402.json()).error.code, 'insufficient_balance');
  const r404 = await call('no-such-model'); assert.equal(r404.status, 404); assert.equal((await r404.json()).error.code, 'model_not_found');
  const r503 = await call('gpt-6.2-sol'); assert.equal(r503.status, 503); assert.equal((await r503.json()).error.code, 'provider_not_configured');
  assert.equal(fake.calls.length, 0);
});

test('an upstream failure releases the hold in full and reports upstream_error', async () => {
  const up = await mockUpstream({ status: 500 });
  try {
    const ctx = makeApp({ providers: { upstream: createUpstreamProvider({ base: up.base, key: 'k' }) } });
    const k = await withKey(ctx, 1);
    const r = await ctx.app.request('/v1/chat/completions', json('POST', { model: 'gpt-6.2-sol', messages: [{ role: 'user', content: 'x' }] }, k.auth));
    assert.equal(r.status, 502); assert.equal((await r.json()).error.code, 'upstream_error');
    const me = await (await ctx.app.request('/api/me', { headers: { cookie: k.cookie } })).json();
    assert.equal(me.spendable, 1);
    const ledger = await (await ctx.app.request('/api/ledger', { headers: { cookie: k.cookie } })).json();
    assert.equal(ledger[0].type, 'release');
  } finally { await up.close(); }
});

test('media is refused with 503 when no media provider is configured (never faked)', async () => {
  const ctx = makeApp();
  const s = await signIn(ctx);
  const r = await ctx.app.request('/api/media', json('POST', { kind: 'image', model: 'nano-banana-2', prompt: 'x' }, { cookie: s.cookie }));
  assert.equal(r.status, 503); assert.equal((await r.json()).error.code, 'provider_not_configured');
});

test('rate limit: the 31st sign-in request in a minute gets 429 with retry-after', async () => {
  const ctx = makeApp();
  let last;
  for (let i = 0; i < 31; i++) last = await ctx.app.request('/api/auth/nonce', json('POST', { address: '0x0000000000000000000000000000000000000001' }));
  assert.equal(last.status, 429); assert.ok(Number(last.headers.get('retry-after')) > 0);
});

test('static site is served and private paths are not', async () => {
  const ctx = makeApp();
  assert.equal((await ctx.app.request('/')).status, 200);
  assert.equal((await ctx.app.request('/chat.html')).status, 200);
  for (const p of ['/server/package.json', '/server/src/app.js', '/API.md', '/.env', '/server%2Fpackage.json', '/contracts/foundry.toml', '/../etc/passwd'])
    assert.equal((await ctx.app.request(p)).status, 404, p);
});
