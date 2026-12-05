
// Register the custom click handler before Firebase installs its own listener.
self.addEventListener('notificationclick', event => {
  const data = event.notification.data;
  if (!data?.orderSlice) return;
  event.notification.close();
  let target = new URL('/', self.location.origin);
  try {
    const requested = new URL(data.deepLink || '/', target);
    if (requested.origin === target.origin) target = requested;
  } catch {
    // Malformed links open the storefront.
  }
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const open = windows.find(client => client.url === target.href);
    if (open) return open.focus();
    return self.clients.openWindow(target.href);
  })());
});

importScripts('/pwa-config.js');
const config = self.ORDER_SLICE_PWA;

function notificationImage(value) {
  if (!value || !config.mediaBase) return;
  try {
    const image = new URL(value);
    const base = new URL(config.mediaBase);
    if (image.protocol === 'https:' && image.origin === base.origin && !image.username && !image.password &&
        image.pathname.startsWith(base.pathname.replace(/\/+$/, '') + '/')) return image.href;
  } catch {
    // The notification still works without an image.
  }
}

if (config.firebase.apiKey && config.firebase.projectId && config.firebase.messagingSenderId && config.firebase.appId) {
  importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js');
  importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js');
  firebase.initializeApp(config.firebase);

  firebase.messaging().onBackgroundMessage(payload => {
    // Firebase displays notification payloads itself. Customer web pushes use data payloads.
    const data = payload.data || {};
    if (payload.notification || !data.title) return;
    const image = notificationImage(data.imageUrl);
    return self.registration.showNotification(data.title, {
      body: data.body || '',
      icon: '/icons/icon-192.png',
      badge: '/icons/badge-96.png',
      ...(image ? { image } : {}),
      data: { orderSlice: true, deepLink: data.deepLink || '/' },
      vibrate: [200, 100, 200],
      requireInteraction: true,
    });
  });
}
