/* Glim shared data: the model catalog and price helpers. Exposed as window.GlimData. */
(() => {
const M = [
  ['Claude Opus 5.5', 'chat', 1.80, 9.00, 4, 20, 'Anthropic'], ['Claude Sonnet 5.5', 'chat', .90, 4.50, 2, 10, 'Anthropic'], ['Claude Fable 5', 'chat', 4.50, 22.50, 10, 50, 'Anthropic'],
  ['Claude Fable 5.1', 'chat', 4.50, 22.50, 10, 50, 'Anthropic'], ['Claude Opus 4.8', 'chat', 2.25, 11.25, 5, 25, 'Anthropic'], ['Gemini 3.8 Flash', 'chat', .375, 1.875, .75, 3.75, 'Google'],
  ['GPT 6.1 Sol', 'chat', 1, 5, 2, 10, 'OpenAI'], ['Grok 4.7', 'chat', 1, 3, 2, 6, 'xAI'], ['Kimi K3', 'chat', 2.824, 14.118, 3, 15, 'Moonshot'],
  ['GPT 6.2 Astra', 'chat', 4, 20, 8, 40, 'OpenAI'], ['Gemini 4 Hydrogen', 'chat', .75, 3.75, 1.5, 7.5, 'Google'], ['GPT 6.1 Terra', 'chat', .5, 2.5, 1, 5, 'OpenAI'],
  ['GLM 5.3', 'chat', .988, 3.106, 1.4, 4.4, 'Zhipu'], ['GLM 5.3 FlashX', 'chat', .261, .882, .37, 1.25, 'Zhipu'], ['Kimi K3.1 Pro Highspeed', 'chat', 2.824, 14.118, 4, 20, 'Moonshot'],
  ['Claude Haiku 4.5', 'chat', .5, 2.5, 1, 5, 'Anthropic'], ['Claude Haiku 5.5', 'chat', .045, .225, .1, .5, 'Anthropic'], ['Claude Fable 5.2', 'chat', 3.6, 18, 8, 40, 'Anthropic'],
  ['Claude Opus 5', 'chat', 2.25, 11.25, 5, 25, 'Anthropic'], ['Claude Sonnet 5', 'chat', .9, 4.5, 2, 10, 'Anthropic'], ['Gemini 4 Argon', 'chat', 1, 5, 2, 10, 'Google'],
  ['GPT 6 Astra', 'chat', 5, 25, 10, 50, 'OpenAI'], ['DeepSeek V4.1 Flash', 'chat', .141, .559, .15, .6, 'DeepSeek'], ['GPT 6.2 Sol', 'chat', 1, 5, 2, 10, 'OpenAI'],
  ['Kimi K3.1 Pro', 'chat', 1.412, 7.059, 2, 10, 'Moonshot'], ['Gemini 4 Neon', 'chat', 1.5, 7.5, 3, 15, 'Google'], ['Qwen 3.8 Max', 'chat', 1.412, 4.235, 2, 6, 'Alibaba'],
  ['GLM 5.3 Flash', 'chat', .106, .353, .15, .5, 'Zhipu'], ['GLM 5.2', 'chat', .988, 3.106, 1.4, 4.4, 'Zhipu'],
  ['Veo 3.1 Quality', 'video', .2, null, .4, null, 'Google'], ['Veo 3.1 Fast', 'video', .06, null, .12, null, 'Google'], ['Veo 3.1 Lite', 'video', .04, null, .08, null, 'Google'],
  ['Nano Banana 2', 'image', .0471, null, .067, null, 'Google'], ['Nano Banana Pro', 'image', .106, null, .134, null, 'Google'], ['Kling 3.0', 'video', .159, null, .168, null, 'Kuaishou'],
  ['Seedance 2.0', 'video', .256, null, null, null, 'ByteDance'], ['Suno', 'music', .075, null, null, null, 'Suno'], ['Grok Imagine Image 2.0', 'image', .0235, null, .04, null, 'xAI'],
  ['Seedream 5.0 Pro', 'image', .0412, null, .045, null, 'ByteDance'], ['Kling 3.0 Omni', 'video', .133, null, .14, null, 'Kuaishou'], ['Kling 3.0 Turbo', 'video', .106, null, .112, null, 'Kuaishou'],
  ['Seedance 2.0 Mini', 'video', .0482, null, .076, null, 'ByteDance'], ['MiniMax H3', 'video', .0765, null, .13, null, 'MiniMax'], ['MiniMax H3 768p', 'video', .0471, null, .08, null, 'MiniMax'],
  ['Grok Imagine Video', 'video', .035, null, .05, null, 'xAI'], ['Grok Imagine Video 1.5', 'video', .05, null, .07, null, 'xAI'], ['Suno V6 Mini', 'music', .09, null, null, null, 'Suno'],
  ['Suno V6 Wild', 'music', .12, null, null, null, 'Suno'], ['Nano Banana 2.1', 'image', .0503, null, .07, null, 'Google'], ['Hailuo Pro', 'video', .0812, null, .12, null, 'MiniMax'],
  ['GPT Image 2.6 Flare', 'image', .02, null, .04, null, 'OpenAI'], ['Seedream 5.5', 'image', .0086, null, .012, null, 'ByteDance'], ['FLUX 3 Klein', 'image', .014, null, .02, null, 'Black Forest Labs'],
  ['Seedance 2.5', 'video', .19, null, .27, null, 'ByteDance'], ['Wan 3.0', 'video', .07, null, .1, null, 'Alibaba'], ['PixVerse V6', 'video', .06, null, .09, null, 'PixVerse'],
  ['Gemini Omni Video', 'video', .15, null, .3, null, 'Google'], ['MiniMax H3 Image', 'image', .01, null, .015, null, 'MiniMax'], ['Gemini Omni Flash 1.2', 'video', .045, null, .09, null, 'Google'],
  ['HappyHorse 1.1', 'video', .08, null, .12, null, 'Alibaba'],
].map(([name, kind, pin, pout, lin, lout, maker]) => ({ name, kind, pin, pout, lin, lout, maker, id: name.toLowerCase().replace(/ /g, '-'), off: lin ? Math.round((1 - pin / lin) * 100) : 0 }));
const fmt = v => v == null ? '' : '$' + (v >= 1 ? v.toFixed(2) : v >= .1 ? v.toFixed(v * 1000 % 10 ? 3 : 2) : v.toFixed(v < .01 ? 4 : 4).replace(/0+$/, '').replace(/\.$/, ''));
const unit = m => ({ chat: 'per 1M tokens, in / out', image: 'per image', video: 'per second', music: 'per song' })[m.kind];
const priceStr = m => m.pout != null ? `${fmt(m.pin)} / ${fmt(m.pout)}` : fmt(m.pin);
const listStr = m => m.lin == null ? 'No list price shown' : m.lout != null ? `${fmt(m.lin)} / ${fmt(m.lout)}` : fmt(m.lin);

const SEALED = new Set(['GLM 5.3', 'Kimi K3', 'DeepSeek V4.1 Flash', 'Qwen 3.8 Max']);
M.forEach(m => {
  m.sealed = SEALED.has(m.name);
  m.ctx = m.kind !== 'chat' ? null : m.maker === 'Anthropic' ? (m.name.includes('Haiku 4.5') ? 200000 : 1000000) : m.maker === 'Google' ? 1000000 : m.maker === 'OpenAI' ? 400000 : 256000;
  // Anthropic API model id, e.g. "Claude Opus 5.5" -> "claude-opus-5-5"
  m.anthropicId = m.maker === 'Anthropic' ? m.name.toLowerCase().replace(/[ .]/g, '-') : null;
});
const MAKERS = [['Anthropic', 10], ['Google', 12], ['OpenAI', 6], ['xAI', 4], ['DeepSeek', 1], ['Moonshot', 3], ['Alibaba', 3], ['Zhipu', 4], ['Kuaishou', 3], ['ByteDance', 5], ['Suno', 3], ['MiniMax', 4], ['Black Forest Labs', 1], ['PixVerse', 1]];
const KC = { chat: 'var(--violet)', image: 'var(--pink)', video: 'var(--teal)', music: 'var(--orange)' };
const KI = { chat: 'i-chat', image: 'i-image', video: 'i-video', music: 'i-music' };
const byName = n => M.find(m => m.name === n), byId = id => M.find(m => m.id === id);
const usd = (v, d = 2) => '$' + Number(v).toLocaleString(undefined, { minimumFractionDigits: d, maximumFractionDigits: Math.max(d, v && Math.abs(v) < 0.01 ? 6 : d) });
window.GlimData = { M, MAKERS, KC, KI, fmt, unit, priceStr, listStr, byName, byId, usd, LIST_CHECKED: '26 November 2026' };
})();
