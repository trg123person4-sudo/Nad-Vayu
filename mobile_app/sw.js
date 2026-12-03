/**
 * Prana-Dhvani / Nad-Vayu Offline Service Worker (PWABuilder TWA Ready)
 * =====================================================================
 * Pre-caches every local app asset, icon, demo WAV, and any local /model/
 * or /vendor/ files on first launch using Cache-First with Network Fallback
 * so the installed Android .apk runs reliably in Airplane Mode.
 */

const CACHE_NAME = "prana-dhvani-twa-v1.7.0";

const CORE_ASSETS = [
  "./",
  "./index.html",
  "./style.css",
  "./i18n.js",
  "./dsp.js",
  "./referral.js",
  "./app.js",
  "./manifest.json",
  "./icons/icon-192x192.png",
  "./icons/icon-512x512.png",
  "./icons/icon-maskable-512x512.png",
  "./icons/apple-touch-icon.png",
  "./samples/demo_normal.wav",
  "./samples/demo_wheeze.wav",
  "./samples/demo_crackle.wav",
];

const OPTIONAL_LOCAL_ASSETS = [
  "./vendor/tf.min.js",
  "./model/metadata.json",
];

async function precacheOptionalModelFiles(cache) {
  // Attempt to cache optional local TF.js vendor script and metadata
  await Promise.allSettled(
    OPTIONAL_LOCAL_ASSETS.map(async (assetUrl) => {
      const res = await fetch(assetUrl, { cache: "no-cache" });
      if (res.ok) await cache.put(assetUrl, res);
    })
  );

  // If ./model/model.json exists, cache it and all weight shards listed in weightsManifest
  try {
    const modelRes = await fetch("./model/model.json", { cache: "no-cache" });
    if (!modelRes.ok) return;
    const modelJson = await modelRes.clone().json();
    await cache.put("./model/model.json", modelRes);

    const shardPaths = [];
    if (Array.isArray(modelJson.weightsManifest)) {
      for (const group of modelJson.weightsManifest) {
        if (Array.isArray(group.paths)) {
          for (const p of group.paths) shardPaths.push(`./model/${p}`);
        }
      }
    }
    await Promise.allSettled(
      shardPaths.map(async (shardUrl) => {
        const sRes = await fetch(shardUrl, { cache: "no-cache" });
        if (sRes.ok) await cache.put(shardUrl, sRes);
      })
    );
  } catch (_) {
    // No local TF.js model present yet; Calibration / Heuristic Mode remains active offline.
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then(async (cache) => {
        await cache.addAll(CORE_ASSETS);
        await precacheOptionalModelFiles(cache);
      })
      .then(() => self.skipWaiting())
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
  // Leave live external geolocation/directory APIs untouched; cache same-origin + TF.js CDN
  if (url.origin !== self.location.origin && !url.hostname.includes("jsdelivr.net")) {
    return;
  }

  // Cache-First with Network Fallback (and background cache refresh for offline APK reliability)
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req)
        .then((networkRes) => {
          if (networkRes && (networkRes.status === 200 || networkRes.type === "opaque")) {
            const copy = networkRes.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return networkRes;
        })
        .catch(() => {
          if (req.mode === "navigate") {
            return caches.match("./index.html");
          }
          return new Response("Offline", { status: 503, statusText: "Offline" });
        });
    })
  );
});
