// Keeps the app's own files on the phone, so it opens without the internet. It stores nothing else.
const KEPT = 'tachyon2-f1fe4c59bec0', FILES = ['./', 'app.js', 'wire.js', 'stage.js', 'globe.js', 'guide.js', 'hum.js', 'jsqr.js', 'style.css', 'globe.frag', 'icon-192.png', 'manifest.webmanifest', ...['orbit-light', 'orbit-heavy', 'pull', 'send', 'done', 'back', 'offer'].map(n => `sounds/${n}.wav`)];
self.addEventListener('install', e => e.waitUntil(caches.open(KEPT).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil((async () => {
  const old = (await caches.keys()).filter(k => /^tachyon\d?-/.test(k) && k !== KEPT);
  await Promise.all(old.map(k => caches.delete(k)));
  await self.clients.claim();
  // Pages from before "tachyon2" don't switch to a newer version by themselves. Not waited for, because the page waits for this.
  if (old.some(k => k.startsWith('tachyon-'))) for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url).catch(() => {});
})()));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || !url.href.startsWith(self.registration.scope)) return;
  e.respondWith(caches.open(KEPT).then(c => c.match(e.request, { ignoreSearch: true })).then(hit => hit ?? fetch(e.request)));
});
