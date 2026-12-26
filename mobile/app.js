import { selectModel } from "./model_selection.js";
import { CONTEXT_LABEL, hrInfo } from "./hr_info.js";
// rPPG Nabız — telefon uygulaması.
// Yüz modu:   ön ya da arka kamera (⇄ düğmesi) -> pico yüz tespiti (Markuš vd. 2013; piksel karşılaştırmalı karar ağaçları,
//             Viola–Jones ailesinden klasik yöntem) -> yüz kutusu x1.5 -> 72x72 RGB -> 30 fps ızgara -> FactorizePhys
//             (5. tur ince ayarlı, ONNX, Web Worker'da) -> örtüşen parçaların birleşimi -> detrend + bant geçiren
//             -> spektrum -> hareket güvenli çevrimiçi Bayes takibi (Viterbi'nin çevrimiçi eşi).
//             Model açılamazsa nabız gösterilmez. 4 ROI'nin cilt ortalamaları yalnızca teşhis kaydı içindir.
// Parmak modu: arka kamera + flaş, merkez bölgenin G/R kanalı (temaslı PPG).
import {
  BPM_GRID, OnlineHRTracker, analyzeWindow, motionConfidence, preprocessBvp, spectrumBpm, windowSnr,
} from "./dsp.js";
import { packWindow, planWindow } from "./dl_pack.js";
import { yunetToBox } from "./face_decode.js";
import { findPeaks, hrvFromBvp, stressLevel, stressScore } from "./hrv.js";

const ROI_DEFS = {               // rppg/roi.py ROI_DEFS ile aynı (yüz kutusuna göre kesirler)
  forehead: [0.30, 0.08, 0.40, 0.17],
  left_cheek: [0.15, 0.50, 0.22, 0.22],
  right_cheek: [0.63, 0.50, 0.22, 0.22],
  full: [0.20, 0.10, 0.60, 0.80],
};
const ROI_COLORS = { forehead: "#3b82f6", left_cheek: "#f97316", right_cheek: "#22c55e", full: "#a855f7" };
const WIN_SEC = 10, MIN_SEC = 8, KEEP_SEC = 20, WORK_MAX = 480, DETECT_EVERY = 4, LOCK_AFTER_MS = 2000, RAW_MAX = 30 * 60 * 5;
/* global pico */

const $ = (id) => document.getElementById(id);
const els = {
  stage: $("stage"), video: $("video"), overlay: $("overlay"), work: $("work"),
  placeholder: $("placeholder"), placeholderText: $("placeholder-text"),
  hr: $("hr"), hrNote: $("hr-note"), snr: $("snr"), conf: $("conf"), fps: $("fps"), status: $("status"),
  progressWrap: $("progress-wrap"), progress: $("progress"),
  start: $("start"), quick: $("quick"), rec: $("rec"), recDl: $("rec-dl"), csv: $("csv"), diag: $("diag"),
  ctx: $("ctx"), ctxInfo: $("ctx-info"), ctxButtons: [...document.querySelectorAll("#ctx button")],
  histList: $("hist-list"), histClear: $("hist-clear"),
  refBox: $("ref-box"), refIn: $("ref-in"), refSave: $("ref-save"), refStats: $("ref-stats"), raw: $("raw"), reset: $("reset"),
  modeFace: $("mode-face"), modeFinger: $("mode-finger"), flip: $("flip"), flipLabel: $("flip-label"),
  wave: $("wave"), advanced: $("advanced"), plotBvp: $("plot-bvp"), plotSpec: $("plot-spec"), plotHist: $("plot-hist"),
  heart: $("heart"), waveCap: $("wave-cap"), metrics: $("metrics"), trend: $("trend"), mHrv: $("m-hrv"), mHrvSub: $("m-hrv-sub"),
  mStress: $("m-stress"), mStressMark: $("m-stress-mark"), mSig: $("m-sig"), mSigBars: $("m-sig-bars"),
};
const params = new URLSearchParams(location.search);
// Geliştirici modu: "Gelişmiş" bölümü (spektrum, araştırma kaydı, indirme düğmeleri) yalnızca ?gelistirici=1 ile açılır,
// tercih tarayıcıda hatırlanır; ?gelistirici=0 kapatır. Normal kullanıcı bu bölümü görmez.
const DEV_KEY = "rppg.gelistirici", devParam = params.get("gelistirici");
try { if (devParam !== null) devParam === "0" ? localStorage.removeItem(DEV_KEY) : localStorage.setItem(DEV_KEY, "1"); } catch { /* gizli sekme */ }
const DEV = devParam !== null ? devParam !== "0" : (() => { try { return localStorage.getItem(DEV_KEY) === "1"; } catch { return false; } })();
els.advanced.hidden = !DEV;
// ?autotest kamerayı kendiliğinden açar ve araştırma kaydının onayını atlar: yalnızca yerel sunucuda ya da otomasyonla
// açılmış tarayıcıda geçerli, yayındaki siteye verilen bir bağlantıyla çalışmaz.
const AUTOTEST = ["localhost", "127.0.0.1"].includes(location.hostname) || navigator.webdriver ? params.get("autotest") : null;
const VERSION = "v40";
const selectedModel = selectModel(params.get("model"));
document.getElementById("version").textContent = VERSION + (selectedModel.key === "pure" ? " · PURE S1" : "");

const state = {
  mode: "face", running: false, starting: false, stream: null, track: null, torch: false, camLock: "", lumaHist: [], maskProb: {}, raw: [], wakeLock: null,
  samples: [], tracker: new OnlineHRTracker(), motionHist: [], sessionStartLogIndex: 0,
  bbox: null, lastDet: 0, frameNo: 0, prevGray: null, frameTimes: [], log: [], t0: 0, timer: null, lastBvp: null,
  // teşhis: saniyelik kayıt (kare sayısı, yüz kutusu olan kare, tespit denemesi/başarısı, analizin durduğu yer)
  diag: [], dc: { frames: 0, face: 0, tries: 0, hits: 0, qmax: 0, pico: 0, yunet: 0 }, refs: [],
};
window.__rppg = state; // tarayıcı testleri ve hata ayıklama için

// Yüz modunda kamera yönü: "user" (ön) ya da "environment" (arka). Tercih tarayıcıda hatırlanır; ?kamera=arka ile de seçilir.
const FACING_KEY = "rppg.facing";
state.facing = params.get("kamera") === "arka" ? "environment" : params.get("kamera") === "on" ? "user"
  : (() => { try { return localStorage.getItem(FACING_KEY) || "user"; } catch { return "user"; } })();
// Yüz modunda yalnızca eğitilmiş model kullanılır; açılamazsa ölçüm yapılmaz (v21'e kadar POS yedeği vardı, telefonda
// hatası ~15 BPM olduğu için kaldırıldı).
const methodName = () => (state.mode === "finger" ? "parmak" : "model");
const camName = () => (state.mode === "finger" ? "arka (parmak)" : state.facing === "user" ? "ön" : "arka");

// ------------------------------------------------------------------ yardımcılar
// Düğmeler ölçüm durumuna göre: boşta ana düğme + "Canlı izle", ölçümde tek "Durdur" / "İptal".
// Tek ölçüm sürerken mod ve kamera değişmez (kayıt yarıda canlı ölçüme dönüşürdü).
function syncButtons() {
  const computing = quick.phase === "hesap", finger = state.mode === "finger", measuring = state.running || computing;
  document.body.classList.toggle("measuring", measuring);
  document.body.classList.toggle("finger", finger);
  els.start.textContent = computing ? "Hesaplanıyor…" : state.running ? (quick.on ? "İptal" : "Durdur") : finger ? "Ölçümü başlat" : "Canlı izle";
  els.quick.textContent = quick.done ? "Tekrar ölç" : "Nabzımı ölç";
  els.start.disabled = computing;
  els.start.classList.toggle("stop", measuring);
  els.start.classList.toggle("secondary", !finger && !measuring);
  els.quick.disabled = els.rec.disabled = quick.on || finger;
  els.modeFace.disabled = els.modeFinger.disabled = els.flip.disabled = quick.on;
}

function isSkin(r, g, b) {                         // rppg/roi.py skin_mask (OpenCV YCrCb eşikleri)
  const y = 0.299 * r + 0.587 * g + 0.114 * b;
  const cr = (r - y) * 0.713 + 128, cb = (b - y) * 0.564 + 128;
  return y >= 40 && y <= 240 && cr >= 133 && cr <= 173 && cb >= 77 && cb <= 127;
}

// Büyük sayı ve ne olduğu: "canlı" (anlık), "ortalama" (canlı ölçümün sonucu), "yaklaşık" (tek ölçüm sürerken) ya da "sonuç"
function setHr(hr, note = "") {
  els.hr.textContent = hr === null ? "--" : hr.toFixed(0);
  els.hrNote.textContent = hr === null ? "" : note;
  // kalp: ölçüm sürerken dalgadaki her atımda bir kez atar (heartBeat); sonuç ekrandayken nabız hızında sakin atar
  els.heart.classList.toggle("on", hr !== null);
  els.heart.classList.toggle("steady", hr !== null && !state.running);
  if (hr !== null) els.heart.style.setProperty("--beat", `${(60 / hr).toFixed(3)}s`);
  els.ctx.hidden = true;                          // durum sorusu yalnızca biten ölçümde (askContext)
  if (wave.mode === "done") drawWave();           // biten ölçümde çizgideki sonuç etiketi güncel sayıyı göstersin
}

const snrLevel = (snr) => (snr > 3 ? "good" : snr > QUICK_MIN_SNR ? "fair" : "bad");

function setStatus(text, level = "") {
  els.status.className = `status ${level}`;
  els.status.querySelector("span").textContent = text;
}

// Yüz dedektörü: önce pico (ucuz, önden yüzlerde güvenilir), pico bulamazsa YuNet (face_worker.js, ayrı iş parçacığı).
// pico yalnızca önden yüzleri bulur: MCD-rPPG'de yan (USB) kameranın 20 kesitinden 13'ünde, telefonun 7'sinde hiç
// ölçüm çıkmamasının nedeni buydu (bkz. results/mobil_dogrulama_yuz). pico art arda PICO_MISS_MAX kez bulamazsa
// PICO_SKIP_SEC boyunca hiç denenmez (boşa tam tarama yapılmaz), yalnızca YuNet çalışır. Önden yüzde YuNet hiç
// devreye girmez, yani önden sonuçlar değişmez. ?yuz=pico yalnızca pico, ?yuz=yunet yalnızca YuNet.
const FACE_IN = 256, FACE_THR = 0.6;   // YuNet girdisi (uzun kenar, px; 256x192 32'nin katı) ve yüz puanı eşiği
const PICO_MISS_MAX = 3, PICO_SKIP_SEC = 3;
const fd = { worker: null, ready: false, failed: "", busy: false, id: 0, ms: 0, canvas: null, req: null };
window.__rppgFace = fd; // tarayıcı testleri için
state.detector = ["pico", "yunet"].includes(params.get("yuz")) ? params.get("yuz") : "karma";
state.picoMiss = 0;
state.picoSkipUntil = -Infinity;

// Adım 2 — YuNet yüz bulucusunu ayrı iş parçacığında (face_worker.js) açar ve sonuçlarını yüz kutusuna işler.
function faceInit() {
  if (fd.worker || fd.failed || state.detector === "pico") return;
  try {
    fd.worker = new Worker("face_worker.js", { type: "module" });
  } catch {
    fd.failed = "yüz modeli açılamadı";
    return;
  }
  fd.worker.onmessage = (e) => {
    const m = e.data;
    if (m.type === "ready") fd.ready = true;
    else if (m.type === "error") { fd.failed = m.message; fd.busy = false; }
    else if (m.type === "faces") {
      fd.busy = false;
      fd.ms = m.ms;
      const req = fd.req;
      if (!req || req.id !== m.id || !state.running || state.mode !== "face") return;
      const f = m.faces.find((x) => x.s >= FACE_THR);
      if (!f) return;
      for (const k of ["x", "y", "w", "h"]) f[k] *= req.sc;
      applyDetection(yunetToBox(f), req.t);
      state.dc.yunet++;
    }
  };
  fd.worker.onerror = (e) => { fd.failed = e.message || "yüz modeli yüklenemedi"; fd.busy = false; };
  fd.worker.postMessage({ type: "load" });
}

// Çalışma karesinden (W x H) küçültülmüş kopya gönderilir; sonuç birkaç on ms sonra gelir ve kutuya işlenir.
function faceRequest(tSec) {
  if (fd.busy) return;
  const W = els.work.width, H = els.work.height, sc = Math.max(W, H) / FACE_IN;
  const w = Math.round(W / sc), h = Math.round(H / sc);
  if (!fd.canvas) fd.canvas = document.createElement("canvas");
  if (fd.canvas.width !== w || fd.canvas.height !== h) { fd.canvas.width = w; fd.canvas.height = h; }
  const ctx = fd.canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(els.work, 0, 0, w, h);
  const img = ctx.getImageData(0, 0, w, h);
  fd.req = { id: ++fd.id, t: tSec, sc: W / w };
  fd.busy = true;
  fd.worker.postMessage({ type: "detect", id: fd.id, rgba: img.data.buffer, w, h, thr: 0.5 }, [img.data.buffer]);
}

// Bulunan yüzü (pico ya da YuNet) yumuşatarak kutuya yazar ve "yüz en son ne zaman görüldü" bilgisini günceller.
function applyDetection(f, tSec) {
  state.dc.hits++;
  state.bbox = smoothBox(state.bbox, f, state.bbox ? 0.3 : 1);
  state.lastDet = Math.max(state.lastDet, tSec);
}

// pico yüz dedektörü: kaskad bir kez yüklenir, son 5 karenin tespitleri birleştirilir.
let classifyRegion = null, detMemory = null;
async function loadFaceDetector() {
  faceInit();
  if (classifyRegion) return;
  const bytes = new Int8Array(await (await fetch("vendor/facefinder")).arrayBuffer());
  classifyRegion = pico.unpack_cascade(bytes);
  detMemory = pico.instantiate_detection_memory(5);
}

// Tarama süresini en küçük ölçekler belirler (konum sayısı ~1/boyut²). Yüz takip edilirken yalnızca kutunun
// 0.4–2.5 katı ölçekler taranır: IoU > 0.2 ile yüz kümesine girebilecek tespitler (0.45–2.24 kat) bu aralıkta kalır
// ve ölçek ızgarası (minsize·1.1^k) korunur, yani yüzün tespiti tam taramayla aynıdır (20 MCD kesitinde 0 px fark).
const DET_SCALE = 1.1, DET_TRACK_RANGE = [0.4, 2.5];
// Adım 2 — pico ile yüz arar: kareyi griye çevirir, kaskadı çalıştırır, en güvenilir tespiti kare kutu olarak döndürür.
function detectFace(d, W, H, track) {
  const gray = new Uint8Array(W * H);
  for (let i = 0, j = 0; i < gray.length; i++, j += 4) gray[i] = (2 * d[j] + 7 * d[j + 1] + d[j + 2]) / 10;
  const m = Math.min(W, H), base = Math.max(20, 0.1 * m);
  let minsize = base, maxsize = m;
  if (track) {
    const k = Math.max(0, Math.floor(Math.log((DET_TRACK_RANGE[0] * track.w) / base) / Math.log(DET_SCALE)));
    minsize = base * DET_SCALE ** k;
    maxsize = Math.min(m, DET_TRACK_RANGE[1] * track.w);
  }
  let dets = pico.run_cascade({ pixels: gray, nrows: H, ncols: W, ldim: W }, classifyRegion,
    { shiftfactor: 0.1, minsize, maxsize, scalefactor: DET_SCALE });
  dets = pico.cluster_detections(detMemory(dets), 0.2);
  let best = null;
  for (const [r, c, sz, q] of dets) if (q > 50 && (!best || q > best.q)) best = { r, c, sz, q };
  for (const det of dets) state.dc.qmax = Math.max(state.dc.qmax, det[3]);
  return best && { x: best.c - best.sz / 2, y: best.r - best.sz / 2, w: best.sz, h: best.sz };
}

// Kutuyu eskisiyle yenisinin ağırlıklı ortalaması yapar; kutu kareden kareye titremez.
function smoothBox(prev, cur, a = 0.15) {
  if (!prev) return { ...cur };
  const out = {};
  for (const k of ["x", "y", "w", "h"]) out[k] = prev[k] + a * (cur[k] - prev[k]);
  return out;
}

// Yüz kutusuna göre kesirle verilen bölgeyi (alın, yanak) piksel dikdörtgenine çevirir, kare dışına taşırmaz.
function roiRect(box, [fx, fy, fw, fh], W, H) {
  const x = Math.max(0, Math.round(box.x + fx * box.w)), y = Math.max(0, Math.round(box.y + fy * box.h));
  const x2 = Math.min(W, Math.round(box.x + (fx + fw) * box.w)), y2 = Math.min(H, Math.round(box.y + (fy + fh) * box.h));
  return { x, y, w: Math.max(0, x2 - x), h: Math.max(0, y2 - y) };
}

// Dikdörtgendeki ortalama R, G, B (istenirse yalnız cilt pikselleri); parmak modunda nabız buradan çıkar.
function meanRgb(d, W, r, skinOnly) {
  let R = 0, G = 0, B = 0, c = 0;
  for (let y = r.y; y < r.y + r.h; y++) {
    for (let x = r.x; x < r.x + r.w; x++) {
      const i = (y * W + x) * 4;
      if (skinOnly && !isSkin(d[i], d[i + 1], d[i + 2])) continue;
      R += d[i]; G += d[i + 1]; B += d[i + 2]; c++;
    }
  }
  return c >= 20 ? [R / c, G / c, B / c] : null;
}

// rppg/signals.py TraceExtractor mask_mode="soft": ROI'ye göre sabit 32x32 ızgarada cilt olasılığı
// p ← β·p + (1−β)·m üstel ortalamayla güncellenir, renk p ağırlıklı ortalanır (eşik yok).
// Her karede yeniden hesaplanan ikili maskede eşik sınırındaki pikseller maskeye girip çıkar
// ve bu gürültü nabız sinyalini bastırır (bkz. results/maske_deneyi).
const MASK_GRID = 32, MASK_BETA = 0.98, MIN_SKIN = 0.15;
function meanRgbSoft(d, W, r, name) {
  const G = MASK_GRID, cnt = new Float32Array(G * G), tot = new Float32Array(G * G);
  const cx = new Int32Array(r.w), cy = new Int32Array(r.h);
  for (let x = 0; x < r.w; x++) cx[x] = Math.min(G - 1, Math.floor((x * G) / r.w));
  for (let y = 0; y < r.h; y++) cy[y] = Math.min(G - 1, Math.floor((y * G) / r.h)) * G;
  for (let y = 0; y < r.h; y++) {
    for (let x = 0; x < r.w; x++) {
      const i = ((r.y + y) * W + r.x + x) * 4, k = cy[y] + cx[x];
      tot[k]++;
      if (isSkin(d[i], d[i + 1], d[i + 2])) cnt[k]++;
    }
  }
  let p = state.maskProb[name];
  if (!p) p = state.maskProb[name] = Float32Array.from(cnt, (c, k) => (tot[k] ? c / tot[k] : 0));
  else for (let k = 0; k < p.length; k++) p[k] = MASK_BETA * p[k] + (1 - MASK_BETA) * (tot[k] ? cnt[k] / tot[k] : 0);
  const ratio = p.reduce((a, b) => a + b, 0) / p.length;
  let R = 0, Gs = 0, B = 0, ws = 0;
  for (let y = 0; y < r.h; y++) {
    for (let x = 0; x < r.w; x++) {
      const i = ((r.y + y) * W + r.x + x) * 4, w = ratio >= MIN_SKIN ? p[cy[y] + cx[x]] : 1;
      R += w * d[i]; Gs += w * d[i + 1]; B += w * d[i + 2]; ws += w;
    }
  }
  return ws > 1e-6 ? { rgb: [R / ws, Gs / ws, B / ws], skin: ratio } : null;
}

function grayPatch(d, W, r) {                      // hareket indeksi için seyrek gri örnekler
  const out = [];
  for (let y = r.y; y < r.y + r.h; y += 4) {
    for (let x = r.x; x < r.x + r.w; x += 4) {
      const i = (y * W + x) * 4;
      out.push(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
    }
  }
  return out;
}

// ------------------------------------------------------------------ kare işleme
// Her kamera karesinde çalışır: parlaklığı izler, 4 karede bir yüz arar (adım 2), bölge renklerini ve hareketi ölçer,
// yüz kırpıntısını alır (adım 3) ve yeterince kare biriktiyse modele pencere gönderir (adım 4).
function processFrame(tSec) {
  const v = els.video, W = els.work.width, H = els.work.height;
  if (!W || !H) return;
  const ctx = els.work.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(v, 0, 0, W, H);
  const d = ctx.getImageData(0, 0, W, H).data;

  state.frameTimes.push(tSec);
  while (state.frameTimes.length > 30) state.frameTimes.shift();
  let luma = 0, nl = 0;                            // kamera kilidinin görüntüyü karartıp karartmadığını izlemek için
  for (let i = 0; i < d.length; i += 64) { luma += d[i] + d[i + 1] + d[i + 2]; nl++; }
  state.lumaHist.push(luma / (3 * nl));
  while (state.lumaHist.length > 10) state.lumaHist.shift();

  let rgb = null, motion = 0, rois = null;
  const roiRaw = {};
  if (state.mode === "face") {
    if (state.frameNo++ % DETECT_EVERY === 0) {
      state.dc.tries++;
      const yn = state.detector !== "pico" && fd.ready && !fd.failed;
      let f = null;
      if (!yn || (state.detector === "karma" && tSec >= state.picoSkipUntil)) {
        f = detectFace(d, W, H, state.bbox);
        if (f) { applyDetection(f, tSec); state.picoMiss = 0; state.dc.pico++; }
        else if (++state.picoMiss >= PICO_MISS_MAX) state.picoSkipUntil = tSec + PICO_SKIP_SEC;
      }
      if (!f && yn) faceRequest(tSec);
    }
    if (state.bbox && tSec - state.lastDet > 1.5) { state.bbox = null; state.maskProb = {}; }   // yüz 1.5 s görünmedi
    if (state.bbox) {
      rois = {};
      const means = [];
      for (const [name, def] of Object.entries(ROI_DEFS)) {
        rois[name] = roiRect(state.bbox, def, W, H);
        const m = meanRgbSoft(d, W, rois[name], name);
        if (m) { means.push(m.rgb); roiRaw[name] = m; }
      }
      if (means.length) rgb = [0, 1, 2].map((c) => means.reduce((a, m) => a + m[c], 0) / means.length);
      const g = grayPatch(d, W, rois.full);
      if (state.prevGray && state.prevGray.length === g.length) {
        motion = g.reduce((a, v2, i) => a + Math.abs(v2 - state.prevGray[i]), 0) / g.length;
      }
      state.prevGray = g;
      if (!dl.failed) {
        dlCapture(tSec);
        if (quick.on) quickLive();
        else dlSchedule();
      }
    } else {
      state.prevGray = null;
    }
  } else {
    const r = { x: Math.round(W * 0.25), y: Math.round(H * 0.25), w: Math.round(W * 0.5), h: Math.round(H * 0.5) };
    const m = meanRgb(d, W, r, false);
    const covered = m && m[0] > 60 && m[0] > 1.3 * m[1] && m[0] > 1.3 * m[2];
    rgb = covered ? m : null;
    rois = { finger: r };
  }
  state.dc.frames++;
  if (state.mode === "face" && state.bbox) state.dc.face++;
  state.samples.push({ t: tSec, rgb, motion });
  if (state.raw.length < RAW_MAX) {            // teşhis için ham veri ("Ham veri indir")
    state.raw.push({ t: tSec, mode: state.mode, cam: camName(), rgb, motion, luma: state.lumaHist[state.lumaHist.length - 1],
      face: state.bbox ? Math.round(state.bbox.w) : 0, W,
      rois: Object.fromEntries(Object.entries(roiRaw).map(([k, m]) => [k, [...m.rgb.map((v) => +v.toFixed(3)), +m.skin.toFixed(3)]])) });
  }
  while (state.samples.length && tSec - state.samples[0].t > KEEP_SEC) state.samples.shift();
  drawOverlay(rois);
}

function drawOverlay(rois) {
  const c = els.overlay, box = els.stage.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  if (c.width !== Math.round(box.width * dpr)) { c.width = Math.round(box.width * dpr); c.height = Math.round(box.height * dpr); }
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, c.width, c.height);
  if (!rois) return;
  // object-fit: contain -> görüntünün kutudaki yeri
  const vw = els.work.width, vh = els.work.height;
  const s = Math.min(c.width / vw, c.height / vh), ox = (c.width - vw * s) / 2, oy = (c.height - vh * s) / 2;
  ctx.lineWidth = 2.5 * dpr;
  if (!DEV) {                                   // kullanıcıya yalnızca yüzün köşeleri (bölge kutuları geliştirici modunda)
    if (state.mode !== "face" || !state.bbox) return;
    const x = ox + state.bbox.x * s, y = oy + state.bbox.y * s, w = state.bbox.w * s, h = state.bbox.h * s, k = Math.min(w, h) * 0.18;
    ctx.strokeStyle = "rgba(255,255,255,.9)";
    ctx.lineWidth = 3 * dpr;
    ctx.lineCap = "round";
    ctx.beginPath();
    for (const [cx, cy, dx, dy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) {
      ctx.moveTo(cx, cy + dy * k); ctx.lineTo(cx, cy); ctx.lineTo(cx + dx * k, cy);
    }
    ctx.stroke();
    return;
  }
  if (state.mode === "face" && state.bbox) {
    ctx.strokeStyle = "rgba(255,255,255,.85)";
    ctx.strokeRect(ox + state.bbox.x * s, oy + state.bbox.y * s, state.bbox.w * s, state.bbox.h * s);
  }
  for (const [name, r] of Object.entries(rois)) {
    ctx.strokeStyle = ROI_COLORS[name] || "#ef4444";
    ctx.strokeRect(ox + r.x * s, oy + r.y * s, r.w * s, r.h * s);
  }
}

// ------------------------------------------------------------------ analiz (saniyede bir)
// Saniyede bir çalışır: tek ölçümde quickStep, canlıda analyzeStep; ardından teşhis satırını kaydeder.
function analyze() {
  const reason = quick.on ? quickStep() : analyzeStep();
  const dc = state.dc;
  state.diag.push({ t: state.t0 === null || !state.samples.length ? 0 : state.samples[state.samples.length - 1].t - state.t0,
    frames: dc.frames, face: dc.face, tries: dc.tries, hits: dc.hits, qmax: Math.round(dc.qmax), gate: reason || "olcum",
    det: state.detector, pico: dc.pico, yunet: dc.yunet, det_ms: Math.round(fd.ms), model: selectedModel.key, model_ms: dl.ms, hop: dlHopLive(), ...dl.win });
  if (state.diag.length > 3600) state.diag.shift();
  state.dc = { frames: 0, face: 0, tries: 0, hits: 0, qmax: 0, pico: 0, yunet: 0 };
}

// Canlı ölçüm: son 10 s'lik birleşik dalgayı süzer (adım 6), spektrumdan ve takipten nabzı bulur (adım 7), ekrana yazar.
// Dönüş: ölçüm yapılmadıysa nedeni ("kare_az", "yuz_yok", "isinma", "model_isinma"), yapıldıysa undefined
function analyzeStep() {
  if (state.mode === "face" && dl.failed) {      // model yoksa tahmin gösterme
    els.progressWrap.hidden = true;
    setHr(null);
    els.snr.textContent = els.conf.textContent = "--";
    setStatus("Model açılamadı, nabız ölçülemiyor — interneti kontrol edip ölçümü yeniden başlatın", "bad");
    return "model_hata";
  }
  const S = state.samples;
  if (S.length < 10) return "kare_az";
  const tEnd = S[S.length - 1].t;
  const win = S.filter((s) => s.t >= tEnd - WIN_SEC);
  const valid = win.filter((s) => s.rgb);
  const fps = (state.frameTimes.length - 1) / (state.frameTimes[state.frameTimes.length - 1] - state.frameTimes[0] || 1);
  els.fps.textContent = state.mode === "face" && dl.ms ? `${fps.toFixed(0)} fps · model ${dl.ms.toFixed(0)} ms${dl.ep === "webgpu" ? " (GPU)" : ` × ${dl.threads || 1}`}` : `${fps.toFixed(0)} fps`;

  const lostMsg = state.mode === "face" ? "Yüz bulunamadı — çerçeveye girin, ışığı artırın" : "Parmağınızı kamera ve flaşın üzerine koyun";
  if (valid.length < win.length * 0.7) {
    setStatus(lostMsg, "bad");
    return "yuz_yok";
  }
  const span = valid.length ? valid[valid.length - 1].t - valid[0].t : 0;
  if (span < MIN_SEC) {
    els.progressWrap.hidden = false;
    els.progress.style.width = `${Math.min(100, (100 * span) / MIN_SEC)}%`;
    const lock = !state.camLock ? "" : state.camLock === "yok"
      ? " · kamera ayarı kilitlenemedi, ışığı sabit tutun" : ` · kilitli: ${state.camLock}`;
    const hint = faceHint();
    setStatus(`Ölçülüyor… ${Math.ceil(MIN_SEC - span)} s${hint ? ` — ${hint}` : lock}`, "fair");
    return "isinma";
  }
  els.progressWrap.hidden = true;

  const t = valid.map((s) => s.t), rgb = valid.map((s) => s.rgb);
  let res, vit, tData = tEnd;                    // tData: ölçülen pencerenin gerçek sonu (model dalgası geriden gelir)
  if (state.mode === "face") {
    const ser = dlSeries(WIN_SEC), dspan = ser ? ser.t[ser.t.length - 1] - ser.t[0] : 0;
    if (dspan < MIN_SEC) {                         // model dalgası henüz 8 s'ye ulaşmadı
      earlyWave(ser);
      els.progressWrap.hidden = false;
      els.progress.style.width = `${Math.min(100, (100 * dspan) / MIN_SEC)}%`;
      setStatus(dl.ready ? "Model ölçüyor…" : "Model yükleniyor…", "fair");
      return "model_isinma";
    }
    const bvp = preprocessBvp(ser.x);
    res = { bvp, spec: spectrumBpm(bvp) };
    tData = ser.t[ser.t.length - 1];
    const long = dlSeries(KEEP_SEC);                // HRV ve kayan çizgi için son 20 s
    vit = { x: preprocessBvp(long.x), tEnd: long.t[long.t.length - 1] };
  } else {                                          // parmak: G ve R kanalından SNR'si yüksek olan
    // Kan arttıkça geçen ışık azalır: ham dalga ters yönlüdür. Atım tepeleri (HRV, kayan çizgi) için çevrilir;
    // spektrum, dolayısıyla nabız, işaretten etkilenmez.
    const cands = [1, 0].map((ch) => analyzeWindow(t, rgb, ch)).map((r) => ({ ...r, bvp: r.bvp.map((v) => -v) }));
    const snrOf = (r) => windowSnr(BPM_GRID, r.spec, BPM_GRID[r.spec.indexOf(Math.max(...r.spec))]);
    const best = snrOf(cands[0]) >= snrOf(cands[1]) ? 0 : 1;
    res = cands[best];
    const v20 = S.filter((s) => s.rgb && s.t >= tEnd - KEEP_SEC), r20 = analyzeWindow(v20.map((s) => s.t), v20.map((s) => s.rgb), [1, 0][best]);
    vit = { x: r20.bvp.map((v) => -v), tEnd: v20[0].t + (r20.n - 1) / DL_FS };
  }

  const m = valid.reduce((a, s) => a + s.motion, 0) / valid.length;
  const conf = state.mode === "face" ? motionConfidence(m, state.motionHist) : 1;
  state.motionHist.push(m);
  if (state.motionHist.length > 60) state.motionHist.shift();

  const hr = state.tracker.update(res.spec, 1, conf);
  const snr = windowSnr(BPM_GRID, res.spec, hr);
  const level = snrLevel(snr);
  const reliable = level !== "bad" && conf >= 0.4;
  const label = { good: "Sinyal iyi", fair: "Sinyal orta — hareketsiz kalın", bad: "Sinyal zayıf — ışığı artırın, kıpırdamayın" }[level];

  setHr(reliable ? hr : null, "canlı");
  els.snr.textContent = `${snr.toFixed(1)} dB`;
  els.conf.textContent = state.mode === "face" ? conf.toFixed(2) : "—";
  const hint = level === "good" ? "" : faceHint();     // sinyal zayıfsa olası nedeni söyle
  setStatus(conf < 0.4 ? "Hareket algılandı — sabit durun" : hint ? `${label} · ${hint}` : label,
    conf < 0.4 ? "fair" : level);

  state.log.push({ t: tEnd - state.t0, t_dalga: +(tData - state.t0).toFixed(2), hr, snr, conf, reliable, mode: state.mode, method: methodName(), cam: camName(), lock: state.camLock || "-" });
  state.lastBvp = res.bvp;
  els.csv.disabled = els.raw.disabled = false;
  els.reset.disabled = false;
  drawPlots(res.bvp, res.spec, hr, state.log.slice(state.sessionStartLogIndex).filter((r) => r.reliable !== false).map((r) => r.hr));
  showVitals(vit, reliable ? hr : null, snr, true);
}

// ------------------------------------------------------------------ çizim
function fitCanvas(c) {
  const dpr = window.devicePixelRatio || 1, r = c.getBoundingClientRect();
  if (c.width !== Math.round(r.width * dpr)) { c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr); }
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, c.width, c.height);
  return { ctx, w: c.width, h: c.height, dpr };
}

// Spektrum "Gelişmiş" kapalıyken çizilemez (tuval boyutu 0); açılınca son veriyle çizilir.
let lastPlots = null;
function drawAdvanced() {
  if (!lastPlots || !els.advanced.open) return;
  drawSpectrum(els.plotSpec, lastPlots.spec, lastPlots.hr);
}
function drawPlots(bvp, spec, hr, hrs) {
  lastPlots = { spec, hr, hrs };
  drawTrend();
  drawAdvanced();
}
function drawTrend() {                           // "Ölçüm boyunca nabız": en az iki güvenilir değer varsa
  const hrs = lastPlots?.hrs || [];
  els.trend.hidden = hrs.length < 2;
  if (!els.trend.hidden) drawLine(els.plotHist, hrs, { color: "#ef4444", labels: true, fill: true, pad: 4 });
}

function drawLine(c, y, { color, range, labels, fill, pad: padBpm = 0 } = {}) {
  const { ctx, w, h, dpr } = fitCanvas(c);
  if (y.length < 2) return;
  let lo = range ? range[0] : Math.min(...y) - padBpm, hi = range ? range[1] : Math.max(...y) + padBpm;
  if (range) { lo = Math.min(lo, ...y); hi = Math.max(hi, ...y); }
  const pad = 8 * dpr, left = labels ? 26 * dpr : 0, right = labels ? 8 * dpr : 0;
  const sy = (v) => h - pad - ((v - lo) / (hi - lo || 1)) * (h - 2 * pad);
  const sx = (i) => left + (i / (y.length - 1)) * (w - left - right);
  if (labels) {
    ctx.fillStyle = "#8b93a5";
    ctx.font = `${10 * dpr}px system-ui`;
    ctx.strokeStyle = "rgba(255,255,255,.06)";
    ctx.lineWidth = 1;
    for (const v of [hi, (hi + lo) / 2, lo]) {
      ctx.fillText(`${v.toFixed(0)}`, 2 * dpr, sy(v) + 3 * dpr);
      ctx.beginPath(); ctx.moveTo(left, sy(v)); ctx.lineTo(w - right, sy(v)); ctx.stroke();
    }
  }
  ctx.beginPath();
  y.forEach((v, i) => (i ? ctx.lineTo(sx(i), sy(v)) : ctx.moveTo(sx(i), sy(v))));
  if (fill) {                                   // çizginin altı yarı saydam dolgu
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "rgba(239,68,68,.28)");
    g.addColorStop(1, "rgba(239,68,68,0)");
    ctx.save();
    ctx.lineTo(sx(y.length - 1), h); ctx.lineTo(sx(0), h); ctx.closePath();
    ctx.fillStyle = g; ctx.fill();
    ctx.restore();
    ctx.beginPath();
    y.forEach((v, i) => (i ? ctx.lineTo(sx(i), sy(v)) : ctx.moveTo(sx(i), sy(v))));
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = 2 * dpr;
  ctx.lineJoin = "round";
  ctx.stroke();
  if (fill) {                                   // son değer noktası
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(sx(y.length - 1), sy(y[y.length - 1]), 3 * dpr, 0, 2 * Math.PI); ctx.fill();
  }
}

// ------------------------------------------------------------------ canlı nabız çizgisi, kalp, HRV / stres / sinyal kartları
// Kart hep ekranda (sonradan açılıp sayfayı kaydırmaz). Tek bir monitör gibi davranır: ızgara sürekli kayar, çizginin
// ucunda bir kalp gider. Ölçüm başlar başlamaz kalp düz çizgi üzerinde ilerler; model dalgası gelince aynı çizgi
// dalgalanmaya başlar (kesinti yok), nabız bulununca kalp kırmızıya döner ve dalgada bulunan her atımda atar.
// Model dalgası parça parça (her 1.3–3 s'de bir) gelir; kalp en son verinin wave.lag saniye gerisinden, gerçek
// zaman hızında (en çok ±%15 düzeltmeyle) ilerler. Veri gecikirse durmaz: çizgi yumuşakça düzleşir, gecikme payı
// büyür. Çizilmiş kısım bir daha değişmez (yeni parça geçmişi yeniden çizmez), yani ekranda sıçrama olmaz.
const WAVE_SEC = 5, WAVE_AMP = 2.6, HEAD_X = 0.84;
const HEART_PATH = typeof Path2D === "function"
  ? new Path2D("M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.1 0 3.6 1.1 4.6 2.6 1-1.5 2.6-2.6 4.6-2.6 3.8 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z")
  : null;
const WAVE_CAPTIONS = {
  idle: "Ölçüm başlayınca nabız dalgası burada akar",
  scan: "Nabız aranıyor · kıpırdamadan bekleyin",
  wave: "Nabız dalgası geliyor · nabız hesaplanıyor",
  beat: "Kalp, ölçülen her atımda atar",
  done: "Ölçümün son saniyeleri · noktalar atımlar",
};
const wave = {
  mode: "idle",            // idle (boşta) | scan (veri yok, akıyor) | live | ending (son veriye kadar akıp durur) | done
  x: [], t0: 0, latest: null, peaks: [], hasHr: false,   // son gelen dalga, veri saatinde
  synced: false, rampFrom: 0,                             // kalp veri saatine bağlandı mı; dalganın yumuşak başlangıcı
  head: 0, ct: 0, bt: [], bv: [], bb: [],                // kalbin anı; çizilmiş örnekler (zaman, değer, atım mı)
  raf: 0, last: 0, upd: 0, gap: 1.4, lag: 2.2, scroll: 0, beatAt: -1e9, lastBeatT: -1e9, size: null, revealAt: 0, resRaf: 0,
  gotHr: false,            // bu ölçümde nabız bulundu mu: bulunana kadar çizgi düz akar (dalga sonuçla başlar)
};

// Ölçüm başladı: kalp düz çizgide yürümeye başlar (eski sonuç sola kayarak çıkar)
function waveStart() {
  wave.gotHr = false;
  wave.mode = wave.latest === null ? "scan" : "live";
  waveCaption();
  waveLoop();
}

// Nabız henüz hesaplanmazken (~3 s model dalgasından sonra) gerçek dalga akmaya başlar; atım işaretlenmez.
function earlyWave(ser) {
  if (!ser || ser.x.length < 3 * DL_FS || !state.running) return;
  waveUpdate(preprocessBvp(ser.x), ser.t[ser.t.length - 1], [], true);
}
const vit = { last: null };
window.__rppgWave = wave; // tarayıcı testleri için
if (["localhost", "127.0.0.1"].includes(location.hostname)) {   // yerelde kamerasız animasyon denemesi için
  queueMicrotask(() => { window.__rppgWaveApi = { waveStart, waveUpdate, waveStop, waveIdle, setHr }; });
}

function waveUpdate(x, tEnd, peaks, live) {
  // nabız bulunana kadar dalga çizilmez: kalp kırmızı düz çizgide yürür; ilk sonuçla çizgi yumuşakça dalgalanır
  if (peaks.length) wave.gotHr = true;
  if (!wave.gotHr) return;
  const now = performance.now();
  if (wave.upd) wave.gap = 0.7 * wave.gap + 0.3 * Math.min(4, (now - wave.upd) / 1000);
  wave.upd = now;
  const starved = wave.synced && wave.latest !== null && wave.head > wave.latest;   // veri yetişmedi: payı büyüt
  const target = Math.min(4.5, Math.max(1.4, 1.2 * wave.gap + 0.5));
  wave.lag = starved ? Math.min(4.5, Math.max(target, wave.lag + 0.5)) : Math.max(target, wave.lag - 0.1);
  wave.x = x;
  wave.t0 = tEnd - (x.length - 1) / DL_FS;
  wave.latest = tEnd;
  wave.peaks = peaks.map((p) => wave.t0 + p / DL_FS);
  wave.hasHr = peaks.length > 0;
  const err = tEnd - wave.lag - wave.head;
  if (!wave.synced || err > 3.5 || err < -3) waveShift(tEnd - wave.lag);   // ilk veri ya da çok koptu
  if (live) { if (wave.mode !== "live") wave.mode = "live"; }
  else wave.mode = wave.head < tEnd ? "ending" : "done";
  waveCaption();
  waveLoop();
  if (wave.mode === "done") drawWave(now);
}

// Kalbi veri saatinde yeni bir ana taşır; çizilmiş kısım onunla birlikte kayar, ekranda iz kopmaz.
function waveShift(head) {
  const d = head - wave.head;
  for (let i = 0; i < wave.bt.length; i++) wave.bt[i] += d;
  wave.head = head;
  wave.ct += d;
  wave.rampFrom = Math.max(head, wave.t0);
  wave.synced = true;
}

function waveCaption() {
  const key = wave.mode === "done" ? "done" : wave.mode === "idle" ? "idle"
    : wave.latest === null ? "scan" : wave.hasHr ? "beat" : "wave";
  els.waveCap.textContent = WAVE_CAPTIONS[key];
  els.heart.classList.toggle("search", key === "scan");
}

// Dalganın t anındaki değeri: veri yoksa 0 (düz çizgi); başı yumuşak çıkar, veri bitince yumuşakça sıfıra iner.
function waveVal(t) {
  if (wave.latest === null || wave.x.length < 2 || t < wave.rampFrom) return 0;
  const n = wave.x.length, f = (t - wave.t0) * DL_FS;
  let v;
  if (f >= n - 1) v = wave.x[n - 1] * Math.exp(-(t - wave.latest) / 0.35);
  else { const i = Math.max(0, Math.floor(f)), r = f - i; v = wave.x[i] + r * (wave.x[i + 1] - wave.x[i]); }
  const a = Math.min(1, (t - wave.rampFrom) / 0.8);
  return v * a * a * (3 - 2 * a);
}

function waveLoop() {
  if (!wave.raf && wave.mode !== "idle" && wave.mode !== "done") { wave.last = 0; wave.raf = requestAnimationFrame(waveFrame); }
}

function waveFrame(now) {
  wave.raf = 0;
  const dt = wave.last ? Math.min(0.1, (now - wave.last) / 1000) : 0;
  wave.last = now;
  let rate = 1;
  if (wave.mode === "live" && wave.latest !== null) {
    const err = wave.latest - wave.lag - wave.head;          // > 0 geride: biraz hızlan; < 0 önde: yavaşla
    rate = 1 + Math.max(-0.15, Math.min(0.15, 0.12 * err));
  }
  let step = dt * rate;
  if (wave.mode === "ending") step = Math.min(step, wave.latest - wave.head);
  wave.head += step;
  wave.scroll += step;
  waveCommit();
  if (wave.mode === "ending" && wave.head >= wave.latest - 1e-6) { wave.mode = "done"; waveCaption(); }
  drawWave(now);
  if (wave.mode !== "done" && wave.mode !== "idle") wave.raf = requestAnimationFrame(waveFrame);
}

// Kalbin geçtiği örnekleri sabitler; içlerinde ölçülmüş bir atım varsa kalp atar.
function waveCommit() {
  const dt = 1 / DL_FS;
  while (wave.ct + dt <= wave.head) {
    const t = wave.ct + dt;
    let beat = false;
    if (wave.hasHr && t - wave.lastBeatT > 0.33) {
      for (const p of wave.peaks) if (p > wave.ct && p <= t) { beat = true; break; }
    }
    if (beat) { wave.lastBeatT = t; wave.beatAt = performance.now(); heartBeat(); }
    // veri yokken (yeni ölçümün başı) önceki dalga dikey kopmadan, yumuşakça düz çizgiye iner
    const v = wave.latest === null ? (wave.bv[wave.bv.length - 1] || 0) * 0.86 : waveVal(t);
    wave.bt.push(t); wave.bv.push(v); wave.bb.push(beat);
    wave.ct = t;
  }
  const keep = wave.head - HEAD_X * WAVE_SEC - 0.3;
  let k = 0;
  while (k < wave.bt.length && wave.bt[k] < keep) k++;
  if (k) { wave.bt.splice(0, k); wave.bv.splice(0, k); wave.bb.splice(0, k); }
}

function waveStop() {                            // ölçüm bitti: çizgi son veriye kadar akar, sonra durur
  if (wave.mode === "scan" || wave.latest === null) { waveIdle(true); return; }
  if (wave.mode === "live") { wave.mode = wave.head < wave.latest ? "ending" : "done"; waveCaption(); }
  if (wave.mode === "done") drawWave(performance.now());
}

// Boşta: düz çizgi, ucunda gri kalp. keepTrace: çizilmiş iz kalsın mı (ölçüm iptalinde silinir)
function waveIdle(keepTrace = false) {
  if (wave.raf) cancelAnimationFrame(wave.raf);
  Object.assign(wave, { mode: "idle", raf: 0, x: [], latest: null, peaks: [], hasHr: false, synced: false, gotHr: false });
  if (!keepTrace) { wave.bt = []; wave.bv = []; wave.bb = []; wave.ct = wave.head; }
  waveCaption();
  drawWave(performance.now());
}

function heartBeat() {
  els.heart.animate?.([{ transform: "scale(1)" }, { transform: "scale(1.3)", offset: 0.25 }, { transform: "scale(1)" }],
    { duration: 380, easing: "ease-out" });
}

function waveCanvas() {                          // tuval boyutu yalnızca boyut değişince ölçülür (her karede düzen hesabı yok)
  const c = els.plotBvp;
  if (!wave.size) {
    const dpr = Math.min(2, window.devicePixelRatio || 1), r = c.getBoundingClientRect();   // 3x ekranda çizim maliyeti kamerayı yavaşlatmasın
    wave.size = { w: Math.round(r.width * dpr), h: Math.round(r.height * dpr), dpr };
    c.width = wave.size.w; c.height = wave.size.h;
  }
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, wave.size.w, wave.size.h);
  return { ctx, ...wave.size };
}

function drawWave(now = performance.now()) {
  const { ctx, w, h, dpr } = waveCanvas();
  if (!w || !h) return;
  const hx = HEAD_X * w, sx = (t) => hx + ((t - wave.head) / WAVE_SEC) * w;
  const sy = (v) => h / 2 - (Math.max(-WAVE_AMP, Math.min(WAVE_AMP, v)) / WAVE_AMP) * (h / 2 - 14 * dpr);
  // ölçüm bitti ve sonuç var: çizginin sonundaki kalp yerinde büyür, sayı içinde belirir, dalga biraz soluklaşır
  const res = waveResult();
  if (!res) wave.revealAt = 0;
  else if (!wave.revealAt) wave.revealAt = now;
  const p = res ? easeOut(Math.min(1, (now - wave.revealAt) / REVEAL_MS)) : 0;
  ctx.globalAlpha = 1 - 0.35 * p;
  // monitör ızgarası: dikey çizgiler 0.5 s aralıkla çizgiyle birlikte kayar
  ctx.lineWidth = 1;
  ctx.strokeStyle = "rgba(239,68,68,.08)";
  ctx.beginPath();
  const s = wave.scroll, g0 = Math.ceil((s - HEAD_X * WAVE_SEC) * 2) / 2;
  for (let g = g0; g <= s + (1 - HEAD_X) * WAVE_SEC; g += 0.5) {
    const x = Math.round(hx + ((g - s) / WAVE_SEC) * w) + 0.5;
    ctx.moveTo(x, 0); ctx.lineTo(x, h);
  }
  for (let k = 1; k < 4; k++) { const y = Math.round((k * h) / 4) + 0.5; ctx.moveTo(0, y); ctx.lineTo(w, y); }
  ctx.stroke();
  // kalbin önü: henüz çizilmemiş, soluk kesikli taban çizgisi
  ctx.setLineDash([4 * dpr, 6 * dpr]);
  ctx.strokeStyle = "rgba(139,147,165,.25)";
  ctx.beginPath(); ctx.moveTo(hx + 14 * dpr, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();
  ctx.setLineDash([]);
  // çizilmiş iz + kalbin anına kadar ara değer (her karede pürüzsüz)
  const vh = wave.mode === "idle" || wave.latest === null ? (wave.bv[wave.bv.length - 1] || 0) : waveVal(wave.head);
  const path = new Path2D();
  const n = wave.bt.length;
  if (n) {
    path.moveTo(sx(wave.bt[0]), sy(wave.bv[0]));
    for (let i = 1; i < n; i++) path.lineTo(sx(wave.bt[i]), sy(wave.bv[i]));
    path.lineTo(hx, sy(vh));
  } else { path.moveTo(0, sy(0)); path.lineTo(hx, sy(0)); }
  const live = wave.mode !== "idle";            // ölçüm boyunca (hazırlık dahil) çizgi kırmızı; boşta gri
  const grad = ctx.createLinearGradient(0, 0, hx, 0);
  grad.addColorStop(0, live ? "rgba(239,68,68,0)" : "rgba(139,147,165,0)");
  grad.addColorStop(0.35, live ? "rgba(239,68,68,.55)" : "rgba(139,147,165,.35)");
  grad.addColorStop(1, live ? "#ff7a7a" : "rgba(170,178,195,.7)");
  ctx.lineJoin = ctx.lineCap = "round";
  if (live) {                                   // parlama: geniş yarı saydam çizgi (shadowBlur telefonda yavaş)
    ctx.strokeStyle = "rgba(239,68,68,.16)";
    ctx.lineWidth = 7 * dpr;
    ctx.stroke(path);
  }
  ctx.strokeStyle = grad;
  ctx.lineWidth = 2.4 * dpr;
  ctx.stroke(path);
  // ölçülen atımlar: tepelerde küçük noktalar
  ctx.fillStyle = "rgba(255,255,255,.6)";
  for (let i = 0; i < n; i++) {
    if (!wave.bb[i]) continue;
    ctx.beginPath(); ctx.arc(sx(wave.bt[i]), sy(wave.bv[i]) - 8 * dpr, 2 * dpr, 0, 2 * Math.PI); ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (!res) { drawHeart(ctx, hx, sy(vh), dpr, now); return; }
  const big = Math.min(h * 0.88, 2 * (w - hx) - 4 * dpr);          // sağ kenara taşmasın
  drawResultHeart(ctx, res, p, hx, sy(vh) + (h / 2 + 2 * dpr - sy(vh)) * p, 22 * dpr + (big - 22 * dpr) * p, now);
  if (!wave.resRaf) wave.resRaf = requestAnimationFrame(() => { wave.resRaf = 0; if (wave.mode === "done") drawWave(); });
}

const REVEAL_MS = 750;
const easeOut = (x) => 1 - (1 - x) ** 3;
// Ekrandaki kesin sonuç (sayı), yoksa null. Tek ölçüm hesaplanırken ara değer ("yaklaşık") sonuç sayılmaz.
function waveResult() {
  const val = els.hr.textContent;
  return wave.mode === "done" && wave.hasHr && !quick.on && /^\d+$/.test(val) ? val : null;
}

// Sonuç kalbi: p (0→1) ile çizginin sonunda yerinde büyür; yerleşince ölçülen nabız hızında atar, sayı içinde yazar.
function drawResultHeart(ctx, val, p, x, y, size, now) {
  if (!HEART_PATH) return;
  const bpm = Number(val), period = 60000 / Math.max(30, Math.min(220, bpm));
  if (p >= 1) {
    const ph = ((now - wave.revealAt - REVEAL_MS) % period) / period;
    size *= 1 + 0.07 * Math.exp(-ph * 9) * Math.min(1, ph * 30);
  }
  ctx.save();
  ctx.translate(x - size / 2, y - size * 0.55);
  ctx.scale(size / 24, size / 24);
  ctx.fillStyle = `rgba(239,68,68,${0.12 + 0.1 * p})`;           // hale
  ctx.save(); ctx.translate(12, 12.5); ctx.scale(1.18, 1.18); ctx.translate(-12, -12.5); ctx.fill(HEART_PATH); ctx.restore();
  ctx.fillStyle = "#ff4d4d";
  ctx.fill(HEART_PATH);
  ctx.restore();
  const a = Math.max(0, Math.min(1, (p - 0.45) / 0.55));
  if (!a) return;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `800 ${Math.round(size * 0.33)}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.fillText(val, x, y - size * 0.07);
  ctx.font = `700 ${Math.round(size * 0.12)}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.fillStyle = "rgba(255,255,255,.85)";
  ctx.fillText("BPM", x, y + size * 0.17);
  ctx.restore();
}

function drawHeart(ctx, x, y, dpr, now) {
  const red = wave.mode !== "idle";              // ölçüm boyunca kırmızı; atım yalnızca ölçülen dalgadan gelir
  let k = 1;
  const since = now - wave.beatAt;
  if (since < 420) k += 0.45 * Math.exp(-since / 110) * Math.min(1, since / 40);   // atım: hızlı büyüyüp söner
  else if (wave.mode === "scan" || (wave.mode === "live" && !wave.hasHr)) k += 0.07 * Math.sin((now / 1800) * 2 * Math.PI);
  const size = 22 * dpr * k;
  if (!HEART_PATH) { ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(x, y, 4 * dpr, 0, 2 * Math.PI); ctx.fill(); return; }
  ctx.save();
  ctx.translate(x - size / 2, y - size * 0.55);
  ctx.scale(size / 24, size / 24);
  if (red) {                                    // hale
    ctx.fillStyle = `rgba(239,68,68,${(wave.hasHr ? 0.18 : 0.1) + 0.25 * Math.max(0, k - 1)})`;
    ctx.save(); ctx.translate(12, 12.5); ctx.scale(1.45, 1.45); ctx.translate(-12, -12.5); ctx.fill(HEART_PATH); ctx.restore();
  }
  ctx.fillStyle = red ? "#ff4d4d" : "#596173";
  ctx.fill(HEART_PATH);
  ctx.restore();
}

// v: { x: z-puanlı dalga (30 Hz), tEnd }. hr null ise (sinyal zayıf) atım ve HRV aranmaz.
// Kayan dalgayı ve atımları çizer, sinyal düzeyini gösterir, atımlardan HRV ve stres hesaplatır (deneysel).
function showVitals(v, hr, snr, live) {
  if (!v || v.x.length < 2) return;
  waveUpdate(v.x, v.tEnd, hr ? findPeaks(v.x, DL_FS, hr) : [], live);
  const lvl = snrLevel(snr);
  els.mSig.textContent = { good: "İyi", fair: "Orta", bad: "Zayıf" }[lvl];
  els.mSigBars.className = `bars ${lvl}`;
  els.mSigBars.dataset.n = snr > 6 ? 4 : snr > 3 ? 3 : lvl === "fair" ? 2 : 1;
  const h = hr ? hrvFromBvp(v.x, DL_FS, hr) : null;
  if (h || !live) vit.last = h;                 // canlıda son geçerli değer soluk kalır; bitmiş ölçümde eski değer kalmaz
  renderHrv(vit.last, live && !h);
}

// HRV (RMSSD) ve stres kartlarını doldurur; geçerli değer yoksa "--" gösterir.
function renderHrv(h, stale) {
  els.metrics.classList.toggle("stale", Boolean(h && stale));
  if (!h) {
    els.mHrv.textContent = els.mStress.textContent = "--";
    els.mHrvSub.textContent = state.running || state.starting ? "atımlar sayılıyor…" : vit.empty ? "ms" : "yeterli temiz atım yok";
    els.mStress.dataset.level = "";
    els.mStressMark.hidden = true;
    return;
  }
  const s = stressLevel(h.rmssd);
  els.mHrv.textContent = Math.round(h.rmssd);
  els.mHrvSub.textContent = `ms · ${h.beats} atım`;
  els.mStress.textContent = s.label;
  els.mStress.dataset.level = s.key;
  els.mStressMark.hidden = false;
  els.mStressMark.style.left = `${(100 * stressScore(h.rmssd)).toFixed(0)}%`;
}

// Kartlar ve dalga boşa döner (gizlenmez: düzen kaymasın). Ölçüm başlarken/sürerken çağrılırsa çizgi akmaya devam eder.
function clearVitals() {
  const keep = state.running || state.starting;
  if (keep) Object.assign(wave, { x: [], latest: null, peaks: [], hasHr: false, synced: false, gotHr: false, gap: 1.4, upd: 0 });
  else waveIdle(false);
  if (keep && wave.mode !== "idle" && wave.mode !== "done") { wave.mode = "scan"; waveCaption(); }
  vit.last = null;
  vit.empty = true;
  renderHrv(null, false);
  vit.empty = false;
  els.mSig.textContent = "--";
  els.mSigBars.className = "bars";
  delete els.mSigBars.dataset.n;
  els.metrics.classList.remove("stale");
  els.trend.hidden = true;
}

function drawSpectrum(c, p, hr) {
  const { ctx, w, h, dpr } = fitCanvas(c);
  const mx = Math.max(...p), g0 = BPM_GRID[0], g1 = BPM_GRID[BPM_GRID.length - 1];
  const sx = (bpm) => ((bpm - g0) / (g1 - g0)) * w;
  ctx.fillStyle = "#8b93a5";
  ctx.font = `${10 * dpr}px system-ui`;
  for (const b of [60, 90, 120, 150, 180]) ctx.fillText(`${b}`, sx(b) - 8 * dpr, h - 2 * dpr);
  ctx.strokeStyle = "#f97316";
  ctx.lineWidth = 2 * dpr;
  ctx.beginPath();
  p.forEach((v, i) => {
    const x = sx(BPM_GRID[i]), y = h - 14 * dpr - (v / mx) * (h - 20 * dpr);
    i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  });
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,.6)";
  ctx.lineWidth = 1 * dpr;
  ctx.beginPath();
  ctx.moveTo(sx(hr), 0);
  ctx.lineTo(sx(hr), h - 14 * dpr);
  ctx.stroke();
}

// ------------------------------------------------------------------ yapay zekâ (derin öğrenme) hattı
// Eğitimdeki ön işlemeyle aynı: yüz kutusu merkez sabit x1.5 büyütülür, 72x72'ye küçültülür (ham RGB, 0–255),
// kareler zaman damgalarına göre 30 fps'lik sabit ızgaraya doğrusal enterpole edilir. Model 161 karelik
// pencereden 160 örneklik nabız dalgası verir; pencereler yarı örtüşür (80 kare ≈ 2.7 s'de bir) ve Hann
// ağırlıklarıyla birleştirilir. Sonuç klasik hattaki gibi detrend + bant geçiren + spektrum + takipten geçer.
const DL_SIZE = 72, DL_T = 160, DL_HOP = 80, DL_FS = 30, DL_BOX = 1.5, DL_KEEP_SEC = 12, DL_MAX_GAP = 0.35;
// Canlı ölçümde model adımı (kare). 40 kare sonucu tazeler (60 MCD kesitinde gösterim anı hatası 2.89 -> 2.75 BPM,
// p < 0.001; doğru pencereyle doğruluk aynı), ama çıkarım yükü 2 kat: model yavaşsa (> 600 ms) 80'e dönülür.
// ?hop=N elle sabitler.
const DL_HOP_PARAM = Number(params.get("hop")) ? Math.min(160, Math.max(20, Number(params.get("hop")))) : 0;
const DL_HOP_FAST = 40, DL_SLOW_MS = 600;
const dlHopLive = () => DL_HOP_PARAM || (dl.ms > DL_SLOW_MS ? DL_HOP : DL_HOP_FAST);
// Kırpma kutusu eğitimdeki gibi (rPPG-Toolbox: 30 karede bir yüz bulma, arada sabit) ~1 s sabit tutulur. Her karede
// kayan kutu, modelin görmediği yapay bir hareket ekler. Yüz kutunun %20'sinden fazla kayarsa beklemeden güncellenir.
const DL_BOX_SEC = 1.0, DL_BOX_MOVE = 0.2;
// Hızlı ölçüm: model kayıt sırasında da çalışır, kayıt bitince yalnızca kalan pencereler hesaplanır. Nabız, kayan 10 s
// pencerelerdeki takibin medyanı. Art arda iki pencere QUICK_LIVE_MAX_MS'yi aşarsa kare düşmesin diye
// QUICK_REST_SEC ara verilip yeniden denenir (yavaşlık açılıştan olabilir); yetişmeyen pencereler kayıttan sonra hesaplanır.
// Sinyal iyi ve art arda iki tahmin uyumluysa 20 s beklenmez. Test videolarında bu kural 20 s'lik ölçüm kadar doğru;
// herkes için sabit 12-14 s ise telefon/USB'de büyük hataları artırıyor (results/olcum_suresi/SONUCLAR.md).
// Araştırma kaydı: hızlı ölçümün 60 s'lik hâli; açık onayla kırpıntılar, kutular ve zamanlar bellekte tutulur.
// Kullanıcı indirirse dosya dışa çıkar; elle girilen seyrek BPM'ler dalga biçimi eğitim etiketi değildir.
const QUICK_SEC = 20, REC_SEC = 60, QUICK_KEEP_SEC = 75, QUICK_MIN_LUMA = 45, QUICK_MAX_LUMA = 235, QUICK_MIN_SNR = -1;
const QUICK_LIVE_MAX_MS = 1200, QUICK_REST_SEC = 4, QUICK_EARLY_SEC = 12, QUICK_EARLY_SNR = 3, QUICK_EARLY_DIFF = 2;
// 20 s sonunda sinyal zayıfsa ölçüm bitmez, en çok QUICK_MAX_SEC'e uzar: son 20 s'lik pencere eşiği geçip art arda iki tahmin
// uyuşunca biter. Eşik aynıdır; test videolarında sonuçsuz ölçüm telefon/USB'de %20 -> %11 (results/zayif_sinyal/SONUCLAR.md).
const QUICK_MAX_SEC = 30;
const quick = { on: false, phase: "", queue: [], t0: null, total: 0, sec: QUICK_SEC, record: false, done: false, t0Epoch: 0, refSamples: [],
  nextK: null, prevHr: null, agree: false, ext: false, gap: false, slow: 0, restUntil: 0 };   // sıradaki pencere, önceki tahmin, boşluk, art arda yavaş pencere
window.__rppgQuick = quick; // tarayıcı testleri için
const dl = { model: selectedModel.key, worker: null, ready: false, failed: "", busy: false, gen: 0, frames: [], t0: null, nextK: null,
  acc: new Map(), ms: 0, canvas: null, box: null, boxT: 0, boxUpdates: 0,
  win: { run: 0, jump: 0, nomem: 0, gap: 0, expo: 0 } };   // teşhis: model pencereleri çalıştı / geride kalıp atlandı / bellekte yok / boşluk / pozlama telafisi yapıldı
window.__rppgDl = dl; // tarayıcı testleri için

// Arka uç: wasm (işlemci) ya da WebGPU (ekran kartı). İlk açılışta WebGPU varsa ikisi de aynı kısa denemeyle ölçülür
// (dl_worker.js bench); WebGPU en az GPU_GAIN kat hızlıysa ona geçilir. Seçim tarayıcıda hatırlanır (EP_KEY);
// WebGPU sonradan açılamazsa wasm'a dönülür. ?ep=wasm|webgpu ile zorlanır.
const EP_KEY = selectedModel.key === "tur5" ? "rppg.ep" : `rppg.ep.${selectedModel.key}`, GPU_GAIN = 1.5;
const forcedEp = ["wasm", "webgpu"].includes(params.get("ep")) ? params.get("ep") : "";
const savedEp = () => { try { return localStorage.getItem(EP_KEY) || ""; } catch { return ""; } };
const saveEp = (ep) => { try { localStorage.setItem(EP_KEY, ep); } catch { /* gizli sekme */ } };

// Adım 4 — modeli açar: kayıtlı arka ucu (wasm/WebGPU) seçer, önceki deneme başarısızsa baştan dener.
function dlInit() {
  if (dl.failed) {                              // önceki deneme başarısız: Başlat'a yeniden basılınca baştan dene
    dl.worker?.terminate();
    Object.assign(dl, { worker: null, ready: false, failed: "", busy: false });
  }
  if (dl.worker) return;
  const saved = savedEp();
  const ep = forcedEp || (saved === "webgpu" ? "webgpu" : "wasm");
  dl.compare = !forcedEp && !saved && "gpu" in navigator;
  dlStart(ep);
}

// Model iş parçacığını (dl_worker.js) başlatır ve verilen arka uçla modeli yüklemesini ister.
function dlStart(ep) {
  try {
    dl.worker = new Worker("dl_worker.js", { type: "module" });
  } catch (e) {
    dl.failed = "bu tarayıcı modeli çalıştıramıyor";
    return;
  }
  dl.ep = ep;
  dl.worker.onmessage = dlMessage;
  dl.worker.onerror = (e) => { dl.failed = e.message || "model yüklenemedi"; dl.busy = false; };
  dl.worker.postMessage({ type: "load", ep, bench: dl.compare, model: selectedModel.key });
}

function dlTryGpu() {                          // arka planda WebGPU denemesi; ölçüm wasm ile sürer
  let w;
  try { w = new Worker("dl_worker.js", { type: "module" }); } catch { saveEp("wasm"); return; }
  w.onmessage = (e) => {
    const m = e.data;
    if (m.type === "error") { w.terminate(); dl.bench.webgpu = m.message; saveEp("wasm"); return; }
    if (m.type !== "ready") return;
    dl.bench.webgpu = Math.round(m.bench_ms);
    if (!(m.bench_ms * GPU_GAIN < dl.bench.wasm)) { w.terminate(); saveEp("wasm"); return; }
    saveEp("webgpu");
    const swap = () => {                        // pencereler arasında (worker boşken) değiştir
      if (dl.busy) { setTimeout(swap, 50); return; }
      dl.worker.terminate();
      dl.worker = w;
      w.onmessage = dlMessage;
      dl.ep = "webgpu";
      dl.ms = 0;
    };
    swap();
  };
  w.postMessage({ type: "load", ep: "webgpu", bench: true, model: selectedModel.key });
}

// Model iş parçacığından gelen mesajlar: "ready" (yüklendi), "error" (hata), "bvp" (bir pencerenin nabız dalgası).
function dlMessage(e) {
  const m = e.data;
  if (m.type === "ready") {
    dl.ready = true; dl.proto = m.proto || 1; dl.threads = m.threads || 1;
    if (dl.compare) { dl.compare = false; dl.bench = { wasm: Math.round(m.bench_ms) }; dlTryGpu(); }
  } else if (m.type === "error" && !dl.ready && dl.ep === "webgpu") {   // kayıtlı WebGPU artık açılmıyor: wasm
    dl.worker.terminate();
    saveEp("wasm");
    dlStart("wasm");
  } else if (m.type === "error") {
    dl.failed = m.message;
    dl.busy = false;
    if (quick.on && quick.phase === "hesap") quickFail(`Model çalışmadı (${dl.failed}); tekrar deneyin`);
  }
  else if (m.type === "bvp") {
    dl.busy = false;
    dl.ms = m.ms;
    if (m.expo) dl.win.expo++;
    if (m.gen === dl.gen) dlAddBvp(m.k0, m.bvp, quick.on);
    quick.slow = m.ms > QUICK_LIVE_MAX_MS ? quick.slow + 1 : 0;
    if (quick.slow >= 2 && dl.frames.length) quick.restUntil = dl.frames[dl.frames.length - 1].t + QUICK_REST_SEC;
    if (quick.on) { if (quick.phase === "hesap") { quickWave(); quickNext(); } else if (m.gen === dl.gen) quickInterim(m.k0 + DL_T); }
    else dlSchedule();
  }
}

// Yeni ölçüm için kırpıntıları ve birleşik dalgayı siler; geç gelen eski sonuçlar gen numarasıyla ayıklanır.
function dlReset() {
  dl.gen++;
  dl.frames = [];
  dl.t0 = null;
  dl.nextK = null;
  dl.acc.clear();
  dl.box = null;
}

// Adım 3 — yüz kutusunu x1.5 büyütür, ~1 s sabit tutar, tam çözünürlüklü kareden 72x72 RGB kırpıntı alıp belleğe ekler.
function dlCapture(tSec) {
  const v = els.video, b = state.bbox, vw = v.videoWidth, vh = v.videoHeight, sc = vw / els.work.width;
  if (!dl.canvas) {
    dl.canvas = document.createElement("canvas");
    dl.canvas.width = dl.canvas.height = DL_SIZE;
  }
  const cur = { size: Math.max(b.w, b.h) * DL_BOX * sc, cx: (b.x + b.w / 2) * sc, cy: (b.y + b.h / 2) * sc };
  const B = dl.box;
  if (!B || tSec - dl.boxT >= DL_BOX_SEC || Math.hypot(cur.cx - B.cx, cur.cy - B.cy) > DL_BOX_MOVE * B.size ||
      Math.abs(cur.size / B.size - 1) > DL_BOX_MOVE) {
    dl.box = cur;
    dl.boxT = tSec;
    dl.boxUpdates++;
  }
  const { size, cx, cy } = dl.box;
  const x0 = Math.max(0, cx - size / 2), y0 = Math.max(0, cy - size / 2);
  const x1 = Math.min(vw, cx + size / 2), y1 = Math.min(vh, cy + size / 2);
  if (x1 - x0 < 8 || y1 - y0 < 8) return;
  const ctx = dl.canvas.getContext("2d", { willReadFrequently: true });
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";            // alan ortalamasına yakın küçültme (eğitimde INTER_AREA)
  ctx.drawImage(v, x0, y0, x1 - x0, y1 - y0, 0, 0, DL_SIZE, DL_SIZE);
  const d = ctx.getImageData(0, 0, DL_SIZE, DL_SIZE).data, px = new Uint8Array(DL_SIZE * DL_SIZE * 3);
  for (let i = 0, j = 0; j < px.length; i += 4, j += 3) { px[j] = d[i]; px[j + 1] = d[i + 1]; px[j + 2] = d[i + 2]; }
  dl.frames.push({ t: tSec, px, b: [Math.round(cx), Math.round(cy), Math.round(size)] });
  if (dl.t0 === null) dl.t0 = tSec;
  const keep = quick.on ? QUICK_KEEP_SEC : DL_KEEP_SEC;
  while (dl.frames.length && tSec - dl.frames[0].t > keep) dl.frames.shift();
}

// Adım 4 (canlı) — 161 karelik yeni pencere dolduysa 30 fps'ye hizalama planını çıkarır ve pencereyi modele gönderir.
function dlSchedule() {
  if (!dl.ready || dl.busy || dl.frames.length < 2 || dl.t0 === null) return;
  const F = dl.frames, kLast = Math.floor((F[F.length - 1].t - dl.t0) * DL_FS);
  if (dl.nextK === null) dl.nextK = Math.max(DL_T, Math.ceil((F[0].t - dl.t0) * DL_FS) + DL_T);
  if (kLast < dl.nextK) return;
  const hop = dlHopLive();
  const kEnd = kLast - dl.nextK > hop ? kLast : dl.nextK;   // geride kaldıysa en yeniye atla
  if (kEnd !== dl.nextK) dl.win.jump++;
  const k0 = kEnd - DL_T, T = DL_T + 1;
  dl.nextK = kEnd + hop;
  if (dl.t0 + k0 / DL_FS < F[0].t) { dl.win.nomem++; return; }  // pencerenin başı artık bellekte yok
  // 30 fps ızgaraya enterpolasyon planı burada (yalnızca zaman damgaları), tensörün doldurulması worker'da (dl_pack.js)
  const plan = planWindow(F, dl.t0, k0, T, DL_FS, DL_MAX_GAP);
  if (!plan) { dl.win.gap++; return; }                        // yüz kayboldu / kare atlandı: bu pencereyi geç
  dl.win.run++;
  const px = F.slice(plan.lo, plan.hi + 1).map((f) => f.px);  // ~162 kırpıntı (~2.5 MB) kopyalanır, kareler bellekte kalır
  dl.busy = true;
  if (dl.proto < 2) {                                         // sürüm geçişi: önbellekten eski worker geldi
    // v10 worker hazır tensör (frames), v11 worker kırpıntı + plan bekliyor; ikisi de "proto" bildirmiyor: ikisini de gönder
    const frames = packWindow(px, plan.ia, plan.w, T, DL_SIZE * DL_SIZE);
    dl.worker.postMessage({ type: "run", frames, px, ia: plan.ia, w: plan.w, T, k0, gen: dl.gen },
      [frames.buffer, plan.ia.buffer, plan.w.buffer]);
    return;
  }
  dl.worker.postMessage({ type: "run", px, ia: plan.ia, w: plan.w, T, k0, gen: dl.gen }, [plan.ia.buffer, plan.w.buffer]);
}

// Adım 5 — pencerenin dalgasını normalize edip Hann (sin²) ağırlığıyla birleşik dalgaya ekler: pencere ortası ağır basar.
function dlAddBvp(k0, bvp, keepAll = false) {
  let m = 0, s = 0;
  for (const v of bvp) m += v;
  m /= bvp.length;
  for (const v of bvp) s += (v - m) ** 2;
  s = Math.sqrt(s / bvp.length) || 1;
  for (let i = 0; i < bvp.length; i++) {
    const w = Math.sin((Math.PI * (i + 0.5)) / bvp.length) ** 2, k = k0 + i, e = dl.acc.get(k) || [0, 0];
    e[0] += (w * (bvp[i] - m)) / s;
    e[1] += w;
    dl.acc.set(k, e);
  }
  if (keepAll) return;
  const kMin = k0 + bvp.length - 20 * DL_FS;
  for (const k of dl.acc.keys()) if (k < kMin) dl.acc.delete(k);
}

// Adım 5 — son winSec saniyenin birleşik nabız dalgası (30 Hz): ağırlıklı toplam / toplam ağırlık.
function dlSeries(winSec) {
  if (!dl.acc.size) return null;
  const ks = [...dl.acc.keys()].sort((a, b) => a - b), kMax = ks[ks.length - 1];
  const t = [], x = [];
  for (const k of ks) {
    if (k <= kMax - winSec * DL_FS) continue;
    const [v, w] = dl.acc.get(k);
    if (w < 0.1) continue;                      // pencere kenarındaki çok düşük ağırlıklı örnekler
    t.push(dl.t0 + k / DL_FS);
    x.push(v / w);
  }
  return x.length ? { t, x } : null;
}

// ------------------------------------------------------------------ hızlı ölçüm
// Tek ölçümü (20 s) ya da araştırma kaydını (60 s) başlatır; kaydı onaysız başlatmaz.
function quickStart(record = false) {
  if (state.running || state.mode !== "face") return;
  if (record && AUTOTEST === null && !window.confirm(
    "Araştırma kaydı 60 saniye boyunca tam video yerine 72×72 yüz kırpıntılarını geçici olarak bellekte tutar. " +
    "İndirdiğiniz dosya kırpıntıların yanında zamanları, yüz kutularını, BPM sonuçlarını ve temel kamera/tarayıcı bilgilerini içerir. " +
    "Dosya yalnızca siz indirirseniz oluşturulur ve hassas yüz verisi sayılır. " +
    "Kayıt sırasında oksimetrede gördüğünüz BPM değerlerini zaman damgasıyla ekleyebilirsiniz. " +
    "Bu işlem veriyi yüklemez ve tek başına eğitim etiketi üretmez. Yalnız kendinizin veya açıkça izin veren kişinin kaydını alın. Devam edilsin mi?"
  )) return;
  quick.on = true;
  quick.phase = "kayit";
  quick.t0 = null;
  quick.record = record;
  quick.sec = record ? REC_SEC : QUICK_SEC;
  quick.refSamples = [];
  quick.nextK = quick.prevHr = null;
  quick.gap = quick.agree = quick.ext = false;
  quick.slow = quick.restUntil = 0;
  if (record) {
    els.refBox.hidden = false;
    els.refIn.value = "";
    els.refStats.textContent = "Kayıt başladıktan sonra oksimetrede görünen BPM değerlerini birkaç kez ekleyebilirsiniz; her örnek zaman damgasıyla saklanır.";
  }
  syncButtons();
  window.scrollTo({ top: 0, behavior: "smooth" });
  start();
}

// Kayıt sırasında saniyede bir: ilerleme ve yüz durumu. Süre kamera kilitlenip ölçüm sıfırlandıktan sonra sayılır.
function quickStep() {
  if (quick.phase !== "kayit") return "hizli_hesap";
  const F = dl.frames;
  if (dl.failed) { quickFail(`Model açılamadı (${dl.failed}); interneti kontrol edip tekrar deneyin`); return "hizli_hata"; }
  if (!F.length || !state.camLock) {
    setStatus(state.camLock ? "Yüz aranıyor…" : "Kamera ayarlanıyor…", "fair");
    return "hizli_kayit";
  }
  if (quick.t0 === null) {                     // ön koşul: yüz bulunmuş ve ışık yeterli olmadan sayım başlamaz
    const luma = meanLuma();
    if (!state.bbox) { setStatus("Yüzünüzü çerçeveye alın", "fair"); return "hizli_kayit"; }
    if (luma < QUICK_MIN_LUMA) { setStatus("Işık yetersiz — yüzünüze önden ışık gelsin", "bad"); return "hizli_kayit"; }
    if (luma > QUICK_MAX_LUMA) { setStatus("Görüntü çok parlak — doğrudan güneşten uzaklaşın", "bad"); return "hizli_kayit"; }
    quick.t0 = F[F.length - 1].t;
    quick.t0Epoch = Date.now();
    dl.frames = F.slice(-1);                    // sayım bu kareden başlar; öncesi (yüz aranırken) atılır
    quick.nextK = Math.ceil((quick.t0 - dl.t0) * DL_FS);
  }
  const span = F[F.length - 1].t - quick.t0;
  els.progressWrap.hidden = false;
  if (span >= quick.sec && !quick.record && !quick.ext) {   // sinyal zayıf: vazgeçmek yerine ölçümü uzat
    const e = quickEstimate();
    if (e && snrLevel(e.snr) === "bad") {
      quick.ext = true;
      quick.sec = QUICK_MAX_SEC;
      quick.prevHr = null;
      quick.agree = false;
      els.progressWrap.classList.add("busy");     // çubuk geri sarılmaz, dolu kalıp parıldar
    }
  }
  els.progress.style.width = quick.ext ? "100%" : `${Math.min(100, (100 * span) / quick.sec)}%`;
  const hint = faceHint();
  if (state.bbox) setStatus(`${quick.record ? "Kayıt" : quick.ext ? "Sinyal zayıf, ölçüm uzatıldı" : "Ölçülüyor"}: ${quick.record ? "" : "en çok "}${Math.ceil(Math.max(0, quick.sec - span))} s — ${hint || "kıpırdamayın, konuşmayın"}`, "fair");
  else setStatus("Yüz bulunamadı — çerçeveye girin, ışığı artırın", "bad");
  if (span >= quick.sec) quickCompute();
  return "hizli_kayit";
}

// Kayıt sırasında sıradaki model penceresi (araştırma kaydında çalışmaz: orada bütün kareler öncelikli)
function quickLive() {
  if (quick.phase !== "kayit" || quick.record || quick.nextK === null || !dl.ready || dl.busy) return;
  const F = dl.frames, k0 = quick.nextK;
  if (F[F.length - 1].t < quick.restUntil) return;
  if (Math.floor((F[F.length - 1].t - dl.t0) * DL_FS) < k0 + DL_T) return;
  quick.nextK += dlHopLive();
  if (!quickRun(k0)) quick.gap = true;
}

function quickRun(k0) {                         // tek pencereyi modele gönderir; yüzün kaybolduğu bölümde false
  const F = dl.frames, T = DL_T + 1, plan = planWindow(F, dl.t0, k0, T, DL_FS, DL_MAX_GAP);
  if (!plan) return false;
  const px = F.slice(plan.lo, plan.hi + 1).map((f) => f.px);
  dl.busy = true;
  dl.worker.postMessage({ type: "run", px, ia: plan.ia, w: plan.w, T, k0, gen: dl.gen }, [plan.ia.buffer, plan.w.buffer]);
  return true;
}

// Birleşik dalgadan tek nabız: kayan 10 s pencerelerdeki takibin medyanı. Dalga 10 s'den kısaysa (yalnızca ara değer
// için) bütün dalganın spektrumu; 8 s'den de kısaysa null.
function quickEstimate() {
  const ser = dlSeries(quick.ext ? QUICK_SEC : QUICK_KEEP_SEC), n = WIN_SEC * DL_FS;   // uzatılan ölçümde yalnızca son 20 s
  if (!ser || ser.x.length < MIN_SEC * DL_FS) return null;
  const bvp = preprocessBvp(ser.x), whole = spectrumBpm(bvp), trk = new OnlineHRTracker(), hrs = [];
  for (let s = 0; s + n <= bvp.length; s += DL_FS) hrs.push(trk.update(spectrumBpm(bvp.slice(s, s + n)), 1, 1));
  const full = hrs.length > 0;
  if (!full) hrs.push(trk.update(whole, 1, 1));
  const tail = hrs.slice(Math.min(3, hrs.length - 1)).sort((a, b) => a - b);   // takipçinin ilk saniyeleri hariç
  const hr = tail[Math.floor(tail.length / 2)];
  return { hr, snr: windowSnr(BPM_GRID, whole, hr), bvp, whole, hrs, full, span: ser.t[ser.t.length - 1] - ser.t[0], tEnd: ser.t[ser.t.length - 1] };
}

// Art arda iki tahmin uyuşuyor mu? Her yeni model penceresinden sonra bir kez çağrılır.
function quickAgree(e) {
  quick.agree = quick.prevHr !== null && Math.abs(e.hr - quick.prevHr) <= QUICK_EARLY_DIFF;
  quick.prevHr = e.hr;
}

// Kayıt sürerken her model penceresinden sonra: ara değer ve dalga; sinyal iyi ve değer oturduysa ölçüm biter.
function quickInterim(kEnd) {
  const e = quickEstimate();
  if (!e) { earlyWave(dlSeries(QUICK_KEEP_SEC)); return; }
  const ok = snrLevel(e.snr) !== "bad";
  setHr(ok ? e.hr : null, "yaklaşık");
  drawPlots(e.bvp, e.whole, e.hr, e.hrs);
  showVitals({ x: e.bvp, tEnd: e.tEnd }, ok ? e.hr : null, e.snr, true);
  if (!e.full) return;
  const sec = dl.t0 + kEnd / DL_FS - quick.t0;
  quickAgree(e);
  if (sec >= QUICK_EARLY_SEC && quick.agree && e.snr > (quick.ext ? QUICK_MIN_SNR : QUICK_EARLY_SNR) && !quick.gap && state.bbox) quickCompute(true);
}

// Hesap sürerken her yeni pencereden sonra dalga beslenir (kalp durmaz); büyük sayı ve kartlar değişmez.
function quickWave() {
  const e = quickEstimate();
  if (e?.full) quickAgree(e);
  if (e) waveUpdate(e.bvp, e.tEnd, snrLevel(e.snr) !== "bad" ? findPeaks(e.bvp, DL_FS, e.hr) : [], true);
}

// Kayıt bitti (20 s doldu ya da erken bitiş): kamerayı kapatır, kalan pencereleri sıraya koyup hesaplatır.
function quickCompute(early = false) {
  quick.phase = "hesap";
  const F = dl.frames.slice();                  // stop() düğmeleri de "Hesaplanıyor…" durumuna geçirir
  stop(true);                                   // kamera kapanır; kırpıntılar, hesaplanmış dalga ve model kalır
  dl.frames = F;
  const kLast = Math.floor((F[F.length - 1].t - dl.t0) * DL_FS), hop = quick.record ? DL_HOP : dlHopLive();
  quick.queue = [];
  if (!early) for (let k0 = quick.nextK; k0 + DL_T <= kLast; k0 += hop) quick.queue.push(k0);
  quick.total = quick.queue.length;
  if (!quick.total && !dl.busy && !dl.acc.size) { quickFail("Kayıt çok kısa; tekrar deneyin"); return; }
  // kayıt bitti: çubuk geri sarılmaz (yeniden ölçüyor gibi görünüyordu), dolu kalır ve "hesaplanıyor" parıltısı gösterir
  els.progressWrap.hidden = false;
  els.progressWrap.classList.add("busy");
  els.progress.style.width = "100%";
  setStatus("Sonuç hesaplanıyor…", "fair");
  const go = () => {
    if (quick.phase !== "hesap") return;
    if (dl.failed) quickFail(`Model açılamadı (${dl.failed})`);
    else if (!dl.ready) setTimeout(go, 200);
    else if (!dl.busy) quickNext();             // meşgulse süren pencerenin sonucu quickNext'i çağırır
  };
  go();
}

// Sıradaki pencereyi modele gönderir; sıra bittiyse sonucu yazdırır (quickFinish).
function quickNext() {
  while (quick.queue.length) {
    const k0 = quick.queue.shift();
    if (quickRun(k0)) return;                   // yüzün kaybolduğu bölüm: pencere atlanır, sıradakine geçilir
  }
  quickFinish();
}

// Adım 7 (tek ölçüm) — son nabzı ve sinyal kalitesini ekrana yazar, geçmişe ekler; sinyal zayıfsa sayı göstermez.
function quickFinish() {
  const e = quickEstimate();
  if (!e || e.span < WIN_SEC - 1 / DL_FS - 1e-6) { quickFail("Yüz kaydın çoğunda bulunamadı; ışığı artırıp tekrar deneyin"); return; }
  const { hr, snr, bvp, whole, hrs, span, tEnd } = e;
  const level = quick.ext && !quick.agree ? "bad" : snrLevel(snr);   // uzatılan ölçümde tahminler uyuşmadıysa gösterme
  const reliable = level !== "bad";
  setHr(reliable ? hr : null, "sonuç");
  els.snr.textContent = `${snr.toFixed(1)} dB`;
  els.progressWrap.hidden = true;
  setStatus({ good: "Sinyal iyi", fair: "Sinyal orta — tekrar ölçmek iyi olur",
    bad: "Sinyal zayıf, sonuç gösterilmedi — ışığı artırıp tekrar ölçün" }[level], level);
  quick.done = !quick.record;                   // ana düğme "Tekrar ölç" olur
  const entry = { t: span, hr, snr, conf: 1, mode: "face", method: quick.record ? "model (kayıt)" : "model (hızlı)", cam: camName(),
    lock: state.camLock || "-", reliable, at: new Date().toISOString() };
  state.log.push(entry);
  const at = addHistory({ hr, kind: quick.record ? "kayıt" : "hızlı", cam: entry.cam, reliable });
  if (reliable && !quick.record) askContext(hr, at);
  if (quick.record) {                           // kırpıntılar indirilene kadar bellekte (yeni ölçüm silmez)
    state.rec = { frames: dl.frames.slice(), t0: quick.t0, t0Epoch: quick.t0Epoch, entry, cam: entry.cam, lock: entry.lock,
      video: [els.video.videoWidth, els.video.videoHeight], at: entry.at, refSamples: quick.refSamples.slice() };
    els.recDl.disabled = false;
  }
  showRef();
  state.lastBvp = bvp;
  els.csv.disabled = els.reset.disabled = false;
  drawPlots(bvp, whole, hr, hrs);
  showVitals({ x: bvp, tEnd }, reliable ? hr : null, snr, false);
  quickEnd();
}

// Ölçüm sonuçsuz bitti: kamerayı kapatır, ara değeri siler ve nedeni yazar.
function quickFail(msg) {
  if (state.running) stop(true);
  clearInterim();
  setStatus(msg, "bad");
  els.progressWrap.hidden = true;
  quickEnd();
}

function clearInterim() {                        // yarım kalan ölçümün ara değeri sonuç gibi ekranda kalmasın
  setHr(null);
  lastPlots = null;
  clearVitals();
}

function quickEnd() {
  els.progressWrap.classList.remove("busy");
  quick.on = false;
  quick.phase = "";
  quick.queue = [];
  quick.record = false;
  quick.refSamples = [];
  dl.frames = [];
  dl.acc.clear();
  dl.t0 = null;
  syncButtons();
  if (wave.mode === "done") drawWave();          // hesap bitti: çizgideki sonuç etiketi artık çizilebilir
}

// ------------------------------------------------------------------ kamera
// Otomatik pozlama / beyaz dengesi / odak, karelerin parlaklığını ve rengini nabız
// sinyalinden (~%0.5) çok daha büyük oranda sürekli değiştirir (bkz. rppg/camera.py).
// Destekleyen tarayıcıda (Android Chrome) o anki değerlerinde sabitlenir.
// Kilitten sonra parlaklık belirgin değişirse ayar otomatiğe geri alınır.
const meanLuma = () => state.lumaHist.reduce((a, b) => a + b, 0) / (state.lumaHist.length || 1);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function cameraErrorMessage(error) {
  const messages = {
    NotAllowedError: "kamera izni verilmedi. Tarayıcı adres çubuğundaki kilit simgesinden kamera iznini açın.",
    PermissionDeniedError: "kamera izni verilmedi. Tarayıcı ayarlarından bu siteye kamera izni verin.",
    NotFoundError: "kullanılabilir kamera bulunamadı.",
    DevicesNotFoundError: "kullanılabilir kamera bulunamadı.",
    NotReadableError: "kamera başka bir uygulama tarafından kullanılıyor olabilir. Diğer kamera uygulamalarını kapatıp yeniden deneyin.",
    TrackStartError: "kamera başlatılamadı. Kamerayı kullanan diğer uygulamaları kapatıp yeniden deneyin.",
    OverconstrainedError: "seçilen kamera bu görüntü ayarlarını desteklemiyor. Diğer kamerayı deneyin.",
    ConstraintNotSatisfiedError: "seçilen kamera bu görüntü ayarlarını desteklemiyor. Diğer kamerayı deneyin.",
    SecurityError: "kamera erişimi güvenli bağlantı gerektiriyor. Sayfayı HTTPS üzerinden açın.",
    AbortError: "kamera başlatma işlemi kesildi. Biraz bekleyip yeniden deneyin.",
  };
  return messages[error?.name] || error?.message || "beklenmeyen bir tarayıcı hatası oluştu.";
}

// Adım 1 — beyaz dengesini ve odağı kilitler (pozlama değil): kameranın kendi ayarı rengi değiştirip nabzı bozmasın.
// Kilit görüntüyü karartır ya da patlatırsa otomatiğe geri döner.
async function lockCamera(track) {
  const caps = track.getCapabilities?.() || {}, cur = track.getSettings?.() || {};
  const want = [
    ["whiteBalanceMode", { whiteBalanceMode: "manual", ...(cur.colorTemperature ? { colorTemperature: cur.colorTemperature } : {}) }],
    ["focusMode", { focusMode: "manual", ...(cur.focusDistance ? { focusDistance: cur.focusDistance } : {}) }],
  ];
  // Pozlama kilitlenmez: telefonlarda manuel pozlama görüntüyü karartıyor ve otomatiğe dönüş
  // her cihazda çalışmıyor (sahada görüldü). Pozlama değişimlerine karşı ışık sabit tutulmalı.
  const locked = [];
  for (const [key, c] of want) {
    if (!caps[key]?.includes?.("manual")) continue;
    const before = meanLuma();
    try {
      await track.applyConstraints({ advanced: [c] });
      if (track.getSettings?.()[key] !== "manual") continue;
      await wait(700);
      const ratio = meanLuma() / (before || 1);
      if (ratio < 0.8 || ratio > 1.25) {           // görüntü karardı / patladı: geri al
        await track.applyConstraints({ advanced: [{ [key]: "continuous" }] }).catch(() => {});
        continue;
      }
      locked.push(key);
    } catch { /* bu ayar desteklenmiyor */ }
  }
  const names = { exposureMode: "pozlama", whiteBalanceMode: "beyaz dengesi", focusMode: "odak" };
  return locked.length ? locked.map((k) => names[k]).join(", ") : "yok";
}

// Önizleme: yüz modunda ölçüm bitince kamera kapanmaz; görüntü akar ama analiz yapılmaz. "Tekrar ölç" yeniden izin
// ve açılış beklemeden başlar. Pil ve gizlilik için PREVIEW_MAX_MS sonra, sekme gizlenince, mod ya da kamera değişince
// kapanır. Parmak modunda flaş ısınmasın diye kamera hemen kapanır.
const PREVIEW_MAX_MS = 120000;
function keepPreview() {
  state.preview = true;
  state.camLock = "";
  els.stage.classList.add("preview");
  const track = state.track;
  for (const key of ["whiteBalanceMode", "focusMode"]) {     // önizlemede ışığa yeniden uysun; yeni ölçüm baştan kilitler
    if (track?.getSettings?.()[key] === "manual") track.applyConstraints({ advanced: [{ [key]: "continuous" }] }).catch(() => {});
  }
  clearTimeout(state.previewTimer);
  state.previewTimer = setTimeout(() => { if (state.preview && !state.running) closeCamera(); }, PREVIEW_MAX_MS);
}
function closeCamera() {
  clearTimeout(state.previewTimer);
  state.preview = false;
  state.stream?.getTracks().forEach((t) => t.stop());
  state.stream = null;
  state.track = null;
  state.camLock = "";
  els.video.srcObject = null;
  els.placeholder.hidden = false;
  els.stage.classList.remove("running", "preview");
}

// Adım 1 — kamerayı açar (640x480, 30 fps, ön/arka), yüz bulucuyu ve modeli yükler, her kare için processFrame'i,
// saniyede bir analyze'ı çalıştırır.
async function start() {
  if (state.running || state.starting) return;
  if (!navigator.mediaDevices?.getUserMedia) {
    if (quick.on) quickEnd();
    setStatus("Bu tarayıcı kameraya erişemiyor (HTTPS gerekli)", "bad");
    return;
  }
  state.starting = true;
  const facingMode = state.mode === "face" ? state.facing : "environment";
  const reuse = state.preview && state.mode === "face" && state.previewFacing === facingMode && state.track?.readyState === "live";
  clearTimeout(state.previewTimer);
  state.preview = false;
  els.stage.classList.remove("preview");
  try {
    if (!reuse) {
      closeCamera();
      setStatus("Kamera başlatılıyor…", "fair");
      state.previewFacing = facingMode;
      state.stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode, width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } },
        audio: false,
      });
      state.track = state.stream.getVideoTracks()[0];
      if (!state.track) throw new Error("kamera akışı görüntü içermiyor.");
      els.video.srcObject = state.stream;
      await els.video.play();
      if (!els.video.videoWidth) await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => finish(new Error("kameradan görüntü alınamadı. Kamera iznini ve bağlantısını kontrol edip yeniden deneyin.")), 12000);
        const finish = (error) => {
          clearTimeout(timeout);
          els.video.removeEventListener("loadedmetadata", onReady);
          els.video.removeEventListener("error", onError);
          error ? reject(error) : resolve();
        };
        const onReady = () => finish();
        const onError = () => finish(new Error("kameradan görüntü alınamadı. Kamerayı kapatıp yeniden deneyin."));
        els.video.addEventListener("loadedmetadata", onReady, { once: true });
        els.video.addEventListener("error", onError, { once: true });
        if (els.video.videoWidth) finish();
      });
    }

    const vw = els.video.videoWidth, vh = els.video.videoHeight, s = WORK_MAX / Math.max(vw, vh);
    els.work.width = Math.round(vw * s);
    els.work.height = Math.round(vh * s);
    // görüntü kutusunun boyutu sabit kalır (video içine sığdırılır): kamera açılınca sayfa kaymasın

    state.torch = false;
    if (state.mode === "finger") {
      try {
        const caps = state.track.getCapabilities?.() || {};
        if (caps.torch) {
          await state.track.applyConstraints({ advanced: [{ torch: true }] });
          state.torch = true;
        }
      } catch { /* flaş desteklenmiyor */ }
    }

    if (state.mode === "face") {
      dlInit();
      try {
        await loadFaceDetector();
      } catch {
        throw new Error("yüz dedektörü yüklenemedi. İnternet bağlantısını kontrol edip yeniden deneyin.");
      }
    }
    resetMeasurement();
    state.camLock = "";
    state.lumaHist = [];
    state.raw = [];
    navigator.wakeLock?.request("screen").then((w) => (state.wakeLock = w)).catch(() => {});   // ekran kararmasın
    const track = state.track;
    setTimeout(async () => {          // pozlama önce sahneye otursun, sonra kilitle ve baştan ölç
      if (!state.running || state.track !== track) return;
      state.camLock = await lockCamera(track);
      if (state.running && state.track === track) resetMeasurement();
    }, LOCK_AFTER_MS);
    state.sessionStartLogIndex = state.log.length;
    quick.done = false;
    state.running = true;
    state.t0 = null;
    state.clock = null;
    els.placeholder.hidden = true;
    els.stage.classList.add("running");
    waveStart();
    syncButtons();
    setStatus(state.mode === "finger" && !state.torch ? "Flaş açılamadı — aydınlık ortamda deneyin" : "Başlıyor…", "fair");

    const onFrame = (now, meta) => {
      if (!state.running) return;
      // tek bir saat kullan: varsa karenin kendi zamanı (mediaTime), yoksa çağrı zamanı
      if (state.clock === null) state.clock = meta?.mediaTime > 0 ? "media" : "now";
      const t = state.clock === "media" ? meta.mediaTime : now / 1000;
      if (state.t0 === null) state.t0 = t;
      processFrame(t);
      schedule();
    };
    const schedule = () => {
      if (els.video.requestVideoFrameCallback) els.video.requestVideoFrameCallback(onFrame);
      else requestAnimationFrame((now) => onFrame(now));
    };
    schedule();
    state.timer = setInterval(analyze, 1000);
  } catch (error) {
    state.running = false;
    state.wakeLock?.release().catch(() => {});
    state.wakeLock = null;
    closeCamera();
    waveIdle(true);
    syncButtons();
    if (quick.on) quickEnd();
    els.progressWrap.hidden = true;
    setStatus(`Kamera başlatılamadı: ${cameraErrorMessage(error)}`, "bad");
  } finally {
    state.starting = false;
  }
}

function stop(keepStatus = false) {
  state.running = false;
  state.wakeLock?.release().catch(() => {});
  state.wakeLock = null;
  els.raw.disabled = !state.raw.length;
  clearInterval(state.timer);
  if (state.mode === "face" && state.stream) keepPreview();   // yüz modunda kamera açık kalır, analiz durur
  else closeCamera();
  els.stage.classList.remove("running");
  els.progressWrap.hidden = true;
  drawOverlay(null);
  if (!(quick.on && quick.phase === "hesap")) waveStop();   // tek ölçüm hesaplanırken kalp yürümeye devam eder
  syncButtons();
  if (quick.on && !keepStatus) {                     // kullanıcı kaydı yarıda durdurdu: sonuç yok
    clearInterim();
    quickEnd();
    els.refBox.hidden = !DEV || !state.refs.length;
    setStatus("Ölçüm iptal edildi");
    return;
  }
  const avg = avgHr(), measured = state.log.length > state.sessionStartLogIndex;
  if (!keepStatus) {                                 // büyük sayı son anlık değer değil, oturumun ortalaması
    setHr(avg, "ortalama");
    if (avg !== null) {
      const L = lastReliable(), level = snrLevel(L.reduce((a, r) => a + r.snr, 0) / L.length);
      setStatus(level === "good" ? "Ölçüm bitti — sinyal iyi" : "Ölçüm bitti — sinyal orta", level);
    } else setStatus(measured ? "Ölçüm bitti — güvenilir sonuç yok" : "Sonuç çıkmadan durduruldu", measured ? "bad" : "");
    if (measured) showRef();
  }
  const session = state.log.slice(state.sessionStartLogIndex).filter((r) => !/^model \(/.test(r.method));
  const live = session.length;
  if (!keepStatus && live >= 10 && !quick.on) {
    const recent = session.slice(-20);
    const reliable = recent.filter((r) => r.reliable !== false);
    if (reliable.length >= 10) {
      const allReliable = reliable.length === recent.length;
      const at = addHistory({ hr: avg, kind: "canlı", cam: recent.at(-1).cam, reliable: allReliable });
      if (allReliable) askContext(avg, at);
    }
  }
}

// ------------------------------------------------------------------ ölçüm sırasında yönlendirme
// Yüz kutusu (pico ölçeği) karenin kısa kenarına göre: MCD masaüstü kameralarında ~0.3, telefon kol boyunda ~0.4–0.5.
// Küçük yüzde cilt pikseli az, sinyal gürültülü; kenara taşan yüzde kırpıntı eksik kalır.
const FACE_MIN = 0.18, FACE_MAX = 0.8, LOW_FPS = 20;
function faceHint() {
  if (state.mode !== "face" || !state.bbox) return "";
  const W = els.work.width, H = els.work.height, b = state.bbox, r = b.w / Math.min(W, H), luma = meanLuma();
  if (luma < QUICK_MIN_LUMA) return "ışık yetersiz, yüzünüze önden ışık gelsin";
  if (luma > QUICK_MAX_LUMA) return "görüntü çok parlak";
  // Loşta kamera pozlamayı uzatıp 30 yerine ~15 kare verir; görüntü eşiği geçecek kadar aydınlık olsa da nabız bozulur.
  const ft = state.frameTimes, fps = ft.length > 15 ? (ft.length - 1) / (ft[ft.length - 1] - ft[0] || 1) : 30;
  if (fps < LOW_FPS) return `kamera yavaşladı (${fps.toFixed(0)} kare/sn), ışığı artırın`;
  if (r < FACE_MIN) return "telefonu yüzünüze yaklaştırın";
  if (r > FACE_MAX) return "telefonu biraz uzaklaştırın";
  const m = 0.75 * b.w * (DL_BOX - 1);             // model kutusu (x1.5) kareden taşıyorsa
  if (b.x - m < 0 || b.y - m < 0 || b.x + b.w + m > W || b.y + b.h + m > H) return "yüzünüzü ortalayın";
  return "";
}

// ------------------------------------------------------------------ ölçüm geçmişi (bu tarayıcıda; hiçbir yere gönderilmez)
const HIST_KEY = "rppg.gecmis", HIST_MAX = 50;
const loadHistory = () => { try { return JSON.parse(localStorage.getItem(HIST_KEY) || "[]"); } catch { return []; } };
function saveHistory(h) {
  try { localStorage.setItem(HIST_KEY, JSON.stringify(h.slice(-HIST_MAX))); } catch { /* gizli sekme / dolu */ }
  renderHistory(h);
}
function addHistory(r) {
  const h = loadHistory(), at = new Date().toISOString();
  h.push({ at, model: selectedModel.key, hr: Math.round(r.hr), kind: r.kind, cam: r.cam, reliable: r.reliable !== false });
  saveHistory(h);
  return at;
}

// Sonuçtan sonra "Ölçerken durumunuz?": seçim geçmişteki kayda eklenir, bilgi cümlesi buna göre çıkar (hr_info.js).
let ctxFor = null;                               // sorunun ait olduğu ölçüm: { hr, at }
function askContext(hr, at) {
  ctxFor = { hr, at };
  els.ctxButtons.forEach((b) => b.setAttribute("aria-pressed", "false"));
  els.ctxInfo.textContent = "";
  els.ctx.hidden = false;
}
function pickContext(key) {
  if (!ctxFor) return;
  els.ctxButtons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.ctx === key)));
  els.ctxInfo.textContent = hrInfo(ctxFor.hr, key);
  const h = loadHistory(), r = h.find((x) => x.at === ctxFor.at);
  if (r) { r.ctx = key; saveHistory(h); }         // geçmiş bu arada temizlendiyse kayıt yoktur
}
const KIND_LABEL = { "hızlı": "tek ölçüm", "canlı": "canlı", "kayıt": "araştırma" };   // saklanan tür adları değişmedi
function renderHistory(h = loadHistory()) {
  els.histList.replaceChildren(...h.slice().reverse().map((r) => {
    const li = document.createElement("li"), d = new Date(r.at);
    const when = `${d.toLocaleDateString("tr-TR", { day: "2-digit", month: "2-digit" })} ${d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}`;
    const ref = r.ref ? ` · cihaz ${r.ref} (${r.hr - r.ref >= 0 ? "+" : ""}${r.hr - r.ref})` : "";
    li.innerHTML = `<span></span><b></b>`;
    li.firstChild.textContent = `${when} · ${KIND_LABEL[r.kind] || r.kind} · ${r.cam}${CONTEXT_LABEL[r.ctx] ? ` · ${CONTEXT_LABEL[r.ctx]}` : ""}${ref}`;
    li.lastChild.textContent = r.reliable ? `${r.hr} BPM` : `(${r.hr}) güvenilmez`;
    return li;
  }));
  if (!h.length) els.histList.innerHTML = "<li><span>Henüz ölçüm yok</span></li>";
}

// Araştırma kaydı (.rppgrec): "RPPGREC1" + başlık uzunluğu (uint32, little-endian) + JSON başlık + kırpıntılar
// (n x 72 x 72 x 3 uint8, RGB). Okuyucu: scripts/import_own.py.
function downloadRec() {
  const r = state.rec;
  if (!r) return;
  const F = r.frames, head = { model: selectedModel.key, format: "rppg-rec-1", version: VERSION, at: r.at, t0_epoch_ms: r.t0Epoch, ua: navigator.userAgent,
    cam: r.cam, lock: r.lock, video: r.video, size: DL_SIZE, box_coef: DL_BOX, detector: state.detector, ep: dl.ep, n: F.length,
    t: F.map((f) => +(f.t - r.t0).toFixed(4)), box: F.map((f) => f.b),
    result: { hr: r.entry.hr, snr: r.entry.snr, reliable: r.entry.reliable }, ref_bpm: r.entry.ref ?? null,
    ref_samples: r.refSamples || [] };
  const hb = new TextEncoder().encode(JSON.stringify(head)), pre = new Uint8Array(12);
  pre.set(new TextEncoder().encode("RPPGREC1"));
  new DataView(pre.buffer).setUint32(8, hb.length, true);
  saveFile(`rppg_kayit_${stamp()}.rppgrec`, [pre, hb, ...F.map((f) => f.px)], "application/octet-stream");
  state.rec = null;
  els.recDl.disabled = true;
  els.refStats.textContent = "İndirme başlatıldı; geçici yüz kırpıntıları uygulama belleğinden silindi.";
}

// ------------------------------------------------------------------ referans cihazla karşılaştırma (oksimetre / saat)
// Her ölçümden sonra cihazın gösterdiği nabız girilir; son ölçüme (canlıda son 20 s ortalamasına) eklenir, CSV'ye yazılır.
function showRef() {
  if (!DEV) return;                               // cihazla karşılaştırma araştırma içindir; normal kullanıcı görmez
  els.refBox.hidden = false;
  els.refIn.value = "";
  refStats();
}

function saveRef() {
  const v = Number(els.refIn.value);
  if (!(v >= 30 && v <= 220)) return;
  if (quick.on && quick.record && quick.phase === "kayit") {
    if (quick.t0Epoch <= 0 || quick.t0 === null) {
      els.refStats.textContent = "Önce yüz bulunup 60 saniyelik kayıt başlamalı; sonra BPM örneği ekleyin.";
      return;
    }
    const tSec = (Date.now() - quick.t0Epoch) / 1000;
    if (tSec < 0 || tSec > quick.sec) {
      els.refStats.textContent = "Bu BPM örneği 60 saniyelik kayıt aralığının dışında.";
      return;
    }
    quick.refSamples.push({ t_sec: Number(tSec.toFixed(3)), at: new Date().toISOString(), bpm: v });
    els.refIn.value = "";
    els.refIn.blur();
    els.refStats.textContent = `${quick.refSamples.length} zaman damgalı BPM örneği eklendi. Her girişte oksimetrede o anda görünen değeri kullanın.`;
    return;
  }
  if (!state.log.length) return;
  const last = state.log[state.log.length - 1];
  if (last.reliable === false) { setStatus("Son ölçüm güvenilir değil; cihazla karşılaştırmaya eklenmedi", "bad"); return; }
  const isQuick = last.method === "model (hızlı)" || last.method === "model (kayıt)";
  const app = isQuick ? last.hr : avgHr();
  if (app === null) { setStatus("Bu oturumda güvenilir canlı ölçüm yok", "bad"); return; }
  state.refs.push({ at: new Date().toISOString(), ref: v, app, kind: isQuick ? "hızlı" : "canlı", cam: last.cam,
    reliable: last.reliable !== false, snr: last.snr });
  last.ref = v;
  const h = loadHistory();
  if (h.length) { h[h.length - 1].ref = v; saveHistory(h); }
  els.refIn.value = "";
  els.refIn.blur();
  refStats();
}

function refStats() {
  const R = state.refs;
  const samples = state.rec?.refSamples || [];
  if (!R.length) {
    els.refStats.textContent = samples.length
      ? `${samples.length} zaman damgalı BPM örneği kayıt dosyasına eklendi. Bunlar PPG dalgası/eğitim etiketi değildir.`
      : "Ölçüm bitince cihazdaki değeri yazıp Kaydet'e basın.";
    return;
  }
  const e = R.map((r) => Math.abs(r.app - r.ref)), last = R[R.length - 1];
  const mae = e.reduce((a, b) => a + b, 0) / e.length, p5 = (100 * e.filter((x) => x <= 5).length) / e.length;
  els.refStats.textContent = `Son: uygulama ${last.app.toFixed(0)} / cihaz ${last.ref} (fark ${(last.app - last.ref).toFixed(1)}) · ` +
    `${R.length} ölçüm, ortalama fark ${mae.toFixed(1)} BPM, %${p5.toFixed(0)}'i ±5 içinde` +
    (samples.length ? ` · ayrıca ${samples.length} zaman damgalı kayıt örneği` : "");
}

function resetMeasurement() {
  dlReset();
  state.samples = [];
  state.maskProb = {};
  state.tracker.reset();
  state.motionHist = [];
  state.bbox = null;
  state.lastDet = 0;
  state.frameNo = 0;
  state.prevGray = null;
  state.frameTimes = [];
  setHr(null);
  clearVitals();
  els.snr.textContent = els.conf.textContent = "--";
}

const lastReliable = () => state.log.slice(state.sessionStartLogIndex).filter((r) => r.reliable !== false).slice(-20);

function avgHr() {
  const last = lastReliable();
  return last.length ? last.reduce((a, r) => a + r.hr, 0) / last.length : null;
}

function setMode(mode) {
  if (state.starting) return;
  if (mode === state.mode) return;
  const wasRunning = state.running;
  if (wasRunning) stop();
  closeCamera();
  state.mode = mode;
  quick.done = false;                           // önceki modun sonucu yeni modda kalmasın
  setHr(null);
  clearVitals();
  setStatus("Hazır");
  els.modeFace.classList.toggle("on", mode === "face");
  els.modeFinger.classList.toggle("on", mode === "finger");
  syncButtons();
  els.modeFace.setAttribute("aria-selected", mode === "face");
  els.modeFinger.setAttribute("aria-selected", mode === "finger");
  applyFacing();
  els.stage.classList.toggle("finger", mode === "finger");
  els.placeholderText.textContent = mode === "face"
    ? "Yüzünüzü çerçeveye alın, iyi aydınlatılmış bir yerde hareketsiz durun."
    : "Parmak ucunuzu arka kamerayı ve flaşı kapatacak şekilde hafifçe koyun.";
  if (wasRunning) start();
}

// Görüntü yalnızca ön kamerada aynalanır (ayna gibi doğal görünsün); arka kamerada gerçek yön.
function applyFacing() {
  els.stage.classList.toggle("mirror", state.mode === "face" && state.facing === "user");
  els.flipLabel.textContent = state.facing === "user" ? "Ön kamera" : "Arka kamera";
  els.flip.setAttribute("aria-label", `Kamerayı değiştir (şu an ${els.flipLabel.textContent.toLowerCase()})`);
}

async function flipCamera() {
  if (state.starting) return;
  state.facing = state.facing === "user" ? "environment" : "user";
  try { localStorage.setItem(FACING_KEY, state.facing); } catch { /* gizli sekme vb. */ }
  applyFacing();
  if (state.preview) closeCamera();  // önizleme eski kamerada kalmasın
  if (state.running) {               // ölçüm sürüyorsa yeni kamerayla baştan başlar
    els.flip.disabled = true;
    stop();
    await start();
    syncButtons();
  }
}

function saveFile(name, text, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(Array.isArray(text) ? text : [text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

const stamp = () => new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");

// Teşhis: kare başına ham renk ortalamaları, zaman damgaları, yüz boyutu, cilt oranı, kamera kilidi
function downloadRaw() {
  const meta = { ua: navigator.userAgent, method: methodName(), dl_ms: dl.ms, dl_error: dl.failed, facing: camName(), camera: state.track?.getSettings?.() || {}, lock: state.camLock,
    work: [els.work.width, els.work.height], log: state.log };
  saveFile(`rppg_ham_${stamp()}.json`, JSON.stringify({ meta, frames: state.raw }), "application/json");
}

// Telefonda neyin yavaş/bozuk olduğunu görmek için tek dosya: cihaz, yalıtım, model süresi, saniyelik teşhis, ölçümler
function downloadDiag() {
  const info = { version: VERSION, at: new Date().toISOString(), ua: navigator.userAgent, cores: navigator.hardwareConcurrency,
    memory_gb: navigator.deviceMemory, coi: self.crossOriginIsolated, threads: dl.threads, model_ms: dl.ms, model_ready: dl.ready,
    model: selectedModel.key, ep: dl.ep, ep_bench: dl.bench || null, ep_saved: savedEp(),
    model_error: dl.failed, face: { detector: state.detector, yunet_ready: fd.ready, yunet_error: fd.failed, yunet_ms: fd.ms },
    camera: state.track?.getSettings?.() || {}, lock: state.camLock, work: [els.work.width, els.work.height] };
  saveFile(`rppg_teshis_${stamp()}.json`, JSON.stringify({ info, diag: state.diag, log: state.log, refs: state.refs }), "application/json");
}

function downloadCsv() {
  const rows = ["zaman_s,nabiz_bpm,snr_db,hareket_guveni,mod,yontem,kamera,kamera_kilidi,guvenilir,oksimetre_bpm,model",
    ...state.log.map((r) => [r.t.toFixed(1), r.hr.toFixed(2), r.snr.toFixed(2), r.conf.toFixed(2), r.mode,
      `"${r.method || ""}"`, r.cam || "", `"${r.lock}"`, r.reliable === false ? 0 : 1, r.ref ?? "", selectedModel.key].join(","))];
  if (state.refs.length) {                      // cihazla karşılaştırma tablosu (her Kaydet bir satır)
    rows.push("", "zaman,tur,kamera,uygulama_bpm,cihaz_bpm,fark,guvenilir,snr_db,model",
      ...state.refs.map((r) => [r.at, r.kind, r.cam, r.app.toFixed(1), r.ref, (r.app - r.ref).toFixed(1), r.reliable ? 1 : 0,
        r.snr.toFixed(1), selectedModel.key].join(",")));
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([rows.join("\n")], { type: "text/csv" }));
  a.download = `rppg_oturum_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ------------------------------------------------------------------ olaylar
els.start.addEventListener("click", () => (state.running ? stop() : start()));
els.quick.addEventListener("click", () => quickStart(false));
els.rec.addEventListener("click", () => quickStart(true));
els.recDl.addEventListener("click", downloadRec);
els.ctxButtons.forEach((b) => b.addEventListener("click", () => pickContext(b.dataset.ctx)));
els.histClear.addEventListener("click", () => saveHistory([]));
els.advanced.addEventListener("toggle", () => {
  if (lastPlots) drawAdvanced();
  else if (els.advanced.open) fitCanvas(els.plotSpec);   // sıfırlandıysa eski çizimi sil
});
window.addEventListener("resize", () => { wave.size = null; drawWave(); drawTrend(); });
if (typeof ResizeObserver === "function") new ResizeObserver(() => { wave.size = null; drawWave(); }).observe(els.plotBvp);
els.diag.addEventListener("click", downloadDiag);
els.refSave.addEventListener("click", saveRef);
els.refIn.addEventListener("keydown", (e) => { if (e.key === "Enter") saveRef(); });
els.modeFace.addEventListener("click", () => setMode("face"));
els.modeFinger.addEventListener("click", () => setMode("finger"));
els.flip.addEventListener("click", flipCamera);
els.csv.addEventListener("click", downloadCsv);
els.raw.addEventListener("click", downloadRaw);
els.reset.addEventListener("click", () => {
  state.log = [];
  state.sessionStartLogIndex = 0;
  quick.done = false;
  syncButtons();
  setStatus("Hazır");
  state.refs = [];
  state.rec = null;
  dl.frames = [];
  dl.acc.clear();
  resetMeasurement();
  els.recDl.disabled = true;
  els.refBox.hidden = true;
  els.refIn.value = "";
  lastPlots = null;
  clearVitals();
  if (els.advanced.open) fitCanvas(els.plotSpec);
  state.raw = [];
  els.csv.disabled = els.raw.disabled = els.reset.disabled = true;
});
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) return;
  if (state.running) stop();
  closeCamera();                                  // arka planda kamera açık kalmaz
});
applyFacing();
syncButtons();
renderHistory();
waveCaption();
drawWave();

if ("serviceWorker" in navigator && AUTOTEST === null) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
  // İlk açılışta sayfa service worker'dan önce yüklenir, yalıtım (çok iş parçacığı) yoktur: worker devreye girince bir
  // kez yenile. sessionStorage döngüyü önler (tarayıcı yalıtımı desteklemiyorsa bir kez dener, sonra tek iş parçacığı).
  navigator.serviceWorker.ready.then(() => {
    let tried = false;
    try { tried = sessionStorage.getItem("rppg.coi") === "1"; sessionStorage.setItem("rppg.coi", "1"); } catch { tried = true; }
    if (!window.crossOriginIsolated && !tried && !state.running) location.reload();
  });
}
if (AUTOTEST === "finger") setMode("finger");
if (AUTOTEST === "hizli") quickStart(false);
else if (AUTOTEST === "kayit") quickStart(true);
else if (AUTOTEST !== null) start();
