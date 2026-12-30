/* Draftshell service worker: lets the app install and open offline.
   Change VERSION whenever you upload new files, so old copies are replaced. */
const VERSION = 'draftshell-v4';
const FILES = [
  './',
  'index.html',
  'reference.html',
  'manifest.webmanifest',
  'assets/icon-192.png',
  'assets/icon-512.png',
  'assets/icon-maskable-512.png',
  'assets/apple-touch-icon.png',
  'assets/fonts/ibm-plex-mono-latin-400-normal.woff2',
  'assets/fonts/ibm-plex-mono-latin-600-normal.woff2',
  'assets/fonts/ibm-plex-mono-latin-400-italic.woff2'
];

self.addEventListener('install', e => {
  // a missing file must not stop the install, so each one is added on its own
  e.waitUntil(caches.open(VERSION).then(c => Promise.all(FILES.map(f => c.add(f).catch(() => {})))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  // only Draftshell's own files: the other pages of the site aren't kept here
  if (req.method !== 'GET' || !req.url.startsWith(new URL('./', location.href).href)) return;
  if (req.mode === 'navigate'){
    // pages: newest version when online, saved copy when offline
    e.respondWith(fetch(req).then(res => {
      // an address with something after the ? is the way back from Dropbox: it isn't kept
      // and an error page never takes the place of a good copy
      if (res.ok && !new URL(req.url).search){ const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req).then(r => r || caches.match('index.html'))));
    return;
  }
  const get = () => fetch(req).then(res => {
    if (res.ok){ const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
    return res;
  });
  // a reload asks for the newest; without internet, the saved copy
  if (req.cache === 'reload' || req.cache === 'no-cache'){ e.respondWith(get().catch(err => caches.match(req).then(r => { if (r) return r; throw err; }))); return; }
  // icons and fonts: saved copy first
  e.respondWith(caches.match(req).then(r => r || get()));
});
