// Nabız dalgasından atım zamanları, kalp hızı değişkenliği (HRV) ve tahmini stres düzeyi. DENEYSELDİR:
// rPPG dalgası 30 Hz ve 0.7–3.5 Hz bant geçirenden geçmiş olduğu için atımlar arası süre (IBI) EKG kadar keskin
// değildir; 15–20 s'lik kısa kayıt da HRV için alt sınırdadır (ultra kısa RMSSD). Tıbbi değerlendirme yerine geçmez.
// Sentetik, tamamen düzenli 84 BPM yüz videosunda (gerçek RMSSD ≈ 0) uygulama 21–23 ms ölçtü: ~20 ms gürültü tabanı var
// (araştırma günlüğü 3.33). Geçerliliği gerçek PPG etiketlerine karşı henüz sınanmadı.

const IBI_MIN = 60000 / 200, IBI_MAX = 60000 / 40;   // ms: 200 ve 40 BPM
const OUTLIER = 0.2;            // medyandan %20'den fazla sapan IBI atlanır (kaçan ya da fazladan bulunan atım)
const MIN_IBI = 8, MIN_KEEP = 0.7;

// z-puanlı dalgada tepeler (örnek indeksi, parabolik alt-örnek). hr verilirse atımlar arası en kısa mesafe ona göre.
export function findPeaks(x, fs = 30, hr = null) {
  const minDist = Math.max(2, Math.floor((hr ? 0.6 * 60 / hr : 0.33) * fs));
  const cand = [];
  for (let i = 1; i < x.length - 1; i++) {
    if (x[i] > 0 && x[i] >= x[i - 1] && x[i] > x[i + 1]) cand.push(i);
  }
  // birbirine minDist'ten yakın tepelerden yüksek olan kalır
  const keep = [];
  for (const i of cand) {
    const last = keep[keep.length - 1];
    if (last !== undefined && i - last < minDist) { if (x[i] > x[last]) keep[keep.length - 1] = i; }
    else keep.push(i);
  }
  return keep.map((i) => {
    const a = x[i - 1], b = x[i], c = x[i + 1], d = a - 2 * b + c;
    return Math.abs(d) > 1e-12 ? i + 0.5 * (a - c) / d : i;
  });
}

// RMSSD (ms), SDNN (ms), atım sayısı. Güvenilir değilse null.
export function hrvFromBvp(x, fs = 30, hr = null) {
  const peaks = findPeaks(x, fs, hr);
  if (peaks.length < MIN_IBI + 1) return null;
  const ibi = [];
  for (let k = 1; k < peaks.length; k++) ibi.push(((peaks[k] - peaks[k - 1]) / fs) * 1000);
  const sorted = ibi.filter((v) => v >= IBI_MIN && v <= IBI_MAX).sort((a, b) => a - b);
  if (!sorted.length) return null;
  const med = sorted[Math.floor(sorted.length / 2)];
  const ok = ibi.map((v) => v >= IBI_MIN && v <= IBI_MAX && Math.abs(v - med) <= OUTLIER * med);
  const good = ibi.filter((_, k) => ok[k]);
  if (good.length < MIN_IBI || good.length < MIN_KEEP * ibi.length) return null;
  const d2 = [];
  for (let k = 1; k < ibi.length; k++) if (ok[k] && ok[k - 1]) d2.push((ibi[k] - ibi[k - 1]) ** 2);
  if (d2.length < MIN_IBI - 1) return null;
  const rmssd = Math.sqrt(d2.reduce((a, b) => a + b, 0) / d2.length);
  const m = good.reduce((a, b) => a + b, 0) / good.length;
  const sdnn = Math.sqrt(good.reduce((a, b) => a + (b - m) ** 2, 0) / good.length);
  return { rmssd, sdnn, beats: good.length + 1, peaks };
}

// Dinlenen yetişkinde kısa kayıt RMSSD'si kabaca 20–60 ms; düşük RMSSD sempatik (stres) baskınlığına işaret eder.
// Eşikler yaşa göre değişir; burada yalnızca kaba üç düzey verilir.
export const STRESS_LEVELS = Object.freeze([
  { key: "dusuk", label: "Düşük", min: 40 },
  { key: "orta", label: "Orta", min: 20 },
  { key: "yuksek", label: "Yüksek", min: 0 },
]);
export function stressLevel(rmssd) {
  if (!Number.isFinite(rmssd)) return null;
  return STRESS_LEVELS.find((s) => rmssd >= s.min);
}
// Gösterge çubuğu için 0 (sakin) – 1 (stresli): RMSSD 80 ms ve üstü 0, 10 ms ve altı 1, arası logaritmik.
export function stressScore(rmssd) {
  if (!Number.isFinite(rmssd)) return null;
  const v = (Math.log(80) - Math.log(Math.min(80, Math.max(10, rmssd)))) / (Math.log(80) - Math.log(10));
  return Math.min(1, Math.max(0, v));
}
