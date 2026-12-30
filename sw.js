const CACHE_NAME = 'kanha-chat-v2';
const PRECACHE_FILES = [
  './',
  './index.html',
  './styles.css',
  './manifest.json',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './js/icons.js',
  './js/storage.js',
  './js/parser.js',
  './js/timeline.js',
  './js/sound.js',
  './js/stage.js',
  './js/safezone.js',
  './js/performance.js',
  './js/cast.js',
  './js/chats.js',
  './js/scripts.js',
  './js/settings.js',
  './js/app.js'
];

// 'reload' skips the browser's own short-term cache. GitHub Pages lets browsers reuse a
// file for 10 minutes, so without this an update could lock in a mix of old and new files.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_FILES.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((names) =>
      Promise.all(names.filter((n) => n !== CACHE_NAME).map((n) => caches.delete(n)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((response) => {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        return response;
      }).catch(() => cached);
    })
  );
});
