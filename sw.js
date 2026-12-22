const prefix = 'monopoly-banker-';
const cacheName = prefix + 'v6';
const files = ['./','index.html','manifest.webmanifest','style.css','app.js',
  'iphone/','iphone/index.html','iphone/manifest.webmanifest','iphone/phone.js','iphone/qr.js','iphone/phone.css',
  ...['banker-180.png','banker-192.png','banker-512.png','icons.js','sounds.js',
  'card.wav','key.wav','link.wav','receive.wav','pay.wav','transfer.wav','go.wav','undo.wav','error.wav','reset.wav',
  'bank.webp','tokens.webp','head.woff2','sans.woff2'].map(file => 'assets/' + file)];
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
