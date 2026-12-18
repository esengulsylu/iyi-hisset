// Basit çevrimdışı kabuk: uygulama sayfası ve ikonlar önbellekte, API ve kitaplar her zaman ağdan
const ONBELLEK = "iyi-hisset-v1";
const KABUK = ["/", "/index.html", "/ikon-192.png", "/ikon-180.png"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(ONBELLEK).then((c) => c.addAll(KABUK)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== ONBELLEK).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith("/api/") || u.pathname.startsWith("/veri/") || u.pathname.startsWith("/manifest")) return;
  e.respondWith(fetch(e.request).then((r) => { const k = r.clone(); caches.open(ONBELLEK).then((c) => c.put(e.request, k)); return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match("/index.html"))));
});
