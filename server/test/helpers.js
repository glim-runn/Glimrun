import http from 'node:http';
import { privateKeyToAccount, generatePrivateKey } from 'viem/accounts';
import { loadConfig } from '../src/config.js';
import { openDb } from '../src/db.js';
import { loadCatalog } from '../src/catalog.js';
import { createApp } from '../src/app.js';

export function makeApp({ env = {}, providers = {}, holders = null } = {}) {
  const cfg = loadConfig({ SESSION_SECRET: 'test-secret-0123456789abcdef', DATABASE_PATH: ':memory:', ...env });
  const db = openDb(':memory:');
  const catalog = loadCatalog(cfg.staticDir);
  const built = createApp({ cfg, db, catalog, providers, holders });
  return { ...built, cfg, db, catalog };
}

export const json = (method, body, headers = {}) => ({ method, headers: { 'content-type': 'application/json', ...headers }, body: body == null ? undefined : JSON.stringify(body) });

// Sign in with a real secp256k1 key. Returns { account, cookie, user }.
export async function signIn(ctx, pk = generatePrivateKey()) {
  const account = privateKeyToAccount(pk);
  const n = await (await ctx.app.request('/api/auth/nonce', json('POST', { address: account.address }))).json();
  const signature = await account.signMessage({ message: n.message });
  const r = await ctx.app.request('/api/auth/verify', json('POST', { address: account.address, signature }));
  if (r.status !== 200) throw new Error('sign-in failed ' + r.status + ' ' + await r.text());
  const cookie = r.headers.get('set-cookie').split(';')[0];
  const user = ctx.db.prepare('SELECT * FROM users ORDER BY id DESC LIMIT 1').get();
  return { account, cookie, user, body: await r.json() };
}

// Parse an SSE body into [{ event, data }].
export async function readSSE(res) {
  const text = await res.text();
  return text.split('\n\n').filter(Boolean).map(block => {
    const ev = { event: 'message', data: '' };
    for (const line of block.split('\n')) { if (line.startsWith('event: ')) ev.event = line.slice(7); else if (line.startsWith('data: ')) ev.data += line.slice(6); }
    try { ev.json = JSON.parse(ev.data); } catch {}
    return ev;
  });
}

// A local OpenAI-compatible upstream that records what it receives.
export async function mockUpstream({ reply = 'Hello from upstream.', usage = { prompt_tokens: 40, completion_tokens: 12 }, status = 200 } = {}) {
  const seen = [];
  const server = http.createServer((req, res) => {
    let raw = ''; req.on('data', d => raw += d);
    req.on('end', () => {
      seen.push({ url: req.url, method: req.method, headers: req.headers, body: raw ? JSON.parse(raw) : null });
      if (req.url === '/models') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end('{"data":[]}'); }
      if (status !== 200) { res.writeHead(status); return res.end('{"error":"nope"}'); }
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      const words = reply.split(/(?<= )/);
      for (const w of words) res.write(`data: ${JSON.stringify({ model: 'up-model', choices: [{ index: 0, delta: { content: w }, finish_reason: null }] })}\n\n`);
      res.write(`data: ${JSON.stringify({ model: 'up-model', choices: [{ index: 0, delta: {}, finish_reason: 'stop' }] })}\n\n`);
      res.write(`data: ${JSON.stringify({ model: 'up-model', choices: [], usage })}\n\n`);
      res.end('data: [DONE]\n\n');
    });
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  return { base: `http://127.0.0.1:${server.address().port}`, seen, close: () => new Promise(r => server.close(r)) };
}

// A fake Anthropic SDK client: records params, streams text, returns a final message.
export function fakeAnthropic({ text = 'Hi from Claude.', usage = { input_tokens: 30, output_tokens: 9 }, stop = 'end_turn' } = {}) {
  const calls = [];
  const make = kind => (params, opts) => {
    calls.push({ kind, params, opts });
    const events = [{ type: 'message_start' }, ...text.split(/(?<= )/).map(t => ({ type: 'content_block_delta', delta: { type: 'text_delta', text: t } })), { type: 'message_stop' }];
    return {
      async *[Symbol.asyncIterator]() { for (const e of events) yield e; },
      finalMessage: async () => ({ model: params.model, stop_reason: stop, stop_details: stop === 'refusal' ? { category: 'cyber' } : null, usage }),
    };
  };
  return { calls, messages: { stream: make('messages') }, beta: { messages: { stream: make('beta') } }, models: { list: async () => ({ data: [] }) } };
}
