// Keeps dear; working offline. Your memories are not stored here; they live in IndexedDB.
const CACHE = 'dear-shell-v85';
const SHELL = [
  './', 'index.html', 'lang.js', 'lang/es.js', 'lang/fr.js', 'lang/de.js', 'lang/it.js', 'lang/pt.js', 'lang/pl.js', 'lang/vi.js', 'lang/zh.js', 'lang/ja.js', 'lang/ko.js', 'lang/hi.js', 'lang/ar.js', 'styles.css', 'db.js', 'zip.js', 'gather.js', 'tree.js', 'photos.js', 'voice.js', 'private.js', 'applock.js', 'lock.js', 'bookplus.js', 'dates.js', 'alerts.js', 'doodle.js', 'scrapbook.js', 'share.js', 'drive.js', 'trash.js', 'app.js', 'manifest.webmanifest',
  'fonts/Inter-Light.woff2', 'fonts/Inter-Regular.woff2', 'fonts/Inter-Medium.woff2', 'fonts/InstrumentSerif-Italic.ttf', 'fonts/EBGaramond-Regular.woff2', 'fonts/EBGaramond-Italic.woff2', 'fonts/Tinos-Regular.woff2',
  'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/favicon-32.png',
  'img/beaver-wave.svg', 'img/beaver-rest.svg', 'img/beaver-letter.svg', 'img/beaver-photo.svg', 'img/beaver-read.svg', 'img/beaver-voice.svg', 'img/beaver-gift.svg',
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Network first, so updates arrive straight away; the cache is the offline fallback.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    // no-cache: always ask the server whether a file changed, so an update shows up the next time dear; opens.
    fetch(e.request, { cache: 'no-cache' }).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html')))
  );
});
