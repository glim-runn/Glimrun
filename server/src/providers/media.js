// Image, video and music through MEDIA_BASE_URL. Images use the OpenAI images shape; video and music are async jobs:
// POST {base}/videos|music -> { id }, then GET {base}/videos|music/{id} -> { status, progress, url | b64 }.
export function createMediaProvider({ base, key, fetchImpl = fetch, pollMs = 3000, timeoutMs = 15 * 60e3 }) {
  const headers = () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${key}` });
  const fail = (msg, extra = {}) => Object.assign(new Error(msg), { status: 502, code: 'upstream_error', ...extra });
  async function bytesFrom(obj, fallbackMime) {
    if (obj?.b64_json || obj?.b64) return { bytes: Buffer.from(obj.b64_json || obj.b64, 'base64'), mime: obj.mime || fallbackMime };
    if (obj?.url) {
      const r = await fetchImpl(obj.url); if (!r.ok) throw fail(`Could not download the result (${r.status}).`);
      return { bytes: Buffer.from(await r.arrayBuffer()), mime: r.headers.get('content-type') || fallbackMime };
    }
    throw fail('The media provider returned no file.');
  }
  return {
    name: 'media',
    async image({ model, prompt, n = 1, size, signal }) {
      const r = await fetchImpl(`${base}/images/generations`, { method: 'POST', headers: headers(), signal, body: JSON.stringify({ model: model.id, prompt, n, ...(size ? { size } : {}), response_format: 'b64_json' }) });
      if (!r.ok) throw fail(`The image provider answered ${r.status}.`, { upstreamStatus: r.status });
      const j = await r.json();
      return Promise.all((j.data || []).slice(0, n).map(d => bytesFrom(d, 'image/png')));
    },
    async job({ kind, model, prompt, options = {}, onProgress, signal }) {
      const path = kind === 'video' ? 'videos' : 'music';
      const r = await fetchImpl(`${base}/${path}`, { method: 'POST', headers: headers(), signal, body: JSON.stringify({ model: model.id, prompt, ...options }) });
      if (!r.ok) throw fail(`The ${kind} provider answered ${r.status}.`, { upstreamStatus: r.status });
      const { id } = await r.json();
      const t0 = Date.now();
      for (;;) {
        if (signal?.aborted) throw fail('Cancelled.');
        if (Date.now() - t0 > timeoutMs) throw fail(`The ${kind} job took too long.`);
        await new Promise(res => setTimeout(res, pollMs));
        const s = await fetchImpl(`${base}/${path}/${encodeURIComponent(id)}`, { headers: headers(), signal });
        if (!s.ok) continue;
        const j = await s.json();
        onProgress?.(Number(j.progress) || 0);
        if (j.status === 'failed' || j.error) throw fail(`The ${kind} job failed${j.error ? ': ' + (j.error.message || j.error) : '.'}`);
        if (j.status === 'done' || j.status === 'completed' || j.status === 'succeeded') return bytesFrom(j.output || j, kind === 'video' ? 'video/mp4' : 'audio/mpeg');
      }
    },
    async ping() { const r = await fetchImpl(`${base}/models`, { headers: headers() }); if (!r.ok) throw new Error(`models ${r.status}`); },
  };
}
