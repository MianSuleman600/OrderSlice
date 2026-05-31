// public/firebase-messaging-sw.js
// Service worker for handling background push notifications via FCM.
// ⚠ Replace the config below with your Firebase project's web app config.

importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey:                 'AIzaSyBAAc_Ci8lVWs4G75nwuDYeT2l_LAhCSOw',
  authDomain:             'orderslice-28b5b.firebaseapp.com',
  projectId:              'orderslice-28b5b',
  storageBucket:          'orderslice-28b5b.firebasestorage.app',
  messagingSenderId:      '33184033481',
  appId:                  '1:33184033481:web:91623a71a4a3e9b930fb18',
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  const notification = payload.notification || {};
  const data = payload.data || {};
  const title = notification.title;
  const body = notification.body;
  const imageUrl = notification.imageUrl;

  if (!title) return;

  self.registration.showNotification(title, {
    body: body || '',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    image: imageUrl,
    data: { deepLink: data.deepLink || '/' },
    vibrate: [200, 100, 200],
    requireInteraction: true,
  });
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const deepLink = event.notification.data?.deepLink || '/';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url === deepLink && 'focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(deepLink);
      }
    }),
  );
});
