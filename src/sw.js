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
  const scopeUrl = self.registration.scope || '/al-thikr/';
  const resolveAsset = (path) => {
    try {
      return new URL(path, scopeUrl).href;
    } catch {
      return path;
    }
  };

  let payload = {
    title: 'أنا مؤمن',
    body: 'تنبيه موعد الصلاة',
    tag: 'ana-mumin-prayer',
    icon: resolveAsset('icon-192.png?v=6'),
    badge: resolveAsset('favicon-32x32.png?v=6'),
    url: scopeUrl,
    sentAt: Date.now(),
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
    icon: resolveAsset(payload.icon || 'icon-192.png?v=6'),
    badge: resolveAsset(payload.badge || 'favicon-32x32.png?v=6'),
    dir: 'rtl',
    lang: 'ar',
    renotify: true,
    requireInteraction: payload.kind === 'exact',
    timestamp: Number.isFinite(Number(payload.sentAt)) ? Number(payload.sentAt) : Date.now(),
    vibrate: payload.kind === 'exact' ? [300, 120, 300, 120, 300] : [180, 100, 180],
    data: {
      url: payload.url || scopeUrl,
      kind: payload.kind || 'prayer',
      prayerKey: payload.prayerKey || null,
    },
  };

  // Show notification immediately and never let client postMessage errors suppress it
  const showPromise = self.registration.showNotification(payload.title, options);
  const notifyClientsPromise = self.clients
    .matchAll({ type: 'window', includeUncontrolled: true })
    .then((clientList) => {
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
    })
    .catch(() => {});

  event.waitUntil(Promise.allSettled([showPromise, notifyClientsPromise]));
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
