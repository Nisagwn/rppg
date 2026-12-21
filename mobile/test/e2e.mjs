// Uçtan uca tarayıcı testi: uygulamayı yerel sunucuda açar, Chrome'a y4m dosyasını sahte kamera
// olarak verir, ölçülen nabzı beklenen değerle karşılaştırır ve ekran görüntüsü kaydeder.
//
//   node mobile/test/e2e.mjs --video yuz_84bpm.y4m --expect 84 [--mode finger] [--seconds 35] [--shot out.png]
//                            [--url https://nisagwn.github.io/rppg/]   # yayındaki sürümü test et
//                            [--kamera arka]                           # yüz modunda arka kamera seçimi
//                            [--model-hata]                            # model sunulmaz: nabız gösterilmemeli, yeniden Başlat düzeltmeli
//                            [--crop kirpinti.json]                    # modelin gördüğü son kırpıntı
//                            [--frames kareler.json]                   # modelin girdisi: bellekteki tüm kırpıntılar
//                            [--params a=1&b=2]                        # uygulamaya ek URL parametreleri
//                            [--diag teshis.json]                     # saniyelik teşhis: yüz bulundu mu, ölçüm nerede durdu
//                            [--model aday.onnx]                       # uygulamanın modeli yerine bu ONNX sunulur
//                            [--eval "ifade"]                          # sayfada değerlendirilip yazdırılır
//                            [--download dosya --click rec-dl]         # düğmenin indirdiği dosyayı yazar
//
// Chrome yolu: CHROME ortam değişkeni ya da Windows/Linux/macOS varsayılanları.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const args = {};
for (let i = 2, argv = process.argv; i < argv.length; i++) {
  if (!argv[i].startsWith("--")) continue;
  const next = argv[i + 1];
  args[argv[i].slice(2)] = next === undefined || next.startsWith("--") ? true : (i++, next);
}
const video = resolve(args.video), expect = Number(args.expect), mode = args.mode || "face";
const seconds = Number(args.seconds || 35);
const root = fileURLToPath(new URL("..", import.meta.url));

const chrome = process.env.CHROME || [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/usr/bin/google-chrome", "/usr/bin/chromium",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
].find(existsSync);
if (!chrome) throw new Error("Chrome bulunamadı; CHROME ortam değişkenini ayarlayın");

const types = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css",
  ".png": "image/png", ".wasm": "application/wasm", ".onnx": "application/octet-stream",
  ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json", ".json": "application/json" };
let modelBlocked = Boolean(args["model-hata"]);
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (modelBlocked && /\.onnx$/.test(path)) { res.writeHead(404); return res.end(); }
  if (args.model && /^\/model\/[^/]+\.onnx$/.test(path)) {   // aday model karşılaştırması: dosyayı değiştirmeden
    res.writeHead(200, { "content-type": types[".onnx"] });
    return res.end(readFileSync(resolve(args.model)));
  }
  const p = join(root, path.replace(/\/$/, "/index.html"));
  if (!p.startsWith(root) || !existsSync(p)) { res.writeHead(404); return res.end(); }
  // --coi: yayındaki service worker'ın eklediği yalıtım başlıkları (çok iş parçacıklı model); testte SW kayıtlı değil
  const coi = args.coi ? { "cross-origin-opener-policy": "same-origin", "cross-origin-embedder-policy": "require-corp" } : {};
  res.writeHead(200, { "content-type": types[extname(p)] || "application/octet-stream", ...coi });
  res.end(readFileSync(p));
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
// Hata ayıklama portu işletim sisteminden boş port olarak alınır (eşzamanlı testlerde rastgele port çakışabiliyordu)
const freePort = () => new Promise((r) => { const s = createServer().listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
const port = server.address().port, debugPort = await freePort();

const profile = mkdtempSync(join(tmpdir(), "rppg-"));   // her koşuda ~90 MB; sonda silinir
const proc = spawn(chrome, [
  "--headless=new", "--enable-automation", "--disable-gpu",   // GPU kullanılmaz: model zaten WebAssembly (wasm) arka ucunda çalışır
  `--remote-debugging-port=${debugPort}`, `--user-data-dir=${profile}`,
  "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-video-capture=${video}`,
  "--autoplay-policy=no-user-gesture-required", "--window-size=412,915", "--no-first-run", "--no-default-browser-check",
  `${args.url || `http://127.0.0.1:${port}/index.html`}?autotest=${mode}${args.kamera ? `&kamera=${args.kamera}` : ""}${args.params ? `&${args.params}` : ""}`,
], { stdio: "ignore" });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let wsUrl;
for (let i = 0; i < 50 && !wsUrl; i++) {
  await sleep(200);
  try {
    const list = await (await fetch(`http://127.0.0.1:${debugPort}/json`)).json();
    wsUrl = list.find((t) => t.type === "page" && t.url.includes("autotest"))?.webSocketDebuggerUrl;
  } catch { /* Chrome henüz açılmadı */ }
}
if (!wsUrl) throw new Error("Chrome hata ayıklama bağlantısı kurulamadı");

const ws = new WebSocket(wsUrl);
await new Promise((r) => ws.addEventListener("open", r, { once: true }));
let id = 0;
const pending = new Map();
ws.addEventListener("message", (e) => {
  const m = JSON.parse(e.data);
  if (pending.has(m.id)) { pending.get(m.id)(m.result); pending.delete(m.id); }
});
const cdp = (method, params = {}) => new Promise((r) => { pending.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
const evaluate = async (expr) => (await cdp("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true })).result.value;

await sleep(seconds * 1000);
let failCheck = null;
if (args["model-hata"]) {   // 1) model yokken nabız yok; 2) model gelince Durdur + Başlat ile ölçüm geri gelir
  failCheck = await evaluate(`({ olcum: window.__rppg.log.length, hr: document.getElementById("hr").textContent,
    hata: window.__rppgDl.failed, durum: document.querySelector("#status span").textContent })`);
  console.log("model yokken:", JSON.stringify(failCheck));
  modelBlocked = false;
  await evaluate('document.getElementById("start").click()');
  await sleep(1500);
  await evaluate('document.getElementById("start").click()');
  await sleep(seconds * 1000);
}
const log = await evaluate("window.__rppg.log");
if (args.diag) writeFileSync(args.diag, JSON.stringify(await evaluate("window.__rppg.diag || []")));
const cam = await evaluate("({ facing: window.__rppg.facing, mirror: document.getElementById('stage').classList.contains('mirror'), " +
  "label: document.getElementById('flip-label').textContent, csvCam: window.__rppg.log.at(-1)?.cam, " +
  "method: window.__rppg.log.at(-1)?.method, dl: { ready: window.__rppgDl.ready, failed: window.__rppgDl.failed, " +
  "model: window.__rppgDl.model, ms: Math.round(window.__rppgDl.ms), threads: window.__rppgDl.threads, coi: window.crossOriginIsolated, samples: window.__rppgDl.acc.size } })");
const status = await evaluate("document.querySelector('#status span').textContent");
if (args.ref) {   // oksimetre kutusu: değeri gir, Kaydet'e bas, özet satırını oku
  const r = await evaluate(`(() => { const box = document.getElementById("ref-box"); const i = document.getElementById("ref-in");
    i.value = "${Number(args.ref)}"; document.getElementById("ref-save").click();
    return { gorunur: !box.hidden, ozet: document.getElementById("ref-stats").textContent, kayit: window.__rppg.refs.length }; })()`);
  console.log("referans:", JSON.stringify(r));
}
if (args.crop) {   // modelin gördüğü son 72x72 kırpıntı (eğitim kırpıntısıyla karşılaştırmak için)
  writeFileSync(args.crop, JSON.stringify(await evaluate("({ px: Array.from(window.__rppgDl.frames.at(-1)?.px || []), " +
    "box: window.__rppgDl.box, updates: window.__rppgDl.boxUpdates, w: document.getElementById('video').videoWidth, " +
    "h: document.getElementById('video').videoHeight })")));
}
if (args.frames) {   // modelin girdisi: bellekteki tüm kırpıntılar (zaman damgalı), base64
  writeFileSync(args.frames, JSON.stringify(await evaluate(`(() => { const F = window.__rppgDl.frames;
    const all = new Uint8Array(F.length * F[0].px.length); F.forEach((f, i) => all.set(f.px, i * f.px.length));
    let s = ""; for (let i = 0; i < all.length; i += 32768) s += String.fromCharCode.apply(null, all.subarray(i, i + 32768));
    return { t: F.map((f) => f.t), b64: btoa(s), size: 72 }; })()`)));
}
if (args.download) {   // --download dosya --click düğme-id: düğmenin indirdiği dosya (saveFile'ın blob'u) diske yazılır
  // (Page.setDownloadBehavior başsız Chrome'da yanıt vermeyip testi asılı bırakıyordu)
  const b64 = await evaluate(`new Promise((ok) => { const orig = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () { HTMLAnchorElement.prototype.click = orig;
      fetch(this.href).then((r) => r.arrayBuffer()).then((buf) => { const u = new Uint8Array(buf); let s = "";
        for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); ok(btoa(s)); }); };
    document.getElementById(${JSON.stringify(args.click)}).click(); })`);
  writeFileSync(resolve(args.download), Buffer.from(b64, "base64"));
}
if (args.eval) console.log("eval:", JSON.stringify(await evaluate(args.eval)));   // --eval "ifade": sayfada değerlendirilir
if (args.shot) {
  const { data } = await cdp("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
  writeFileSync(args.shot, Buffer.from(data, "base64"));
}
ws.close();
// Windows: kill() yalnızca ana süreci kapatır, Chrome alt süreçleri açık kalır (sonraki testleri yavaşlatır)
if (process.platform === "win32") spawnSync("taskkill", ["/PID", String(proc.pid), "/T", "/F"]);
else proc.kill();
server.close();
// Chrome kapanırken dosyaları kısa süre kilitli tutabilir: birkaç kez dene (silinemezse test sonucu etkilenmez)
try { rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); } catch { /* geçici klasör */ }

const last = log.slice(-15).map((r) => r.hr).sort((a, b) => a - b);
const median = last[Math.floor(last.length / 2)];
const result = { mode, expect, windows: log.length, median_last15: median,
  hr: log.map((r) => +r.hr.toFixed(1)), snr_last: log.at(-1)?.snr.toFixed(1), status, cam };
console.log(JSON.stringify(result, null, 1));
if (args.result) writeFileSync(args.result, JSON.stringify(result, null, 1));
if (args.log) writeFileSync(args.log, JSON.stringify(log));
const dlBroken = mode === "face" && cam?.dl?.failed;
if (dlBroken) console.log("model çalışmadı:", cam.dl.failed);
const failOk = !failCheck || (failCheck.olcum === 0 && failCheck.hr === "--" && Boolean(failCheck.hata));
const ok = failOk && !dlBroken && log.length >= (mode === "hizli" || mode === "kayit" ? 1 : 10) && Math.abs(median - expect) < 3;   // hızlı: tek sonuç
console.log(ok ? "BAŞARILI" : "BAŞARISIZ");
process.exit(ok ? 0 : 1);
