// The golf app used to live at this address. An icon saved from here opens this page, which sends it on to beta/, with or without signal.
const KEEP = 'gimmepage-1';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(KEEP).then(c => c.add(new Request('./', { cache: 'no-cache' })))); });
self.addEventListener('activate', e => e.waitUntil(Promise.all(['gimme-app-1', 'gimme-photos-1'].map(x => caches.delete(x))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { if (e.request.mode === 'navigate' && new URL(e.request.url).pathname === new URL('./', location).pathname) e.respondWith(fetch(e.request).catch(() => caches.match('./'))); });
