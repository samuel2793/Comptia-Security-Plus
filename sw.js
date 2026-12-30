const CACHE_NAME = "secplus-cache-v5";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./app.js",
  "./srs.js",
  "./pbq.js",
  "./glossary.js",
  "./boundary.js",
  "./mock-exam.js",
  "./progress.js",
  "./manifest.webmanifest",
  "./icon.svg",
  "./data/glosario-sy0-701.json",
  "./data/boundary-drill.json",
  "./pbqs/manifest.json",
  "./pbqs/metodologia.json",
  "./tests/manifest.json",
  "./tests/domain-index.json"
];

const BACKGROUND_OFFLINE_ASSETS = [
  "./pbqs/dominio-1.json",
  "./pbqs/dominio-2.json",
  "./pbqs/dominio-3.json",
  "./pbqs/dominio-4.json",
  "./pbqs/dominio-5.json",
  "./Resumenes%20y%20chuletas/Dominio%201%20-%20General%20Security%20Concepts.md",
  "./Resumenes%20y%20chuletas/Dominio%202%20-%20Threats,%20Vulnerabilities%20and%20Mitigations.md",
  "./Resumenes%20y%20chuletas/Dominio%203%20-%20Security%20Architecture.md",
  "./Resumenes%20y%20chuletas/Dominio%204%20-%20Security%20Operations.md",
  "./Resumenes%20y%20chuletas/Dominio%205%20-%20Security%20Program%20Management%20and%20Oversight.md"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
      .catch(() => undefined)
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
      .then(() => {
        caches.open(CACHE_NAME)
          .then((cache) => Promise.allSettled(BACKGROUND_OFFLINE_ASSETS.map((url) => cache.add(url))))
          .catch(() => undefined);
      })
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.ok && response.type === "basic") {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone)).catch(() => undefined);
        }
        return response;
      })
      .catch(() => caches.match(request).then((cached) => {
        if (cached) return cached;
        if (request.mode === "navigate") return caches.match("./index.html");
        return new Response("Recurso no disponible sin conexión", {
          status: 503,
          statusText: "Service Unavailable",
          headers: { "Content-Type": "text/plain; charset=utf-8" }
        });
      }))
  );
});
