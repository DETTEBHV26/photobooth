// Membolehkan aplikasi berfungsi tanpa internet selepas lawatan pertama.
const CACHE = "photobooth-v1";
const FAIL = [
  "./", "index.html", "style.css", "app.js", "upload.js", "config.js", "manifest.webmanifest", "cinzel.woff2",
  "bingkai_ungu_potret.webp", "bingkai_ungu_landskap.webp", "bingkai_biru_potret.webp", "bingkai_biru_landskap.webp",
  "ikon-192.png", "ikon-512.png", "ikon-maskable-512.png", "apple-touch-icon.png"
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(FAIL.map((f) => new Request(f, { cache: "reload" }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((k) => Promise.all(k.filter((n) => n.startsWith("photobooth-") && n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const permintaan = e.request;
  const url = new URL(permintaan.url);
  // Muat naik ke Google tidak disentuh
  if (permintaan.method !== "GET" || url.origin !== location.origin) return;

  const gambar = /\.(webp|png|woff2)$/.test(url.pathname);
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const simpanan = await cache.match(permintaan, { ignoreSearch: true }) ||
      (permintaan.mode === "navigate" ? await cache.match("index.html") : undefined);

    const rangkaian = fetch(permintaan.url, { cache: "no-cache" }).then(async (r) => {
      if (r.ok && !r.redirected) await cache.put(url.origin + url.pathname, r.clone());
      return r;
    });

    if (!simpanan) return rangkaian;
    if (gambar) {                    // gambar: guna simpanan terus, kemas kini di belakang tabir
      e.waitUntil(rangkaian.catch(() => {}));
      return simpanan;
    }
    // fail lain: cuba versi terbaru dahulu, jika lambat atau tiada internet guna simpanan
    e.waitUntil(rangkaian.catch(() => {}));
    const had = new Promise((r) => setTimeout(() => r(simpanan), 3000));
    return Promise.race([rangkaian.then((r) => (r.ok ? r : simpanan)).catch(() => simpanan), had]);
  })());
});
