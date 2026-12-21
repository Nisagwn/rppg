// Makale ve sunum için uygulamanın ekran görüntüleri: results/makale/ekran_{baslangic,kayit,sonuc,canli}.png
// Yerel mobile/ klasörünü telefon boyutunda açar; sahte kameraya sentetik yüz videosu verilir (gerçek kişi yok).
//
//   python scripts/uygulama_ekranlari.py yuz.y4m      (84 BPM'lik sentetik video)
//   NODE_PATH=<playwright'ın kurulu olduğu node_modules> node scripts/uygulama_ekranlari.mjs yuz.y4m
import { createServer } from "node:http";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const ROOT = fileURLToPath(new URL("..", import.meta.url)), APP = join(ROOT, "mobile"), OUT = join(ROOT, "results", "makale");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".wasm": "application/wasm", ".svg": "image/svg+xml", ".png": "image/png" };
const server = createServer((req, res) => {
  const p = join(APP, decodeURIComponent(new URL(req.url, "http://x").pathname).replace(/\/$/, "/index.html"));
  if (!p.startsWith(APP) || !existsSync(p)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": TYPES[extname(p)] || "application/octet-stream",
    "cross-origin-opener-policy": "same-origin", "cross-origin-embedder-policy": "require-corp" });
  res.end(readFileSync(p));
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));

const tarayici = await chromium.launch({ channel: "chrome", args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream",
  `--use-file-for-fake-video-capture=${resolve(process.argv[2])}`, "--autoplay-policy=no-user-gesture-required"] });
const sayfa = await (await tarayici.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 3, serviceWorkers: "block",
  permissions: ["camera"] })).newPage();
const cek = async (ad) => { await sayfa.waitForTimeout(400); await sayfa.screenshot({ path: join(OUT, `ekran_${ad}.png`) }); console.log(ad, await sayfa.locator("#hr").textContent(), "|", (await sayfa.locator("#status").textContent()).trim()); };
const bekle = (f, sn) => sayfa.waitForFunction(f, null, { timeout: sn * 1000 });
await sayfa.goto(`http://127.0.0.1:${server.address().port}/index.html`);
await cek("baslangic");
await sayfa.click("#quick");
await bekle(() => /Kayıt: 1[0-2] s/.test(document.getElementById("status").textContent), 60);
await cek("kayit");
await bekle(() => document.getElementById("hr-note").textContent === "sonuç", 90);
await cek("sonuc");
await sayfa.evaluate(() => document.getElementById("reset").click());   // oksimetre kutusu ve önceki sonuç görünmesin; model yüklü kalır
await sayfa.click("#start");
await bekle(() => window.__rppg.log.length > 8 && document.getElementById("hr-note").textContent === "canlı" && document.getElementById("status").classList.contains("good"), 90);
await cek("canli");
await tarayici.close();
server.close();
