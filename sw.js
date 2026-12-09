// am.vibe service worker (adapted from am.go's).
// Network first: when online you always get the newest version you uploaded.
// When offline, the last version you opened still works.
// The version comes from index.html (sw.js?v=1.0), so you only change it there.
const VERSION = new URL(location.href).searchParams.get('v') || '0';
const CACHE = 'amvibe-v' + VERSION;
const FILES = ["./", "./index.html", "./app.css", "./app.js", "./privacy.html", "./manifest.json", "./icon-180.png", "./icon-192.png", "./icon-512.png", "./logo-mark.png", "./boba-sprite.webp", "./bento-sprite.webp", "./bao-sprite.webp"];   // the booth itself; each theme sends its own files once it opens (below)

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILES.map(f => c.add(f).catch(() => {})))));
});

// the open theme lists its files (pictures, code, style): keep any not saved yet, so the theme works offline too
self.addEventListener('message', e => {
  const list = e.data && Array.isArray(e.data.cache) ? e.data.cache.filter(f => typeof f === 'string' && /^themes\//.test(f)).slice(0, 400) : null;
  if (!list) return;
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(list.map(f => c.match(f, { ignoreSearch: false }).then(hit => hit || c.add(f).catch(() => {}))))));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Safari refuses a page that a service worker hands over after a redirect (e.g. /go/stats -> /go/stats/),
// so redirected responses are never cached, and pages are sent as a fresh redirect instead.
const clean = r => (r && r.redirected) ? r.blob().then(b => new Response(b, { status: r.status, statusText: r.statusText, headers: r.headers })) : r;

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;            // fonts etc. go straight to the network
  // pictures: straight from the saved copy (so the app opens fast), refreshed quietly in the background
  if (e.request.destination === 'image' || /\.(webp|png|jpe?g)$/i.test(url.pathname)) {
    e.respondWith(caches.open(CACHE).then(c => c.match(e.request).then(hit => {
      const net = fetch(e.request.url, { cache: 'no-cache', credentials: 'same-origin' })
        .then(res => { if (res.ok && !res.redirected) c.put(e.request, res.clone()); return res; });
      if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
      return net.catch(() => caches.match(e.request));
    })));
    return;
  }
  // everything else (the page, code, version): no-cache, always ask GitHub if there's a newer copy (ignores the 10-minute browser cache)
  e.respondWith(
    fetch(e.request.url, { cache: 'no-cache', credentials: 'same-origin' })
      .then(res => {
        if (res.redirected) {
          if (e.request.mode === 'navigate') return Response.redirect(res.url, 302);
          return clean(res);
        }
        if (!res.ok) throw new Error('bad response');
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request).then(r => r || caches.match('./index.html')).then(clean))
  );
});
