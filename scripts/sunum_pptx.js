// 5 dakikalık canlı sunumu üretir: docs/sunum.pptx (11 ana slayt + sorular için 6 ek slayt; ek slaytların başında soru yazar)
// Sayılar results/makale/ altındaki CSV'lerden ve makaledeki Tablo 3'ten gelir. Konuşma metni slayt notlarındadır.
// Renkler uygulamanın arayüzüyle aynıdır: siyah zemin, kırmızı vurgu (mobile/style.css).
//
//   python scripts/sunum_gorselleri.py   (görseller ve grafik verileri: results/makale/sunum/)
//   QR kodu: results/makale/sunum/qr.png (https://nisagwn.github.io/rppg/, npm paketi qrcode ile üretildi)
//   npm install pptxgenjs jszip   (bir kez, herhangi bir klasörde; NODE_PATH ile gösterilir)
//   node scripts/sunum_pptx.js
const fs = require("fs");
const path = require("path");
const pptxgen = require("pptxgenjs");
const JSZip = require("jszip");

const ROOT = path.join(__dirname, "..");
const OUT = process.env.SUNUM_OUT || path.join(ROOT, "docs", "sunum.pptx");
const M = (f) => path.join(ROOT, "results", "makale", f);
const csv = (p) => { const [h, ...l] = fs.readFileSync(p, "utf8").trim().split(/\r?\n/).map((x) => x.split(",")); return l.map((r) => Object.fromEntries(h.map((k, i) => [k, r[i]]))); };
const csv2 = (p) => {                                   // tırnak içinde virgül olabilen tablolar
  const split = (l) => l.match(/("[^"]*"|[^,]*)(,|$)/g).map((v) => v.replace(/,$/, "").replace(/^"|"$/g, ""));
  const [h, ...l] = fs.readFileSync(p, "utf8").trim().split(/\r?\n/).map(split);
  return l.map((r) => Object.fromEntries(h.map((k, i) => [k, r[i]])));
};
const ST = Object.fromEntries(csv(M("tablo_istatistik.csv")).map((r) => [r["küme"], r]));
const mae = (k) => Math.round(+ST[k].MAE_video * 100) / 100;
const tr = (x) => x.toFixed(2).replace(".", ",");
const LAG = csv(M("gecikme_egrisi.csv"));
const G = (f) => M(path.join("sunum", f));
const png = (f) => { const b = fs.readFileSync(f); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }; };
const CMP = csv2(M("tablo_karsilastirma.csv"));
const maeOf = (test, y) => {
  const r = CMP.find((q) => q.test === test && q["yöntem"] === y);
  if (!r) throw new Error(`tabloda yok: ${test} / ${y}`);
  return Math.round(+r.MAE * 100) / 100;
};
const ANA = "Ana test", TEL = "Telefon / yan USB", UYG = "Uygulama v20 (60 kesit)", HAZIR = "FactorizePhys, PURE hazır ağırlık";

// Uygulamanın renkleri. Koyu tema: metin (dk1) açık, başlık (dk2) beyaz, panel (lt2) koyu; zeminler ana kalıplarda açıkça verilir.
const BG = "07090D", KOYU_KIRMIZI = "1A0A0D", PANEL_KIRMIZI = "2A0E12", ACIK = "E5E7EB", IYI = "34D399", IZGARA = "262C38";
const THEME = { name: "Nabiz", headFontFace: "Calibri", bodyFontFace: "Calibri", colors: {
  dk1: "EEF1F6", lt1: "FFFFFF", dk2: "FFFFFF", lt2: "141923", accent1: "EF4444", accent2: "FCA5A5", accent3: "6B7280",
  accent4: "8A93A6", accent5: "FBBF24", accent6: "C9CED8", hlink: "EF4444", folHlink: "8A93A6" } };
const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE";
pres.theme = { headFontFace: "Calibri", bodyFontFace: "Calibri" };
pres.title = "Telefon kamerasıyla temassız nabız ölçümü";
pres.author = "Nisa Güven";
pres.lang = "tr-TR";
const C = pres.SchemeColor, S = pres.ShapeType;

const ph = (name, type, x, y, w, h, o) => ({ placeholder: { options: { name, type, x, y, w, h, margin: 0, ...o }, text: "" } });
const baslik = (color) => ph("title", "title", 0.7, 0.45, 11.9, 0.9, { fontSize: 36, bold: true, color, align: "left", valign: "middle" });
const no = (color) => ({ x: 12.1, y: 6.98, w: 0.55, h: 0.3, fontSize: 11, color, align: "right" });
pres.defineSlideMaster({ title: "KAPAK", background: { color: BG }, objects: [
  ph("title", "title", 0.8, 0.75, 8.0, 1.9, { fontSize: 46, bold: true, color: C.background1, align: "left", valign: "bottom" }),
  ph("body", "body", 0.8, 4.75, 4.9, 1.6, { fontSize: 18, color: C.accent6, align: "left", valign: "top" })] });
pres.defineSlideMaster({ title: "ICERIK", background: { color: BG }, objects: [baslik(C.text2)], slideNumber: no(C.accent4) });
pres.defineSlideMaster({ title: "KOYU", background: { color: KOYU_KIRMIZI }, objects: [baslik(C.background1)], slideNumber: no(C.accent3) });
pres.defineSlideMaster({ title: "EK", background: { color: BG }, objects: [ph("title", "title", 0.7, 0.72, 11.9, 0.72, { fontSize: 32, bold: true, color: C.text2, align: "left", valign: "middle" }),
  { text: { text: "Ek: sorular için", options: { x: 0.7, y: 6.98, w: 3, h: 0.3, margin: 0, fontSize: 12, color: C.accent4 } } }], slideNumber: no(C.accent4) });

const T = (s, text, x, y, w, h, o = {}) => s.addText(text, { isTextBox: true, margin: 0, x, y, w, h, valign: "top", color: C.text1, fontSize: 18, ...o });
let bolum = "Sunum";
pres.addSection({ title: bolum });
const add = (masterName, title) => { const s = pres.addSlide({ masterName, sectionTitle: bolum }); s.addText(title, { placeholder: "title" }); return s; };
// Ek slayt: en üstte hangi soruya cevap olduğu yazar
const ek = (soru, title) => { const s = add("EK", title); s.addText([{ text: "Soru: ", options: { bold: true, color: C.accent1 } }, { text: `“${soru}”`, options: { color: C.accent2 } }],
  { isTextBox: true, margin: 0, x: 0.7, y: 0.28, w: 11.9, h: 0.42, fontSize: 20, valign: "middle", objectName: "Soru" }); return s; };
const kutu = (s, x, y, w, h, color, objectName) => s.addShape(S.roundRect, { x, y, w, h, rectRadius: 0.12, fill: { color }, objectName });
const cizgi = (s, x, y, w, h, color, o = {}) => s.addShape(S.line, { x, y, w, h, line: { color, width: 2, ...o }, objectName: "Çizgi" });
const ok = (s, x, y, color, w = 0.36, shape = S.rightArrow, h = 0.36) => s.addShape(shape, { x, y, w, h, fill: { color }, objectName: "Ok" });
// Koyu başlık satırı + açıklama
const ikili = (s, h, t, x, y, w, ht, o = {}) => T(s, [{ text: h, options: { bold: true, fontSize: 20, color: C.accent1, breakLine: true, ...o.h } }, { text: t, options: { fontSize: 16, ...o.t } }], x, y, w, ht, o.kutu);
// Telefon çerçevesi içinde uygulama ekranı (390 × 780 piksel; scripts/uygulama_ekranlari.mjs)
const telefon = (s, x, y, h, ekran = "canli") => {
  const b = 0.1, w = (h - 2 * b) / 2 + 2 * b;
  s.addShape(S.roundRect, { x, y, w, h, rectRadius: 0.16, fill: { color: "0A0D0D" }, line: { color: C.accent4, width: 1.5 }, objectName: "Telefon çerçevesi" });
  s.addImage({ path: M(`ekran_${ekran}.png`), x: x + b, y: y + b, w: w - 2 * b, h: h - 2 * b, altText: "Uygulamanın ekran görüntüsü; girdi yapay zekâ fotoğrafına yapay nabız eklenmiş video", objectName: "Uygulama ekranı" });
  return w;
};
// Grafiklerin ortak yazı biçimi
const YAZI = () => ({ lang: "tr-TR", catAxisLabelFontFace: "+mn-lt", valAxisLabelFontFace: "+mn-lt", catAxisLabelColor: C.text1, valAxisLabelColor: C.text1,
  catAxisLabelFontSize: 16, valAxisLabelFontSize: 16, dataLabelFontFace: "+mn-lt", dataLabelFontSize: 16, dataLabelColor: C.text1,
  catGridLine: { style: "none" }, valGridLine: { style: "none" }, legendFontFace: "+mn-lt", legendFontSize: 16, legendColor: C.text1,
  plotArea: { fill: { color: BG, transparency: 100 } }, chartArea: { fill: { color: BG, transparency: 100 } } });
const BASLIK = (title) => ({ showTitle: true, title, titleFontSize: 16, titleColor: C.text1, titleFontFace: "+mn-lt" });
const EKSEN = (t) => ({ showCatAxisTitle: true, catAxisTitle: t, catAxisTitleFontSize: 16, catAxisTitleColor: C.text1, catAxisTitleFontFace: "+mn-lt" });
const dalga = (s, seriler, etiket, x, y, w, h, renkler, o = {}) => s.addChart(pres.charts.LINE, seriler.map(([name, values]) => ({ name, labels: etiket, values })),
  { ...YAZI(), x, y, w, h, chartColors: renkler, lineSize: 3, lineDataSymbol: "none", catAxisHidden: true, valAxisHidden: true, showLegend: false, ...o });

// 1 ------------------------------------------------------------------ kapak
let s = add("KAPAK", "Telefon kamerasıyla\ntemassız nabız ölçümü");
// Nabız çizgisi: süsleme amaçlı, ölçüm değildir
const pts = []; const beat = [[0, 0], [0.5, 0], [0.62, -0.18], [0.76, 0], [0.9, 0], [0.98, 0.18], [1.1, -1.05], [1.24, 0.45], [1.34, 0], [1.6, 0], [1.8, -0.28], [2.0, 0], [2.6, 0]];
for (let b = 0; b < 3; b++) for (const [x, y] of beat) pts.push({ x: b * 2.6 + x, y: 1.1 + y, moveTo: pts.length === 0 });
s.addShape(S.custGeom, { x: 0.8, y: 2.75, w: 7.6, h: 1.0, points: pts, line: { color: C.accent1, width: 3.5 }, objectName: "Nabız çizgisi", altText: "Süsleme: kalp atımı çizgisi" });
telefon(s, 9.3, 0.45, 6.6);
s.addText("Nisa Güven  ·  230541066\nFırat Üniversitesi\nYazılım Mühendisliği\nSayısal Görüntü İşleme", { placeholder: "body" });
s.addShape(S.roundRect, { x: 6.05, y: 4.45, w: 2.3, h: 2.3, rectRadius: 0.12, fill: { color: "FFFFFF" }, objectName: "QR zemini" });
s.addImage({ path: G("qr.png"), x: 6.17, y: 4.57, w: 2.06, h: 2.06, altText: "Uygulamanın QR kodu: https://nisagwn.github.io/rppg/", objectName: "QR kodu" });
T(s, "Okut, telefonunda dene", 6.05, 6.85, 2.3, 0.35, { fontSize: 14, bold: true, color: C.accent6, align: "center" });
s.addNotes("[0:00–0:10]\nMerhaba, ben Nisa Güven. Projem, hiçbir şey takmadan, yalnızca telefonun kamerasıyla nabız ölçüyor. QR kodu okutursanız uygulamayı şimdi kendi telefonunuzda açabilirsiniz.\n(Sorulursa: ekrandaki yüz gerçek bir kişi değil; yapay zekâyla üretilmiş bir fotoğrafa 84 atımlık yapay nabız ekledim, uygulama onu ölçtü.)");

// 2 ------------------------------------------------------------------ problem
s = add("KOYU", "Yüzün rengi her kalp atışında çok az değişir");
[["foto_normal.gif", "Gözün gördüğü", C.background1], ["foto_buyutulmus.gif", "Renk değişimi büyütülünce", C.accent1]].forEach(([f, t, c], i) => {
  const x = 0.7 + i * 4.55;
  s.addImage({ path: G(f), x, y: 1.6, w: 4.25, h: 4.25, altText: i ? "Aynı yüz, renk değişimi büyütülmüş: her atımda renk gidip geliyor" : "Yüz videosu: renk değişimi görünmüyor", objectName: t });
  T(s, t, x, 6.0, 4.25, 0.45, { fontSize: 22, bold: true, color: c });
});
[["Göz göremez", "Değişim, kamera gürültüsünden bile küçük"], ["Kolayca bozulur", "Hareket, ışık ve video sıkıştırma"], ["Yine de ölçülür", "Çok sayıda piksel birlikte değerlendirilince"]].forEach(([h, t], i) =>
  ikili(s, h, t, 9.85, 1.65 + i * 1.5, 2.85, 1.3, { h: { fontSize: 22, color: C.background1 }, t: { fontSize: 18, color: C.accent6 } }));
T(s, "Yapay zekâyla üretilmiş fotoğraf, cilde yapay nabız eklendi. Sağdakinde renk değişimi büyütüldü (EVM).", 0.7, 6.55, 8.8, 0.3, { fontSize: 14, color: C.accent3 });
s.addNotes("[0:10–0:35]\nKalp her attığında yüze kan gelir ve cildin rengi çok az değişir. Solda bunu göremiyorsunuz. Sağda aynı videonun renk değişimini büyüttüm: yüz her atımda renk değiştiriyor. Hareket, ışık ve sıkıştırma bu zayıf sinyali kolayca bozar.\n(Yüzler yalnız slayt gösterisinde hareket eder. Sorulursa: yöntem Eulerian Video Magnification.)");

// 3 ------------------------------------------------------------------ yöntem
s = add("ICERIK", "Görüntüden nabza dört adımda ulaşıyoruz");
const BD = csv(G("boru_dalga.csv")), BS = csv(G("boru_spektrum.csv"));
const adimX = (i) => 0.7 + i * 3.05, AW = 2.75;
[["Yüzü bul", "Kırp ve 72 × 72 piksele küçült"], ["Dalgayı çıkar", "Sinir ağı 161 kareden nabız dalgası üretir"],
 ["Temizle", "Dakikada 42⁠–⁠210 atım dışını süz"], ["Nabzı oku", "Frekans spektrumunun tepesi nabızdır"]].forEach(([h, t], i) => {
  const x = adimX(i);
  if (i) kutu(s, x, 1.7, AW, AW, C.background2, `Adım ${i + 1} zemini`);
  s.addText(String(i + 1), { shape: S.ellipse, x, y: 4.75, w: 0.5, h: 0.5, margin: 0, align: "center", valign: "middle", bold: true, fontSize: 18, color: C.background1, fill: { color: C.accent1 }, objectName: `Adım ${i + 1}` });
  T(s, h, x + 0.62, 4.75, AW - 0.62, 0.5, { bold: true, fontSize: 22, color: C.text2, valign: "middle" });
  T(s, t, x, 5.4, AW, 0.75, { fontSize: 18 });
});
s.addImage({ path: G("foto_kutu.png"), x: adimX(0), y: 1.7, w: AW, h: AW, altText: "Yüzü bulan kutu", objectName: "Yüz tespiti" });
s.addShape(S.rect, { x: adimX(0) + 1.62, y: 3.32, w: 1.06, h: 1.06, fill: { color: C.background1 }, objectName: "Kırpıntı çerçevesi" });
s.addImage({ path: G("foto_72.png"), x: adimX(0) + 1.65, y: 3.35, w: 1.0, h: 1.0, altText: "72 × 72 piksellik yüz kırpıntısı", objectName: "72 × 72 kırpıntı" });
const tb = BD.map((r) => r.t);
dalga(s, [["Modelin dalgası", BD.map((r) => +r.ham)]], tb, adimX(1) + 0.05, 2.1, AW - 0.1, 1.95, [C.accent4], { altText: "Modelin ürettiği ham nabız dalgası" });
dalga(s, [["Süzülmüş dalga", BD.map((r) => +r.temiz)]], tb, adimX(2) + 0.05, 2.1, AW - 0.1, 1.95, [C.accent1], { altText: "Süzgeçten geçmiş nabız dalgası" });
dalga(s, [["Güç", BS.map((r) => +r.guc)]], BS.map((r) => String(Math.round(+r.bpm))), adimX(3) + 0.05, 2.3, AW - 0.1, 2.05, [C.accent2], { altText: "Güç spektrumu; en yüksek tepe nabzı verir", valAxisMinVal: 0, valAxisMaxVal: 1.05 });
[1, 2, 3].forEach((i) => ok(s, adimX(i) - 0.33, 2.9, C.accent1));
T(s, "76,5", adimX(3) + 1.25, 1.85, 1.4, 0.6, { fontSize: 36, bold: true, color: C.accent2 });
T(s, "atım/dakika", adimX(3) + 1.25, 2.48, 1.4, 0.3, { fontSize: 14 });
T(s, "1. adım: yapay zekâyla üretilmiş fotoğraf. 2–4. adım: sentetik test videosu, 30 saniye; gerçek nabız 76,2.", 0.7, 6.45, 11, 0.35, { fontSize: 16, color: C.accent4 });
s.addNotes("[0:35–1:10]\nSistem dört adımda çalışıyor. Önce yüzü bulup küçük bir kareye indiriyoruz. Sonra bir sinir ağı, arka arkaya gelen karelerden nabız dalgasını çıkarıyor. Üçüncü adımda insan nabzı olamayacak frekansları süzüyoruz. Son adımda spektrumun tepesi bize nabzı veriyor. Bu örnekte gerçek nabız 76,2; sistem 76,5 buldu.\n(Sorulursa: ilk adımdaki fotoğraf yapay zekâyla üretildi ve yalnız yüz bulmayı gösteriyor; fotoğraf durağan olduğu için ondan nabız ölçülmez. Dalga ve spektrum sentetik videodan.)");

// 4 ------------------------------------------------------------------ veri
s = add("ICERIK", "Modeli 634 kişinin videosuyla yeniden eğittim");
s.addImage({ path: G("kisiler.png"), x: 0.7, y: 1.6, w: 7.4, h: 7.4 * 17 * 1.35 / 38, altText: "634 kişi simgesi: 590 MCD-rPPG, 34 UBFC-rPPG, 10 PURE", objectName: "Eğitim kişileri" });
[["590", "MCD-rPPG", "önden, telefon, yan kamera", C.accent1], ["34", "UBFC-rPPG", "önden kamera", ACIK], ["10", "PURE", "baş hareketleri", C.accent5]].forEach(([n, a, b, c], i) => {
  const x = 0.7 + [0, 3.0, 5.6][i];
  s.addShape(S.ellipse, { x, y: 6.31, w: 0.22, h: 0.22, fill: { color: c }, objectName: `${a} rengi` });
  ikili(s, `${n} kişi · ${a}`, b, x + 0.32, 6.25, 2.4, 0.6, { h: { fontSize: 16, color: C.text1 }, t: { fontSize: 14, color: C.accent4 } });
});
[["39,4 saat", "yüz videosu"], ["3.098", "kayıt"]].forEach(([a, b], i) => {
  T(s, a, 8.9, 1.55 + i * 1.4, 3.8, 0.75, { fontSize: 44, bold: true, color: C.accent1, valign: "bottom" });
  T(s, b, 8.9, 2.35 + i * 1.4, 3.8, 0.4);
});
kutu(s, 8.6, 4.6, 4.1, 1.75, C.background2, "Test zemini");
s.addImage({ path: G("test_kisileri.png"), x: 8.9, y: 4.82, w: 3.5, h: 3.5 * 1.35 / 18, altText: "18 test kişisi", objectName: "Test kişileri" });
ikili(s, "18 test kişisi ayrı tutuldu", "Eğitimde hiç kullanılmadılar", 8.9, 5.3, 3.6, 0.9, { h: { fontSize: 18, color: C.text2 }, t: { fontSize: 18 } });
s.addNotes("[1:10–1:25]\nAğ hazır bir modeldi; ben onu üç açık veri setiyle yeniden eğittim. Buradaki her simge bir kişi: toplam 634 kişi, yaklaşık 39 saat video. En önemlisi, sağdaki 18 test kişisi eğitimde hiç yer almadı. Yani sonuçlar modelin daha önce görmediği kişilerden geliyor.\n(Sorulursa: 634 kişinin yaklaşık yüzde 10'u doğrulama için ayrıldı.)");

// 5 ------------------------------------------------------------------ parmak sensörü ve yüz
s = add("ICERIK", "Doğru cevabı parmaktaki sensör veriyor");
s.addText([{ text: "♥", options: { fontSize: 30, breakLine: true } }, { text: "Kalp", options: { fontSize: 16, bold: true } }],
  { shape: S.ellipse, x: 3.5, y: 1.5, w: 1.3, h: 1.3, margin: 0, align: "center", valign: "middle", color: C.background1, fill: { color: C.accent1 }, objectName: "Kalp" });
s.addShape(S.line, { x: 2.3, y: 2.55, w: 1.25, h: 0.75, flipH: true, line: { color: C.accent1, width: 2.5, endArrowType: "triangle" }, objectName: "Ok yüze" });
s.addShape(S.line, { x: 4.75, y: 2.55, w: 1.25, h: 0.75, line: { color: C.accent1, width: 2.5, endArrowType: "triangle" }, objectName: "Ok parmağa" });
T(s, "her atımda kan pompalar", 0.7, 1.9, 2.7, 0.35, { fontSize: 14, color: C.accent4, align: "right" });
const TD = csv(G("tipik_dalga.csv")), tdT = TD.map((r) => String(Math.round(+r.t)));
[["Yüz", "kamera, temassız", "Cilt rengi atımla gidip gelir", "yuz", ACIK, 0.7], ["Parmak", "nabız oksimetresi, temaslı", "Geçen ışık atımla azalıp artar", "parmak", C.accent1, 4.4]].forEach(([h, a, t, k, c, x]) => {
  kutu(s, x, 3.4, 3.4, 3.05, C.background2, `${h} zemini`);
  if (k === "yuz") s.addImage({ path: G("foto_72.png"), x: x + 0.2, y: 3.6, w: 0.85, h: 0.85, altText: "Yüz kırpıntısı", objectName: "Yüz" });
  else s.addText("PPG", { shape: S.ellipse, x: x + 0.2, y: 3.6, w: 0.85, h: 0.85, margin: 0, align: "center", valign: "middle", fontSize: 16, bold: true, color: C.background1, fill: { color: "7F1D1D" }, objectName: "Parmak" });
  ikili(s, h, a, x + 1.2, 3.6, 2.1, 0.85, { h: { fontSize: 22, color: C.text2 }, t: { fontSize: 14, color: C.accent4 } });
  dalga(s, [[h, TD.map((r) => +r[k])]], tdT, x + 0.1, 4.55, 3.2, 1.3, [c], { valAxisMinVal: -3, valAxisMaxVal: 3, altText: `${h}: aynı kayıttan nabız dalgası` });
  T(s, t, x + 0.2, 5.9, 3.0, 0.4, { fontSize: 15, color: C.accent6 });
});
[["Sensör nasıl ölçer?", "Parmağa ışık tutar. Her atımda damar kanla dolar ve ışığı daha çok emer; geçen ışığın iniş çıkışı nabız dalgasıdır (PPG)."],
 ["Yüzle bağlantısı", "Aynı atım kanı yüze de gönderir, cilt rengi aynı ritimde değişir. Kamera bunu dokunmadan ölçer: uzaktan PPG."],
 ["Eğitimde ve testte", "Videolar sensörle aynı anda kaydedildi. Model yüzden parmaktaki dalgayı üretmeyi öğrenir; hatayı sensörün nabzına göre ölçüyoruz."]].forEach(([h, t], i) =>
  ikili(s, h, t, 8.3, 1.5 + i * 1.62, 4.4, 1.5, { h: { fontSize: 20 }, t: { fontSize: 16 } }));
T(s, "Kan parmağa yüzden biraz geç varır, dalga şekli de farklıdır; ama atım sayısı aynıdır. Dalgalar aynı telefon kaydından.", 0.7, 6.6, 12, 0.3, { fontSize: 14, color: C.accent4 });
s.addNotes("[1:25–1:50]\nModelin doğru cevabı nereden öğrendiğini anlatayım. Parmağa takılan nabız oksimetresi parmağa ışık tutuyor; her kalp atışında damar kanla doluyor, ışığı daha çok emiyor ve geçen ışık azalıyor. Bu iniş çıkış nabız dalgası. Aynı kalp atışı kanı yüze de gönderiyor, cildin rengi aynı ritimde değişiyor; kamera bunu dokunmadan görüyor. Veri setlerinde yüz videosu ile parmak sensörü aynı anda kaydedildi. Model yüz videosundan parmaktaki dalgayı üretmeyi öğreniyor; testte de bulduğu nabzı sensörün nabzıyla karşılaştırıyoruz.\n(Sorulursa: kan parmağa yüzden birkaç yüz milisaniye geç ulaşır, bu yüzden dalgalar birebir çakışmaz; nabız sayısı ise aynıdır. Bir veri setinde etiket zamanının kayık olduğunu da bu yüzden fark ettim, ek slayt 15.)");

// 6 ------------------------------------------------------------------ eğitimler: en iyi iki sonuç
s = add("ICERIK", "20'ye yakın eğitim denedim: en iyi ikisi");
kutu(s, 0.7, 1.5, 4.9, 1.6, C.background2, "Denenenler zemini");
T(s, [{ text: "Neleri denedim?", options: { bold: true, fontSize: 20, color: C.text2, breakLine: true } },
  ...[["3 ağ", "FactorizePhys, MMRPhys, FacePhys"], ["9 veri seti", "MCD, UBFC, PURE, VIPL-HR, …"], ["2 başlangıç", "hazır ağırlık ya da sıfırdan"]].map(([a, b], i) =>
    ({ text: `${a}: ${b}`, options: { fontSize: 15, bullet: true, breakLine: i < 2 } }))], 0.95, 1.62, 4.5, 1.4, { paraSpaceAfter: 2 });
[["En iyi ince ayar", "Hazır modelden · 634 kişi · uygulamadaki model", C.accent1],
 ["En iyi sıfırdan eğitim", "Rastgele başlangıç · 712 kişi, VIPL-HR dahil", C.accent2]].forEach(([h, u, c], i) => {
  const y = 3.35 + i * 1.25;
  kutu(s, 0.7, y, 4.9, 1.0, C.background2, `${h} zemini`);
  s.addShape(S.rect, { x: 0.7, y: y + 0.15, w: 0.09, h: 0.7, fill: { color: c }, objectName: `${h} rengi` });
  T(s, [{ text: h, options: { bold: true, fontSize: 20, color: c, breakLine: true } }, { text: u, options: { fontSize: 15, color: C.accent6 } }], 1.05, y + 0.14, 4.4, 0.9);
});
const YOL = [["Hazır model", HAZIR, "accent3"], ["En iyi sıfırdan", "FactorizePhys, sıfırdan", "accent2"], ["En iyi ince ayar", "Bu çalışma", "accent1"]];
s.addChart(pres.charts.BAR, YOL.map(([name, k]) => ({ name, labels: ["Önden kamera", "Telefon ve yan kamera"], values: [maeOf(ANA, k), maeOf(TEL, k)] })),
  { ...YAZI(), ...BASLIK("Ortalama hata (atım/dakika), test kişileri"), x: 6.0, y: 1.5, w: 6.8, h: 4.3, barDir: "col", barGrouping: "clustered", barGapWidthPct: 60,
    chartColors: YOL.map((r) => THEME.colors[r[2]]),
    showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: "0.00", valAxisHidden: true, valAxisMinVal: 0, valAxisMaxVal: 8.5,
    showLegend: true, legendPos: "b", catAxisLabelFontSize: 18, altText: "Hazır model ile en iyi sıfırdan eğitim ve en iyi ince ayarın iki testteki ortalama hatası" });
kutu(s, 0.7, 5.85, 12.0, 0.95, PANEL_KIRMIZI, "Mesaj zemini");
T(s, [{ text: "İkisi de hazır modelden çok daha iyi. ", options: { bold: true, color: C.background1 } },
  { text: `Aralarındaki fark anlamlı değil (p = 0,32): kazancı hazır ağırlık değil, telefona benzer görüntülerle eğitmek sağlıyor.`, options: { color: C.accent6 } }],
  1.0, 5.85, 11.5, 0.95, { valign: "middle", fontSize: 18 });
s.addNotes(`[1:50–2:15]\nTek bir eğitim yapmadım: üç farklı ağ, dokuz veri seti, hazır ağırlıktan ya da sıfırdan başlayarak 20'ye yakın eğitim denedim. Burada her yolun en iyisini karşılaştırıyorum. İnce ayar: hazır bir modelden başlayıp üç veri setiyle yeniden eğittim; uygulamadaki model bu. Sıfırdan eğitim: hiçbir hazır ağırlık kullanmadan, aynı ağı rastgele başlatıp eğittim. Grafikte gri hazır model, açık kırmızı sıfırdan, kırmızı ince ayar. Telefonda hazır model ${tr(maeOf(TEL, HAZIR))} atım yanılıyor; sıfırdan eğitilen ${tr(maeOf(TEL, "FactorizePhys, sıfırdan"))}, ince ayarlı ${tr(maeOf(TEL, "Bu çalışma"))}. Asıl farkı yaratan, modeli telefona benzer görüntülerle eğitmek.\n(Sorulursa: denenenler arasında MMRPhys sıfırdan, FacePhys ince ayarı, veri ekleme ve yeni eğitim teknikleri var; bir kısmı işe yaramadı, araştırma günlüğünde. Sıfırdan eğitimde VIPL-HR de vardı, öğrenme oranı 10 kat yüksekti, Kaggle'da 143 epoch sürdü. İki model arasındaki fark kişi düzeyinde anlamlı değil, Holm düzeltmeli p = 0,32.)`);

// 7 ------------------------------------------------------------------ sonuç
s = add("ICERIK", "İnce ayar, telefondaki hatayı 7,5'ten 1,6'ya indirdi");
const TESTLER = ["Önden kamera", "Telefon ve yan kamera"];
const ES = csv(M("tablo_eslesmis_test_kamera_tur5.csv"));
if (ES.length !== 28 || ES.some((r) => +r.b >= +r.a)) throw new Error("slayt 7 metni veriyle uyuşmuyor");
s.addChart(pres.charts.LINE, ES.map((r) => ({ name: r.video.includes("USB") ? "Yan kamera" : "Telefon", labels: ["Hazır model", "İnce ayarlı model"], values: [+r.a, +r.b] })),
  { ...YAZI(), ...BASLIK("Her çizgi bir kayıt: ortalama hata (atım/dakika)"), x: 0.5, y: 1.5, w: 7.6, h: 5.4, catAxisLabelFontSize: 18, chartColors: ES.map((r) => THEME.colors[r.video.includes("USB") ? "accent2" : "accent1"]), lineSize: 2.25, lineDataSymbol: "circle", lineDataSymbolSize: 8,
    valAxisMinVal: 0, valAxisMaxVal: 25, valAxisMajorUnit: 5, valGridLine: { color: IZGARA, size: 0.75 }, showLegend: false, altText: "28 telefon ve yan kamera kaydının hatası: hazır modelden ince ayarlı modele geçince hepsinde azalıyor" });
kutu(s, 8.6, 1.6, 4.1, 2.75, PANEL_KIRMIZI, "Sonuç zemini");
T(s, "28 kaydın ortalaması", 8.9, 1.82, 3.6, 0.35, { fontSize: 18, color: C.accent6 });
T(s, tr(maeOf(TEL, HAZIR)), 8.9, 2.35, 1.3, 1.0, { fontSize: 40, bold: true, color: C.accent3, valign: "middle" });
ok(s, 10.2, 2.67, C.background1, 0.45);
T(s, tr(mae(TEL)), 10.8, 2.35, 1.8, 1.0, { fontSize: 60, bold: true, color: C.background1, valign: "middle" });
T(s, "Hata 28 kaydın hepsinde azaldı", 8.9, 3.6, 3.6, 0.45, { color: C.background1 });
[[C.accent1, "Telefon"], [C.accent2, "Yan kamera"]].forEach(([c, t], i) => {
  s.addShape(S.ellipse, { x: 8.7 + i * 1.6, y: 4.72, w: 0.24, h: 0.24, fill: { color: c }, objectName: "Renk anahtarı" });
  T(s, t, 9.05 + i * 1.6, 4.64, 1.5, 0.4, { valign: "middle" });
});
ikili(s, `Önden kamerada ${tr(maeOf(ANA, HAZIR))} → ${tr(mae(ANA))}`, "Kazanç daha küçük; test 18 kişi, telefonda 10 kişi", 8.7, 5.35, 4.0, 1.1);
s.addNotes("[2:15–2:35]\nİnce ayarlı modelin ayrıntısı bu. Her çizgi bir kayıt; solda hazır modelin hatası, sağda ince ayarlı modelinki. Çizgilerin hepsi aşağı iniyor. Ortalama hata 7,5 atımdan 1,64'e düşüyor. Kazancı sağlayan, modeli telefona benzer görüntülerle eğitmek oldu.\n(Sorulursa: klasik yöntem POS aynı testte 15,63 atım yanılıyor. Kişi düzeyinde %95 güven aralığı önden 0,69–1,91, telefonda 1,06–2,46. Telefondaki fark anlamlı, düzeltilmiş p = 0,023; önden testte hazır modele göre fark kişi düzeyinde anlamlı değil.)");

// 8 ------------------------------------------------------------------ uygulama nasıl çalışıyor
s = add("ICERIK", "Uygulama nasıl çalışıyor?");
const AKIS = [["Kamera", "Saniyede 30 kare; ön ya da arka kamera"], ["Yüzü bul", "pico, bulamazsa YuNet; 4 karede bir"],
  ["Kırp", "Yüz kutusu × 1,5 → 72 × 72 piksel"], ["Model", "161 kareden 160 örneklik nabız dalgası (ONNX)"],
  ["Birleştir", "Üst üste binen pencereler, ortası ağır basar"], ["Süz", "Dakikada 42–210 atım dışı atılır"],
  ["Nabız (BPM)", "Spektrumun tepesi; 12–15 s'de, en geç 20 s'de"]];
const AX = [0.7, 3.8, 6.9, 10.0], AW2 = 2.7, AH = 1.75, AY = [1.55, 3.85];
const yer = (i) => (i < 4 ? [AX[i], AY[0]] : [AX[6 - i + 1], AY[1]]);    // yılan düzeni: üst satır sağa, alt satır sola
AKIS.forEach(([h, t], i) => {
  const [x, y] = yer(i), ana = i === 3;
  kutu(s, x, y, AW2, AH, ana ? C.accent1 : C.background2, `${h} zemini`);
  if (i === 6) s.addShape(S.roundRect, { x, y, w: AW2, h: AH, rectRadius: 0.12, fill: { color: BG, transparency: 100 }, line: { color: C.accent1, width: 2.5 }, objectName: "Sonuç çerçevesi" });
  s.addText(String(i + 1), { shape: S.ellipse, x: x + 0.18, y: y + 0.18, w: 0.46, h: 0.46, margin: 0, align: "center", valign: "middle", bold: true, fontSize: 16,
    color: ana ? C.accent1 : C.background1, fill: { color: ana ? C.background1 : C.accent1 }, objectName: `Adım ${i + 1}` });
  T(s, h, x + 0.76, y + 0.18, AW2 - 0.9, 0.46, { bold: true, fontSize: 20, color: C.background1, valign: "middle" });
  T(s, t, x + 0.2, y + 0.78, AW2 - 0.35, 0.9, { fontSize: 15, color: ana ? C.background1 : C.accent6 });
});
[0, 1, 2].forEach((i) => ok(s, AX[i + 1] - 0.36, AY[0] + AH / 2 - 0.18, C.accent1, 0.3));
ok(s, AX[3] + AW2 / 2 - 0.18, AY[0] + AH + 0.12, C.accent1, 0.36, S.downArrow, 0.32);
[1, 2].forEach((i) => ok(s, AX[i + 1] - 0.36, AY[1] + AH / 2 - 0.18, C.accent1, 0.3, S.leftArrow));
// Yan çıktı: atımlardan HRV ve stres
s.addShape(S.roundRect, { x: AX[0], y: AY[1], w: AW2, h: AH, rectRadius: 0.12, fill: { color: BG }, line: { color: C.accent5, width: 1.5, dashType: "dash" }, objectName: "HRV zemini" });
T(s, [{ text: "Atımlar → HRV, stres", options: { bold: true, fontSize: 18, color: C.accent5, breakLine: true } },
  { text: "Dalgadaki tepeler arası süre; deneysel", options: { fontSize: 15, color: C.accent6 } }], AX[0] + 0.2, AY[1] + 0.2, AW2 - 0.35, AH - 0.3);
ok(s, AX[1] - 0.36, AY[1] + AH / 2 - 0.18, C.accent5, 0.3, S.leftArrow);
[["Kurulum yok", "web uygulaması, internetsiz de açılır"], ["Görüntü telefondan çıkmaz", "her şey cihazda hesaplanır"], ["Model 252 KB", "yaklaşık 52 bin parametre"]].forEach(([h, t], i) =>
  ikili(s, h, t, 0.7 + i * 4.1, 6.0, 3.9, 0.9, { h: { fontSize: 18 }, t: { fontSize: 15, color: C.accent4 } }));
s.addNotes("[2:35–3:10]\nUygulama telefonun tarayıcısında çalışıyor, kurulum gerekmiyor. Kamera saniyede 30 kare veriyor. Önce yüzü buluyoruz; hızlı bir dedektör bulamazsa küçük bir sinir ağı devreye giriyor. Yüzü 72'ye 72 piksele küçültüyoruz, eğitimdeki gibi. Model ayrı bir iş parçacığında, 161 karelik pencerelerden nabız dalgasını çıkarıyor; pencereler üst üste biniyor ve birleştiriliyor. Sonra insan nabzı olamayacak frekansları atıyoruz; spektrumun tepesi nabzı, yani dakikadaki atım sayısını veriyor. Asıl çıktı bu. Sinyal iyiyse ölçüm 12–15 saniyede kendisi bitiyor. Yan çıktı olarak dalgadaki atımların arasındaki süreden HRV ve kaba bir stres tahmini çıkarıyoruz; bunlar deneysel.\n(Sorulursa: tek kötü pencere sonucu sıçratmasın diye spektrumlar bir takip süzgecinden geçiyor. Erken bitirme şartı: en az 12 s, sinyal-gürültü oranı 3 dB üstü, art arda iki tahmin farkı en fazla 2 atım.)");

// 9 ------------------------------------------------------------------ ekranda neler var
s = add("ICERIK", "Ekranda neler var?");
const TX = 5.2, TY = 1.5, TH = 5.5, TW = telefon(s, TX, TY, TH);
const ekY = (p) => TY + 0.1 + p / 780 * (TH - 0.2);
// [başlık, açıklama, ekrandaki y pikseli, sağ tarafta mı, hedefin x pikseli] (390 × 780 ekran, sürüm 35)
[["Yüz kutusu", "modelin baktığı bölge", 72, 0, 113], ["Nabız (BPM)", "dakikadaki atım sayısı", 272, 0, 30], ["HRV", "atımlar arası değişim, deneysel", 418, 0, 30],
 ["Nabız geçmişi", "ölçüm boyunca", 622, 0, 40], ["Kayan dalga", "her atımda kalp bir kez atar", 262, 1, 328], ["Stres ve sinyal", "tahmini stres, ölçüm kalitesi", 432, 1, 300]].forEach(([h, t, py, sag, px]) => {
  const y = ekY(py), hx = TX + 0.1 + px / 390 * (TW - 0.2), x0 = sag ? hx : 3.95, x1 = sag ? 9.35 : hx;
  cizgi(s, x0, y, x1 - x0, 0, C.accent1, sag ? { beginArrowType: "oval" } : { endArrowType: "oval" });
  ikili(s, h, t, sag ? 9.5 : 0.7, y - 0.35, 3.2, 0.75, { kutu: { align: sag ? "left" : "right" } });
});
kutu(s, 9.0, 1.5, 3.7, 1.4, C.background2, "Kip zemini");
T(s, [{ text: "Nabzımı ölç", options: { bold: true, color: C.accent1 } }, { text: "  tek sonuç, ~15 s", options: { breakLine: true } },
  { text: "Canlı izle", options: { bold: true, color: C.accent1 } }, { text: "  siz durdurana kadar", options: {} }], 9.2, 1.5, 3.4, 1.4, { fontSize: 17, valign: "middle", paraSpaceAfter: 6 });
s.addNotes("[3:10–3:30]\nEkranda nabzı büyük sayıyla görüyoruz. Yanında dalga kayıyor; dalgada bulunan her atımda kalp bir kez atıyor, yani bu bir süs değil, ölçülen atımlar. Altta HRV, stres tahmini ve sinyal kalitesi var. İki kip var: tek ölçüm yaklaşık 15 saniyede biter, canlı izleme siz durdurana kadar sürer.\n(Sorulursa: ekrandaki yüz yapay zekâyla üretilmiş bir fotoğraf; nabzı videoya yapay olarak ekledim, uygulama onu gerçekten ölçtü. Düzenli yapay nabızda HRV sıfır olmalı, uygulama 20–40 ms gösteriyor; bu kameranın gürültü tabanı, o yüzden HRV deneysel.)");

// 10 ----------------------------------------------------------------- sınırlar
s = add("ICERIK", "Kalan hata birkaç kişide toplanıyor");
const kg = {};
csv(M("pencereler.csv")).filter((r) => r["küme"] === UYG).forEach((r) => { ((kg[r.kisi] ??= {})[r.video] ??= []).push(Math.abs(r.tahmin - r.referans)); });
const ort = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const KK = csv(M("tablo_kisi_kamera.csv"));               // kişi × kamera, ortalama hataya göre sıralı
const KISI = Object.values(kg).map((v) => ort(Object.values(v).map(ort))).sort((a, b) => a - b);
if (KK.some((r, i) => Math.abs(+r.ort - KISI[i]) > 0.01)) throw new Error("tablo_kisi_kamera.csv eski");
if (KISI.filter((v) => v < 1.3).length !== 7 || KISI.length !== 10) throw new Error("slayt 10 metni veriyle uyuşmuyor");
const KX = (i) => 1.95 + i * 0.66, KW = 0.6, TABAN = 4.35;
T(s, "Kişi başına ortalama hata (atım/dakika), uygulama testi", 0.7, 1.45, 7.9, 0.35, { fontSize: 16 });
KISI.forEach((v, i) => {
  const h = v / 7.8 * 2.05, c = v < 1.3 ? ACIK : v < 5 ? C.accent3 : C.accent1;
  s.addShape(S.rect, { x: KX(i) + 0.06, y: TABAN - h, w: KW - 0.12, h, fill: { color: c }, objectName: `Kişi ${i + 1} hatası` });
  T(s, v.toFixed(1).replace(".", ","), KX(i) - 0.05, TABAN - h - 0.36, KW + 0.1, 0.32, { fontSize: i === 9 ? 22 : 16, bold: i === 9, align: "center", valign: "bottom", color: i === 9 ? C.accent1 : C.text1 });
});
T(s, "Kişi", 0.7, TABAN + 0.07, 1.1, 0.32, { fontSize: 14, color: C.accent4 });
const RENK = (v) => (v < 1 ? "1C2230" : v < 2 ? "3B1619" : v < 5 ? "7F1D1D" : "EF4444");
[["FullHDwebcam", "Önden"], ["IriunWebcam", "Telefon"], ["USBVideo", "Yan"]].forEach(([k, ad], j) => {
  const y = TABAN + 0.48 + j * 0.56;
  T(s, ad, 0.7, y, 1.2, 0.5, { bold: true, valign: "middle" });
  KK.forEach((r, i) => {
    if (!j) T(s, String(i + 1), KX(i), TABAN + 0.07, KW, 0.32, { fontSize: 14, align: "center", color: C.accent4 });
    s.addText((+r[k]).toFixed(1).replace(".", ","), { shape: S.rect, x: KX(i), y, w: KW, h: 0.5, margin: 0, align: "center", valign: "middle", fontSize: 16, bold: +r[k] >= 5, color: C.background1, fill: { color: RENK(+r[k]) }, objectName: `${ad}, kişi ${i + 1}` });
  });
});
T(s, "Kutular: aynı kişinin her kameradaki hatası", 0.7, 6.6, 7.9, 0.3, { fontSize: 14, color: C.accent4 });
[["7 kişi", "hata en fazla 1,3 atım", ACIK], ["1 kişi", `hata ${KISI[9].toFixed(1).replace(".", ",")} atım; önden yalnız 1,3`, C.accent1]].forEach(([a, b, c], i) =>
  ikili(s, a, b, 9.2, 1.5 + i * 1.4, 3.6, 1.2, { h: { fontSize: 44, color: c }, t: { fontSize: 18 } }));
kutu(s, 8.95, 4.5, 3.75, 1.95, C.background2, "Gözlem zemini");
T(s, [{ text: "Telefon ve yan kayıtlarında", options: { bold: true, fontSize: 18, color: C.text2, breakLine: true } },
  ...["baş kameraya dönük değil", "saç yanağı kısmen örtüyor", "el bazen yüze değiyor"].map((t, i) => ({ text: t, options: { fontSize: 18, bullet: true, breakLine: i < 2 } }))], 9.2, 4.68, 3.35, 1.65, { paraSpaceAfter: 4 });
s.addNotes("[3:30–3:45]\nHata herkeste aynı değil. On kişinin yedisinde en fazla 1,3 atım, bir kişide ise 7,8. Alttaki kutulara bakın: aynı kişide önden hata yalnız 1,3; sorun telefon ve yan kamerada. O kayıtlarda baş dönük, saç yanağı örtüyor. Yani sistem her koşulda güvenilir değil; tıbbi cihaz da değil.\n(Sorulursa: tek kişiye dayandığı için bu bir gözlem, kanıtlanmış bir neden değil.)");

// 11 ----------------------------------------------------------------- demo + kapanış
s = add("KOYU", "Şimdi canlı deneyelim");
s.addShape(S.roundRect, { x: 0.7, y: 1.6, w: 4.0, h: 4.0, rectRadius: 0.1, fill: { color: "FFFFFF" }, objectName: "QR zemini" });
s.addImage({ path: G("qr.png"), x: 0.9, y: 1.8, w: 3.6, h: 3.6, altText: "Uygulamanın QR kodu: https://nisagwn.github.io/rppg/", objectName: "QR kodu" });
T(s, "nisagwn.github.io/rppg", 0.7, 5.8, 4.0, 0.45, { fontSize: 20, bold: true, color: C.background1, align: "center" });
["QR kodu okut", "“Nabzımı ölç”e dokun", "~15 saniye hareketsiz kal"].forEach((t, i) => {
  s.addText(String(i + 1), { shape: S.ellipse, x: 5.3, y: 1.7 + i * 0.85, w: 0.6, h: 0.6, margin: 0, align: "center", valign: "middle", bold: true, fontSize: 20, color: C.background1, fill: { color: C.accent1 }, objectName: `Adım ${i + 1}` });
  T(s, t, 6.1, 1.7 + i * 0.85, 3.4, 0.6, { fontSize: 22, color: C.background1, valign: "middle" });
});
ikili(s, "Sırada", "Gerçek telefonlarla,\nyeni kişilerde ölçüm", 5.3, 4.4, 3.7, 1.15, { h: { color: C.accent1 }, t: { fontSize: 18, color: C.background1 } });
T(s, "Tıbbi cihaz değildir; tanı için kullanılmaz.", 5.3, 5.8, 4.1, 0.45, { fontSize: 16, color: C.accent6, valign: "middle" });
telefon(s, 9.5, 0.45, 6.4, "sonuc");
s.addNotes("[3:45–4:40]\nŞimdi canlı deneyelim. QR kodu okutup siz de açabilirsiniz. “Nabzımı ölç”e dokunuyorum; yüzüm aydınlık, hareketsiz duruyorum. Sinyal iyiyse ölçüm 15 saniye civarında kendisi bitiyor.\n(Ölçüm sürerken:) Sıradaki adım, gerçek telefonlarla yeni kişilerde ölçüm yapmak.\n(Sayı çıkınca:) Nabzım şu an ... görünüyor; parmaktaki oksimetre ... gösteriyor. Uygulama ölçümden sonra durumumu soruyor, ona göre kısa bir bilgi veriyor; altta HRV ve stres tahmini de çıkıyor. Teşekkür ederim, sorularınızı alabilirim.\n\nYEDEK: Canlı ölçüm çalışmazsa en fazla 10 saniye bekle, önceden çekilen demo videosunu (oksimetreyle birlikte) oynat ve bitir. Sağdaki ekran görüntüsündeki yüz gerçek bir kişi değil; yapay zekâ fotoğrafına yapay nabız eklenmiş videodur.\n\nBundan sonraki slaytlar sunulmaz; yalnız ilgili soru gelirse açılır. Slayt gösterisinde numarayı yazıp Enter'a bas: 12 dalga benzerliği, 13 doğruluk, 14 başka modeller, 15 etiket kayması, 16 uygulama hatası ve gecikme, 17 ağ ve eğitim. Her ek slaytın başında hangi soruya cevap olduğu yazıyor.");

// ==================================================================== ek slaytlar
bolum = "Ek: sorular için";
pres.addSection({ title: bolum });
const sutun = (s, satirlar, x, w) => satirlar.forEach(([h, t], i) => ikili(s, h, t, x, 1.65 + i * 1.5, w, 1.35));
const tablo = (s, rows, x, y, colW, rowH) => s.addTable(rows.map((r, i) => r.map((t, j) => ({ text: t, options: { bold: i === 0, color: i ? C.text1 : C.background1, fill: { color: i ? C.background2 : C.accent1 }, align: j && colW.length > 2 ? "center" : "left" } }))),
  { x, y, w: colW.reduce((a, b) => a + b, 0), colW, fontSize: 16, rowH, valign: "middle", border: { type: "solid", pt: 1, color: BG }, margin: [0.03, 0.1, 0.03, 0.1] });

// 12 ----------------------------------------------------------------- kanıt
s = ek("Yüzden bulunan dalga gerçekten nabza benziyor mu?", "Kamera, parmaktaki sensöre yakın bir ritim buluyor");
dalga(s, [["Parmaktaki sensör", TD.map((r) => +r.parmak)], ["Yüz videosu", TD.map((r) => +r.yuz)]], TD.map((r) => String(Math.round(+r.t))), 0.5, 1.5, 12.3, 3.75, [C.accent1, ACIK],
  { lineSize: 4, showLegend: true, legendPos: "t", legendFontSize: 18, catAxisHidden: false, catAxisLabelFrequency: 30, ...EKSEN("Zaman (saniye)"), catAxisLineShow: false, valAxisMinVal: -3, valAxisMaxVal: 3, catAxisLabelPos: "low", altText: "Yüz videosundan kestirilen dalga ile parmak PPG'si, 9 saniye" });
[["0,96", "atım/dakika: bu kayıttaki ortalama hata"], ["0,97", "atım/dakika: 28 kaydın ortancası"]].forEach(([a, b], i) => {
  T(s, a, 0.7 + i * 4.1, 5.6, 1.4, 0.8, { fontSize: 44, bold: true, color: C.accent1, valign: "middle" });
  T(s, b, 2.2 + i * 4.1, 5.6, 2.2, 0.8, { fontSize: 16, valign: "middle" });
});
T(s, "En iyisi değil, tipik bir telefon kaydı", 9.0, 5.6, 3.6, 0.8, { fontSize: 18, bold: true, color: C.text2, valign: "middle" });
s.addNotes("Soru: \"Yüzden bulunan dalga gerçekten nabza benziyor mu?\"\nBu gerçek bir telefon kaydı. Kırmızı çizgi parmaktaki sensör, açık çizgi ince ayarlı modelin yüzden bulduğu dalga. Birebir aynı değiller ama atım aralıkları benzer; nabız için gereken de bu. En iyi kaydı değil, tipik olanı seçtim.\n(Sorulursa: iki dalga, karşılaştırma için zamanda 0,33 saniye hizalandı; korelasyon 0,53.)");

// 13 ----------------------------------------------------------------- doğruluk: 100 ölçümde kaç doğru
s = ek("Ne kadar doğru?", "Telefonda 100 ölçümün 93'ü doğru çıkıyor");
// ≤5 BPM yüzdesi, telefon / yan USB testi (results/derin_ogrenme/test_kamera_tur5/test_ozet.csv, Viterbi'li)
const KO = csv2(path.join(ROOT, "results", "derin_ogrenme", "test_kamera_tur5", "test_ozet.csv"));
const p5 = (y) => { const r = KO.find((q) => q["yöntem"] === y); if (!r) throw new Error(`test_ozet'te yok: ${y}`); return Math.round(+r["≤5 BPM %"]); };
const WAF = [["Klasik yöntem (POS)", p5("POS (yüz kırpıntısı)+Viterbi"), ACIK, C.text1], ["Hazır model", p5("FactorizePhys PURE (hazır)+Viterbi"), ACIK, C.text1],
  ["İnce ayarlı model", p5("FactorizePhys ince ayarlı (son epoch)+Viterbi"), "EF4444", C.accent1]];
if (WAF[2][1] !== Math.round(+ST[TEL]["≤5BPM%"])) throw new Error("slayt 13: yüzdeler tablo_istatistik ile uyuşmuyor");
const KARE = 0.25, ARA = 0.05;
WAF.forEach(([ad, n, renk, yazi], w) => {
  const x0 = 0.7 + w * 4.15, y0 = 2.35;
  if (w === 2) kutu(s, x0 - 0.2, 1.6, 3.45 + 0.4, 4.6, PANEL_KIRMIZI, "Vurgu zemini");
  T(s, ad, x0, 1.7, 3.45, 0.4, { fontSize: 20, bold: true, color: w === 2 ? C.background1 : C.text2 });
  for (let k = 0; k < 100; k++) {
    const r = Math.floor(k / 10), c = k % 10, dolu = k < n;
    s.addShape(S.rect, { x: x0 + c * (KARE + ARA), y: y0 + r * (KARE + ARA), w: KARE, h: KARE, fill: { color: dolu ? renk : BG, transparency: dolu ? 0 : 100 },
      line: dolu ? { type: "none" } : { color: "3A4150", width: 1 }, objectName: `${ad} ölçüm ${k + 1}` });
  }
  T(s, [{ text: String(n), options: { fontSize: 40, bold: true, color: yazi } }, { text: " / 100 doğru", options: { fontSize: 18, color: C.accent6 } }], x0, 5.4, 3.45, 0.7, { valign: "middle" });
});
[0, 1].forEach((i) => ok(s, 0.7 + (i + 1) * 4.15 - 0.55, 3.75, C.accent1, 0.3));
s.addShape(S.rect, { x: 0.7, y: 6.42, w: 0.22, h: 0.22, fill: { color: ACIK }, objectName: "Dolu kare" });
s.addShape(S.rect, { x: 0.7 + 0.32, y: 6.42, w: 0.22, h: 0.22, fill: { color: BG, transparency: 100 }, line: { color: "3A4150", width: 1 }, objectName: "Boş kare" });
T(s, [{ text: "Her kare 10 saniyelik bir ölçüm. ", options: { bold: true, color: C.text2 } },
  { text: "Dolu kare: kameranın bulduğu nabız, parmaktaki sensörden en fazla 5 atım/dakika farklı. Boş kare: daha fazla şaştı.", options: {} }],
  1.4, 6.33, 11.3, 0.4, { fontSize: 16, valign: "middle" });
s.addNotes(`Soru: "Ne kadar doğru?"\nTelefon ve yan kamera testinde 4.746 ölçüm var; burada her kare 100 ölçümden biri. Kameranın bulduğu nabız, parmak sensöründen en fazla 5 atım farklıysa kare dolu. Klasik yöntem 100 ölçümün ${WAF[0][1]}'ünde, hazır model ${WAF[1][1]}'ında, ince ayarlı model ${WAF[2][1]}'ünde doğru.\n(Sorulursa: ortalama hata ${tr(mae(TEL))}, ölçümlerin yarısında hata 1 atımdan az (ortanca 0,97). Önden kamerada 100'de ${Math.round(+ST[ANA]["≤5BPM%"])}, ortalama hata ${tr(mae(ANA))}. Ortalama sapma ${tr(+ST[TEL].BA_sapma)}: genel bir kayma yok, hata bazı ölçümlerdeki büyük yanılmalardan geliyor. Ayrıntılı dağılım makalede Şekil 10.)`);

// 14 ----------------------------------------------------------------- modeller
s = ek("Hazır model kullandın, katkın ne? Daha yeni bir model denedin mi?", "En düşük hata ince ayarlı FactorizePhys'te");
const MOD = [["Klasik yöntem (POS)", "POS (yüz kırpıntısı)"], ["FactorizePhys, hazır", HAZIR], ["FacePhys, hazır", "FacePhys, hazır ağırlık"], ["FacePhys, ince ayarlı", "FacePhys, ince ayarlı"], ["FactorizePhys, sıfırdan", "FactorizePhys, sıfırdan"], ["FactorizePhys, ince ayarlı", "Bu çalışma"]].map(([a, k]) => [a, maeOf(TEL, k)]);
s.addChart(pres.charts.BAR, [{ name: "Ortalama hata", labels: MOD.map((r) => r[0]), values: MOD.map((r) => r[1]) }],
{ ...YAZI(), ...BASLIK("Telefon ve yan kamera: ortalama hata (atım/dakika)"), x: 0.6, y: 1.5, w: 7.6, h: 5.3, barDir: "bar", barGapWidthPct: 40, catAxisOrientation: "maxMin", chartColors: MOD.map((_, i) => THEME.colors[i === 5 ? "accent1" : i === 4 ? "accent2" : "accent3"]),
  altText: "Altı modelin telefon ve yan kamera testindeki ortalama hatası", showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: "0.00", valAxisHidden: true, showLegend: false });
sutun(s, [["Sıfırdan eğitim de yakın: 1,96", "Aradaki fark anlamlı değil (p = 0,32). Kazanç büyük ölçüde veriden geliyor görünüyor."],
 ["FacePhys geçemedi: 2,97", "2026 modelini de ince ayarladım (p = 0,031). Daha az eğitildi; genel bir hüküm değil."],
 ["Önden testte fark küçük", "Hazır modele göre fark kişi düzeyinde anlamlı değil (p = 0,32)."]], 8.7, 4.0);
{ const { w, h } = png(M("logo_facephys.png")), W = Math.min(1.6, 0.65 * w / h), H = W * h / w;
  s.addShape(S.roundRect, { x: 8.62, y: 6.07, w: W + 0.16, h: H + 0.16, rectRadius: 0.06, fill: { color: "FFFFFF" }, objectName: "Logo zemini" });
  s.addImage({ path: M("logo_facephys.png"), x: 8.7, y: 6.15, w: W, h: H, altText: "FacePhys logosu (lisans koşulu)", objectName: "FacePhys logosu" });
  T(s, "p: kişi düzeyinde, Holm düzeltmeli", 8.9 + W, 6.15, 3.8 - W, H, { fontSize: 14, color: C.accent4, valign: "middle" }); }
s.addNotes("Soru: \"Hazır model kullandın, katkın ne?\" ya da \"Daha yeni model denedin mi?\"\nHazır model telefonda 7,47 yanılıyor, ince ayardan sonra 1,64. Aynı ağı sıfırdan eğittiğimde de 1,96; yani belirleyici olan eğitim verisi görünüyor. 2026 tarihli FacePhys'i de ince ayarladım, 2,97 verdi. Ayrıca etiket kaymalarını buldum ve modeli tarayıcıya taşıyıp uçtan uca ölçtüm.\n(FacePhys logosu lisansı gereği gösteriliyor; silme.)");

// 15 ----------------------------------------------------------------- etiket kayması
s = ek("Veride sorun var mıydı?", "Telefon ve yan kamerada etiket ile görüntü kayıktı");
// Sol: yan kamerada düzeltmeden önce ve sonra (şematik, 80 atım/dk)
const nabiz = (t) => { const f = 2 * Math.PI * t / 0.75; return Math.sin(f) + 0.45 * Math.sin(2 * f - 0.9); };
const te = Array.from({ length: 76 }, (_, i) => i / 30);
[["Önce: yan kamera", 8, "Etiket görüntüden 270 ms önde: neredeyse tersi", C.accent2], ["Sonra: 8 kare kaydırdım", 0, "Etiket görüntüyle aynı anda: iki çizgi üst üste", C.accent1]].forEach(([h, k, t, c], i) => {
  const y = 1.6 + i * 2.05;
  kutu(s, 0.7, y, 5.6, 1.85, C.background2, `${h} zemini`);
  T(s, h, 0.95, y + 0.12, 5.2, 0.38, { fontSize: 18, bold: true, color: i ? C.accent1 : C.text2 });
  dalga(s, [["Görüntüdeki nabız", te.map(nabiz)], ["Etiket", te.map((x) => nabiz(x + k / 30))]], te.map(String), 0.9, y + 0.5, 5.2, 0.95, [ACIK, c], { valAxisMinVal: -1.6, valAxisMaxVal: 1.6, altText: `${h}: görüntü ile etiket, şematik` });
  T(s, t, 0.95, y + 1.45, 5.2, 0.32, { fontSize: 14, color: C.accent6 });
});
[[ACIK, "Görüntüdeki nabız"], [C.accent2, "Etiket (parmak sensörü)"]].forEach(([c, t], i) => { cizgi(s, 0.95 + i * 2.6, 5.8, 0.35, 0, c, { width: 4 }); T(s, t, 1.4 + i * 2.6, 5.65, 2.3, 0.3, { fontSize: 14, valign: "middle" }); });
// Sağ: görüntü–etiket uyumu (POS–etiket korelasyonu, gecikme 0; her kamera 150 video; results/derin_ogrenme/VERI_KALITESI.md)
s.addChart(pres.charts.BAR, [{ name: "Düzeltmeden önce", labels: ["Önden", "Telefon", "Yan kamera"], values: [0.30, -0.12, -0.26] }, { name: "Düzeltmeden sonra", labels: ["Önden", "Telefon", "Yan kamera"], values: [0.30, 0.14, 0.15] }],
  { ...YAZI(), ...BASLIK("Görüntü ile etiketin uyumu (korelasyon)"), x: 6.7, y: 1.5, w: 6.0, h: 4.0, barDir: "col", barGrouping: "clustered", barGapWidthPct: 50,
    chartColors: ["6B7280", "EF4444"], showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: "+0.00;−0.00;0.00", valAxisHidden: true, valAxisMinVal: -0.4, valAxisMaxVal: 0.42,
    catAxisLabelPos: "low", catAxisLabelFontSize: 18, showLegend: true, legendPos: "b", altText: "Görüntü–etiket korelasyonu: telefonda −0,12'den +0,14'e, yan kamerada −0,26'dan +0,15'e" });
T(s, "Sıfırın altı:\netiket görüntünün tersi", 6.85, 3.55, 2.1, 0.6, { fontSize: 14, color: C.accent2 });
kutu(s, 6.7, 5.6, 6.0, 1.25, PANEL_KIRMIZI, "Sonuç zemini");
T(s, [{ text: "Neden önemli? ", options: { bold: true, color: C.background1 } },
  { text: "Eğitim videolarının %60'ı bu iki kameradan; model yanlış zamanlı dalgayı öğreniyordu. Düzeltince telefon testinde hata 1,90'dan 1,71'e indi (p = 0,49, kesin değil).", options: { color: C.accent6 } }],
  6.95, 5.6, 5.6, 1.25, { fontSize: 15, valign: "middle" });
s.addNotes("Soru: \"Veride sorun var mıydı?\"\nEvet. MCD veri setinde üç kamera aynı parmak sensörünü paylaşıyor, ama telefon ve yan kameranın etiketi görüntüye göre erken kaydedilmiş: telefonda 4 kare, yan kamerada 8 kare, yani 270 milisaniye. Bu, nabız periyodunun yarısına yakın; soldaki üst çizimde görüldüğü gibi etiket görüntünün neredeyse tersi oluyor. Sağdaki grafik bunu ölçüyor: düzeltmeden önce telefon ve yan kamerada uyum sıfırın altında, yani etiket ters. Etiketleri kaydırınca üçü de pozitif oldu.\n(Sorulursa: her kamerada 150 videoda görüntüden klasik yöntemle çıkan dalga ile etiketi kaydırarak en iyi örtüştüğü anı buldum. Önden kameranın kendisi de 3 kare kayık ama bu beklenen: kan parmağa yüzden geç ulaşır, test etiketleri de bu hizada. Ayrıca bu veri setinin parmak sinyali ters işaretliydi, onu da çevirdim. Düzeltmenin hataya katkısı istatistiksel olarak kesin değil.)");

// 16 ----------------------------------------------------------------- uygulama hatası
s = ek("Uygulamadaki hata neden düştü, modeli mi değiştirdin?", "Uygulamanın hatası iki adımda 4,28'den 1,78'e indi");
s.addChart(pres.charts.BAR, [{ name: "Ortalama hata", labels: ["İlk ölçüm", "Bilgisayar boşken", "Doğru anla eşleşince"], values: [4.28, Math.round(LAG[0].MAE * 100) / 100, mae(UYG)] }],
{ ...YAZI(), ...BASLIK("Uygulamanın ortalama hatası (atım/dakika)"), x: 0.6, y: 1.5, w: 5.9, h: 4.1, barDir: "col", barGapWidthPct: 55, chartColors: ["accent3", "accent4", "accent1"].map((k) => THEME.colors[k]), altText: "Uygulama hatası: 4,28, 2,89 ve 1,78",
  showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: "0.00", dataLabelFontSize: 18, valAxisHidden: true, valAxisMinVal: 0, valAxisMaxVal: 5, showLegend: false });
s.addChart(pres.charts.LINE, [{ name: "Ortalama hata", labels: LAG.map((r) => String(+r.L_s).replace(".", ",")), values: LAG.map((r) => +r.MAE) }],
{ ...YAZI(), ...BASLIK("Sonuç kaç saniye önceye ait sayılırsa hata ne olur?"), x: 6.8, y: 1.5, w: 5.9, h: 4.1, chartColors: [C.accent2], lineSize: 4, lineDataSymbol: "none", altText: "Sonuç geriye kaydırıldıkça ortalama hatanın değişimi; en düşük yaklaşık 2,75 saniyede",
  ...EKSEN("Saniye"), catAxisLabelFrequency: 4, valAxisMinVal: 0, valAxisMaxVal: 4, valAxisMajorUnit: 1, valAxisLabelFormatCode: "0", valGridLine: { color: IZGARA, size: 0.75 }, showLegend: false });
[["İşlem yükü", "İlk ölçümde bilgisayar başka işlerle meşguldü; model yavaşlayınca hata arttı."], ["Zaman eşleştirmesi", "Sonuç, ortanca 2,2 saniye önce biten dalgaya aitti. Sürüm 20 bu zamanı da kaydediyor."]].forEach(([h, t], i) => ikili(s, h, t, 0.8 + i * 6.2, 5.8, 5.5, 1.05));
s.addNotes("Soru: \"Uygulamadaki hata neden düştü, modeli mi değiştirdin?\"\nHayır, model aynı. İlk ölçümde bilgisayar meşguldü: boşken 4,28'den 2,89'a indi. Sonra her sonucu ait olduğu zamanla karşılaştırdım: 1,78. Bu eşleştirme ölçümü doğru yapar ama kullanıcının gördüğü gecikmeyi kaldırmaz.\nTest, masaüstü bilgisayarda kayıtlı 60 video kesitiyle yapıldı; gerçek telefonlarda yeni kişilerle henüz ölçmedim.");

// 17 ----------------------------------------------------------------- ağ ve eğitim
s = ek("Ağ nasıl çalışıyor, nasıl eğittin?", "Küçük bir ağ, kare farklarını dalgaya çeviriyor");
for (let i = 4; i >= 0; i--) s.addImage({ path: G("foto_72.png"), x: 0.7 + i * 0.16, y: 2.1 - i * 0.12, w: 1.6, h: 1.6, altText: "Yüz karesi", objectName: `Kare ${i + 1}` });
ikili(s, "161 kare", "yaklaşık 5,3 saniye", 0.7, 3.85, 2.4, 0.7, { h: { fontSize: 16, color: C.text1 } });
[["Fark", "ardışık kareler", 3.6, 1.6, C.accent3, C.text1], ["3B evrişim", "uzay ve zaman birlikte", 5.65, 1.95, C.accent1, C.background1], ["Dikkat", "matris ayrıştırma ile", 8.05, 1.95, "7F1D1D", C.background1]].forEach(([h, t, x, w, z, c]) => {
  ok(s, x - 0.41, 2.65, C.accent1);
  s.addText([{ text: h, options: { bold: true, fontSize: 20, breakLine: true } }, { text: t, options: { fontSize: 14 } }], { shape: S.roundRect, rectRadius: 0.12, x, y: 1.95, w, h: 1.75, margin: 0.08, align: "center", valign: "middle", color: c, fill: { color: z }, objectName: h });
});
ok(s, 10.09, 2.65, C.accent1);
kutu(s, 10.5, 1.95, 2.2, 1.75, C.background2, "Çıktı zemini");
dalga(s, [["Nabız dalgası", BD.slice(0, 160).map((r) => +r.ham)]], tb.slice(0, 160), 10.55, 2.1, 2.1, 1.45, [C.accent2], { altText: "Çıktı: nabız dalgası" });
ikili(s, "160 örnek", "nabız dalgası", 10.5, 3.85, 2.2, 0.7, { h: { fontSize: 16, color: C.text1 } });
[["52.169", "parametre"], ["252 KB", "dosya boyutu"]].forEach(([a, b], i) => { T(s, a, 0.7, 4.95 + i * 0.9, 1.8, 0.6, { fontSize: 32, bold: true, color: C.accent1, valign: "middle" }); T(s, b, 2.6, 4.95 + i * 0.9, 1.6, 0.6, { valign: "middle" }); });
tablo(s, [["Eğitim ayarı", "Değer"], ["Hedef", "Parmak sensörünün dalgasıyla korelasyonu artırmak"], ["Son aşama", "100 epoch × 500 adım × 8 parça, AdamW"], ["Veri artırma", "Çevirme, hız (0,8–1,25) ve parlaklık (0,8–1,2)"], ["Donanım", "Kaggle, NVIDIA T4"]], 4.9, 4.7, [1.9, 5.9], 0.42);
s.addNotes("Soru: \"Ağ nasıl çalışıyor, nasıl eğittin?\"\nAğ FactorizePhys (NeurIPS 2024). 161 ardışık karenin farkını alıyor, üç boyutlu evrişimle uzayı ve zamanı birlikte işliyor, dikkat haritasını matris ayrıştırmasıyla hesaplıyor ve 160 örneklik dalga üretiyor. Eğitimde üretilen dalga ile parmak sensörünün dalgası arasındaki korelasyonu artırıyoruz.\nSon epoch'un ağırlıkları kullanıldı; doğrulama kümesi küçük olduğu için en iyi epoch seçimi güvenilir değildi.");

(async () => {
  await pres.writeFile({ fileName: OUT });
  // Tema renkleri: pptxgenjs Office paletini sabit yazar; burada THEME ile değiştirilir
  const z = await JSZip.loadAsync(fs.readFileSync(OUT));
  for (const n of Object.keys(z.files).filter((f) => /^ppt\/theme\/theme\d+\.xml$/.test(f))) {
    let x = await z.file(n).async("string");
    for (const [k, v] of Object.entries(THEME.colors)) x = x.replace(new RegExp(`<a:${k}>[\\s\\S]*?</a:${k}>`), `<a:${k}><a:srgbClr val="${v}"/></a:${k}>`);
    z.file(n, x);
  }
  // Eksen çentikleri kapatılır (pptxgenjs'te seçeneği yok)
  for (const n of Object.keys(z.files).filter((f) => /^ppt\/charts\/chart\d+\.xml$/.test(f)))
    z.file(n, (await z.file(n).async("string")).replace(/<c:majorTickMark val="\w+"\/>/g, '<c:majorTickMark val="none"/>'));
  const out = new JSZip();
  for (const [n, e] of Object.entries(z.files)) if (!e.dir) out.file(n, await e.async("nodebuffer"), { createFolders: false });
  fs.writeFileSync(OUT, await out.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
  console.log("yazıldı:", OUT);
})();
