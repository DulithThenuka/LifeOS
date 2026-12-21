// The build inserts only explicit static assets. No API, user files or third-party URLs.
const cacheName = "lifeos-shell-" + BUILD_ID;
const files = SHELL_FILES;
self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(files)));
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith("lifeos-shell-") && name !== cacheName)
          await caches.delete(name);
      }
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin || url.search)
    return;
  const key = url.pathname === "/" ? "/index.html" : url.pathname;
  if (!files.includes(key)) return;
  event.respondWith(
    (async () => {
      if (key === "/index.html") {
        try {
          const r = await fetch(req);
          if (r.ok) return r;
        } catch {}
      }
      const cache = await caches.open(cacheName);
      return (await cache.match(key)) || fetch(req);
    })(),
  );
});
