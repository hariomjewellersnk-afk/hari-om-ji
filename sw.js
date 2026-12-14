/* Hari Om Jewellers - Service Worker (deploy v7) */
const CACHE_NAME = "hari-om-bullion-v7";
const LOGO_URL = "https://res.cloudinary.com/lv7dccxr/image/upload/f_auto,q_auto/Hari_om_jewellers";

const APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.json",
  LOGO_URL
];

function isBypassedUrl(url) {
  return (
    url.hostname.includes("script.google.com") ||
    url.hostname.includes("api.gold-api.com") ||
    url.hostname.includes("open.er-api.com")
  );
}

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return Promise.allSettled(
        APP_SHELL.map(function (asset) {
          return cache.add(new Request(asset, { cache: "reload" }));
        })
      );
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys
          .filter(function (key) {
            return key !== CACHE_NAME;
          })
          .map(function (key) {
            return caches.delete(key);
          })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener("fetch", function (event) {
  const request = event.request;
  if (request.method !== "GET") {
    return;
  }

  const url = new URL(request.url);
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return;
  }

  // Always let live rate APIs and Google Apps Script hit the network directly
  if (isBypassedUrl(url)) {
    return;
  }

  // HTML / page navigations: Network-first so new deploys arrive cleanly, cache fallback offline
  if (request.mode === "navigate" || request.destination === "document") {
    event.respondWith(
      fetch(request)
        .then(function (response) {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(function (cache) {
              cache.put("./index.html", copy);
            });
          }
          return response;
        })
        .catch(function () {
          return caches.match(request).then(function (cached) {
            return cached || caches.match("./index.html") || caches.match("./");
          });
        })
    );
    return;
  }

  // Logo & static assets: Cache-first for fast loads and offline availability
  event.respondWith(
    caches.match(request).then(function (cached) {
      const networkFetch = fetch(request)
        .then(function (response) {
          if (response && (response.status === 200 || response.type === "opaque")) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(function (cache) {
              cache.put(request, copy);
            });
          }
          return response;
        })
        .catch(function () {
          return cached;
        });

      return cached || networkFetch;
    })
  );
});