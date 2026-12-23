// Çevrimdışı çalışma: uygulama dosyalarını önbellekten sun, arka planda güncelle.
const CACHE = "rppg-v38";
const FILES = ["./", "index.html", "style.css", "app.js", "dsp.js", "manifest.webmanifest",
  "vendor/pico.js", "vendor/facefinder", "icons/icon.svg", "icons/icon-192.png", "icons/icon-512.png",
  "dl_worker.js", "dl_pack.js", "model_selection.js", "hr_info.js", "hrv.js", "model/factorizephys.onnx", "model/mmrphys_pure_s1.onnx", "vendor/ort/ort.wasm.bundle.min.mjs", "vendor/ort/ort-wasm-simd-threaded.wasm", "vendor/ort/ort-wasm-simd-threaded.mjs",
  "face_worker.js", "face_decode.js", "vendor/yunet/face_detection_yunet_2026may.onnx"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting()));
});

// Aynı kökendeki (nisagwn.github.io) başka projelerin önbelleğine dokunulmaz: yalnızca bu uygulamanın eskileri silinir.
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith("rppg-") && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Çapraz köken yalıtımı (COOP/COEP): GitHub Pages bu başlıkları göndermiyor; olmadan SharedArrayBuffer yok ve model
// telefonda tek iş parçacığında çalışıyordu (yavaş telefonda pencereler yetişmiyor, ölçüm "Model ölçüyor…"da kalıyordu).
// Bütün dosyalar aynı kökenden geldiği için require-corp hiçbir şeyi engellemez.
// Bazı yerel sunucular (Windows'ta python -m http.server) .mjs'yi text/plain gönderiyor; tarayıcı modülü reddediyor,
// model ve yüz bulucu açılamıyordu ("interneti kontrol edin"). Türü burada düzeltilir.
function isolate(r, url) {
  if (!r || r.status === 0 || r.type === "opaque") return r;
  const h = new Headers(r.headers);
  if (/\.m?js$/.test(new URL(url).pathname) && !/javascript/.test(h.get("Content-Type") || "")) h.set("Content-Type", "text/javascript");
  h.set("Cross-Origin-Opener-Policy", "same-origin");
  h.set("Cross-Origin-Embedder-Policy", "require-corp");
  return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h });
}

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async (c) => {
    const hit = await c.match(e.request);
    const net = fetch(e.request).then((r) => {
      if (r.ok) c.put(e.request, r.clone());
      return r;
    }).catch(() => hit);
    return isolate(hit || await net, e.request.url);
  }));
});
