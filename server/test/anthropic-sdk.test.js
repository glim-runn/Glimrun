import test from 'node:test';
import assert from 'node:assert/strict';
import Anthropic from '@anthropic-ai/sdk';
import { makeApp, json, signIn, readSSE } from './helpers.js';
import { createAnthropicProvider } from '../src/providers/anthropic.js';

// A real SDK client whose transport is captured, answering with a genuine Messages SSE stream.
function capturedClient() {
  const seen = [];
  const sse = [
    ['message_start', { type: 'message_start', message: { id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-opus-5-5', content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 120, output_tokens: 1 } } }],
    ['content_block_start', { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }],
    ['content_block_delta', { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'Real ' } }],
    ['content_block_delta', { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'SDK.' } }],
    ['content_block_stop', { type: 'content_block_stop', index: 0 }],
    ['message_delta', { type: 'message_delta', delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 40 } }],
    ['message_stop', { type: 'message_stop' }],
  ].map(([e, d]) => `event: ${e}\ndata: ${JSON.stringify(d)}\n\n`).join('');
  const fetch = async (url, init) => {
    seen.push({ url: String(url), headers: Object.fromEntries(new Headers(init.headers)), body: JSON.parse(init.body) });
    return new Response(sse, { status: 200, headers: { 'content-type': 'text/event-stream', 'request-id': 'req_1' } });
  };
  return { seen, client: new Anthropic({ apiKey: 'sk-ant-pooled', fetch, maxRetries: 0 }) };
}

test('the official SDK sends the fallback beta and parameters, and nothing from the client', async () => {
  const { seen, client } = capturedClient();
  const ctx = makeApp({ providers: { anthropic: createAnthropicProvider({ client }) } });
  const s = await signIn(ctx); ctx.billing.deposit(s.user.id, 5);
  const ev = await readSSE(await ctx.app.request('/api/chat', json('POST', { model: 'Claude Opus 5.5', messages: [{ role: 'user', content: 'hello' }] }, { cookie: s.cookie, 'user-agent': 'SecretBrowser/1', 'x-forwarded-for': '198.51.100.4' })));
  assert.equal(ev.filter(e => e.json?.choices?.[0]?.delta?.content).map(e => e.json.choices[0].delta.content).join(''), 'Real SDK.');
  const g = ev.find(e => e.event === 'glim').json;
  assert.deepEqual(g.usage, { in: 120, out: 40 });
  assert.equal(g.cost, (120 * 4.4 + 40 * 22) / 1e6); // Opus 5.5 lists at $4 / $20; Glim charges +10%
  const req = seen[0];
  assert.match(req.url, /\/v1\/messages/);
  assert.match(req.headers['anthropic-beta'], /server-side-fallback-2026-07-01/);
  assert.equal(req.headers.authorization, 'Bearer sk-ant-pooled'); // SDK 1.x authenticates with a bearer header
  assert.match(req.headers['user-agent'], /^Anthropic/i); // the SDK's own agent, never the client's
  assert.equal(req.body.model, 'claude-opus-5-5');
  assert.equal(req.body.fallbacks, 'default');
  assert.equal(req.body.stream, true);
  assert.equal(req.body.max_tokens, 16000);
  assert.ok(!('betas' in req.body));
  const all = JSON.stringify(req).toLowerCase();
  for (const leak of ['secretbrowser', '198.51.100.4', 'glim_session', s.account.address.slice(2).toLowerCase()]) assert.ok(!all.includes(leak), leak);
});
