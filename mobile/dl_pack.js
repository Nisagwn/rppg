// Model girdisinin hazırlanması iki adıma bölünür:
//   planWindow (ana iş parçacığı): hangi karelerin hangi ağırlıkla karışacağı — yalnızca zaman damgaları, ucuz.
//   packWindow (Web Worker):        [3, T, 72, 72] float32 tensörünün doldurulması — ~2.5 M değer, 10 MB.
// Böylece her pencerede ana iş parçacığında 10 MB ayırma ve uzun döngü olmaz; sonuç tek parçalı hesapla bit bit aynıdır.

// F: [{ t, px }] (zamana göre sıralı), kareler t0 + (k0 + i) / fs anlarına doğrusal enterpole edilir.
// Dönüş: { lo, hi, ia, w } — kullanılan kareler F[lo..hi], i. örnek = px[ia[i]]·(1−w[i]) + px[ia[i]+1]·w[i].
// Kare aralığı maxGap'ten büyükse (yüz kayboldu / kare atlandı) null.
export function planWindow(F, t0, k0, T, fs, maxGap) {
  const ia = new Int32Array(T), w = new Float64Array(T);
  let j = 0, lo = -1;
  for (let i = 0; i < T; i++) {
    const t = t0 + (k0 + i) / fs;
    while (j < F.length - 2 && F[j + 1].t <= t) j++;
    const a = F[j], b = F[j + 1];
    if (b.t - a.t > maxGap) return null;
    if (lo < 0) lo = j;
    ia[i] = j - lo;
    w[i] = Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t || 1)));
  }
  return { lo, hi: lo + ia[T - 1] + 1, ia, w };
}

// px: planWindow'un seçtiği karelerin 72x72x3 Uint8 kırpıntıları (F[lo..hi]). Çıktı: kanal-önce [3, T, P].
export function packWindow(px, ia, w, T, P) {
  const out = new Float32Array(3 * T * P);
  for (let i = 0; i < T; i++) {
    const a = px[ia[i]], b = px[ia[i] + 1], wi = w[i];
    for (let p = 0, q = 0; p < P; p++, q += 3) {
      for (let c = 0; c < 3; c++) out[c * T * P + i * P + p] = a[q + c] * (1 - wi) + b[q + c] * wi;
    }
  }
  return out;
}

// Otomatik pozlama telafisi: kameranın parlaklığı kendiliğinden oynatması (%1–3) nabızdan (~%0.5) büyüktür ve "sinyal zayıf"
// sonucunun başlıca nedenidir. Pozlama bütün kareyi aynı oranda değiştirir, nabız ise arka planda yoktur: arka plan köşeleri ile
// yüz birlikte oynuyorsa her kare arka plan parlaklığına göre ölçeklenir. Birlikte oynamıyorsa (hareketli arka plan, sabit ışık)
// girdiye dokunulmaz. x: packWindow çıktısı [3, T, size, size], yerinde değişir. Dönüş: telafi uygulandı mı.
export const EXPO_MIN_STD = 0.01, EXPO_MIN_CORR = 0.8, EXPO_HALF = 30;
export function compensateExposure(x, T, size) {
  const P = size * size, bg = new Float64Array(T), face = new Float64Array(T);
  const edge = size / 8, top = Math.round((16 * size) / 72), side = [Math.round(size / 4), Math.round((3 * size) / 4)];
  for (let i = 0; i < T; i++) {
    let b = 0, nb = 0, f = 0, nf = 0;
    for (let c = 0; c < 3; c++) {
      const o = c * T * P + i * P;
      for (let r = 0; r < size; r++) {
        for (let q = 0; q < size; q++) {
          if (r < top) { if (q < edge || q >= size - edge) { b += x[o + r * size + q]; nb++; } }
          else if (r < size - 8 && q >= side[0] && q < side[1]) { f += x[o + r * size + q]; nf++; }
        }
      }
    }
    bg[i] = b / nb;
    face[i] = f / nf;
  }
  const rel = (v) => Float64Array.from(v, (y, i) => {          // 2 s'lik hareketli ortalamaya göre oransal oynama
    let s = 0;
    for (let k = i - EXPO_HALF; k <= i + EXPO_HALF; k++) s += v[Math.min(T - 1, Math.max(0, k))];
    return y / (s / (2 * EXPO_HALF + 1) || 1) - 1;
  });
  const a = rel(bg), h = rel(face), avg = (v) => v.reduce((p, y) => p + y, 0) / T, ma = avg(a), mh = avg(h);
  let saa = 0, shh = 0, sah = 0;
  for (let i = 0; i < T; i++) { saa += (a[i] - ma) ** 2; shh += (h[i] - mh) ** 2; sah += (a[i] - ma) * (h[i] - mh); }
  if (Math.sqrt(saa / T) <= EXPO_MIN_STD || !(sah / Math.sqrt(saa * shh) > EXPO_MIN_CORR)) return false;
  const med = Array.from(bg).sort((p, q) => p - q)[T >> 1];
  for (let c = 0; c < 3; c++) {
    for (let i = 0; i < T; i++) {
      const g = med / (bg[i] || med), o = c * T * P + i * P;
      for (let p = 0; p < P; p++) x[o + p] *= g;
    }
  }
  return true;
}
