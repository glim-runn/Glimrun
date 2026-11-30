// Every non-Claude model (and Claude when the server has no Anthropic key): an OpenAI-compatible upstream such as
// OpenRouter, called with fetch. Only the pooled upstream key, the model and the messages leave this server.
// Models are addressed by their catalog `upstreamId` (OpenRouter id); UPSTREAM_MODEL_PREFIX is a legacy fallback.
export function createUpstreamProvider({ base, key, prefix = '', fetchImpl = fetch }) {
  const headers = () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${key}` });
  const modelId = model => model.upstreamId || prefix + (model.anthropicId || model.id);
  const fail = (res, detail) => Object.assign(new Error(`The model provider answered ${res.status}. ${detail}`.trim()), { status: 502, code: 'upstream_error', upstreamStatus: res.status });

  async function bytesFromUrl(url) {
    const m = /^data:([^;,]+)?(;base64)?,(.*)$/s.exec(url || '');
    if (m) return { bytes: Buffer.from(decodeURIComponent(m[2] ? m[3] : encodeURIComponent(m[3])), m[2] ? 'base64' : 'utf8'), mime: m[1] || 'image/png' };
    const r = await fetchImpl(url);
    if (!r.ok) throw Object.assign(new Error(`Could not download the image (${r.status}).`), { status: 502, code: 'upstream_error' });
    return { bytes: Buffer.from(await r.arrayBuffer()), mime: r.headers.get('content-type') || 'image/png' };
  }

  return {
    name: 'upstream',
    modelId,
    async *stream({ model, messages, system, signal }) {
      const body = {
        model: modelId(model), stream: true, stream_options: { include_usage: true }, usage: { include: true }, // OpenRouter adds usage.cost (USD)
        messages: [...(system ? [{ role: 'system', content: system }] : []), ...messages.map(m => ({ role: m.role, content: m.content }))],
      };
      const res = await fetchImpl(`${base}/chat/completions`, { method: 'POST', headers: headers(), body: JSON.stringify(body), signal });
      if (!res.ok) throw fail(res, (await res.text().catch(() => '')).slice(0, 300));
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
          if (j.usage) usage = { in: j.usage.prompt_tokens || 0, out: j.usage.completion_tokens || 0, cost: typeof j.usage.cost === 'number' ? j.usage.cost : null };
        }
      }
      yield { type: 'done', usage, servedBy, finish };
    },
    // Image generation the OpenRouter way: a chat completion with modalities ['image', 'text'].
    // Returns the images plus the provider's usage; `usage.cost` (USD) is present when the upstream reports it.
    async image({ model, prompt, n = 1, signal }) {
      const outs = [], usage = { prompt_tokens: 0, completion_tokens: 0, image_tokens: null, cost: null };
      for (let k = 0; k < n; k++) {
        const res = await fetchImpl(`${base}/chat/completions`, {
          method: 'POST', headers: headers(), signal,
          body: JSON.stringify({ model: modelId(model), modalities: ['image', 'text'], messages: [{ role: 'user', content: prompt }], usage: { include: true } }),
        });
        if (!res.ok) throw fail(res, (await res.text().catch(() => '')).slice(0, 300));
        const j = await res.json();
        const imgs = j.choices?.[0]?.message?.images || [];
        for (const im of imgs) { const url = im?.image_url?.url || im?.url; if (url) outs.push(await bytesFromUrl(url)); }
        const u = j.usage || {};
        usage.prompt_tokens += u.prompt_tokens || 0;
        usage.completion_tokens += u.completion_tokens || 0;
        const it = u.completion_tokens_details?.image_tokens;
        if (it != null) usage.image_tokens = (usage.image_tokens || 0) + it;
        if (typeof u.cost === 'number') usage.cost = (usage.cost || 0) + u.cost;
      }
      if (!outs.length) throw Object.assign(new Error('The image provider returned no image.'), { status: 502, code: 'upstream_error' });
      return { outs: outs.slice(0, n), usage };
    },
    async ping() {
      const r = await fetchImpl(`${base}/models`, { headers: headers() });
      if (!r.ok) throw new Error(`models ${r.status}`);
    },
  };
}
