import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const worker = await readFile(new URL('../public/service-worker.js', import.meta.url), 'utf8');

test('public menu requests omit credentials and evict a previous entry on no-store', async () => {
  const origin = 'https://shop.example';
  const request = new Request(origin + '/api/v1/customer/shops/pizza/menu', { credentials: 'include' });
  const events = {};
  const cache = new Map();
  let policy = 'public';
  vm.runInNewContext(worker, {
    URL, Request, Response, importScripts() {},
    self: { ORDER_SLICE_PWA: {}, location: { origin }, addEventListener(type, fn) { events[type] = fn; } },
    caches: { open: async () => ({
      put: async (key, value) => cache.set(key.url, value), delete: async key => cache.delete(key.url)
    }) },
    fetch: async req => {
      assert.equal(req.credentials, 'omit');
      return Response.json({}, { headers: { 'cache-control': policy } });
    },
  });
  async function load() {
    let response;
    const pending = [];
    events.fetch({ request, respondWith(p) { response = p; }, waitUntil(p) { pending.push(p); } });
    assert.equal((await response).status, 200);
    await Promise.all(pending);
  }
  await load();
  assert.ok(cache.has(request.url));
  policy = 'private, no-store';
  await load();
  assert.equal(cache.size, 0);
});
