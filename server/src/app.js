// HTTP surface: session API (/api/*), OpenAI-compatible API (/v1/*) and the static site (/).
import crypto from 'node:crypto';
import path from 'node:path';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import { stream } from 'hono/streaming';
import { serveStatic } from '@hono/node-server/serve-static';
import { z } from 'zod';
import { createBilling, BillingError } from './billing.js';
import { createAuth, SESSION_TTL } from './auth.js';
import { createChat, ApiError } from './chat.js';
import { createLimiter } from './ratelimit.js';
import { fromMicros } from './db.js';
import { providerFor } from './catalog.js';

const COOKIE = 'glim_session';
const usd = m => fromMicros(m);

export function createApp({ cfg, db, catalog, providers = {}, holders = null, chainClient = null, log = () => {} }) {
  const H = () => (typeof holders === 'function' ? holders() : holders);
  const billing = createBilling(db);
  const auth = createAuth(db, cfg);
  const chat = createChat({ catalog, billing, providers, cfg });
  const app = new Hono();
  const limits = { auth: createLimiter({ limit: 30, windowMs: 60e3 }), ip: createLimiter({ limit: 600, windowMs: 60e3 }), call: createLimiter({ limit: 120, windowMs: 60e3 }) };
  const mediaOut = new Map(); // id -> { bytes, mime, expires }; outputs live in memory only, never on disk
  setInterval(() => { const n = Date.now(); for (const [k, v] of mediaOut) if (v.expires < n) mediaOut.delete(k); }, 60e3).unref();

  const clientIp = c => (cfg.trustProxy && c.req.header('x-forwarded-for')?.split(',')[0].trim()) || c.env?.incoming?.socket?.remoteAddress || 'unknown';
  const fail = (status, code, message, type = status >= 500 ? 'server_error' : 'invalid_request_error') => new ApiError(status, code, message, type);
  const limited = (c, key, limiter) => { const wait = limiter(key); if (wait) { c.header('retry-after', String(wait)); throw fail(429, 'rate_limited', `Too many requests. Try again in ${wait} seconds.`); } };

  // ---------- errors: OpenAI shape, logged without content ----------
  const logErr = db.prepare('INSERT INTO error_log(t, route, status, code) VALUES(?, ?, ?, ?)');
  app.onError((e, c) => {
    const status = e instanceof ApiError || e instanceof BillingError || e.status ? (e.status || 500) : (e instanceof z.ZodError ? 400 : 500);
    const code = e.code || (e instanceof z.ZodError ? 'invalid_request' : 'internal_error');
    const message = e instanceof z.ZodError ? `Invalid request: ${e.issues.map(i => `${i.path.join('.') || 'body'} ${i.message}`).join('; ')}` : status >= 500 && !e.code ? 'Something went wrong on our side. Try again.' : e.message;
    if (status >= 500 && !e.code) log(`error ${c.req.method} ${c.req.routePath}: ${e.stack || e}`);
    try { logErr.run(Date.now(), `${c.req.method} ${c.req.routePath}`, status, code); } catch {}
    return c.json({ error: { message, type: e.type || (status >= 500 ? 'server_error' : 'invalid_request_error'), code } }, status === 499 ? 400 : status);
  });

  // ---------- security headers + coarse per-IP limit ----------
  app.use('*', async (c, next) => {
    if (c.req.path.startsWith('/api/') || c.req.path.startsWith('/v1/')) limited(c, 'ip:' + clientIp(c), limits.ip);
    await next();
    c.header('x-content-type-options', 'nosniff');
    c.header('referrer-policy', 'no-referrer');
  });
  app.use('/api/*', cors({ origin: o => (cfg.publicOrigin && o === cfg.publicOrigin ? o : null), credentials: true, allowHeaders: ['Content-Type'], allowMethods: ['GET', 'POST', 'DELETE', 'OPTIONS'] }));
  app.use('/v1/*', cors({ origin: '*', allowHeaders: ['Content-Type', 'Authorization'], allowMethods: ['GET', 'POST', 'OPTIONS'] }));

  // ---------- auth helpers ----------
  const getUser = db.prepare('SELECT * FROM users WHERE id = ?');
  const session = c => { const s = auth.unsign(getCookie(c, COOKIE)); const u = s && getUser.get(s.uid); return u ? { user: u, address: s.address } : null; };
  const requireSession = c => { const s = session(c); if (!s) throw fail(401, 'not_signed_in', 'Sign in with your wallet first.'); return s; };
  const requireKey = c => {
    const h = c.req.header('authorization') || '', secret = h.startsWith('Bearer ') ? h.slice(7).trim() : '';
    const k = auth.verifyKey(secret);
    if (!k) throw fail(401, 'invalid_api_key', 'Send a valid Glim key as "Authorization: Bearer glim_...". Create one in Glim Console.');
    limited(c, 'key:' + k.id, limits.call);
    db.prepare('UPDATE api_keys SET last_used = ? WHERE id = ?').run(Date.now(), k.id);
    return { user: getUser.get(k.user_id), key: k };
  };
  const body = async c => { try { return await c.req.json(); } catch { throw fail(400, 'invalid_json', 'The request body must be JSON.'); } };

  // ---------- config / auth ----------
  const available = () => catalog.models.filter(m => !!providerFor(m, providers));
  app.get('/api/config', c => c.json({
    mode: 'live', chainId: cfg.chain.chainId, usdc: cfg.chain.usdc, glimToken: cfg.chain.glimToken,
    depositChain: cfg.deposit ? { id: cfg.deposit.chainId, name: cfg.deposit.chainName, usdc: cfg.deposit.usdc, explorer: cfg.deposit.explorer } : null,
    deposits: cfg.features.deposits, holderCredit: cfg.features.holderCredit,
    providers: { anthropic: !!providers.anthropic, upstream: !!providers.upstream, media: !!providers.media },
    models: available().map(m => m.id),
    fee: catalog.fee,
  }));

  const Addr = z.object({ address: z.string().min(1).max(64) });
  app.post('/api/auth/nonce', async c => {
    limited(c, 'auth:' + clientIp(c), limits.auth);
    const { address } = Addr.parse(await body(c));
    return c.json(auth.nonce(address));
  });
  app.post('/api/auth/verify', async c => {
    limited(c, 'auth:' + clientIp(c), limits.auth);
    const { address, signature } = Addr.extend({ signature: z.string().min(10).max(1000) }).parse(await body(c));
    const r = await auth.verify(address, signature, billing);
    setCookie(c, COOKIE, r.token, { httpOnly: true, sameSite: 'Lax', secure: cfg.secureCookies, path: '/', maxAge: Math.floor(SESSION_TTL / 1000) });
    return c.json({ address: r.address, depositAddress: r.user.deposit_address || null });
  });
  app.post('/api/auth/logout', c => { deleteCookie(c, COOKIE, { path: '/' }); return c.json({ ok: true }); });

  let priceCache = { t: 0, v: 0 };
  const glimPrice = async () => { if (!H()) return 0; if (Date.now() - priceCache.t < 60e3) return priceCache.v; try { priceCache = { t: Date.now(), v: await H().price() }; } catch { priceCache.t = Date.now(); } return priceCache.v; };
  app.get('/api/me', async c => {
    const { user, address } = requireSession(c);
    const f = billing.funds(user.id), tokens = H() ? H().tokensOf(address) : 0, price = tokens ? await glimPrice() : 0;
    const last = db.prepare('SELECT MAX(t) t FROM sweeps').get().t;
    return c.json({ address, depositAddress: user.deposit_address || null, balance: f.balance, credit: f.credit, spendable: f.spendable, holdings: Math.round(tokens * price * 100) / 100, glimTokens: tokens, lastSweep: last || null });
  });

  // ---------- keys ----------
  const keyRow = k => ({ id: k.id, name: k.name, prefix: k.prefix, last4: k.last4, created: k.created, lastUsed: k.last_used, revoked: !!k.revoked, spend: usd(k.spend) });
  app.get('/api/keys', c => { const { user } = requireSession(c); return c.json(db.prepare('SELECT * FROM api_keys WHERE user_id = ? ORDER BY created DESC').all(user.id).map(keyRow)); });
  app.post('/api/keys', async c => { const { user } = requireSession(c); const { name } = z.object({ name: z.string().max(80).optional() }).parse(await body(c)); return c.json(auth.createKey(user.id, name)); });
  app.delete('/api/keys/:id', c => { const { user } = requireSession(c); if (!auth.revokeKey(user.id, c.req.param('id'))) throw fail(404, 'key_not_found', 'No key with that id.'); return c.json({ ok: true }); });

  // ---------- usage / ledger / holds ----------
  app.get('/api/usage', c => {
    const { user } = requireSession(c), q = c.req.query();
    let sql = 'SELECT * FROM usage WHERE user_id = ? AND t >= ?'; const args = [user.id, Number(q.since) || 0];
    for (const [k, col] of [['kind', 'kind'], ['model', 'model'], ['via', 'via']]) if (q[k]) { sql += ` AND ${col} = ?`; args.push(q[k]); }
    return c.json(db.prepare(sql + ' ORDER BY t DESC LIMIT 5000').all(...args).map(r => ({ t: r.t, model: r.model, kind: r.kind, in: r.tin, out: r.tout, units: r.units, cost: usd(r.cost), list: r.list == null ? null : usd(r.list), via: r.via, keyId: r.key_id, source: r.source })));
  });
  app.get('/api/ledger', c => {
    const { user } = requireSession(c), q = c.req.query();
    let sql = 'SELECT * FROM ledger WHERE user_id = ? AND t >= ?'; const args = [user.id, Number(q.since) || 0];
    if (q.type) { sql += ' AND type = ?'; args.push(q.type); }
    return c.json(db.prepare(sql + ' ORDER BY t DESC, rowid DESC LIMIT 5000').all(...args).map(r => ({ id: r.id, t: r.t, type: r.type, amount: usd(r.amount), list: r.list == null ? null : usd(r.list), note: r.note, hold: r.hold })));
  });
  app.get('/api/holds', c => { const { user } = requireSession(c); return c.json(db.prepare('SELECT * FROM holds WHERE user_id = ? ORDER BY t DESC').all(user.id).map(h => ({ id: h.id, t: h.t, amount: usd(h.amount), model: h.model, via: h.via }))); });

  // ---------- chat (SSE) ----------
  const Msg = z.object({ role: z.enum(['system', 'user', 'assistant']), content: z.union([z.string(), z.array(z.any())]) });
  const ChatBody = z.object({
    model: z.string().min(1), messages: z.array(Msg).min(1).max(500), system: z.string().max(100000).optional(), stream: z.boolean().optional(),
    connectors: z.array(z.object({ name: z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/), url: z.string().url().startsWith('https://'), token: z.string().max(4000).optional(), enabled: z.boolean().optional() })).max(10).optional(),
  }).passthrough();

  const sse = (c, ctx, { glimEvent }) => {
    c.header('content-type', 'text/event-stream; charset=utf-8');
    c.header('cache-control', 'no-cache, no-transform');
    c.header('x-accel-buffering', 'no');
    return stream(c, async s => {
      const ac = new AbortController();
      s.onAbort(() => ac.abort());
      const write = (data, event) => s.write(`${event ? `event: ${event}\n` : ''}data: ${JSON.stringify(data)}\n\n`);
      try {
        let last;
        await chat.execute(ctx, { signal: ac.signal, onChunk: ch => { last = ch; if (glimEvent && ch.glim) { const { glim, ...rest } = ch; write(rest); write(glim, 'glim'); } else write(ch); } });
      } catch (e) {
        if (!ac.signal.aborted) await write({ error: { message: e.message, type: e.type || 'server_error', code: e.code || 'upstream_error' } }, 'error');
      }
      await s.write('data: [DONE]\n\n');
    });
  };

  app.post('/api/chat', async c => {
    const { user } = requireSession(c);
    limited(c, 'user:' + user.id, limits.call);
    const b = ChatBody.parse(await body(c));
    const ctx = chat.prepare({ userId: user.id, model: b.model, messages: b.messages, system: b.system, connectors: b.connectors, via: 'chat' });
    return sse(c, ctx, { glimEvent: true });
  });

  app.post('/v1/chat/completions', async c => {
    const { user, key } = requireKey(c);
    const b = ChatBody.omit({ connectors: true }).parse(await body(c));
    const ctx = chat.prepare({ userId: user.id, model: b.model, messages: b.messages, via: 'api', keyId: key.id });
    if (b.stream) return sse(c, ctx, { glimEvent: false });
    let text = '', fin;
    const ac = new AbortController(); c.req.raw.signal?.addEventListener?.('abort', () => ac.abort());
    const r = await chat.execute(ctx, { signal: ac.signal, onChunk: ch => { text += ch.choices[0].delta.content || ''; fin = ch; } });
    return c.json({
      id: r.id, object: 'chat.completion', created: r.created, model: r.model.id,
      choices: [{ index: 0, message: { role: 'assistant', content: text }, finish_reason: r.finish }],
      usage: fin.usage, glim: { cost: r.glim.cost, list: r.glim.list, held: r.glim.held },
    });
  });

  app.get('/v1/models', c => { requireKey(c); return c.json({ object: 'list', data: available().map(m => ({ id: m.id, object: 'model', owned_by: m.maker, glim: { name: m.name, kind: m.kind, price: { in: m.pin, out: m.pout ?? null }, list: { in: m.lin ?? null, out: m.lout ?? null }, fee: catalog.fee, unit: m.kind === 'chat' ? 'per 1M tokens' : m.kind === 'image' ? 'per image (estimate; billed by provider usage)' : m.kind === 'video' ? 'per second' : 'per song', context: m.ctx, tier: 'anonymized' } })) }); });
  app.get('/v1/balance', c => { const { user } = requireKey(c); return c.json(billing.funds(user.id)); });

  // ---------- media ----------
  const MediaBody = z.object({ kind: z.enum(['image', 'video', 'music']), model: z.string().min(1), prompt: z.string().min(1).max(4000), options: z.record(z.string(), z.any()).optional() });
  const jobRow = j => ({ id: j.id, status: j.status, progress: j.progress, ...(j.status === 'done' ? { url: `/api/media/${j.id}/file`, mime: j.mime, cost: usd(j.cost) } : {}), ...(j.error ? { error: j.error } : {}) });
  function startMedia({ userId, keyId = null, via, kind, model, prompt, options = {} }) {
    const m = catalog.find(model);
    if (!m) throw fail(404, 'model_not_found', `There is no model called "${model}".`);
    if (m.kind !== kind) throw fail(400, 'wrong_model_kind', `${m.name} is a ${m.kind} model, not ${kind}.`);
    if (m.route === 'soon' || m.available === false) throw fail(503, 'coming_soon', `${m.name} is coming soon. ${kind === 'image' ? 'Images' : kind === 'video' ? 'Video' : 'Music'} on Glim is not available yet.`);
    const p = providerFor(m, providers);
    if (!p) throw fail(503, 'provider_not_configured', `${m.name} is not available on this server yet.`);
    const viaUpstream = kind === 'image' && p.name === 'upstream';
    const units = kind === 'video' ? Math.min(60, Math.max(1, Number(options.seconds) || 8)) : kind === 'image' ? Math.min(4, Math.max(1, Number(options.n) || 1)) : 1;
    const est = viaUpstream ? catalog.imageHold(m, undefined, units) : catalog.estimate(m, units);
    const hold = billing.hold(userId, est.cost, { model: m.name, via });
    const id = 'media_' + crypto.randomBytes(10).toString('hex');
    db.prepare('INSERT INTO media_jobs(id, user_id, kind, model, status, hold, created, key_id, via) VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?)').run(id, userId, kind, m.name, 'running', hold.id, Date.now(), keyId, via);
    const upd = db.prepare('UPDATE media_jobs SET status = ?, progress = ?, cost = ?, mime = ?, error = ? WHERE id = ?');
    (async () => {
      try {
        let out, cost = est.cost, list = est.list, source = 'media';
        if (viaUpstream) {
          const r = await p.image({ model: m, prompt, n: units });
          out = r.outs[0]; source = 'upstream';
          list = r.usage.cost != null ? r.usage.cost : catalog.imageListFromUsage(m, r.usage);
          cost = catalog.withFee(list);
        } else if (kind === 'image') {
          out = (await p.image({ model: m, prompt, n: units, size: options.size }))[0];
        } else {
          out = await p.job({ kind, model: m, prompt, options: { seconds: units, aspect_ratio: options.aspect_ratio || options.aspect }, onProgress: v => db.prepare('UPDATE media_jobs SET progress = ? WHERE id = ?').run(Math.min(.99, v > 1 ? v / 100 : v), id) });
        }
        mediaOut.set(id, { bytes: out.bytes, mime: out.mime, expires: Date.now() + 3600e3 });
        const s = billing.settle(hold.id, cost, list, { model: m.name, kind, units, via, keyId, source });
        upd.run('done', 1, Math.round(s.charged * 1e6), out.mime, null, id);
      } catch (e) {
        billing.release(hold.id);
        upd.run('failed', 0, 0, null, (e.message || 'The media provider failed.').slice(0, 200), id);
      }
    })();
    return { id, status: 'running', held: hold.amount };
  }
  const ownJob = (uid, id) => { const j = db.prepare('SELECT * FROM media_jobs WHERE id = ? AND user_id = ?').get(id, uid); if (!j) throw fail(404, 'job_not_found', 'No media job with that id.'); return j; };
  const sendFile = (c, j) => { const f = mediaOut.get(j.id); if (!f) throw fail(410, 'file_expired', 'This file is no longer kept. Files are held in memory for one hour.'); return new Response(f.bytes, { headers: { 'content-type': f.mime || 'application/octet-stream', 'cache-control': 'private, no-store' } }); };

  app.post('/api/media', async c => { const { user } = requireSession(c); limited(c, 'user:' + user.id, limits.call); const b = MediaBody.parse(await body(c)); return c.json(startMedia({ userId: user.id, via: 'studio', ...b })); });
  app.get('/api/media/:id', c => { const { user } = requireSession(c); return c.json(jobRow(ownJob(user.id, c.req.param('id')))); });
  app.get('/api/media/:id/file', c => { const { user } = requireSession(c); return sendFile(c, ownJob(user.id, c.req.param('id'))); });

  app.post('/v1/images/generations', async c => {
    const { user, key } = requireKey(c);
    const b = z.object({ model: z.string(), prompt: z.string().min(1).max(4000), n: z.number().int().min(1).max(4).optional(), size: z.string().optional() }).parse(await body(c));
    const m = catalog.find(b.model); if (!m) throw fail(404, 'model_not_found', `There is no model called "${b.model}".`);
    if (m.kind !== 'image') throw fail(400, 'wrong_model_kind', `${m.name} is not an image model.`);
    if (m.route === 'soon' || m.available === false) throw fail(503, 'coming_soon', `${m.name} is coming soon.`);
    const p = providerFor(m, providers);
    if (!p) throw fail(503, 'provider_not_configured', 'Images are not available on this server yet.');
    const n = b.n || 1, viaUpstream = p.name === 'upstream';
    const est = viaUpstream ? catalog.imageHold(m, undefined, n) : catalog.estimate(m, n);
    const hold = billing.hold(user.id, est.cost, { model: m.name, via: 'api' });
    let outs, cost, list;
    try {
      if (viaUpstream) {
        const r = await p.image({ model: m, prompt: b.prompt, n });
        outs = r.outs; list = r.usage.cost != null ? r.usage.cost : catalog.imageListFromUsage(m, r.usage); cost = catalog.withFee(list);
      } else {
        outs = await p.image({ model: m, prompt: b.prompt, n, size: b.size });
        cost = est.cost / n * outs.length; list = est.list / n * outs.length;
      }
    } catch (e) { billing.release(hold.id); throw fail(502, 'upstream_error', e.message); }
    const s = billing.settle(hold.id, cost, list, { model: m.name, kind: 'image', units: outs.length, via: 'api', keyId: key.id, source: viaUpstream ? 'upstream' : 'media' });
    return c.json({ created: Math.floor(Date.now() / 1000), data: outs.map(o => ({ b64_json: o.bytes.toString('base64') })), glim: { cost: s.charged, list: Math.round(list * 1e6) / 1e6, held: hold.amount } });
  });
  for (const kind of ['video', 'music']) {
    const p = kind === 'video' ? 'videos' : 'music';
    app.post(`/v1/${p}`, async c => {
      const { user, key } = requireKey(c);
      const b = z.object({ model: z.string(), prompt: z.string().min(1).max(4000) }).passthrough().parse(await body(c));
      const { model, prompt, ...options } = b;
      return c.json(startMedia({ userId: user.id, keyId: key.id, via: 'api', kind, model, prompt, options }));
    });
    app.get(`/v1/${p}/:id`, c => { const { user } = requireKey(c); const j = ownJob(user.id, c.req.param('id')); return c.json({ ...jobRow(j), ...(j.status === 'done' ? { url: `/v1/${p}/${j.id}/content` } : {}) }); });
    app.get(`/v1/${p}/:id/content`, c => { const { user } = requireKey(c); return sendFile(c, ownJob(user.id, c.req.param('id'))); });
  }

  // ---------- status / stats ----------
  let statusCache = null;
  app.get('/api/status', async c => {
    if (statusCache && Date.now() - statusCache.at < 60e3) return c.json(statusCache.body);
    const check = async (name, fn) => { const t0 = Date.now(); try { await fn(); const ms = Date.now() - t0; return { name, status: ms > 2000 ? 'degraded' : 'ok', latencyMs: ms }; } catch { return { name, status: 'down', latencyMs: Date.now() - t0 }; } };
    const jobs = [check('Gateway', async () => {}), check('Database', async () => db.prepare('SELECT 1').get())];
    if (providers.anthropic) jobs.push(check('Anthropic models', () => providers.anthropic.ping()));
    if (providers.upstream) jobs.push(check('Upstream models', () => providers.upstream.ping()));
    if (providers.media) jobs.push(check('Media provider', () => providers.media.ping()));
    if (chainClient) jobs.push(check('Elysium RPC', () => chainClient.getBlockNumber()));
    const body = { components: await Promise.all(jobs), checkedAt: Date.now() };
    statusCache = { at: Date.now(), body };
    return c.json(body);
  });
  app.get('/api/stats', c => {
    const now = Date.now();
    const requests24h = db.prepare('SELECT COUNT(*) n FROM usage WHERE t >= ?').get(now - 86400e3).n;
    const sweepsPaid = db.prepare('SELECT COUNT(*) n FROM sweeps WHERE paid > 0').get().n;
    const lastSnap = db.prepare('SELECT MAX(t) t FROM holder_snapshots').get().t;
    const holdersN = lastSnap ? db.prepare('SELECT COUNT(*) n FROM holder_snapshots WHERE t = ?').get(lastSnap).n : 0;
    return c.json({ requests24h, sweepsPaid, holders: holdersN, feePercent: catalog.feePercent(), avgBelowList: catalog.avgBelowList() });
  });

  // ---------- unknown API routes ----------
  app.all('/api/*', () => { throw fail(404, 'not_found', 'No such API route.'); });
  app.all('/v1/*', () => { throw fail(404, 'not_found', 'No such API route.'); });

  // ---------- static site (one process can host everything) ----------
  // Never serve the server, contracts, dotfiles, docs or dependencies from the site root.
  const BLOCK = /(^|\/)(server|contracts|node_modules)(\/|$)|(^|\/)\.|\.(md|db|sqlite|env|lock|toml|ya?ml)$/i;
  const rel = path.relative(process.cwd(), cfg.staticDir) || '.';
  app.use('/*', async (c, next) => { if (BLOCK.test(decodeURIComponent(c.req.path).replace(/^\/+/, ''))) return c.text('Not found', 404); await next(); });
  // Pages, scripts and styles change with every deploy: browsers must revalidate (Last-Modified makes that cheap),
  // otherwise an in-wallet browser keeps running an old console.js. Images and fonts may be cached for a day.
  app.use('/*', async (c, next) => {
    await next();
    if (c.req.path.startsWith('/api/') || c.res.headers.get('cache-control')) return;
    const p = c.req.path;
    if (p === '/' || /\.(html|js|css|json|webmanifest)$/i.test(p)) c.res.headers.set('Cache-Control', 'no-cache');
    else if (/\.(png|jpe?g|gif|svg|webp|ico|woff2?|mp4|webm)$/i.test(p)) c.res.headers.set('Cache-Control', 'public, max-age=86400');
  });
  app.use('/*', serveStatic({ root: rel }));
  // Clean URLs: /pricing serves pricing.html (only for paths without an extension).
  app.use('/*', serveStatic({ root: rel, rewriteRequestPath: p => (p === '/' || /\.[a-z0-9]+$/i.test(p) ? p : p.replace(/\/$/, '') + '.html') }));
  app.get('/', serveStatic({ root: rel, path: 'index.html' }));

  return { app, billing, auth, chat };
}
