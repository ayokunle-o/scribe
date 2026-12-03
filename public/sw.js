// Scribe's service worker: makes the web app open offline, and receives images shared to it from other apps.
// Bump VERSION to drop old caches after a release.
const VERSION = 'scribe-v2-1';
const SHELL = ['./', './index.html', './manifest.webmanifest', './favicon.svg', './icon-192.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== 'scribe-inbox').map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return; // Gemini and everything else go straight to the network.

  // Images shared from the gallery: park them, then open the new-note screen, which picks them up.
  if (e.request.method === 'POST' && url.pathname.endsWith('/share-target')) {
    e.respondWith((async () => {
      const form = await e.request.formData();
      const inbox = await caches.open('scribe-inbox');
      let i = 0;
      for (const f of form.getAll('pages')) {
        if (f && typeof f === 'object' && f.type && f.type.startsWith('image/')) {
          await inbox.put(`./inbox/${Date.now()}-${i++}`, new Response(f, { headers: { 'Content-Type': f.type } }));
        }
      }
      return Response.redirect('./#/new', 303);
    })());
    return;
  }
  if (e.request.method !== 'GET') return;

  // Pages: network first so updates arrive, cached copy when offline.
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).then((r) => { const copy = r.clone(); caches.open(VERSION).then((c) => c.put('./index.html', copy)); return r; })
      .catch(() => caches.match('./index.html')));
    return;
  }
  // Built files have hashed names and never change: cache first.
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((r) => {
    if (r.ok) { const copy = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); }
    return r;
  })));
});
