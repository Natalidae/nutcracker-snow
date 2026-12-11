// «Жедел» без интернета: после первого открытия всё приложение хранится в телефоне.
// Сканер браслета, советы первой помощи и режим медика работают офлайн.
// Когда интернет есть, всегда берётся свежая версия.
const CACHE = 'zhedel-v4';
const FILES = ['./', 'index.html', 'app.css', 'app.js', 'i18n.js', 'qrcode.js', 'jsqr.js', 'manifest.webmanifest', 'icon.svg'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('zhedel-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const same = url.origin === location.origin;
  const font = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (!same && !font) return;
  // страница по ссылке с браслета (#b-…, #e-…) — это всегда index.html
  const key = req.mode === 'navigate' ? 'index.html' : req;
  // сначала свежая версия из сети, без сети — сохранённая в телефоне
  e.respondWith(caches.open(CACHE).then(async c => {
    try {
      const r = await fetch(req);
      if (r && (r.ok || r.type === 'opaque')) c.put(key, r.clone());
      return r;
    } catch {
      return (await c.match(key, {ignoreSearch: true})) || new Response('Offline', {status: 503});
    }
  }));
});
