// Opens offline. Pages come from the network first so updates arrive; built files never change once named.
const C = 'platemark-1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('platemark-') && k !== C).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const save = (r) => { if (r.ok) { const k = r.clone(); caches.open(C).then((c) => c.put(e.request, k)); } return r; };
  e.respondWith(u.pathname.includes('/assets/') ? caches.match(e.request).then((h) => h || fetch(e.request).then(save)) : fetch(e.request).then(save).catch(() => caches.match(e.request).then((h) => h || caches.match('./'))));
});
