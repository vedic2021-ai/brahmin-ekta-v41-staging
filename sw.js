/* ============================================================================
   BRAHMIN EKTA v4.0.1 Service Worker — Safe Cache Migration & Offline Support
   FIX:
   - Deletes ALL legacy caches (brahmin-ekta-v3.0.0*, v4.0.0, etc.) on activate.
   - Network-First for HTML navigations, JS/MJS modules, CSS, and manifest so
     upgraded users NEVER hit mixed stale v3/v4 JavaScript modules.
   - Cache-First for immutable media assets (PNG/JPG/WebP/SVG/ICO).
   - Full offline fallback to cached app shell when network is unavailable.
   ============================================================================ */

const CACHE_NAME = "brahmin-ekta-v4.5.5-admininstall";
const APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./css/styles.css",
  "./js/config.js",
  "./js/firebase-config.js",
  "./js/app.js",
  "./js/data/india-locations.js",
  "./js/data/seed.js",
  "./js/utils/crypto.js",
  "./js/utils/qr.js",
  "./js/utils/docs.js",
  "./js/utils/media.js",
  "./js/utils/welcome.js",
  "./js/services/store.js",
  "./js/services/firebase-adapter.js",
  "./js/components/icons.js",
  "./js/components/ui.js",
  "./js/components/charts.js",
  "./js/screens/auth.js",
  "./js/screens/home.js",
  "./js/screens/profile.js",
  "./js/screens/cards.js",
  "./js/screens/leaders.js",
  "./js/screens/reports.js",
  "./js/admin/admin.js",
  "./js/admin/v412-modules.js",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./icons/apple-touch-icon.png",
  "./icons/favicon.png",
  "./assets/emblem-round.png",
  "./assets/emblem-register-white.png",
  "./assets/banner-hero.jpg",
  "./assets/banner-education.jpg",
  "./assets/banner-unity.jpg",
];

const CODE_EXT_RE = /\.(js|mjs|css|webmanifest|json)$/i;
const MEDIA_EXT_RE = /\.(png|jpg|jpeg|webp|svg|ico|gif)$/i;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(
        APP_SHELL.map((asset) =>
          fetch(asset, { cache: "reload" })
            .then((res) => (res && res.status === 200 ? cache.put(asset, res) : null))
            .catch(() => cache.add(asset).catch(() => null))
        )
      )
    )
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // 1. HTML Navigation — Network-First (never trap /#admin or users in stale shell)
  if (req.mode === "navigate" || req.headers.get("accept")?.includes("text/html")) {
    event.respondWith(
      fetch(req, { cache: "no-store" })
        .then((res) => {
          if (res && res.status === 200) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put("./index.html", clone));
          }
          return res;
        })
        .catch(() => caches.match("./index.html").then((r) => r || caches.match("./")))
    );
    return;
  }

  // 2. Code / Styles / Manifest — Network-First (eliminates mixed v3/v4 JS crashes)
  if (CODE_EXT_RE.test(url.pathname)) {
    event.respondWith(
      fetch(req, { cache: "no-cache" })
        .then((res) => {
          if (res && res.status === 200) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, clone));
          }
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  // 3. Static Media Assets — Cache-First (fast & zero-cost bandwidth saving)
  if (MEDIA_EXT_RE.test(url.pathname)) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req)
          .then((res) => {
            if (res && res.status === 200) {
              const clone = res.clone();
              caches.open(CACHE_NAME).then((c) => c.put(req, clone));
            }
            return res;
          })
          .catch(() => cached);
      })
    );
  }
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});
