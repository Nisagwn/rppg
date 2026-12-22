// 5 dakikalık canlı sunumu üretir: docs/sunum.pptx (10 ana slayt + sorular için 5 ek slayt)
// Sayılar results/makale/ altındaki CSV'lerden ve makaledeki Tablo 3'ten gelir. Konuşma metni slayt notlarındadır.
//
//   python scripts/sunum_gorselleri.py   (görseller ve grafik verileri: results/makale/sunum/)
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
const ANA = "Ana test", TEL = "Telefon / yan USB", UYG = "Uygulama v20 (60 kesit)";

const THEME = { name: "Nabiz", headFontFace: "Calibri", bodyFontFace: "Calibri", colors: {
  dk1: "16302F", lt1: "FFFFFF", dk2: "0B3B3A", lt2: "EAF3F1", accent1: "0F766E", accent2: "E4572E", accent3: "9DB8B4",
  accent4: "5B7370", accent5: "E9B44C", accent6: "CFE3DF", hlink: "0F766E", folHlink: "5B7370" } };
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
pres.defineSlideMaster({ title: "KAPAK", background: { color: C.text2 }, objects: [
  ph("title", "title", 0.8, 1.0, 7.6, 1.9, { fontSize: 48, bold: true, color: C.background1, align: "left", valign: "bottom" }),
  ph("body", "body", 0.8, 5.55, 7.6, 1.1, { fontSize: 20, color: C.accent6, align: "left", valign: "top" })] });
pres.defineSlideMaster({ title: "ICERIK", background: { color: C.background1 }, objects: [baslik(C.text2)], slideNumber: no(C.accent4) });
pres.defineSlideMaster({ title: "KOYU", background: { color: C.text2 }, objects: [baslik(C.background1)], slideNumber: no(C.accent3) });
pres.defineSlideMaster({ title: "EK", background: { color: C.background1 }, objects: [baslik(C.text2),
  { text: { text: "Ek: sorular için", options: { x: 0.7, y: 6.98, w: 3, h: 0.3, margin: 0, fontSize: 12, color: C.accent4 } } }], slideNumber: no(C.accent4) });

const T = (s, text, x, y, w, h, o = {}) => s.addText(text, { isTextBox: true, margin: 0, x, y, w, h, valign: "top", color: C.text1, fontSize: 18, ...o });
let bolum = "Sunum";
pres.addSection({ title: bolum });
const add = (masterName, title) => { const s = pres.addSlide({ masterName, sectionTitle: bolum }); s.addText(title, { placeholder: "title" }); return s; };
const kutu = (s, x, y, w, h, color, objectName) => s.addShape(S.roundRect, { x, y, w, h, rectRadius: 0.12, fill: { color }, objectName });
const cizgi = (s, x, y, w, h, color, o = {}) => s.addShape(S.line, { x, y, w, h, line: { color, width: 2, ...o }, objectName: "Çizgi" });
const ok = (s, x, y, color, w = 0.36) => s.addShape(S.rightArrow, { x, y, w, h: 0.36, fill: { color }, objectName: "Ok" });
// Koyu başlık satırı + açıklama
const ikili = (s, h, t, x, y, w, ht, o = {}) => T(s, [{ text: h, options: { bold: true, fontSize: 20, color: C.accent1, breakLine: true, ...o.h } }, { text: t, options: { fontSize: 16, ...o.t } }], x, y, w, ht, o.kutu);
// Telefon çerçevesi içinde uygulama ekranı (390 × 780 piksel; scripts/uygulama_ekranlari.mjs)
const telefon = (s, x, y, h, ekran = "canli") => {
  const b = 0.1, w = (h - 2 * b) / 2 + 2 * b;
  s.addShape(S.roundRect, { x, y, w, h, rectRadius: 0.16, fill: { color: "0A0D0D" }, line: { color: C.accent4, width: 1.5 }, objectName: "Telefon çerçevesi" });
  s.addImage({ path: M(`ekran_${ekran}.png`), x: x + b, y: y + b, w: w - 2 * b, h: h - 2 * b, altText: "Uygulamanın ekran görüntüsü; girdi sentetik yüz videosu", objectName: "Uygulama ekranı" });
  return w;
};
// Grafiklerin ortak yazı biçimi
const YAZI = () => ({ lang: "tr-TR", catAxisLabelFontFace: "+mn-lt", valAxisLabelFontFace: "+mn-lt", catAxisLabelColor: C.text1, valAxisLabelColor: C.text1,
  catAxisLabelFontSize: 16, valAxisLabelFontSize: 16, dataLabelFontFace: "+mn-lt", dataLabelFontSize: 16, dataLabelColor: C.text1,
  catGridLine: { style: "none" }, valGridLine: { style: "none" }, legendFontFace: "+mn-lt", legendFontSize: 16, legendColor: C.text1 });
const BASLIK = (title) => ({ showTitle: true, title, titleFontSize: 16, titleColor: C.text1, titleFontFace: "+mn-lt" });
const EKSEN = (t) => ({ showCatAxisTitle: true, catAxisTitle: t, catAxisTitleFontSize: 16, catAxisTitleColor: C.text1, catAxisTitleFontFace: "+mn-lt" });
const dalga = (s, seriler, etiket, x, y, w, h, renkler, o = {}) => s.addChart(pres.charts.LINE, seriler.map(([name, values]) => ({ name, labels: etiket, values })),
  { ...YAZI(), x, y, w, h, chartColors: renkler, lineSize: 3, lineDataSymbol: "none", catAxisHidden: true, valAxisHidden: true, showLegend: false, ...o });

// 1 ------------------------------------------------------------------ kapak
let s = add("KAPAK", "Telefon kamerasıyla\ntemassız nabız ölçümü");
// Nabız çizgisi: süsleme amaçlı, ölçüm değildir
const pts = []; const beat = [[0, 0], [0.5, 0], [0.62, -0.18], [0.76, 0], [0.9, 0], [0.98, 0.18], [1.1, -1.05], [1.24, 0.45], [1.34, 0], [1.6, 0], [1.8, -0.28], [2.0, 0], [2.6, 0]];
for (let b = 0; b < 3; b++) for (const [x, y] of beat) pts.push({ x: b * 2.6 + x, y: 1.1 + y, moveTo: pts.length === 0 });
s.addShape(S.custGeom, { x: 0.8, y: 3.35, w: 7.8, h: 1.6, points: pts, line: { color: C.accent2, width: 3.5 }, objectName: "Nabız çizgisi", altText: "Süsleme: kalp atımı çizgisi" });
telefon(s, 9.0, 0.45, 6.6);
s.addText("Nisa Güven  ·  230541066\nFırat Üniversitesi, Yazılım Mühendisliği  ·  Sayısal Görüntü İşleme", { placeholder: "body" });
s.addNotes("[0:00–0:10]\nMerhaba, ben Nisa Güven. Projem, hiçbir şey takmadan, yalnızca telefonun kamerasıyla nabız ölçüyor.\n(Sorulursa: ekrandaki yüz gerçek bir kişi değil, sentetik test videosudur.)");

// 2 ------------------------------------------------------------------ problem
s = add("KOYU", "Yüzün rengi her kalp atışında çok az değişir");
[["yuz_normal.gif", "Gözün gördüğü", C.background1], ["yuz_buyutulmus.gif", "Renk değişimi büyütülünce", C.accent5]].forEach(([f, t, c], i) => {
  const x = 0.7 + i * 4.55;
  s.addImage({ path: G(f), x, y: 1.6, w: 4.25, h: 4.25, altText: i ? "Aynı yüz, renk değişimi büyütülmüş: her atımda renk gidip geliyor" : "Yüz videosu: renk değişimi görünmüyor", objectName: t });
  T(s, t, x, 6.0, 4.25, 0.45, { fontSize: 22, bold: true, color: c });
});
[["Göz göremez", "Değişim, kamera gürültüsünden bile küçük"], ["Kolayca bozulur", "Hareket, ışık ve video sıkıştırma"], ["Yine de ölçülür", "Çok sayıda piksel birlikte değerlendirilince"]].forEach(([h, t], i) =>
  ikili(s, h, t, 9.85, 1.65 + i * 1.5, 2.85, 1.3, { h: { fontSize: 22, color: C.background1 }, t: { fontSize: 18, color: C.accent6 } }));
T(s, "Sentetik yüz videosu. Sağdakinde renk değişimi bilgisayarla büyütüldü (EVM).", 0.7, 6.55, 8.8, 0.3, { fontSize: 14, color: C.accent3 });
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
// Gerçek fotoğraf varsa 1. adımda o kullanılır (scripts/sunum_foto.py; depoya eklenmez), yoksa sentetik yüz
const FOTO = fs.existsSync(G("foto_kutu.png")) && fs.existsSync(G("foto_72.png"));
s.addImage({ path: G(FOTO ? "foto_kutu.png" : "yuz_kutu.png"), x: adimX(0), y: 1.7, w: AW, h: AW, altText: "Yüzü bulan kutu", objectName: "Yüz tespiti" });
s.addShape(S.rect, { x: adimX(0) + 1.62, y: 3.32, w: 1.06, h: 1.06, fill: { color: C.background1 }, objectName: "Kırpıntı çerçevesi" });
s.addImage({ path: G(FOTO ? "foto_72.png" : "yuz_72.png"), x: adimX(0) + 1.65, y: 3.35, w: 1.0, h: 1.0, altText: "72 × 72 piksellik yüz kırpıntısı", objectName: "72 × 72 kırpıntı" });
const tb = BD.map((r) => r.t);
dalga(s, [["Modelin dalgası", BD.map((r) => +r.ham)]], tb, adimX(1) + 0.05, 2.1, AW - 0.1, 1.95, [C.accent4], { altText: "Modelin ürettiği ham nabız dalgası" });
dalga(s, [["Süzülmüş dalga", BD.map((r) => +r.temiz)]], tb, adimX(2) + 0.05, 2.1, AW - 0.1, 1.95, [C.accent1], { altText: "Süzgeçten geçmiş nabız dalgası" });
dalga(s, [["Güç", BS.map((r) => +r.guc)]], BS.map((r) => String(Math.round(+r.bpm))), adimX(3) + 0.05, 2.3, AW - 0.1, 2.05, [C.accent2], { altText: "Güç spektrumu; en yüksek tepe nabzı verir", valAxisMinVal: 0, valAxisMaxVal: 1.05 });
[1, 2, 3].forEach((i) => ok(s, adimX(i) - 0.33, 2.9, C.accent2));
T(s, "76,5", adimX(3) + 1.25, 1.85, 1.4, 0.6, { fontSize: 36, bold: true, color: C.accent2 });
T(s, "atım/dakika", adimX(3) + 1.25, 2.48, 1.4, 0.3, { fontSize: 14 });
T(s, FOTO ? "1. adım: yapay zekâyla üretilmiş fotoğraf (yalnız yüz bulma ve kırpma). 2–4. adım: sentetik yüz videosu, 30 saniye; gerçek nabız 76,2." : "Örnek kayıt: sentetik yüz videosu, 30 saniye. Gerçek nabız 76,2 atım/dakika.", 0.7, 6.45, 11, 0.35, { fontSize: 16, color: C.accent4 });
s.addNotes("[0:35–1:10]\nSistem dört adımda çalışıyor. Önce yüzü bulup küçük bir kareye indiriyoruz. Sonra bir sinir ağı, arka arkaya gelen karelerden nabız dalgasını çıkarıyor. Üçüncü adımda insan nabzı olamayacak frekansları süzüyoruz. Son adımda spektrumun tepesi bize nabzı veriyor. Bu örnekte gerçek nabız 76,2; sistem 76,5 buldu.\n(Sorulursa: ilk adımdaki fotoğraf yapay zekâyla üretildi ve yalnız yüz bulmayı gösteriyor; fotoğraf durağan olduğu için ondan nabız ölçülmez. Dalga ve spektrum sentetik videodan.)");

// 4 ------------------------------------------------------------------ kanıt
s = add("ICERIK", "Kamera, parmaktaki sensöre yakın bir ritim buluyor");
const TD = csv(G("tipik_dalga.csv"));
dalga(s, [["Parmaktaki sensör", TD.map((r) => +r.parmak)], ["Yüz videosu", TD.map((r) => +r.yuz)]], TD.map((r) => String(Math.round(+r.t))), 0.5, 1.5, 12.3, 3.75, [C.accent2, C.accent1],
  { lineSize: 4, showLegend: true, legendPos: "t", legendFontSize: 18, catAxisHidden: false, catAxisLabelFrequency: 30, ...EKSEN("Zaman (saniye)"), catAxisLineShow: false, valAxisMinVal: -3, valAxisMaxVal: 3, catAxisLabelPos: "low", altText: "Yüz videosundan kestirilen dalga ile parmak PPG'si, 9 saniye" });
[["0,96", "atım/dakika: bu kayıttaki ortalama hata"], ["0,97", "atım/dakika: 28 kaydın ortancası"]].forEach(([a, b], i) => {
  T(s, a, 0.7 + i * 4.1, 5.6, 1.4, 0.8, { fontSize: 44, bold: true, color: C.accent1, valign: "middle" });
  T(s, b, 2.2 + i * 4.1, 5.6, 2.2, 0.8, { fontSize: 16, valign: "middle" });
});
T(s, "En iyisi değil, tipik bir telefon kaydı", 9.0, 5.6, 3.6, 0.8, { fontSize: 18, bold: true, color: C.text2, valign: "middle" });
s.addNotes("[1:10–1:30]\nBu gerçek bir telefon kaydı. Turuncu çizgi parmaktaki sensör, yeşil çizgi bizim yüzden bulduğumuz dalga. Birebir aynı değiller ama atım aralıkları benzer; nabız için gereken de bu. En iyi kaydı değil, tipik olanı seçtim.\n(Sorulursa: iki dalga, karşılaştırma için zamanda 0,33 saniye hizalandı; korelasyon 0,53.)");

// 5 ------------------------------------------------------------------ veri
s = add("ICERIK", "Modeli 634 kişinin videosuyla yeniden eğittim");
s.addImage({ path: G("kisiler.png"), x: 0.7, y: 1.6, w: 7.4, h: 7.4 * 17 * 1.35 / 38, altText: "634 kişi simgesi: 590 MCD-rPPG, 34 UBFC-rPPG, 10 PURE", objectName: "Eğitim kişileri" });
[["590", "MCD-rPPG", "önden, telefon, yan kamera", C.accent1], ["34", "UBFC-rPPG", "önden kamera", C.accent2], ["10", "PURE", "baş hareketleri", C.accent5]].forEach(([n, a, b, c], i) => {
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
s.addNotes("[1:30–1:55]\nAğ hazır bir modeldi; ben onu üç açık veri setiyle yeniden eğittim. Buradaki her simge bir kişi: toplam 634 kişi, yaklaşık 39 saat video. En önemlisi, sağdaki 18 test kişisi eğitimde hiç yer almadı. Yani sonuçlar modelin daha önce görmediği kişilerden geliyor.\n(Sorulursa: 634 kişinin yaklaşık yüzde 10'u doğrulama için ayrıldı.)");

// 6 ------------------------------------------------------------------ sonuç
s = add("ICERIK", "Eğitim, telefondaki hatayı 7,5'ten 1,6'ya indirdi");
const HAZIR = "FactorizePhys, PURE hazır ağırlık", TESTLER = ["Önden kamera", "Telefon ve yan kamera"];
const ES = csv(M("tablo_eslesmis_test_kamera_tur5.csv"));
if (ES.length !== 28 || ES.some((r) => +r.b >= +r.a)) throw new Error("slayt 6 metni veriyle uyuşmuyor");
s.addChart(pres.charts.LINE, ES.map((r) => ({ name: r.video.includes("USB") ? "Yan kamera" : "Telefon", labels: ["Hazır model", "Bizim eğittiğimiz model"], values: [+r.a, +r.b] })),
  { ...YAZI(), ...BASLIK("Her çizgi bir kayıt: ortalama hata (atım/dakika)"), x: 0.5, y: 1.5, w: 7.6, h: 5.4, catAxisLabelFontSize: 18, chartColors: ES.map((r) => THEME.colors[r.video.includes("USB") ? "accent2" : "accent1"]), lineSize: 2.25, lineDataSymbol: "circle", lineDataSymbolSize: 8,
    valAxisMinVal: 0, valAxisMaxVal: 25, valAxisMajorUnit: 5, valGridLine: { color: THEME.colors.accent6, size: 0.75 }, showLegend: false, altText: "28 telefon ve yan kamera kaydının hatası: hazır modelden bizim modele geçince hepsinde azalıyor" });
kutu(s, 8.6, 1.6, 4.1, 2.75, C.text2, "Sonuç zemini");
T(s, "28 kaydın ortalaması", 8.9, 1.82, 3.6, 0.35, { fontSize: 18, color: C.accent6 });
T(s, tr(maeOf(TEL, HAZIR)), 8.9, 2.35, 1.3, 1.0, { fontSize: 40, bold: true, color: C.accent3, valign: "middle" });
ok(s, 10.2, 2.67, C.accent5, 0.45);
T(s, tr(mae(TEL)), 10.8, 2.35, 1.8, 1.0, { fontSize: 60, bold: true, color: C.background1, valign: "middle" });
T(s, "Hata 28 kaydın hepsinde azaldı", 8.9, 3.6, 3.6, 0.45, { color: C.background1 });
[[C.accent1, "Telefon"], [C.accent2, "Yan kamera"]].forEach(([c, t], i) => {
  s.addShape(S.ellipse, { x: 8.7 + i * 1.6, y: 4.72, w: 0.24, h: 0.24, fill: { color: c }, objectName: "Renk anahtarı" });
  T(s, t, 9.05 + i * 1.6, 4.64, 1.5, 0.4, { valign: "middle" });
});
ikili(s, `Önden kamerada ${tr(maeOf(ANA, HAZIR))} → ${tr(mae(ANA))}`, "Kazanç daha küçük; test 18 kişi, telefonda 10 kişi", 8.7, 5.35, 4.0, 1.1);
s.addNotes("[1:55–2:25]\nEn önemli sonuç bu. Her çizgi bir kayıt; solda hazır modelin hatası, sağda bizim eğittiğimiz modelinki. Çizgilerin hepsi aşağı iniyor. Ortalama hata 7,5 atımdan 1,64'e düşüyor. Kazancı sağlayan, modeli telefona benzer görüntülerle eğitmek oldu.\n(Sorulursa: klasik yöntem POS aynı testte 15,63 atım yanılıyor. Kişi düzeyinde %95 güven aralığı önden 0,69–1,91, telefonda 1,06–2,46. Telefondaki fark anlamlı, düzeltilmiş p = 0,023; önden testte hazır modele göre fark kişi düzeyinde anlamlı değil.)");

// 7 ------------------------------------------------------------------ uygulama
s = add("ICERIK", "Model telefonda, tarayıcının içinde çalışıyor");
const TX = 5.2, TY = 1.5, TH = 5.5, TW = telefon(s, TX, TY, TH);
const ekY = (p) => TY + 0.1 + p / 780 * (TH - 0.2);
// [başlık, açıklama, ekrandaki y pikseli, sağ tarafta mı, hedefin x pikseli]
[["Yüz kutusu", "ölçüm bölgesini izler", 185, 0, 112], ["Nabız", "dakikadaki atım sayısı", 385, 0, 12], ["Nabız dalgası", "son 5 saniye", 575, 0, 22],
 ["Sinyal kalitesi", "ölçüme güvenilir mi?", 388, 1, 238], ["Gelişmiş", "spektrum, kayıt, indirme", 658, 1, 376]].forEach(([h, t, py, sag, px]) => {
  const y = ekY(py), hx = TX + 0.1 + px / 390 * (TW - 0.2), x0 = sag ? hx : 3.95, x1 = sag ? 9.35 : hx;
  cizgi(s, x0, y, x1 - x0, 0, C.accent2, sag ? { beginArrowType: "oval" } : { endArrowType: "oval" });
  ikili(s, h, t, sag ? 9.5 : 0.7, y - 0.35, 3.1, 0.75, { kutu: { align: sag ? "left" : "right" } });
});
kutu(s, 9.0, 1.6, 3.7, 1.5, C.background2, "Gizlilik zemini");
ikili(s, "Görüntü telefondan çıkmaz", "Kurulum yok; model yalnızca 252 KB", 9.2, 1.6, 3.4, 1.5, { h: { color: C.text2 }, kutu: { valign: "middle" } });
s.addNotes("[2:25–2:45]\nModeli telefon tarayıcısında çalışan bir uygulamaya koydum. Kurulum gerekmiyor, model yalnızca 252 kilobayt ve görüntü telefondan hiç çıkmıyor. Ekranda nabzı, dalgayı ve sinyalin güvenilir olup olmadığını görüyoruz.\n(Sorulursa: ekrandaki yüz sentetik test videosudur.)");

// 8 ------------------------------------------------------------------ gecikme
s = add("ICERIK", "Uygulamadaki hatanın bir nedeni gecikmeydi");
const ZX = (t) => 1.0 + (t + 14) * 0.79;                  // zaman (s, şimdi = 0) -> inç
const blok = (metin, a, b, color, objectName) => s.addText(metin, { shape: S.roundRect, rectRadius: 0.08, x: ZX(a), y: 2.25, w: ZX(b) - ZX(a) - 0.05, h: 0.8, margin: 0, align: "center", valign: "middle", fontSize: 20, bold: true, color: C.background1, fill: { color }, objectName });
cizgi(s, ZX(-14), 3.35, ZX(0.6) - ZX(-14), 0, C.accent4, { endArrowType: "triangle" });
blok("Sayının hesaplandığı 10 saniyelik dalga", -12.2, -2.2, C.accent1, "10 saniyelik pencere");
blok("2,2 s", -2.2, 0, C.accent2, "Gecikme");
T(s, "Sayının ekranda göründüğü an", ZX(0) - 4.5, 1.65, 4.5, 0.4, { fontSize: 16, bold: true, align: "right", color: C.accent2 });
cizgi(s, ZX(0), 2.1, 0, 1.35, C.accent2, { dashType: "dash" });
[-12, -10, -8, -6, -4, -2, 0].forEach((t) => T(s, t ? `${t} s`.replace("-", "−") : "şimdi", ZX(t) - 0.5, 3.5, 1, 0.3, { fontSize: 14, align: "center", color: C.accent4 }));
[[LAG[0].MAE, "Şu anki nabızla karşılaştırınca", C.background2, C.accent4, C.text1], [ST[UYG].MAE_video, "Ait olduğu anla karşılaştırınca", C.accent1, C.background1, C.background1], [1.72, "Aynı model, uygulama dışında", C.background2, C.accent1, C.text1]].forEach(([v, t, z, c, ct], i) => {
  const x = 0.7 + i * 4.13;
  kutu(s, x, 4.25, 3.64, 2.0, z, `Sonuç ${i + 1}`);
  T(s, tr(+v), x, 4.4, 3.64, 1.05, { fontSize: 60, bold: true, color: c, align: "center", valign: "middle" });
  T(s, t, x + 0.1, 5.55, 3.44, 0.4, { color: ct, align: "center" });
});
ok(s, 4.4, 5.07, C.accent2);
T(s, "Ortalama hata, atım/dakika; 60 video kesiti", 0.7, 6.45, 8, 0.35, { fontSize: 16, color: C.accent4 });
s.addNotes("[2:45–3:15]\nUygulama ilk ölçümde, aynı modelden çok daha kötü görünüyordu. Önemli bir neden buldum: ekrandaki sayı yaklaşık iki saniye önce biten bir dalgaya aitti, ben ise onu şu anki nabızla karşılaştırıyordum. Doğru anla eşleştirince hata 2,89'dan 1,78'e indi; modelin kendi hatası da 1,72. Demek ki gerçek zamanlı sistemde her sonucun hangi ana ait olduğunu kaydetmek gerekiyor.\n(Sorulursa: test bilgisayarda, kayıtlı 60 video kesitiyle yapıldı. İlk ölçüm 4,28'di; ayrıntı slayt 14'te.)");

// 9 ------------------------------------------------------------------ sınırlar
s = add("ICERIK", "Kalan hata birkaç kişide toplanıyor");
const kg = {};
csv(M("pencereler.csv")).filter((r) => r["küme"] === UYG).forEach((r) => { ((kg[r.kisi] ??= {})[r.video] ??= []).push(Math.abs(r.tahmin - r.referans)); });
const ort = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const KK = csv(M("tablo_kisi_kamera.csv"));               // kişi × kamera, ortalama hataya göre sıralı
const KISI = Object.values(kg).map((v) => ort(Object.values(v).map(ort))).sort((a, b) => a - b);
if (KK.some((r, i) => Math.abs(+r.ort - KISI[i]) > 0.01)) throw new Error("tablo_kisi_kamera.csv eski");
if (KISI.filter((v) => v < 1.3).length !== 7 || KISI.length !== 10) throw new Error("slayt 9 metni veriyle uyuşmuyor");
const KX = (i) => 1.95 + i * 0.66, KW = 0.6, TABAN = 4.35;
T(s, "Kişi başına ortalama hata (atım/dakika), uygulama testi", 0.7, 1.45, 7.9, 0.35, { fontSize: 16 });
KISI.forEach((v, i) => {
  const h = v / 7.8 * 2.05, c = v < 1.3 ? C.accent1 : v < 5 ? C.accent3 : C.accent2;
  s.addShape(S.rect, { x: KX(i) + 0.06, y: TABAN - h, w: KW - 0.12, h, fill: { color: c }, objectName: `Kişi ${i + 1} hatası` });
  T(s, v.toFixed(1).replace(".", ","), KX(i) - 0.05, TABAN - h - 0.36, KW + 0.1, 0.32, { fontSize: i === 9 ? 22 : 16, bold: i === 9, align: "center", valign: "bottom", color: i === 9 ? C.accent2 : C.text1 });
});
T(s, "Kişi", 0.7, TABAN + 0.07, 1.1, 0.32, { fontSize: 14, color: C.accent4 });
const RENK = (v) => (v < 1 ? "EAF3F1" : v < 2 ? "F8E6C1" : v < 5 ? "F2C078" : "E4572E");
[["FullHDwebcam", "Önden"], ["IriunWebcam", "Telefon"], ["USBVideo", "Yan"]].forEach(([k, ad], j) => {
  const y = TABAN + 0.48 + j * 0.56;
  T(s, ad, 0.7, y, 1.2, 0.5, { bold: true, valign: "middle" });
  KK.forEach((r, i) => {
    if (!j) T(s, String(i + 1), KX(i), TABAN + 0.07, KW, 0.32, { fontSize: 14, align: "center", color: C.accent4 });
    s.addText((+r[k]).toFixed(1).replace(".", ","), { shape: S.rect, x: KX(i), y, w: KW, h: 0.5, margin: 0, align: "center", valign: "middle", fontSize: 16, bold: +r[k] >= 5, color: +r[k] >= 5 ? C.background1 : C.text1, fill: { color: RENK(+r[k]) }, objectName: `${ad}, kişi ${i + 1}` });
  });
});
T(s, "Kutular: aynı kişinin her kameradaki hatası", 0.7, 6.6, 7.9, 0.3, { fontSize: 14, color: C.accent4 });
[["7 kişi", "hata en fazla 1,3 atım", C.accent1], ["1 kişi", `hata ${KISI[9].toFixed(1).replace(".", ",")} atım; önden yalnız 1,3`, C.accent2]].forEach(([a, b, c], i) =>
  ikili(s, a, b, 9.2, 1.5 + i * 1.4, 3.6, 1.2, { h: { fontSize: 44, color: c }, t: { fontSize: 18 } }));
kutu(s, 8.95, 4.5, 3.75, 1.95, C.background2, "Gözlem zemini");
T(s, [{ text: "Telefon ve yan kayıtlarında", options: { bold: true, fontSize: 18, color: C.text2, breakLine: true } },
  ...["baş kameraya dönük değil", "saç yanağı kısmen örtüyor", "el bazen yüze değiyor"].map((t, i) => ({ text: t, options: { fontSize: 18, bullet: true, breakLine: i < 2 } }))], 9.2, 4.68, 3.35, 1.65, { paraSpaceAfter: 4 });
s.addNotes("[3:15–3:35]\nHata herkeste aynı değil. On kişinin yedisinde en fazla 1,3 atım, bir kişide ise 7,8. Alttaki kutulara bakın: aynı kişide önden hata yalnız 1,3; sorun telefon ve yan kamerada. O kayıtlarda baş dönük, saç yanağı örtüyor. Yani sistem her koşulda güvenilir değil; tıbbi cihaz da değil.\n(Sorulursa: tek kişiye dayandığı için bu bir gözlem, kanıtlanmış bir neden değil.)");

// 10 ----------------------------------------------------------------- demo + kapanış
s = add("KOYU", "Şimdi canlı deneyelim");
s.addShape(S.roundRect, { x: 0.7, y: 1.6, w: 4.0, h: 4.0, rectRadius: 0.1, fill: { color: "FFFFFF" }, objectName: "QR zemini" });
s.addImage({ path: path.join(ROOT, "docs", "mobil_qr.png"), x: 0.9, y: 1.8, w: 4.84, h: 4.84, sizing: { type: "crop", x: 0.62, y: 0.62, w: 3.6, h: 3.6 }, altText: "Uygulamanın QR kodu: nisagwn.github.io/rppg", objectName: "QR kodu" });
T(s, "nisagwn.github.io/rppg", 0.7, 5.8, 4.0, 0.45, { fontSize: 20, bold: true, color: C.background1, align: "center" });
["QR kodu okut", "“Nabzımı ölç”e dokun", "15–20 saniye hareketsiz kal"].forEach((t, i) => {
  s.addText(String(i + 1), { shape: S.ellipse, x: 5.3, y: 1.7 + i * 0.85, w: 0.6, h: 0.6, margin: 0, align: "center", valign: "middle", bold: true, fontSize: 20, color: C.text2, fill: { color: C.accent5 }, objectName: `Adım ${i + 1}` });
  T(s, t, 6.1, 1.7 + i * 0.85, 3.4, 0.6, { fontSize: 22, color: C.background1, valign: "middle" });
});
ikili(s, "Sırada", "Gerçek telefonlarla,\nyeni kişilerde ölçüm", 5.3, 4.4, 3.7, 1.15, { h: { color: C.accent5 }, t: { fontSize: 18, color: C.background1 } });
T(s, "Tıbbi cihaz değildir; tanı için kullanılmaz.", 5.3, 5.8, 4.1, 0.45, { fontSize: 16, color: C.accent6, valign: "middle" });
telefon(s, 9.5, 0.45, 6.4);
s.addNotes("[3:35–4:25]\nŞimdi canlı deneyelim. QR kodu okutup siz de açabilirsiniz. “Nabzımı ölç”e dokunuyorum; yüzüm aydınlık, hareketsiz duruyorum. Sinyal iyiyse ölçüm 15 saniye civarında kendisi bitiyor.\n(Ölçüm sürerken:) Sıradaki adım, gerçek telefonlarla yeni kişilerde ölçüm yapmak.\n(Sayı çıkınca:) Nabzım şu an ... görünüyor; parmaktaki oksimetre ... gösteriyor. Uygulama ölçümden sonra durumumu soruyor, ona göre kısa bir bilgi veriyor. Teşekkür ederim, sorularınızı alabilirim.\n\nYEDEK: Canlı ölçüm çalışmazsa en fazla 10 saniye bekle, önceden çekilen demo videosunu (oksimetreyle birlikte) oynat ve bitir. Sağdaki ekran görüntüsündeki yüz gerçek bir kişi değil, sentetik test videosudur.\n\nBundan sonraki slaytlar sunulmaz; yalnız ilgili soru gelirse açılır. Slayt gösterisinde numarayı yazıp Enter'a bas: 11 doğruluk, 12 başka modeller, 13 veri sorunu, 14 uygulama hatası, 15 ağ ve eğitim.");

// ==================================================================== ek slaytlar
bolum = "Ek: sorular için";
pres.addSection({ title: bolum });
const sutun = (s, satirlar, x, w) => satirlar.forEach(([h, t], i) => ikili(s, h, t, x, 1.65 + i * 1.5, w, 1.35));
const tablo = (s, rows, x, y, colW, rowH) => s.addTable(rows.map((r, i) => r.map((t, j) => ({ text: t, options: { bold: i === 0, color: i ? C.text1 : C.background1, fill: { color: i ? C.background2 : C.accent1 }, align: j && colW.length > 2 ? "center" : "left" } }))),
  { x, y, w: colW.reduce((a, b) => a + b, 0), colW, fontSize: 16, rowH, valign: "middle", border: { type: "solid", pt: 1, color: "FFFFFF" }, margin: [0.03, 0.1, 0.03, 0.1] });

// 11 ----------------------------------------------------------------- dağılım
s = add("EK", "Telefon testinde ölçümlerin %92,8'i 5 atım içinde");
{ const { w, h } = png(G("dagilim.png")), H = 5.3;
  s.addImage({ path: G("dagilim.png"), x: 0.7, y: 1.5, w: H * w / h, h: H, altText: "4.746 pencerede yüz videosundan ölçülen nabız ile parmaktaki sensör", objectName: "Dağılım" }); }
[[C.accent1, "Fark en fazla 5 atım/dakika"], [C.accent2, "Fark 5 atımdan büyük"]].forEach(([c, t], i) => {
  s.addShape(S.ellipse, { x: 7.5, y: 1.75 + i * 0.5, w: 0.24, h: 0.24, fill: { color: c }, objectName: "Renk anahtarı" });
  T(s, t, 7.9, 1.67 + i * 0.5, 4.8, 0.4, { valign: "middle" });
});
tablo(s, [["", "Önden", "Telefon/yan"], ...[["Ortalama hata", "MAE_video", tr], ["5 atım içinde", "≤5BPM%", (v) => "%" + v.toFixed(1).replace(".", ",")], ["RMSE", "RMSE", tr], ["Korelasyon (r)", "r", tr], ["Ortalama sapma", "BA_sapma", (v) => (v < 0 ? "−" : "+") + tr(Math.abs(v))]]
  .map(([ad, k, f]) => [ad, f(+ST[ANA][k]), f(+ST[TEL][k])])], 7.5, 3.0, [2.2, 1.45, 1.55], 0.46);
T(s, "Önden test 18 kişi, telefon/yan test 10 kişi; ikisi de 28 video. Hata birimi atım/dakika.", 7.5, 6.05, 5.2, 0.6, { fontSize: 14, color: C.accent4 });
s.addNotes("Soru: \"Ne kadar doğru?\"\nHer nokta 10 saniyelik bir ölçüm. Çizgiye yakın olan nokta doğru demek. Turuncu noktalar 5 atımdan fazla yanılanlar. Telefon testinde genel bir kayma yok; hata, bazı pencerelerdeki büyük yanılmalardan geliyor.\nKorelasyon kişiler arası nabız farkını da yansıttığı için tek başına doğruluk ölçütü değil.");

// 12 ----------------------------------------------------------------- modeller
s = add("EK", "Denediğim modeller içinde en düşük hata bizimkinde");
const MOD = [["Klasik yöntem (POS)", "POS (yüz kırpıntısı)"], ["FactorizePhys, hazır", HAZIR], ["FacePhys, hazır", "FacePhys, hazır ağırlık"], ["FacePhys, ince ayarlı", "FacePhys, ince ayarlı"], ["FactorizePhys, sıfırdan", "FactorizePhys, sıfırdan"], ["Bizim modelimiz", "Bu çalışma"]].map(([a, k]) => [a, maeOf(TEL, k)]);
s.addChart(pres.charts.BAR, [{ name: "Ortalama hata", labels: MOD.map((r) => r[0]), values: MOD.map((r) => r[1]) }],
{ ...YAZI(), ...BASLIK("Telefon ve yan kamera: ortalama hata (atım/dakika)"), x: 0.6, y: 1.5, w: 7.6, h: 5.3, barDir: "bar", barGapWidthPct: 40, catAxisOrientation: "maxMin", chartColors: MOD.map((_, i) => THEME.colors[i === 5 ? "accent2" : "accent3"]),
  altText: "Altı modelin telefon ve yan kamera testindeki ortalama hatası", showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: "0.00", valAxisHidden: true, showLegend: false });
sutun(s, [["Sıfırdan eğitim de yakın: 1,96", "Aradaki fark anlamlı değil (p = 0,32). Kazanç büyük ölçüde veriden geliyor görünüyor."],
 ["FacePhys geçemedi: 2,97", "2026 modelini de ince ayarladım (p = 0,031). Daha az eğitildi; genel bir hüküm değil."],
 ["Önden testte fark küçük", "Hazır modele göre fark kişi düzeyinde anlamlı değil (p = 0,32)."]], 8.7, 4.0);
{ const { w, h } = png(M("logo_facephys.png")), W = Math.min(1.6, 0.65 * w / h), H = W * h / w;
  s.addImage({ path: M("logo_facephys.png"), x: 8.7, y: 6.15, w: W, h: H, altText: "FacePhys logosu (lisans koşulu)", objectName: "FacePhys logosu" });
  T(s, "p: kişi düzeyinde, Holm düzeltmeli", 8.9 + W, 6.15, 3.8 - W, H, { fontSize: 14, color: C.accent4, valign: "middle" }); }
s.addNotes("Soru: \"Hazır model kullandın, katkın ne?\" ya da \"Daha yeni model denedin mi?\"\nHazır model telefonda 7,47 yanılıyor, bizim veriyle 1,64. Aynı ağı sıfırdan eğittiğimde de 1,96; yani belirleyici olan eğitim verisi görünüyor. 2026 tarihli FacePhys'i de ince ayarladım, 2,97 verdi. Ayrıca etiket kaymalarını buldum ve modeli tarayıcıya taşıyıp uçtan uca ölçtüm.\n(FacePhys logosu lisansı gereği gösteriliyor; silme.)");

// 13 ----------------------------------------------------------------- etiket kayması
s = add("EK", "İki kameranın etiketleri görüntüden kayıktı");
const nabiz = (t) => { const f = 2 * Math.PI * t / 0.75; return Math.sin(f) + 0.45 * Math.sin(2 * f - 0.9); };   // şematik, 80 atım/dk
const te = Array.from({ length: 91 }, (_, i) => i / 30);
[["Önden kamera", 0, "karşılaştırma ölçütü"], ["Telefon", 4, "yaklaşık 130 ms"], ["Yan USB kamera", 8, "yaklaşık 270 ms"]].forEach(([ad, k, t], i) => {
  const y = 1.6 + i * 1.5;
  kutu(s, 0.7, y, 7.6, 1.35, C.background2, `${ad} zemini`);
  ikili(s, ad, t, 0.95, y, 2.2, 1.35, { h: { fontSize: 18, color: C.text2 }, t: { color: k ? C.accent2 : C.accent4 }, kutu: { valign: "middle" } });
  dalga(s, [["Görüntüdeki nabız", te.map(nabiz)], ["Etiket (parmak sensörü)", te.map((x) => nabiz(x + k / 30))   /* etiket erken: CAMERA_SHIFT onu geciktirir */]], te.map(String), 3.2, y + 0.05, 5.0, 1.25, [C.accent1, C.accent2], { valAxisMinVal: -1.5, valAxisMaxVal: 1.5, altText: `${ad}: etiket ile görüntü arasındaki kayma, şematik` });
});
T(s, "Çizim şematiktir", 0.95, 6.2, 2, 0.3, { fontSize: 14, color: C.accent4, valign: "middle" });
[[C.accent1, "Görüntüdeki nabız"], [C.accent2, "Etiket (parmak sensörü)"]].forEach(([c, t], i) => { cizgi(s, 3.35 + i * 2.3, 6.35, 0.35, 0, c, { width: 4 }); T(s, t, 3.8 + i * 2.3, 6.2, 2.3, 0.3, { fontSize: 14, valign: "middle" }); });
sutun(s, [["Nasıl buldum?", "Kamera başına 150 videoda görüntü ile etiketin en iyi örtüştüğü anı ölçtüm."], ["Neden gizli kalır?", "Nabız sayısı değişmez, yalnız dalganın zamanı kayar. Model ise dalgayı öğrenir."], ["Etkisi", "Etiketleri düzelttim. Hata 1,90'dan 1,71'e indi ama fark anlamlı değil (p = 0,49)."]], 8.8, 3.9);
s.addNotes("Soru: \"Veride sorun var mıydı?\"\nMCD veri setinin üç kamerası aynı parmak sensörünü paylaşıyor. Önden kameraya göre telefonda 4 kare, yan kamerada 8 kare kayma ölçtüm. 270 milisaniye, nabız periyodunun yarısına yakın; yani yan kamerada etiket neredeyse ters duruyordu. Ayrıca bu veri setinin parmak sinyali diğerlerine göre ters işaretliydi; onu da çevirdim.\nDüzeltmenin doğruluğa katkısı istatistiksel olarak gösterilemedi.");

// 14 ----------------------------------------------------------------- uygulama hatası
s = add("EK", "Uygulamanın hatası iki adımda 4,28'den 1,78'e indi");
s.addChart(pres.charts.BAR, [{ name: "Ortalama hata", labels: ["İlk ölçüm", "Bilgisayar boşken", "Doğru anla eşleşince"], values: [4.28, Math.round(LAG[0].MAE * 100) / 100, mae(UYG)] }],
{ ...YAZI(), ...BASLIK("Uygulamanın ortalama hatası (atım/dakika)"), x: 0.6, y: 1.5, w: 5.9, h: 4.1, barDir: "col", barGapWidthPct: 55, chartColors: ["accent3", "accent4", "accent2"].map((k) => THEME.colors[k]), altText: "Uygulama hatası: 4,28, 2,89 ve 1,78",
  showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: "0.00", dataLabelFontSize: 18, valAxisHidden: true, valAxisMinVal: 0, valAxisMaxVal: 5, showLegend: false });
s.addChart(pres.charts.LINE, [{ name: "Ortalama hata", labels: LAG.map((r) => String(+r.L_s).replace(".", ",")), values: LAG.map((r) => +r.MAE) }],
{ ...YAZI(), ...BASLIK("Sonuç kaç saniye önceye ait sayılırsa hata ne olur?"), x: 6.8, y: 1.5, w: 5.9, h: 4.1, chartColors: [C.accent2], lineSize: 4, lineDataSymbol: "none", altText: "Sonuç geriye kaydırıldıkça ortalama hatanın değişimi; en düşük yaklaşık 2,75 saniyede",
  ...EKSEN("Saniye"), catAxisLabelFrequency: 4, valAxisMinVal: 0, valAxisMaxVal: 4, valAxisMajorUnit: 1, valAxisLabelFormatCode: "0", valGridLine: { color: THEME.colors.accent6, size: 0.75 }, showLegend: false });
[["İşlem yükü", "İlk ölçümde bilgisayar başka işlerle meşguldü; model yavaşlayınca hata arttı."], ["Zaman eşleştirmesi", "Sonuç, ortanca 2,2 saniye önce biten dalgaya aitti. Sürüm 20 bu zamanı da kaydediyor."]].forEach(([h, t], i) => ikili(s, h, t, 0.8 + i * 6.2, 5.8, 5.5, 1.05));
s.addNotes("Soru: \"Uygulamadaki hata neden düştü, modeli mi değiştirdin?\"\nHayır, model aynı. İlk ölçümde bilgisayar meşguldü: boşken 4,28'den 2,89'a indi. Sonra her sonucu ait olduğu zamanla karşılaştırdım: 1,78. Bu eşleştirme ölçümü doğru yapar ama kullanıcının gördüğü gecikmeyi kaldırmaz.\nTest, masaüstü bilgisayarda kayıtlı 60 video kesitiyle yapıldı; gerçek telefonlarda yeni kişilerle henüz ölçmedim.");

// 15 ----------------------------------------------------------------- ağ ve eğitim
s = add("EK", "Küçük bir ağ, kare farklarını dalgaya çeviriyor");
for (let i = 4; i >= 0; i--) s.addImage({ path: G("yuz_72.png"), x: 0.7 + i * 0.16, y: 2.1 - i * 0.12, w: 1.6, h: 1.6, altText: "Yüz karesi", objectName: `Kare ${i + 1}` });
ikili(s, "161 kare", "yaklaşık 5,3 saniye", 0.7, 3.85, 2.4, 0.7, { h: { fontSize: 16, color: C.text1 } });
[["Fark", "ardışık kareler", 3.6, 1.6, C.accent3, C.text1], ["3B evrişim", "uzay ve zaman birlikte", 5.65, 1.95, C.accent1, C.background1], ["Dikkat", "matris ayrıştırma ile", 8.05, 1.95, C.text2, C.background1]].forEach(([h, t, x, w, z, c]) => {
  ok(s, x - 0.41, 2.65, C.accent2);
  s.addText([{ text: h, options: { bold: true, fontSize: 20, breakLine: true } }, { text: t, options: { fontSize: 14 } }], { shape: S.roundRect, rectRadius: 0.12, x, y: 1.95, w, h: 1.75, margin: 0.08, align: "center", valign: "middle", color: c, fill: { color: z }, objectName: h });
});
ok(s, 10.09, 2.65, C.accent2);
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
