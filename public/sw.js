/*
 * Voice Ustaad service worker.
 *
 * Purpose: let the app open in a kitchen with no signal. It caches the app
 * shell after the first visit. Shop data never passes through here: it lives
 * on the device, and calls to the app's server (/api/...) always go to the network.
 */
// v2: earlier copies could hold answers from the app's API; a new name drops them.
const CACHE = 'voice-ustaad-shell-v2';
const SHELL = ['./', './index.html', './config.js', './icon.svg', './manifest.webmanifest'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

// The page tells the worker which files it loaded, so the very first visit is cached too.
self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || data.type !== 'cache' || !Array.isArray(data.urls)) return;
  const sameOrigin = data.urls.filter((url) => typeof url === 'string' && url.startsWith(self.location.origin));
  event.waitUntil(
    caches.open(CACHE).then((cache) => Promise.all(sameOrigin.map((url) => cache.add(url).catch(() => undefined)))),
  );
});

async function networkFirst(request, fallbackUrl) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch (error) {
    const cached = (await cache.match(request)) || (fallbackUrl ? await cache.match(fallbackUrl) : undefined);
    if (cached) return cached;
    throw error;
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // The app's server API is never cached: shop data, stories and the rest must be live.
  if (/\/api\//.test(url.pathname)) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request, './index.html'));
    return;
  }
  // Settings can change on the server; built assets carry a content hash and never change.
  if (url.pathname.endsWith('/config.js') || url.pathname.endsWith('/sw.js')) {
    event.respondWith(networkFirst(request));
    return;
  }
  event.respondWith(cacheFirst(request));
});
