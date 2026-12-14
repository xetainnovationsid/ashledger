/* Ashledger service worker: makes the app shell and static assets available offline.
 *
 * - Pages are static shells (record ids travel in ?id=), so any cached page can open offline.
 * - Data never goes through this file: records live in IndexedDB on the device.
 * - Background Sync: when the connection returns, wake the open page so it runs its normal sync. The worker never
 *   syncs by itself (the data and the sign-in are in the page); with no page open the sync fails on purpose so the
 *   browser retries later.
 * - Bump VERSION when this file's strategy changes; old caches are removed on activate.
 */
const VERSION = "ashledger-v2";
const SHELL = `${VERSION}-shell`;
const ASSETS = `${VERSION}-assets`;

const ROUTES = [
  "/", "/masuk", "/kejadian", "/kejadian/baru", "/kejadian/lihat", "/kejadian/ubah", "/validasi", "/audit",
  "/dashboard", "/kualitas-data", "/admin/referensi", "/admin/referensi/ubah", "/kondisi-saat-ini", "/metodologi", "/panduan",
  "/kamus-data", "/offline",
];

const ASSET_RE = /\/_next\/static\/[^"'\s)\\]+/g;

async function cacheRoute(route) {
  const res = await fetch(route, { cache: "reload" });
  if (!res.ok) return;
  const copy = res.clone();
  await (await caches.open(SHELL)).put(route, res);
  // Also keep the scripts and styles this page needs, found in its HTML.
  const html = await copy.text();
  const urls = [...new Set(html.match(ASSET_RE) ?? [])];
  const assets = await caches.open(ASSETS);
  await Promise.allSettled(urls.map((u) => assets.match(u).then((hit) => hit || assets.add(u))));
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    Promise.allSettled(ROUTES.map(cacheRoute)).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("timeout")), ms);
    promise.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });
}

async function handleNavigation(request) {
  const cache = await caches.open(SHELL);
  try {
    // A slow connection should not block a page we already have.
    const res = await withTimeout(fetch(request), 4000);
    if (res.ok) cache.put(request, res.clone());
    return res;
  } catch {
    const hit = (await cache.match(request, { ignoreSearch: true })) || (await cache.match("/offline"));
    return hit || Response.error();
  }
}

async function handleAsset(request) {
  const cache = await caches.open(ASSETS);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) cache.put(request, res.clone());
  return res;
}

self.addEventListener("sync", (event) => {
  if (event.tag !== "ashledger-sync") return;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((pages) => {
      if (pages.length === 0) throw new Error("no open page to sync from");
      pages.forEach((p) => p.postMessage({ type: "ashledger-sync-wake" }));
    }),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // never cache the API (Supabase) or other origins

  // Public verification page: token is in URL query, never cache to prevent token exposure
  if (url.pathname === "/verifikasi") return;

  if (request.mode === "navigate") {
    event.respondWith(handleNavigation(request));
    return;
  }
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(handleAsset(request));
    return;
  }
  // RSC payloads and everything else go to the network; if offline, Next.js falls back to a full navigation,
  // which the branch above serves from cache.
});
