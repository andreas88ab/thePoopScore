// Serves the app from a cache, so it opens offline. A new version installs in the
// background and takes over the next time the app is started.

const VERSION = 'dev'; // the deploy workflow puts the commit id here
const PREFIX = 'thepoopscore-'; // caches are shared with other projects on the same origin
const CACHE = PREFIX + VERSION;
const FILES = [
  './',
  'style.css',
  'manifest.webmanifest',
  'js/app.js',
  'js/emoji.js',
  'js/game.js',
  'js/party.js',
  'js/sound.js',
  'js/stats.js',
  'js/store.js',
  'js/sync.js',
  'img/dry-day.svg',
  'img/dry-night.svg',
  'img/pee.svg',
  'img/poop.svg',
  'img/icon-192.png',
  'img/icon-512.png',
  'img/icon-maskable-512.png',
  'img/emoji/2b50.svg',
  'img/emoji/1f308.svg',
  'img/emoji/1f436.svg',
  'img/emoji/1f680.svg',
  'img/emoji/1f431.svg',
  'img/emoji/1f430.svg',
  'img/emoji/1f43b.svg',
  'img/emoji/1f438.svg',
  'img/emoji/1f435.svg',
  'img/emoji/1f437.svg',
  'img/emoji/1f425.svg',
  'img/emoji/1f981.svg',
  'img/emoji/1f43c.svg',
  'img/emoji/1f697.svg',
  'img/emoji/1f682.svg',
  'img/emoji/1f353.svg',
  'img/emoji/1f366.svg',
  'img/emoji/1f33b.svg',
  'img/emoji/1f984.svg',
  'img/emoji/1f98b.svg',
  'img/emoji/1f419.svg',
  'img/emoji/1f996.svg',
  'img/emoji/1f433.svg',
  'img/emoji/1f692.svg',
  'img/emoji/1f69c.svg',
  'img/emoji/1f98a.svg',
  'img/emoji/1f427.svg',
  'img/emoji/1f382.svg',
  'img/emoji/1f409.svg',
  'img/emoji/1f451.svg',
  'img/emoji/1f916.svg',
  'img/emoji/1f48e.svg',
  'img/emoji/1f6f8.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' })))),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.filter((key) => key.startsWith(PREFIX) && key !== CACHE).map((key) => caches.delete(key)),
    )),
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const wanted = event.request.mode === 'navigate' ? './' : event.request;
  event.respondWith(
    caches.open(CACHE)
      .then((cache) => cache.match(wanted))
      .then((cached) => cached ?? fetch(event.request)),
  );
});
