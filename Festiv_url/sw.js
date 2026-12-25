const CACHE_NAME = 'greeting-cards-v7';

const PRECACHE_URLS = [
  './',
  './index.html',
  './favicon.svg',
  './manifest.json',
  './css/fonts.css',
  './css/style.css',
  './css/builder.css',
  './js/prefs.js',
  './js/effects.js',
  './js/builder.js',
  './js/app.js',
  './i18n/ui.json',
  './festivals/index.json',
  './festivals/birthday.json',
  './festivals/christmas.json',
  './festivals/new-year.json',
  './festivals/lunar-new-year.json',
  './festivals/diwali.json',
  './festivals/eid.json',
  './festivals/easter.json',
  './festivals/epiphany.json',
  './festivals/natsu-matsuri.json',
  './festivals/valentines-day.json',
  './festivals/halloween.json',
  './festivals/mothers-day.json',
  './festivals/fathers-day.json',
  './festivals/graduation.json',
  './festivals/carnival.json',
  './festivals/tanabata.json',
  './festivals/hanami.json',
  './festivals/holi.json',
  './festivals/nowruz.json',
  './festivals/mid-autumn.json',
  './festivals/hanukkah.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Navigazioni (?f=...&to=...): salva e risponde con ./index.html per evitare duplicati
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy));
          }
          return response;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // Asset statici e JSON feste: network-first con fallback offline
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() => caches.match(request))
  );
});