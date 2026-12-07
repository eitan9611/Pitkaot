// Keeps the notes app working without internet and opening instantly.
// Bump VERSION whenever any file changes so phones pick up the update.
const VERSION = 'pitkaot-1';
const FILES = [
  './',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './heebo-hebrew-wght-normal.woff2',
  './heebo-latin-wght-normal.woff2',
  './frank-ruhl-libre-hebrew-wght-normal.woff2',
  './frank-ruhl-libre-latin-wght-normal.woff2'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Only store a page that is really this app (a filter's block page must never replace it).
async function refreshPage(request) {
  const res = await fetch(request);
  if (res.ok && (res.headers.get('content-type') || '').includes('text/html')) {
    const text = await res.clone().text();
    if (text.includes('data-app="pitkaot"')) {
      const cache = await caches.open(VERSION);
      await cache.put('./', res.clone());
    }
  }
  return res;
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;

  if (req.mode === 'navigate') {
    // open from the cache straight away, refresh it in the background for next time
    event.respondWith(caches.match('./').then(cached => {
      const fresh = refreshPage(req).catch(() => cached);
      if (cached) { event.waitUntil(fresh); return cached; }
      return fresh;
    }));
    return;
  }

  event.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req)));
});
