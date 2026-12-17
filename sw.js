// Keeps the notes app working without internet and opening instantly,
// and lets the app know when a newer version has been published.
const VERSION = 'pitkaot-2';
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
  // 'reload' skips the browser's own short-term cache, so a fresh install gets fresh files
  event.waitUntil(
    caches.open(VERSION)
      .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Fetch the page fresh. Only store it if it is really this app (a filter's block page must
// never replace it), and tell open windows when it changed.
async function refreshPage(url) {
  const res = await fetch(url, { cache: 'no-store', credentials: 'same-origin' });
  if (!res.ok || !(res.headers.get('content-type') || '').includes('text/html')) return res;
  const text = await res.clone().text();
  if (!text.includes('data-app="pitkaot"')) return res;
  const cache = await caches.open(VERSION);
  const old = await cache.match('./');
  const oldText = old ? await old.text() : '';
  await cache.put('./', res.clone());
  if (oldText && oldText !== text) {
    const wins = await self.clients.matchAll({ type: 'window' });
    wins.forEach(w => w.postMessage({ type: 'pitkaot-updated' }));
  }
  return res;
}

self.addEventListener('message', event => {
  if (event.data === 'check') event.waitUntil(refreshPage(self.registration.scope).catch(() => {}));
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;

  if (req.mode === 'navigate') {
    // open from the cache straight away, refresh it in the background
    event.respondWith(caches.match('./').then(cached => {
      const fresh = refreshPage(req.url).catch(() => cached);
      if (cached) { event.waitUntil(fresh); return cached; }
      return fresh;
    }));
    return;
  }

  event.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req)));
});
