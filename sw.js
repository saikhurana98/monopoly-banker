const prefix = 'monopoly-banker-';
const cacheName = prefix + 'v2';
const files = ['./','index.html','manifest.webmanifest','style.css','app.js',
  ...['banker-180.png','banker-192.png','banker-512.png','icons.js','bank.webp','tokens.webp','head.woff2','sans.woff2'].map(file => 'assets/' + file)];
self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(cacheName);
  await cache.addAll(files.map(file => new Request(file, {cache:'reload'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) {
    if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key);
  }
  await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.registration.scope)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const match = await cache.match(req, {ignoreSearch:true});
    return match || fetch(req);
  })());
});
