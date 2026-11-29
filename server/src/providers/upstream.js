// Every non-Claude chat model: an OpenAI-compatible upstream (for example OpenRouter), streamed with fetch.
// Only the pooled upstream key, the model and the messages leave this server.
export function createUpstreamProvider({ base, key, prefix = '', fetchImpl = fetch }) {
  const headers = () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${key}` });
  return {
    name: 'upstream',
    async *stream({ model, messages, system, signal }) {
      const body = {
        model: prefix + (model.anthropicId || model.id), stream: true, stream_options: { include_usage: true },
        messages: [...(system ? [{ role: 'system', content: system }] : []), ...messages.map(m => ({ role: m.role, content: m.content }))],
      };
      const res = await fetchImpl(`${base}/chat/completions`, { method: 'POST', headers: headers(), body: JSON.stringify(body), signal });
      if (!res.ok) {
        const detail = (await res.text().catch(() => '')).slice(0, 300);
        throw Object.assign(new Error(`The model provider answered ${res.status}. ${detail}`.trim()), { status: 502, code: 'upstream_error', upstreamStatus: res.status });
      }
      const reader = res.body.getReader(), dec = new TextDecoder();
      let buf = '', usage = null, servedBy = null, finish = 'stop';
      for (;;) {
        const { value, done } = await reader.read(); if (done) break;
        buf += dec.decode(value, { stream: true });
        let i;
        while ((i = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
          if (!line.startsWith('data:')) continue;
          const data = line.slice(5).trim(); if (!data || data === '[DONE]') continue;
          let j; try { j = JSON.parse(data); } catch { continue; }
          servedBy = j.model || servedBy;
          const ch = j.choices?.[0];
          if (ch?.delta?.content) yield { type: 'text', text: ch.delta.content };
          if (ch?.finish_reason) finish = ch.finish_reason;
          if (j.usage) usage = { in: j.usage.prompt_tokens || 0, out: j.usage.completion_tokens || 0 };
        }
      }
      yield { type: 'done', usage, servedBy, finish };
    },
    async ping() {
      const r = await fetchImpl(`${base}/models`, { headers: headers() });
      if (!r.ok) throw new Error(`models ${r.status}`);
    },
  };
}
