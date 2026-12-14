// Service worker de Transer.
// Alcance actual (Fase 3a): cachear recursos estáticos y mostrar una página
// sin conexión. NO guarda respuestas de API, acciones ni HTML de páginas
// (pueden contener datos privados). Subir VERSION invalida las cachés viejas.
const VERSION = "v1";
const STATIC_CACHE = `transer-static-${VERSION}`;
const OFFLINE_URL = "/offline.html";
const PRECACHE = [OFFLINE_URL, "/manifest.json", "/icon-192.png", "/icon-512.png"];

// Solo archivos estáticos públicos y con nombre con hash o de recursos fijos.
const STATIC_PREFIXES = ["/assets/", "/cartas/", "/sonidos/", "/images/", "/ocr/"];
const STATIC_FILES = /\.(?:png|jpg|jpeg|webp|svg|woff2?|wav|mp3|css|js)$/i;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(STATIC_CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("transer-static-") && k !== STATIC_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/_agent-native/") || url.pathname.startsWith("/api/")) return;

  // Páginas: red primero; si no hay red, página sin conexión. No se cachea el HTML.
  if (req.mode === "navigate") {
    event.respondWith(fetch(req).catch(() => caches.match(OFFLINE_URL)));
    return;
  }

  const isStatic = STATIC_PREFIXES.some((p) => url.pathname.startsWith(p)) || (STATIC_FILES.test(url.pathname) && !url.search);
  if (!isStatic) return;

  // Estáticos: usa la copia guardada y la refresca en segundo plano.
  event.respondWith(
    caches.open(STATIC_CACHE).then(async (cache) => {
      const cached = await cache.match(req);
      const network = fetch(req)
        .then((res) => {
          if (res.ok && res.type === "basic") cache.put(req, res.clone());
          return res;
        })
        .catch(() => cached);
      return cached || network;
    }),
  );
});
