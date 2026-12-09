// am.vibe service worker (adapted from am.go's).
// Network first: when online you always get the newest version you uploaded.
// When offline, the last version you opened still works.
// The version comes from index.html (sw.js?v=1.0), so you only change it there.
const VERSION = new URL(location.href).searchParams.get('v') || '0';
const CACHE = 'amvibe-v' + VERSION;
const FILES = ["./", "./index.html", "./app.css", "./app.js", "./privacy.html", "./manifest.json", "./icon-180.png", "./icon-192.png", "./icon-512.png", "./logo-mark.png", "./boba-sprite.webp", "./bento-sprite.webp", "./bao-sprite.webp", "./themes/analog/theme.css", "./themes/analog/theme.js", "./themes/analog/walnut.webp", "./themes/analog/walnut-m.webp", "./themes/analog/print-strip.webp", "./themes/analog/print-grid.webp", "./themes/analog/print-hero.webp", "./themes/analog/print-strip-color.webp", "./themes/analog/print-grid-color.webp", "./themes/analog/print-hero-color.webp", "./themes/analog/camera-landscape-2048.webp", "./themes/analog/camera-portrait-2048.webp", "./themes/analog/plate-3slice.webp", "./themes/analog/sh-shoot.webp", "./themes/analog/sh-upload.webp", "./themes/analog/sh-lever.webp", "./themes/analog/sh-dial.webp", "./themes/analog/sh-socket.webp", "./themes/analog/roll-mono.webp", "./themes/analog/roll-clear.webp", "./themes/analog/roll-golden.webp", "./themes/analog/roll-cinema.webp", "./themes/analog/dev-table.webp", "./themes/analog/dev-canister.webp", "./themes/analog/dev-canister-clear.webp", "./themes/analog/dev-canister-golden.webp", "./themes/analog/dev-canister-cinema.webp", "./themes/analog/dev-loupe.webp", "./themes/analog/dev-neg-short.webp", "./themes/analog/dev-neg-long.webp", "./themes/analog/dev-tape.webp", "./themes/analog/env-back.webp", "./themes/analog/env-front.webp", "./themes/analog/pr-babys-breath.webp", "./themes/analog/stk-mono-400.webp", "./themes/analog/stk-golden-200.webp", "./themes/analog/wel-coffee.webp", "./themes/analog/wel-camera.webp"];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILES.map(f => c.add(f).catch(() => {})))));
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
