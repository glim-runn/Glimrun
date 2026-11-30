// One chat call: validate, hold the worst case, stream from the provider, settle, report cost.
// Emits OpenAI `chat.completion.chunk` objects through onChunk; never stores prompt or reply text.
import crypto from 'node:crypto';
import { toAnthropic } from './providers/anthropic.js';
import { providerFor } from './catalog.js';

export const estTokens = s => Math.max(1, Math.ceil(String(s || '').length / 4));
const textOf = c => (typeof c === 'string' ? c : Array.isArray(c) ? c.map(p => (typeof p === 'string' ? p : p?.text || '')).join('') : '');

export class ApiError extends Error {
  constructor(status, code, message, type = 'invalid_request_error') { super(message); this.status = status; this.code = code; this.type = type; }
}

export function createChat({ catalog, billing, providers, cfg }) {
  function resolve(modelKey) {
    const m = catalog.find(modelKey);
    if (!m) throw new ApiError(404, 'model_not_found', `There is no model called "${modelKey}". GET /v1/models lists every model.`);
    if (m.kind !== 'chat') throw new ApiError(400, 'wrong_model_kind', `${m.name} is a ${m.kind} model. Use the ${m.kind} endpoint.`);
    if (m.route === 'soon' || m.available === false) throw new ApiError(503, 'coming_soon', `${m.name} is coming soon.`, 'server_error');
    const p = providerFor(m, providers);
    if (!p) throw new ApiError(503, 'provider_not_configured', `${m.name} is not available on this server yet.`, 'server_error');
    return { m, p };
  }

  // Validate and hold the worst case. Throws ApiError / BillingError before anything is streamed.
  function prepare({ userId, model: modelKey, messages, system, connectors, via, keyId = null }) {
    if (!Array.isArray(messages) || !messages.length) throw new ApiError(400, 'invalid_request', 'Send at least one message.');
    const { m, p } = resolve(modelKey);
    let msgs = messages, sys = system;
    if (p.name === 'anthropic') ({ system: sys, messages: msgs } = toAnthropic(messages, system));
    if (!msgs.length) throw new ApiError(400, 'invalid_request', 'Send at least one user message.');
    const inEst = msgs.reduce((n, x) => n + estTokens(textOf(x.content)), estTokens(sys || '')) + 8;
    const worst = catalog.estimate(m, inEst, cfg.maxOutputTokens).cost;
    const hold = billing.hold(userId, worst, { model: m.name, via }); // throws 402
    return { m, p, msgs, sys, connectors, via, keyId, inEst, hold };
  }

  // Stream, then settle. Emits OpenAI chunks; the last chunk carries usage and the Glim receipt.
  async function execute(ctx, { signal, onChunk = () => {} } = {}) {
    const { m, p, msgs, sys, connectors, via, keyId, inEst, hold } = ctx;
    const id = 'chatcmpl-' + crypto.randomBytes(12).toString('hex'), created = Math.floor(Date.now() / 1000);
    const chunk = (delta, finish = null, extra = {}) => ({ id, object: 'chat.completion.chunk', created, model: m.id, choices: [{ index: 0, delta, finish_reason: finish }], ...extra });
    let outChars = 0, usage = null, servedBy = null, finish = 'stop', first = true;
    try {
      for await (const ev of p.stream({ model: m, messages: msgs, system: sys, connectors: p.name === 'anthropic' ? connectors : undefined, signal })) {
        if (ev.type === 'text') {
          outChars += ev.text.length;
          onChunk(chunk(first ? { role: 'assistant', content: ev.text } : { content: ev.text })); first = false;
        } else if (ev.type === 'done') { usage = ev.usage; servedBy = ev.servedBy; finish = ev.finish || 'stop'; }
      }
    } catch (e) {
      billing.release(hold.id, signal?.aborted ? 'stopped before any charge' : 'failed, released in full');
      if (signal?.aborted) throw new ApiError(499, 'client_closed', 'The request was stopped before any charge.');
      if (e instanceof ApiError) throw e;
      const rate = e.status === 429 || e.upstreamStatus === 429;
      throw new ApiError(rate ? 429 : 502, rate ? 'rate_limited' : 'upstream_error', (e.message || 'The model provider failed.').slice(0, 300), 'server_error');
    }
    usage = usage || { in: inEst, out: Math.max(1, Math.ceil(outChars / 4)) };
    let { cost, list } = catalog.estimate(m, usage.in, usage.out);
    // Never sell below cost: if the provider reports a higher real cost than the catalog price (prices changed since
    // data.js was refreshed), charge that cost plus the Glim fee instead.
    if (typeof usage.cost === 'number' && usage.cost > list) { list = usage.cost; cost = Math.max(cost, catalog.withFee(usage.cost)); }
    const s = billing.settle(hold.id, cost, list, { model: m.name, kind: 'chat', in: usage.in, out: usage.out, via, keyId, source: p.name });
    const glim = { cost: s.charged, list: Math.round(list * 1e6) / 1e6, held: hold.amount, usage, source: p.name, servedBy: servedBy || m.id };
    onChunk(chunk({}, finish, { usage: { prompt_tokens: usage.in, completion_tokens: usage.out, total_tokens: usage.in + usage.out }, glim }));
    return { id, created, model: m, glim, finish };
  }

  const run = async (opts) => execute(prepare(opts), opts);

  return { run, prepare, execute, resolve };
}
