// Keeps Gimme working without signal: photos are kept once seen, the app itself is refreshed whenever there is a connection
const APP = 'gimme-app-2', PICS = 'gimme-photos-2', SHELL = ['./', 'app.css', 'core.js', 'learn.js', 'figure.js', 'play.js', 'range.js', 'notes.js', 'stats.js', 'guide.js', 'courses.json', 'inter-400.woff2', 'inter-500.woff2', 'inter-600.woff2', 'inter-d600.woff2', 'icon.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(APP).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'no-cache' }))))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('gimme-') && x !== APP && x !== PICS).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(new URL('./', location).pathname)) return;
  if (/\/img\//.test(u.pathname)) return e.respondWith(caches.open(PICS).then(async c => await c.match(e.request) || fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; })));
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const k = r.clone(); caches.open(APP).then(c => c.put(e.request, k)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('./'))));
});
