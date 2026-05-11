export function registerPwaServiceWorker() {
  if (typeof window === 'undefined') return;
  if (!('serviceWorker' in navigator)) return;

  // Register the service worker (must be served at the site root: /sw.js)
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .catch(() => {
        // Fail silently; Jarvies remains usable without offline caching.
      });
  });
}

