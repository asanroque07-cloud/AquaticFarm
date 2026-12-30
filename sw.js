// AquaHaven service worker: keeps the app shell available offline.
const CACHE = 'aquahaven-v14';
const SHELL = [
  './',
  './play.html',
  './manifest.webmanifest',
  './styles.css',
  './landing.css',
  './data.js',
  './scene.js',
  './game.js',
  './audio.js',
  './vendor/three.module.min.js',
  './vendor/fonts/jakarta.woff2',
  './vendor/fonts/fraunces.woff2',
  './icons/icon-32.png',
  './icons/icon-48.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './assets/preview-desktop.jpg',
  './assets/preview-phone.jpg',
  './assets/shop/fish-common.jpg',
  './assets/shop/fish-fantail.jpg',
  './assets/shop/fish-oranda.jpg',
  './assets/shop/fish-ranchu.jpg',
  './assets/shop/fish-koi.jpg',
  './assets/shop/fish-betta.jpg',
  './assets/shop/fish-angelfish.jpg',
  './assets/shop/fish-neon.jpg',
  './assets/shop/fish-guppy.jpg',
  './assets/shop/fish-arowana.jpg',
  './assets/shop/fish-comet.svg',
  './assets/shop/fish-shubunkin.svg',
  './assets/shop/fish-ryukin.svg',
  './assets/shop/fish-pearlscale.svg',
  './assets/shop/fish-moor.svg',
  './assets/shop/fish-lionhead.svg',
  './assets/shop/fish-platy.svg',
  './assets/shop/fish-molly.svg',
  './assets/shop/fish-swordtail.svg',
  './assets/shop/fish-danio.svg',
  './assets/shop/fish-cherrybarb.svg',
  './assets/shop/fish-rasbora.svg',
  './assets/shop/fish-corydoras.svg',
  './assets/shop/fish-pleco.svg',
  './assets/shop/fish-ram.svg',
  './assets/shop/fish-gourami.svg',
  './assets/shop/fish-clownloach.svg',
  './assets/shop/fish-discus.svg',
  './assets/shop/fish-snail.svg',
  './assets/shop/fish-nerite.svg',
  './assets/shop/tank-starter.jpg',
  './assets/shop/tank-community.jpg',
  './assets/shop/tank-showcase.jpg',
  './assets/shop/tank-grand.jpg',
  './assets/shop/tank-pond.jpg',
  './assets/shop/tank-bigpond.jpg',
  './assets/shop/gear-filter.jpg',
  './assets/shop/gear-heater.jpg',
  './assets/shop/gear-airpump.jpg',
  './assets/shop/gear-light.jpg',
  './assets/shop/food-basic.jpg',
  './assets/shop/food-premium.jpg',
  './assets/shop/space.jpg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Pages: try the network first, fall back to the cached copy.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy));
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || caches.match('./play.html')))
    );
    return;
  }

  // Assets: use the network first so updates arrive, then fill the cache.
  // When the phone is offline, the cached copy runs the game.
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || Response.error()))
  );
});
