/* Glim shared data: the model catalog and price helpers. Exposed as window.GlimData.
 *
 * Real models only. Source: the OpenRouter models API (https://openrouter.ai/api/v1/models), checked on LIST_CHECKED;
 * Claude prices are Anthropic's list prices, which OpenRouter passes through unchanged.
 *   lin / lout  the maker's list price (USD per 1M tokens in / out; per image for image models)
 *   pin / pout  what Glim charges: the list price plus the Glim fee (GLIM_FEE), rounded up to a millionth of a dollar
 *   route       'anthropic' (official Anthropic API, falls back to OpenRouter when the server has no Anthropic key),
 *               'upstream' (OpenRouter, by upstreamId) or 'soon' (listed, not purchasable yet)
 * Image models: OpenRouter bills image output per token (img.image, USD per 1M image tokens). The per-image price shown
 * is an estimate for one ~1024x1024 image (IMAGE_TOKENS output tokens); the server charges what the provider reports.
 * The server reads this same file, so prices have one source. */
(() => {
const GLIM_FEE = 0.10;
const PRICE_SOURCE = 'OpenRouter and Anthropic list prices';
const LIST_CHECKED = '11 December 2026';
const IMAGE_TOKENS = 1290;
const M = [
  { name: 'Claude Fable 5.2', kind: 'chat', maker: 'Anthropic', lin: 8.0, lout: 40.0, pin: 8.8, pout: 44.0, ctx: 1000000, route: 'anthropic', upstreamId: 'anthropic/claude-fable-5.2', anthropicId: 'claude-fable-5-2' },
  { name: 'Claude Fable 5.1', kind: 'chat', maker: 'Anthropic', lin: 10.0, lout: 50.0, pin: 11.0, pout: 55.0, ctx: 1000000, route: 'anthropic', upstreamId: 'anthropic/claude-fable-5.1', anthropicId: 'claude-fable-5-1' },
  { name: 'Claude Fable 5', kind: 'chat', maker: 'Anthropic', lin: 10.0, lout: 50.0, pin: 11.0, pout: 55.0, ctx: 1000000, route: 'anthropic', upstreamId: 'anthropic/claude-fable-5', anthropicId: 'claude-fable-5' },
  { name: 'Claude Opus 5.5', kind: 'chat', maker: 'Anthropic', lin: 4.0, lout: 20.0, pin: 4.4, pout: 22.0, ctx: 1000000, route: 'anthropic', upstreamId: 'anthropic/claude-opus-5.5', anthropicId: 'claude-opus-5-5' },
  { name: 'Claude Opus 5', kind: 'chat', maker: 'Anthropic', lin: 5.0, lout: 25.0, pin: 5.5, pout: 27.5, ctx: 1000000, route: 'anthropic', upstreamId: 'anthropic/claude-opus-5', anthropicId: 'claude-opus-5' },
  { name: 'Claude Opus 4.8', kind: 'chat', maker: 'Anthropic', lin: 5.0, lout: 25.0, pin: 5.5, pout: 27.5, ctx: 1000000, route: 'anthropic', upstreamId: 'anthropic/claude-opus-4.8', anthropicId: 'claude-opus-4-8' },
  { name: 'Claude Sonnet 5.5', kind: 'chat', maker: 'Anthropic', lin: 2.0, lout: 10.0, pin: 2.2, pout: 11.0, ctx: 1000000, route: 'anthropic', upstreamId: 'anthropic/claude-sonnet-5.5', anthropicId: 'claude-sonnet-5-5' },
  { name: 'Claude Sonnet 5', kind: 'chat', maker: 'Anthropic', lin: 2.0, lout: 10.0, pin: 2.2, pout: 11.0, ctx: 1000000, route: 'anthropic', upstreamId: 'anthropic/claude-sonnet-5', anthropicId: 'claude-sonnet-5' },
  { name: 'Claude Sonnet 4.6', kind: 'chat', maker: 'Anthropic', lin: 3.0, lout: 15.0, pin: 3.3, pout: 16.5, ctx: 1000000, route: 'anthropic', upstreamId: 'anthropic/claude-sonnet-4.6', anthropicId: 'claude-sonnet-4-6' },
  { name: 'Claude Haiku 5.5', kind: 'chat', maker: 'Anthropic', lin: 0.1, lout: 0.5, pin: 0.11, pout: 0.55, ctx: 1000000, route: 'anthropic', upstreamId: 'anthropic/claude-haiku-5.5', anthropicId: 'claude-haiku-5-5' },
  { name: 'Claude Haiku 4.5', kind: 'chat', maker: 'Anthropic', lin: 1.0, lout: 5.0, pin: 1.1, pout: 5.5, ctx: 200000, route: 'anthropic', upstreamId: 'anthropic/claude-haiku-4.5', anthropicId: 'claude-haiku-4-5' },
  { name: 'GPT-6.2 Astra', kind: 'chat', maker: 'OpenAI', lin: 8.0, lout: 40.0, pin: 8.8, pout: 44.0, ctx: 1050000, route: 'upstream', upstreamId: 'openai/gpt-6.2-astra', anthropicId: null },
  { name: 'GPT-6.2 Sol', kind: 'chat', maker: 'OpenAI', lin: 2.0, lout: 10.0, pin: 2.2, pout: 11.0, ctx: 1050000, route: 'upstream', upstreamId: 'openai/gpt-6.2-sol', anthropicId: null },
  { name: 'GPT-6 Luna', kind: 'chat', maker: 'OpenAI', lin: 0.1, lout: 0.5, pin: 0.11, pout: 0.55, ctx: 1050000, route: 'upstream', upstreamId: 'openai/gpt-6-luna', anthropicId: null },
  { name: 'Gemini 4 Neon', kind: 'chat', maker: 'Google', lin: 3.0, lout: 15.0, pin: 3.3, pout: 16.5, ctx: 1048576, route: 'upstream', upstreamId: 'google/gemini-4-neon', anthropicId: null },
  { name: 'Gemini 4 Hydrogen', kind: 'chat', maker: 'Google', lin: 1.5, lout: 7.5, pin: 1.65, pout: 8.25, ctx: 1048576, route: 'upstream', upstreamId: 'google/gemini-4-hydrogen', anthropicId: null },
  { name: 'Gemini 3.8 Flash', kind: 'chat', maker: 'Google', lin: 0.825, lout: 4.125, pin: 0.9075, pout: 4.5375, ctx: 1048576, route: 'upstream', upstreamId: 'google/gemini-3.8-flash', anthropicId: null },
  { name: 'Grok 4.7', kind: 'chat', maker: 'xAI', lin: 2.0, lout: 6.0, pin: 2.2, pout: 6.6, ctx: 500000, route: 'upstream', upstreamId: 'x-ai/grok-4.7', anthropicId: null },
  { name: 'Grok 4.20', kind: 'chat', maker: 'xAI', lin: 1.25, lout: 2.5, pin: 1.375, pout: 2.75, ctx: 2000000, route: 'upstream', upstreamId: 'x-ai/grok-4.20', anthropicId: null },
  { name: 'DeepSeek V4 Pro', kind: 'chat', maker: 'DeepSeek', lin: 0.48179, lout: 1.5016, pin: 0.529969, pout: 1.65176, ctx: 1048576, route: 'upstream', upstreamId: 'deepseek/deepseek-v4-pro', anthropicId: null },
  { name: 'DeepSeek V4.1 Flash', kind: 'chat', maker: 'DeepSeek', lin: 0.0498, lout: 0.1992, pin: 0.05478, pout: 0.21912, ctx: 1048576, route: 'upstream', upstreamId: 'deepseek/deepseek-v4.1-flash', anthropicId: null },
  { name: 'Qwen4 Max', kind: 'chat', maker: 'Alibaba', lin: 1.425, lout: 4.275, pin: 1.5675, pout: 4.7025, ctx: 1000000, route: 'upstream', upstreamId: 'qwen/qwen4-max', anthropicId: null },
  { name: 'Qwen3.8 Flash', kind: 'chat', maker: 'Alibaba', lin: 0.113, lout: 0.382, pin: 0.1243, pout: 0.4202, ctx: 1000000, route: 'upstream', upstreamId: 'qwen/qwen3.8-flash', anthropicId: null },
  { name: 'Kimi K3.1 Pro', kind: 'chat', maker: 'Moonshot', lin: 0.253, lout: 8.1, pin: 0.2783, pout: 8.91, ctx: 1048576, route: 'upstream', upstreamId: 'moonshotai/kimi-k3.1-pro', anthropicId: null },
  { name: 'Kimi K3', kind: 'chat', maker: 'Moonshot', lin: 0.192, lout: 15.9, pin: 0.2112, pout: 17.49, ctx: 1048576, route: 'upstream', upstreamId: 'moonshotai/kimi-k3', anthropicId: null },
  { name: 'GLM 5.3 Prime', kind: 'chat', maker: 'Zhipu', lin: 1.68, lout: 5.28, pin: 1.848, pout: 5.808, ctx: 1000000, route: 'upstream', upstreamId: 'z-ai/glm-5.3-prime', anthropicId: null },
  { name: 'GLM 5.3 Flash', kind: 'chat', maker: 'Zhipu', lin: 0.105, lout: 0.34, pin: 0.1155, pout: 0.374, ctx: 1048576, route: 'upstream', upstreamId: 'z-ai/glm-5.3-flash', anthropicId: null },
  { name: 'Mistral Large 4', kind: 'chat', maker: 'Mistral', lin: 0.7, lout: 2.1, pin: 0.77, pout: 2.31, ctx: 1048576, route: 'upstream', upstreamId: 'mistralai/mistral-large-4-0', anthropicId: null },
  { name: 'Mistral Small 4', kind: 'chat', maker: 'Mistral', lin: 0.15, lout: 0.6, pin: 0.165, pout: 0.66, ctx: 262144, route: 'upstream', upstreamId: 'mistralai/mistral-small-2603', anthropicId: null },
  { name: 'Llama 4 Maverick', kind: 'chat', maker: 'Meta', lin: 0.35, lout: 1.0, pin: 0.385, pout: 1.1, ctx: 524288, route: 'upstream', upstreamId: 'meta-llama/llama-4-maverick', anthropicId: null },
  { name: 'Llama 4 Scout', kind: 'chat', maker: 'Meta', lin: 0.1, lout: 0.3, pin: 0.11, pout: 0.33, ctx: 1310720, route: 'upstream', upstreamId: 'meta-llama/llama-4-scout', anthropicId: null },
  { name: 'MiniMax M3', kind: 'chat', maker: 'MiniMax', lin: 0.3, lout: 1.2, pin: 0.33, pout: 1.32, ctx: 1048576, route: 'upstream', upstreamId: 'minimax/minimax-m3', anthropicId: null },
  { name: 'MiniMax M3.1 Flash', kind: 'chat', maker: 'MiniMax', lin: 0.15, lout: 0.6, pin: 0.165, pout: 0.66, ctx: 1048576, route: 'upstream', upstreamId: 'minimax/minimax-m3.1-flash', anthropicId: null },
  { name: 'Nano Banana 2.1', kind: 'image', maker: 'Google', lin: 0.0387, lout: null, pin: 0.04257, pout: null, ctx: null, route: 'upstream', upstreamId: 'google/gemini-nano-banana-2.1', anthropicId: null, img: { prompt: 1.5, text: 7.5, image: 30.0 } },
  { name: 'Nano Banana 2', kind: 'image', maker: 'Google', lin: 0.0774, lout: null, pin: 0.08514, pout: null, ctx: null, route: 'upstream', upstreamId: 'google/gemini-3.1-flash-image', anthropicId: null, img: { prompt: 0.5, text: 3.0, image: 60.0 } },
  { name: 'Nano Banana 2 Lite', kind: 'image', maker: 'Google', lin: 0.0387, lout: null, pin: 0.04257, pout: null, ctx: null, route: 'upstream', upstreamId: 'google/gemini-3.1-flash-lite-image', anthropicId: null, img: { prompt: 0.25, text: 1.5, image: 30.0 } },
  { name: 'Nano Banana Pro', kind: 'image', maker: 'Google', lin: 0.1548, lout: null, pin: 0.17028, pout: null, ctx: null, route: 'upstream', upstreamId: 'google/gemini-3-pro-image', anthropicId: null, img: { prompt: 2.0, text: 12.0, image: 120.0 } },
  { name: 'GPT-5.4 Image 2', kind: 'image', maker: 'OpenAI', lin: 0.0387, lout: null, pin: 0.04257, pout: null, ctx: null, route: 'upstream', upstreamId: 'openai/gpt-5.4-image-2', anthropicId: null, img: { prompt: 8.0, text: 15.0, image: 30.0 } },
  { name: 'GPT-5 Image Mini', kind: 'image', maker: 'OpenAI', lin: 0.01032, lout: null, pin: 0.011352, pout: null, ctx: null, route: 'upstream', upstreamId: 'openai/gpt-5-image-mini', anthropicId: null, img: { prompt: 2.5, text: 2.0, image: 8.0 } },
  { name: 'Veo 3.1', kind: 'video', maker: 'Google', lin: null, lout: null, pin: null, pout: null, ctx: null, route: 'soon', upstreamId: null, anthropicId: null },
  { name: 'Kling 3.0', kind: 'video', maker: 'Kuaishou', lin: null, lout: null, pin: null, pout: null, ctx: null, route: 'soon', upstreamId: null, anthropicId: null },
  { name: 'Suno V6', kind: 'music', maker: 'Suno', lin: null, lout: null, pin: null, pout: null, ctx: null, route: 'soon', upstreamId: null, anthropicId: null },
];
M.forEach(m => {
  m.id = m.name.toLowerCase().replace(/ /g, '-');
  m.available = m.route !== 'soon';
  m.soon = !m.available;
  m.sealed = false;            // the Sealed tier is not running yet
  m.off = 0;                   // legacy "% below list" field; Glim now charges the list price plus GLIM_FEE
  m.fee = m.available ? Math.round(GLIM_FEE * 100) : 0;
});
const KC = { chat: 'var(--violet)', image: 'var(--pink)', video: 'var(--teal)', music: 'var(--orange)' };
const KI = { chat: 'i-chat', image: 'i-image', video: 'i-video', music: 'i-music' };
const fmt = v => v == null ? '' : '$' + (v >= 1 ? v.toFixed(2) : v >= .1 ? v.toFixed(v * 1000 % 10 ? 3 : 2) : v.toFixed(4).replace(/0+$/, '').replace(/\.$/, ''));
const unit = m => ({ chat: 'per 1M tokens, in / out', image: 'per image (about)', video: 'per second', music: 'per song' })[m.kind];
const priceStr = m => !m.available ? 'Coming soon' : m.pout != null ? `${fmt(m.pin)} / ${fmt(m.pout)}` : fmt(m.pin);
const listStr = m => !m.available ? 'Not available yet' : m.lout != null ? `${fmt(m.lin)} / ${fmt(m.lout)}` : fmt(m.lin);
const feeStr = m => m.available ? `+${Math.round(GLIM_FEE * 100)}% Glim fee` : 'Coming soon';
const byName = n => M.find(m => m.name === n), byId = id => M.find(m => m.id === id);
const usd = (v, d = 2) => '$' + Number(v).toLocaleString(undefined, { minimumFractionDigits: d, maximumFractionDigits: Math.max(d, v && Math.abs(v) < 0.01 ? 6 : d) });
const makerCounts = list => Object.entries(list.reduce((a, m) => (a[m.maker] = (a[m.maker] || 0) + 1, a), {})).sort((a, b) => b[1] - a[1]);
const AVAILABLE = M.filter(m => m.available);
const MAKERS = makerCounts(AVAILABLE);
const COUNTS = {
  chat: AVAILABLE.filter(m => m.kind === 'chat').length,
  image: AVAILABLE.filter(m => m.kind === 'image').length,
  video: M.filter(m => m.kind === 'video').length,
  music: M.filter(m => m.kind === 'music').length,
  makers: MAKERS.length,
  total: M.length,
  available: AVAILABLE.length,
};
window.GlimData = { M, MAKERS, COUNTS, KC, KI, fmt, unit, priceStr, listStr, feeStr, byName, byId, usd, GLIM_FEE, PRICE_SOURCE, LIST_CHECKED, IMAGE_TOKENS };
})();
