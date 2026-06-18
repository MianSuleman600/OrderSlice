const CACHE_NAME = 'orderslice-v2';
const STATIC_ASSETS = [
  '/',
  '/cart',
  '/orders',
  '/profile',
];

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
  await new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).add(entry);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
  db.close();
}

async function notifyClientsQueued() {
  const clients = await self.clients.matchAll({ includeUncontrolled: true });
  for (const client of clients) {
    client.postMessage({ type: 'offline-queued' });
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS);
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Only intercept same-origin requests — let cross-origin API calls (direct
  // backend URL in dev) pass through without SW involvement.
  if (url.origin !== self.location.origin) return;

  if (url.pathname.startsWith('/api/')) {
    event.respondWith(networkFirstWithQueue(request));
  } else if (request.mode === 'navigate') {
    event.respondWith(networkFirstWithFallback(request));
  } else {
    event.respondWith(cacheFirst(request));
  }
});

async function networkFirstWithQueue(request) {
  try {
    const response = await fetch(request.clone());
    if (request.method === 'GET') {
      const cache = await caches.open(CACHE_NAME);
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached = request.method === 'GET' ? await caches.match(request) : null;
    if (cached) return cached;
    // Only queue order placement; other offline POSTs are handled by the app's
    // own optimistic queue (lib/offlineSync.ts).
    if (request.method === 'POST' && url.pathname.endsWith('/orders')) {
      try {
        const clone = request.clone();
        const body = await clone.json();
        const idempotencyKey = body.idempotencyKey || crypto.randomUUID();
        const payload = { ...body, idempotencyKey };
        await addToQueue({
          id: `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
          action: { type: 'placeOrder', payload, idempotencyKey },
          createdAt: new Date().toISOString(),
          retries: 0,
        });
        await notifyClientsQueued();
        return new Response(JSON.stringify({ success: true, data: { queued: true } }), {
          status: 202,
          headers: { 'Content-Type': 'application/json' },
        });
      } catch (err) {
        return new Response(
          JSON.stringify({ success: false, error: { message: 'Failed to queue offline order' } }),
          { status: 503, headers: { 'Content-Type': 'application/json' } },
        );
      }
    }
    return new Response(
      JSON.stringify({ success: false, error: { message: 'Offline' } }),
      { status: 503, headers: { 'Content-Type': 'application/json' } },
    );
  }
}

async function networkFirstWithFallback(request) {
  try {
    const response = await fetch(request);
    const cache = await caches.open(CACHE_NAME);
    cache.put(request, response.clone());
    return response;
  } catch {
    const cached = await caches.match(request);
    return cached || new Response('Offline', { status: 503 });
  }
}

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  try {
    const response = await fetch(request);
    const cache = await caches.open(CACHE_NAME);
    cache.put(request, response.clone());
    return response;
  } catch {
    return new Response('', { status: 204 });
  }
}
