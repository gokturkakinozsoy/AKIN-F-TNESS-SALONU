/* eslint-disable no-restricted-globals */
/**
 * Akın Fitness Salonu — İzole Web Push (FCM) Service Worker
 * Scope: /firebase-cloud-messaging-push-scope
 * Ana PWA Workbox önbelleğiyle çakışmadan yalnızca push bildirimlerini işler.
 */

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let payload = {};
  if (event.data) {
    try {
      payload = event.data.json();
    } catch {
      payload = {
        notification: {
          title: 'Akın Fitness Salonu',
          body: event.data.text(),
        },
      };
    }
  }

  const notif = payload.notification || {};
  const data = payload.data || {};
  const title = notif.title || data.title || 'Akın Fitness Salonu';
  const body =
    notif.body ||
    data.body ||
    'Yaklaşan antrenman veya randevunuz için yeni bir bildiriminiz var.';
  const targetUrl = data.url || '/ders-programi';
  const tag = data.tag || 'akin-fitness-push';

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      tag,
      renotify: true,
      data: { url: targetUrl },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const rawUrl = (event.notification.data && event.notification.data.url) || '/';
  const targetUrl = new URL(rawUrl, self.location.origin).href;

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if (client.url.startsWith(self.location.origin) && 'focus' in client) {
            if ('navigate' in client && client.url !== targetUrl) {
              return client.navigate(targetUrl).then((navigated) => navigated?.focus());
            }
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return undefined;
      })
  );
});
