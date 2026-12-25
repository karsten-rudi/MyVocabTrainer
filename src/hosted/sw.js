// Service worker of the hosted version: keeps a complete copy of the app for offline use.
// build.mjs fills in FILES and VERSION; a changed VERSION makes browsers load the new release in
// the background, and it is shown the next time the app is opened.
const FILES = /*FILES*/;
const VERSION = '/*VERSION*/';
const PREFIX = 'myvocabtrainer-';
const CACHE = PREFIX + VERSION;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // "reload" skips the HTTP cache, which could still hold files of the previous release.
    await cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    // The origin is shared with other GitHub Pages projects, so only own caches are removed.
    const names = (await caches.keys()).filter((name) => name.startsWith(PREFIX) && name !== CACHE);
    await Promise.all(names.map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(event.request.mode === 'navigate' ? './' : event.request, { ignoreSearch: true });
    return hit ?? fetch(event.request);
  })());
});
