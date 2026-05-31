const CACHE_NAME = 'orderslice-v1';
const STATIC_ASSETS = [
  '/',
  '/cart',
  '/orders',
  '/profile',
];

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
    const response = await fetch(request);
    const cache = await caches.open(CACHE_NAME);
    cache.put(request, response.clone());
    return response;
  } catch {
    const cached = await caches.match(request);
    if (cached) return cached;
    if (request.method === 'POST') {
      const clone = request.clone();
      const body = await clone.json();
      const idempotencyKey = body.idempotencyKey || crypto.randomUUID();
      const payload = { ...body, idempotencyKey };
      const offlineQueue = JSON.parse(localStorage.getItem('os_offline_queue') || '[]');
      offlineQueue.push({
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
        action: { type: 'placeOrder', payload, idempotencyKey },
        createdAt: new Date().toISOString(),
      });
      localStorage.setItem('os_offline_queue', JSON.stringify(offlineQueue));
      return new Response(JSON.stringify({ success: true, data: { queued: true } }), {
        status: 202,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    throw new Error('Offline');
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
