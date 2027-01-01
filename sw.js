/* Offline-Zwischenspeicher: immer zuerst die neueste Version aus dem Netz, sonst die gespeicherte. */
const CACHE = 'dls-v10';
const SHELL = ['./', 'index.html', 'reiseplaner.html', 'weinkeller/', 'config.js', 'stickers.js', 'manifest.webmanifest', 'icon-192.png?v=4', 'apple-touch-icon.png?v=4']
  .concat(['wand', 'kopf', 'knopf', 'knopf-messing', 'shop-a', 'shop-b', 'rest', 'bar', 'leer', 'wein', 'wander', 'liste', 'reise-winter', 'reise-see', 'reise-meer', 'reise-stadt'].map(n => 'bilder/haus/' + n + '.webp'))
  .concat(['wand', 'knopf', 'knopf-messing', 'gross', 'bar', 'bierbar', 'weinbar', 'cafe', 'pub', 'club', 'sommer', 'tresen'].map(n => 'bilder/bar/' + n + '.webp'))
  .concat(['wand', 'knopf', 'nische', 'nische-klein', 'tisch'].map(n => 'bilder/rest/' + n + '.webp'))
  .concat(['zu', 'ast-1', 'ast-2', 'ast-3'].map(n => 'bilder/tuer/' + n + '.webp'))
  .concat(['acc-breit', 'acc-halb', 'acc-klein', 'acc-reihe', 'buegel', 'gesch-breit', 'gesch-halb', 'gesch-klein', 'gesch-reihe', 'holz', 'home-breit', 'home-reihe', 'kissen', 'kleid-breit', 'kleid-hoch', 'lade', 'parf-breit', 'parf-halb', 'parf-klein', 'parf-reihe', 'uhr-breit', 'uhr-halb', 'uhr-klein', 'uhrbox', 'uhrboxleer', 'weit-breit', 'weit-halb', 'weit-klein', 'weit-reihe'].map(n => 'bilder/shop/' + n + '.webp'));
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).catch(() => {})); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || /supabase\.co$/.test(u.hostname)) return;
  /* Filmbilder der Tür ändern sich nie (sonst CACHE erhöhen): einmal laden, dann sofort aus dem Speicher */
  if (u.origin === location.origin && /\/bilder\/tuer\//.test(u.pathname)) {
    e.respondWith(caches.open(CACHE).then(ca => ca.match(e.request).then(m => m || fetch(e.request).then(r => { if (r.ok) ca.put(e.request, r.clone()); return r; }))));
    return;
  }
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok && (u.origin === location.origin || /jsdelivr|cdnjs|gstatic|googleapis/.test(u.hostname))) { const c = r.clone(); caches.open(CACHE).then(ca => ca.put(e.request, c)); }
    return r;
  }).catch(() => caches.match(e.request).then(m => m || (e.request.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
});
