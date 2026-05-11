/*
  sw.js — minimal Service Worker for Jarvies PWA (no Workbox).
  Purpose: make the app “installable” on mobile and enable basic offline caching.
*/

const CACHE_NAME = 'jarvies-ui-v1';

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      // Cache the shell only (index.html is served by FastAPI/Static).
      await cache.addAll(['/', '/?source=pwa']);
      // Note: build assets (dist/assets/*) will be cached on-demand.
      self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.map((k) => {
          if (k !== CACHE_NAME) return caches.delete(k);
        })
      );
      self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;

  // Only handle GET requests.
  if (req.method !== 'GET') return;

  event.respondWith(
    (async () => {
      const cached = await caches.match(req);
      if (cached) return cached;

      try {
        const res = await fetch(req);
        // Cache same-origin responses.
        if (res && res.status === 200 && req.url.startsWith(self.location.origin)) {
          const cache = await caches.open(CACHE_NAME);
          cache.put(req, res.clone());
        }
        return res;
      } catch (e) {
        // Offline fallback: shell.
        const fallback = await caches.match('/');
        return fallback || new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } });
      }
    })()
  );
});

