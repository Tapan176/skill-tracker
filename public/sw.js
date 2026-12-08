// learnbook service worker: makes the site installable and readable offline.
// Pages: network first, cached copy when offline. Hashed assets and search index: cache first.
const VERSION = "v2";
const PAGES = `pages-${VERSION}`;
const ASSETS = `assets-${VERSION}`;
const SHELL = ["/", "/search/", "/revise/", "/manifest.webmanifest", "/icon-192.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(PAGES).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== PAGES && k !== ASSETS).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function networkFirst(req) {
  const cache = await caches.open(PAGES);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch {
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    // Offline and never visited: show the home page for navigations; let other requests fail.
    return (req.mode === "navigate" && (await cache.match("/"))) || Response.error();
  }
}

async function cacheFirst(req) {
  const cache = await caches.open(ASSETS);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) cache.put(req, res.clone());
  return res;
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  if (url.pathname.startsWith("/_next/static/")) return e.respondWith(cacheFirst(req));
  // Pagefind file names are content-hashed except the entry files, which must stay fresh.
  if (url.pathname.startsWith("/pagefind/")) {
    return e.respondWith(/pagefind(-ui)?\.(js|css)$|pagefind-entry\.json$/.test(url.pathname) ? networkFirst(req) : cacheFirst(req));
  }
  // Article images and charts: fresh when online, last copy when offline.
  if (/\.(png|jpe?g|webp|gif|svg|avif)$/i.test(url.pathname)) return e.respondWith(networkFirst(req));
  if (req.mode === "navigate" || url.pathname.endsWith(".txt") || url.searchParams.has("_rsc")) return e.respondWith(networkFirst(req));
});

// "Save everything for offline": fetch every page listed in /routes.json.
self.addEventListener("message", (e) => {
  if (e.data?.type !== "cache-all") return;
  const port = e.ports[0];
  e.waitUntil(
    (async () => {
      const routes = await (await fetch("/routes.json", { cache: "no-store" })).json();
      const cache = await caches.open(PAGES);
      let done = 0;
      for (const r of routes) {
        try {
          const res = await fetch(r);
          if (res.ok) await cache.put(r, res);
        } catch {}
        port?.postMessage({ done: ++done, total: routes.length });
      }
      port?.postMessage({ finished: true, total: routes.length });
    })(),
  );
});
