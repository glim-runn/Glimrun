// Claude models through the official Anthropic SDK (server side). Streams text deltas, then a final usage event.
import Anthropic from '@anthropic-ai/sdk';

// Models that take the server-side refusal fallback: a declined request is re-run on a fallback model in the same call.
export const FALLBACK_MODELS = new Set(['claude-fable-5-2', 'claude-fable-5-1', 'claude-opus-5-5', 'claude-opus-5', 'claude-sonnet-5-5']);

export function createAnthropicProvider({ apiKey, client, maxTokens = 16000 }) {
  const c = client || new Anthropic({ apiKey, maxRetries: 2 });
  return {
    name: 'anthropic',
    client: c,
    async *stream({ model, messages, system, connectors, signal }) {
      const params = { model: model.anthropicId, max_tokens: maxTokens, messages };
      if (system) params.system = system;
      const betas = [];
      if (FALLBACK_MODELS.has(model.anthropicId)) { betas.push('server-side-fallback-2026-07-01'); params.fallbacks = 'default'; }
      const mcp = (connectors || []).filter(x => x && x.enabled !== false && x.url && x.name);
      if (mcp.length) {
        betas.push('mcp-client-2025-11-20');
        params.mcp_servers = mcp.map(x => ({ type: 'url', url: x.url, name: x.name, ...(x.token ? { authorization_token: x.token } : {}) }));
        params.tools = mcp.map(x => ({ type: 'mcp_toolset', mcp_server_name: x.name }));
      }
      const s = betas.length ? c.beta.messages.stream({ ...params, betas }, { signal }) : c.messages.stream(params, { signal });
      for await (const ev of s) {
        if (ev.type === 'content_block_delta' && ev.delta?.type === 'text_delta') yield { type: 'text', text: ev.delta.text };
      }
      const msg = await s.finalMessage();
      if (msg.stop_reason === 'refusal') {
        yield { type: 'text', text: `\n\n_The model declined this request${msg.stop_details?.category ? ` (${msg.stop_details.category})` : ''}._` };
      }
      const u = msg.usage || {};
      yield {
        type: 'done',
        usage: { in: (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0), out: u.output_tokens || 0 },
        servedBy: msg.model, finish: msg.stop_reason === 'max_tokens' ? 'length' : 'stop', refusal: msg.stop_reason === 'refusal',
      };
    },
    async ping() { await c.models.list({ limit: 1 }); },
  };
}

// OpenAI-style messages -> Anthropic system + messages. System turns are joined into `system`.
export function toAnthropic(messages, system) {
  const text = c => (typeof c === 'string' ? c : Array.isArray(c) ? c.map(p => (typeof p === 'string' ? p : p?.text || '')).join('') : String(c ?? ''));
  const sys = [system, ...messages.filter(m => m.role === 'system').map(m => text(m.content))].filter(Boolean).join('\n\n');
  const out = messages.filter(m => m.role === 'user' || m.role === 'assistant').map(m => ({ role: m.role, content: text(m.content) }));
  return { system: sys || undefined, messages: out };
}
