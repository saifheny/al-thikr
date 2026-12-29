import { cleanupOutdatedCaches, precacheAndRoute } from 'workbox-precaching';

cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST || []);

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let payload = {
    title: 'أنا مؤمن',
    body: 'تنبيه موعد الصلاة',
    tag: 'ana-mumin-prayer',
    icon: './icon-192.png?v=6',
    badge: './favicon-32x32.png?v=6',
    url: '/al-thikr/',
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    } catch {
      const txt = event.data.text();
      if (txt) payload.body = txt;
    }
  }

  const options = {
    body: payload.body,
    tag: payload.tag || 'ana-mumin-prayer',
    icon: payload.icon || './icon-192.png?v=6',
    badge: payload.badge || './favicon-32x32.png?v=6',
    dir: 'rtl',
    lang: 'ar',
    renotify: true,
    requireInteraction: payload.kind === 'exact',
    vibrate: payload.kind === 'exact' ? [300, 120, 300, 120, 300] : [180, 100, 180],
    data: {
      url: payload.url || '/al-thikr/',
      kind: payload.kind || 'prayer',
      prayerKey: payload.prayerKey || null,
    },
  };

  event.waitUntil(
    (async () => {
      const clientList = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const client of clientList) {
        client.postMessage({
          type: 'PRAYER_PUSH_RECEIVED',
          data: {
            kind: payload.kind || 'prayer',
            prayerKey: payload.prayerKey || null,
            tag: payload.tag || 'ana-mumin-prayer',
          },
        });
      }
      await self.registration.showNotification(payload.title, options);
    })()
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification?.data?.url || '/al-thikr/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.focus();
          client.postMessage({
            type: 'PRAYER_NOTIFICATION_CLICKED',
            data: event.notification.data,
          });
          return;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
