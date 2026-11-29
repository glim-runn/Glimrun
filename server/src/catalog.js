// The model catalog is single-sourced from the site's data.js, evaluated in a sandbox with a stub window.
// Prices: lin/lout are the maker's list price, pin/pout are what Glim charges (list + GLIM_FEE).
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

// Worst-case output allowance for one image call: enough image tokens for a large image plus some text.
export const IMAGE_HOLD = { promptTokens: 1500, imageTokens: 6000, textTokens: 2000 };

export function loadCatalog(staticDir) {
  const file = path.join(staticDir, 'data.js');
  const code = fs.readFileSync(file, 'utf8');
  const sandbox = { window: {}, console };
  vm.runInNewContext(code, sandbox, { filename: file, timeout: 2000 });
  const D = sandbox.window.GlimData;
  if (!D?.M?.length) throw new Error(`No models found in ${file}`);
  const fee = Number.isFinite(D.GLIM_FEE) ? D.GLIM_FEE : 0;
  const models = D.M.map(m => ({ ...m }));
  const byKey = new Map();
  for (const m of models) {
    byKey.set(m.id.toLowerCase(), m);
    byKey.set(m.name.toLowerCase(), m);
    if (m.anthropicId) byKey.set(m.anthropicId, m);
    if (m.upstreamId) byKey.set(m.upstreamId.toLowerCase(), m);
  }
  // Charge for a provider-reported cost: list + fee, rounded up to a micro-dollar (never below cost).
  const withFee = list => Math.ceil(list * (1 + fee) * 1e6 - 1e-6) / 1e6;
  return {
    models,
    fee,
    withFee,
    find: key => (key ? byKey.get(String(key).toLowerCase().trim()) || null : null),
    // USD cost and list for a call. Chat: tokens in/out. Media: `tin` is the number of units.
    estimate(m, tin, tout = 0) {
      if (m.kind !== 'chat') return { cost: (m.pin || 0) * tin, list: (m.lin ?? m.pin ?? 0) * tin };
      return { cost: (tin * m.pin + tout * m.pout) / 1e6, list: (tin * m.lin + tout * m.lout) / 1e6 };
    },
    // Image models are billed by the provider per token; hold enough for a large image, charge what is reported.
    imageHold(m, promptTokens = IMAGE_HOLD.promptTokens, n = 1) {
      const r = m.img || { prompt: 0, text: 0, image: (m.lin || 0) / (D.IMAGE_TOKENS || 1290) * 1e6 };
      const list = n * (promptTokens * r.prompt + IMAGE_HOLD.imageTokens * r.image + IMAGE_HOLD.textTokens * r.text) / 1e6;
      return { cost: withFee(list), list };
    },
    // List cost of an image call from token usage, when the provider does not report a cost.
    imageListFromUsage(m, usage = {}) {
      const r = m.img || { prompt: 0, text: 0, image: 0 };
      const imageTok = usage.image_tokens ?? usage.completion_tokens ?? 0;
      const textTok = usage.image_tokens != null ? Math.max(0, (usage.completion_tokens || 0) - usage.image_tokens) : 0;
      return ((usage.prompt_tokens || 0) * r.prompt + imageTok * r.image + textTok * r.text) / 1e6;
    },
    // Glim's fee as a percentage, for /api/stats (replaces the old "average % below list").
    feePercent: () => Math.round(fee * 100),
    avgBelowList: () => -Math.round(fee * 100),
  };
}

// Which provider serves a model, or null. Claude models prefer the official Anthropic API and fall back to the
// OpenAI-compatible upstream (OpenRouter's anthropic/... ids) when the server has no Anthropic key.
export function providerFor(m, providers = {}) {
  if (!m || m.route === 'soon' || m.available === false) return null;
  if (m.kind === 'chat') {
    if (m.route === 'anthropic' || (!m.route && m.anthropicId)) return providers.anthropic || (m.upstreamId && providers.upstream) || null;
    return providers.upstream || null;
  }
  if (m.kind === 'image') return (m.upstreamId && providers.upstream?.image ? providers.upstream : null) || providers.media || null;
  return providers.media || null;
}
