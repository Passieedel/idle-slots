// Offline cache so the installed app works without a connection
const CACHE = 'idle-slots-v41';
const FILES = ['./', './index.html', './style.css', './js/compat.js', './js/config.js', './js/native.js', './js/ads.js', './js/nightchart.js', './js/core.js', './js/story.js', './js/achievements.js', './js/fx.js', './js/cardart.js', './js/ui.js', './icon.svg', './icons/apple-touch-icon.png', './manifest.webmanifest'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))); self.clients.claim(); });
// Network first, so updates arrive; cache when offline
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
