// Keeps the app's own files on the phone, so it opens without the internet. It stores nothing else.
const KEPT = 'tachyon-0a29b6e5c451', FILES = ['./', 'app.js', 'wire.js', 'stage.js', 'globe.js', 'hum.js', 'style.css', 'globe.frag', 'icon-192.png', 'manifest.webmanifest', ...['orbit-light', 'orbit-heavy', 'pull', 'send', 'done', 'back', 'offer'].map(n => `sounds/${n}.wav`)];
self.addEventListener('install', e => e.waitUntil(caches.open(KEPT).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(all => Promise.all(all.filter(k => k.startsWith('tachyon-') && k !== KEPT).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || !url.href.startsWith(self.registration.scope)) return;
  e.respondWith(caches.open(KEPT).then(c => c.match(e.request, { ignoreSearch: true })).then(hit => hit ?? fetch(e.request)));
});
