"use strict";

const CACHE_PREFIX = "airsafe-";
const CACHE_NAME = "airsafe-v20";
const ASSETS = [
  "./index.html",
  "./styles.css",
  "./manifest.webmanifest",
  "./icon.svg",
  "./src/air_engine.js",
  "./src/tco_comparator.js",
  "./src/smoke_load_estimator.js",
  "./src/siege_planner.js",
  "./src/app.js"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names.map((name) => {
        if (name.indexOf(CACHE_PREFIX) === 0 && name !== CACHE_NAME) {
          return caches.delete(name);
        }
        return Promise.resolve(false);
      })))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") {
    return;
  }
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    return;
  }
  // The cache write finishes only after fetch resolves, so its promise is created
  // here and handed to waitUntil synchronously during dispatch. Registering it
  // later, inside a .then(), would let the worker stop before the write lands.
  let finishCacheWrite = () => {};
  const cacheWrite = new Promise((resolve) => {
    finishCacheWrite = resolve;
  });
  event.waitUntil(cacheWrite);
  event.respondWith(
    fetch(request).then((response) => {
      if (response && response.ok) {
        const copy = response.clone();
        caches.open(CACHE_NAME)
          .then((cache) => cache.put(request, copy))
          .then(finishCacheWrite, finishCacheWrite);
      } else {
        finishCacheWrite();
      }
      return response;
    }).catch(() => {
      finishCacheWrite();
      return caches.open(CACHE_NAME)
        .then((cache) => cache.match(request, { ignoreSearch: true }))
        .then((cached) => {
          if (cached) {
            return cached;
          }
          if (request.mode === "navigate") {
            return caches.open(CACHE_NAME)
              .then((cache) => cache.match("./index.html", { ignoreSearch: true }));
          }
          return Response.error();
        });
    })
  );
});
