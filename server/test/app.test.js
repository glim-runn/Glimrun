// Static site caching: pages and scripts revalidate after each deploy; images may be cached.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeApp } from './helpers.js';

test('static files: html/js/css revalidate, images cache for a day, API untouched', async () => {
  const { app } = makeApp();
  for (const p of ['/', '/console.js', '/styles.css', '/terms.html']) {
    const r = await app.request(p);
    assert.equal(r.status, 200, p);
    assert.equal(r.headers.get('cache-control'), 'no-cache', p);
  }
  const img = await app.request('/favicon.png');
  assert.equal(img.headers.get('cache-control'), 'public, max-age=86400');
  const api = await app.request('/api/config');
  assert.notEqual(api.headers.get('cache-control'), 'no-cache');
});

test('clean URLs: /pricing serves pricing.html, unknown pages still 404, blocked paths stay blocked', async () => {
  const { app } = makeApp();
  const r = await app.request('/pricing');
  assert.equal(r.status, 200);
  assert.match(await r.text(), /<title>[^<]*Pric/i);
  assert.equal((await app.request('/no-such-page')).status, 404);
  assert.equal((await app.request('/server/package')).status, 404);
  assert.equal((await app.request('/README')).status, 404);
});
