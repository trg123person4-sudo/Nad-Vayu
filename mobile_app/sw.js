/**
 * NAD-VAYU Offline Service Worker
 * ===============================
 * Precaches the complete mobile app shell, DSP engine, icons, and 3 demo WAV
 * samples so the application works 100% offline on Android Chrome/Brave.
 * Also runtime-caches TF.js and ./model/* shards once loaded.
 */

const CACHE_NAME = "nad-vayu-v1.6.0";

const CORE_ASSETS = [
  "./",
  "./index.html",
  "./style.css",
  "./i18n.js",
  "./dsp.js",
  "./referral.js",
  "./app.js",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./samples/demo_normal.wav",
  "./samples/demo_wheeze.wav",
  "./samples/demo_crackle.wav",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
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
  if (url.origin !== self.location.origin && !url.hostname.includes("jsdelivr.net")) return;

  const isAppShell =
    url.pathname.endsWith("/") ||
    /\.(html|js|css|json)$/i.test(url.pathname);

  // Network-first for app shell & model.json so updates apply immediately when online,
  // falling back seamlessly to offline cache when disconnected.
  if (isAppShell) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  // Cache-first for static WAV samples, icons, and binary model weight shards
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return res;
      });
    })
  );
});
