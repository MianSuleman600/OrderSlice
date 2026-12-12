
importScripts('/pwa-config.js');

const config = self.ORDER_SLICE_PWA;
const isDevelopment = config.development === true;
const STATIC_CACHE = 'static-v' + config.buildId;
const PUBLIC_CACHE = 'public-v2-' + config.buildId;
const MEDIA_CACHE = 'media-v1';
const MEDIA_LIMIT = 300;
const MEDIA_MAX_AGE = 30 * 24 * 60 * 60 * 1000;
const CACHED_AT = 'x-orderslice-cached-at';
const OFFLINE_SHELLS = new Set(['/', '/cart', '/orders', '/profile']);
const cachesToKeep = new Set([STATIC_CACHE, PUBLIC_CACHE, MEDIA_CACHE]);
let mediaBase;
try {
  mediaBase = new URL(config.mediaBase);
} catch {
  // An unconfigured media origin leaves ordinary image fetching in place.
}

// ─── Shared offline queue (IndexedDB) ───────────────────────────────────────
// localStorage does NOT exist in service-worker scope, so the queue lives in
// IndexedDB. This MUST stay in sync with lib/queueStore.ts (same DB name,
// version, store name and record shape) so the app and SW share one queue.
const IDB_NAME = 'orderslice-offline';
const IDB_VERSION = 1;
const IDB_STORE = 'queue';

function openQueueDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function addToQueue(entry) {
  const db = await openQueueDb();
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      const request = store.get(entry.id);
      request.onsuccess = () => {
        if (!request.result) store.add(entry);
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

async function notifyClientsQueued() {
  const clients = await self.clients.matchAll({ includeUncontrolled: true });
  for (const client of clients) {
    client.postMessage({ type: 'offline-queued' });
  }
}
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    if (isDevelopment) {
      await self.skipWaiting();
      return;
    }
    const cache = await openCache(PUBLIC_CACHE);
    if (cache) {
      await Promise.allSettled([...OFFLINE_SHELLS].map(async path => {
        const request = new Request(new URL(path, self.location.origin), { credentials: 'omit' });
        const response = await fetch(request);
        if (cacheable(response) && response.headers.get('content-type')?.startsWith('text/html')) {
          await cache.put(request, response);
        }
      }));
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    if (isDevelopment) {
      // Replace any older localhost worker before unregistering. The retiring
      // worker passes requests through even if an existing tab still uses it.
      await self.registration.unregister();
      await Promise.allSettled([caches.delete(STATIC_CACHE), caches.delete(PUBLIC_CACHE)]);
      return;
    }
    const names = await caches.keys();
    await Promise.all(names.filter(name => !cachesToKeep.has(name) &&
      (name.startsWith('static-v') || name.startsWith('public-v') || /^orderslice-v\d+$/.test(name))
    ).map(name => caches.delete(name)));
    const media = await openCache(MEDIA_CACHE);
    if (media) {
      for (const key of await media.keys()) {
        if (!freshMedia(await media.match(key))) await media.delete(key);
      }
    }
    await self.clients.claim();
  })());
});

function isMedia(request, url) {
  if (request.destination !== 'image' || !mediaBase || url.origin !== mediaBase.origin) return false;
  return url.pathname.startsWith(mediaBase.pathname.replace(/\/+$/, '') + '/');
}

function isPublicPage(path) {
  return OFFLINE_SHELLS.has(path) || /^\/shop\/[^/]+(?:\/item\/[^/]+)?\/?$/.test(path);
}

function isPublicShopApi(path) {
  return /^\/api\/v1\/customer\/shops(?:\/[^/]+(?:\/(?:menu|banners))?)?\/?$/.test(path);
}

function isStatic(request, path) {
  if (path.startsWith('/_next/static/')) return true;
  return ['image', 'font', 'style', 'script'].includes(request.destination) &&
    /\.(?:avif|webp|png|svg|jpe?g|gif|ico|woff2?|css|js)$/.test(path);
}

self.addEventListener('fetch', event => {
  if (isDevelopment) return;
  const { request } = event;
  const url = new URL(request.url);
  if (request.method === 'GET' && !request.headers.has('range') && isMedia(request, url)) {
    event.respondWith(mediaCacheFirst(event));
    return;
  }
  if (url.origin !== self.location.origin) return;

  if (request.method === 'POST' && url.pathname === '/api/v1/customer/orders') {
    event.respondWith(placeOrderWithQueue(request));
  } else if (request.method === 'GET') {
    if (url.pathname.startsWith('/api/')) {
      const hasDeliveryPin = url.searchParams.has('lat') || url.searchParams.has('lng');
      if (isPublicShopApi(url.pathname) && !hasDeliveryPin && !request.headers.has('authorization')) {
        event.respondWith(publicNetworkFirst(event, new Request(request, { credentials: 'omit' })));
      }
    } else if (request.mode === 'navigate') {
      if (isPublicPage(url.pathname)) event.respondWith(publicNetworkFirst(event));
    } else if (!request.headers.has('range') && isStatic(request, url.pathname)) {
      event.respondWith(staticCacheFirst(event));
    }
  }
});

async function openCache(name) {
  try {
    return await caches.open(name);
  } catch {
    return null;
  }
}

function cacheable(response) {
  return !/\b(private|no-store)\b/i.test(response.headers.get('cache-control') || '') && response.status === 200 && response.type !== 'opaque' && !response.redirected;
}

function cacheInBackground(event, cache, response) {
  if (cacheable(response) && cache) {
    event.waitUntil(cache.put(event.request, response.clone()).catch(() => {}));
  }
}

async function publicNetworkFirst(event, request = event.request) {
  const cache = await openCache(PUBLIC_CACHE);
  try {
    const response = await fetch(request);
    if (/\b(private|no-store)\b/i.test(response.headers.get('cache-control') || '')) {
      if (cache) await cache.delete(request).catch(() => {});
      return response;
    }
    const type = response.headers.get('content-type') || '';
    if (request.credentials === 'omit' && (event.request.mode === 'navigate' ? type.startsWith('text/html') : type.includes('application/json'))) {
      cacheInBackground(event, cache, response);
    }
    return response;
  } catch {
    return await cache?.match(event.request) || new Response('Offline', { status: 503 });
  }
}

async function staticCacheFirst(event) {
  const cache = await openCache(STATIC_CACHE);
  const cached = await cache?.match(event.request);
  if (cached) return cached;
  const response = await fetch(event.request);
  if (!response.headers.get('content-type')?.startsWith('text/html')) {
    cacheInBackground(event, cache, response);
  }
  return response;
}

function freshMedia(response) {
  const savedAt = Number(response?.headers.get(CACHED_AT));
  return !!response && cacheable(response) && savedAt > 0 && Date.now() - savedAt < MEDIA_MAX_AGE;
}

let mediaWrites = Promise.resolve();

async function cacheMedia(request, response) {
  try {
    const cache = await caches.open(MEDIA_CACHE);
    if (freshMedia(await cache.match(request))) {
      void response.body?.cancel().catch(() => {});
      return;
    }
    const headers = new Headers(response.headers);
    headers.set(CACHED_AT, String(Date.now()));
    headers.delete('content-encoding');
    headers.delete('content-length');
    await cache.delete(request);
    await cache.put(request, new Response(response.body, { headers }));
    const keys = await cache.keys();
    await Promise.all(keys.slice(0, Math.max(0, keys.length - MEDIA_LIMIT)).map(key => cache.delete(key)));
  } catch (error) {
    if (error?.name === 'QuotaExceededError') await caches.delete(MEDIA_CACHE);
    else console.warn('Media cache write failed', error?.name);
  }
}

async function mediaCacheFirst(event) {
  const { request } = event;
  const cache = await openCache(MEDIA_CACHE);
  const cached = await cache?.match(request);
  if (freshMedia(cached)) return cached;
  if (cached) await cache.delete(request);
  const response = await fetch(request);
  if (cacheable(response) && response.headers.get('content-type')?.startsWith('image/')) {
    const copy = response.clone();
    mediaWrites = mediaWrites.catch(() => {}).then(() => cacheMedia(request, copy));
    event.waitUntil(mediaWrites);
  }
  return response;
}

function jsonResponse(payload, status) {
  return new Response(JSON.stringify(payload), { status, headers: { 'Content-Type': 'application/json' } });
}

async function placeOrderWithQueue(request) {
  try {
    return await fetch(request.clone());
  } catch {
    try {
      const body = await request.json();
      const { idempotencyKey, checkoutUserId } = body;
      if (!idempotencyKey || !checkoutUserId) {
        return jsonResponse({ success: false, error: { message: 'Reconnect and check Orders before trying again' } }, 503);
      }
      await addToQueue({
        id: idempotencyKey,
        action: { type: 'placeOrder', payload: { ...body, idempotencyKey }, idempotencyKey },
        createdAt: new Date().toISOString(),
        retries: 0,
      });
      await notifyClientsQueued();
      return jsonResponse({ success: true, data: { queued: true } }, 202);
    } catch {
      return jsonResponse({ success: false, error: { message: 'Failed to queue offline order' } }, 503);
    }
  }
}
