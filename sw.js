/* ============================================================
   AnchoText — Service Worker (offline-first)
   ============================================================
   Strategy:
   - install: precache every core asset individually (a single
     missing file can never abort the whole install, unlike
     cache.addAll). All paths are "./"-relative so the SW works
     both at a root domain and inside a GitHub Pages
     subdirectory (e.g. /anchotext/).
   - activate: purge every cache from older versions, then take
     control of uncontrolled clients.
   - fetch:
       * HTML navigations  → cache-first, then network, then the
         cached offline fallback (./index.html).
       * other GET assets → stale-while-revalidate (serve from
         cache, refresh the copy in the background).
   - messages: "SKIP_WAITING" lets the page activate an update.
   ============================================================ */

const CACHE_NAME = "anchotext-v9";

const PRECACHE_ASSETS = [
  "./",
  "./index.html",
  "./style.css",
  "./app.js",
  "./js/i18n.js",
  "./js/i18n-ext.js",
  "./js/flags.js",
  "./js/core.js",
  "./js/sheetio.js",
  "./js/library.js",
  "./js/read.js",
  "./js/quiz.js",
  "./js/settings.js",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png"
];

/* Resolve a "./" path against the SW scope so the same list works
   at a root domain and under a GitHub Pages subdirectory. */
function scopeUrl(path) {
  return new URL(path, self.registration.scope).href;
}

/* Cache one asset; a network/404 failure is logged but never
   rejects, so installation always succeeds. */
async function precacheOne(cache, path) {
  const url = scopeUrl(path);
  try {
    const res = await fetch(url, { cache: "reload" });
    if (!res.ok) throw new Error("HTTP " + res.status + " for " + path);
    await cache.put(url, res);
  } catch (err) {
    console.warn("[SW] precache skipped:", path, err);
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.all(PRECACHE_ASSETS.map((p) => precacheOne(cache, p))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* Offline fallback for HTML navigations. */
async function navigationResponse(request) {
  const cache = await caches.open(CACHE_NAME);
  /* Navigations may target "/", "/index.html" or a pretty URL —
     match loosely and fall back to the explicitly precached copy. */
  const cached =
    (await cache.match(request, { ignoreSearch: true })) ||
    (await cache.match(scopeUrl("./index.html")));
  if (cached) return cached;
  try {
    const res = await fetch(request);
    if (res && res.ok) cache.put(scopeUrl("./index.html"), res.clone());
    return res;
  } catch {
    return cache.match(scopeUrl("./index.html")) ||
      new Response("<h1>Offline</h1>", { headers: { "Content-Type": "text/html" }, status: 503 });
  }
}

/* Stale-while-revalidate for same-origin assets. */
async function assetResponse(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request, { ignoreSearch: false });
  const network = fetch(request).then((res) => {
    if (res && res.ok) cache.put(request, res.clone()).catch(() => {});
    return res;
  }).catch(() => null);
  if (cached) return cached;
  const fresh = await network;
  if (fresh) return fresh;
  return new Response("Offline", { status: 503, statusText: "Offline" });
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  /* Only handle same-origin requests; cross-origin (CDN fonts,
     intent:// hand-offs, etc.) always go to the network. */
  if (url.origin !== self.location.origin) return;

  if (req.mode === "navigate") {
    event.respondWith(navigationResponse(req));
    return;
  }
  if (req.destination === "document" || url.pathname.endsWith(".html")) {
    event.respondWith(navigationResponse(req));
    return;
  }
  event.respondWith(assetResponse(req));
});

/* Allow the page to activate a waiting worker immediately. */
self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});
