// 5 dakikalık canlı sunumu üretir: docs/sunum.pptx
// Sayılar results/makale/ altındaki CSV'lerden ve makaledeki Tablo 3'ten gelir. Konuşma metni slayt notlarındadır.
//
//   npm install pptxgenjs jszip   (bir kez, herhangi bir klasörde; NODE_PATH ile gösterilir)
//   node scripts/sunum_pptx.js
const fs = require("fs");
const path = require("path");
const pptxgen = require("pptxgenjs");
const JSZip = require("jszip");

const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "docs", "sunum.pptx");
const M = (f) => path.join(ROOT, "results", "makale", f);
const csv = (p) => { const [h, ...l] = fs.readFileSync(p, "utf8").trim().split(/\r?\n/).map((x) => x.split(",")); return l.map((r) => Object.fromEntries(h.map((k, i) => [k, r[i]]))); };
const ST = Object.fromEntries(csv(M("tablo_istatistik.csv")).map((r) => [r["küme"], r]));
const mae = (k) => Math.round(+ST[k].MAE_video * 100) / 100;
const tr = (x) => x.toFixed(2).replace(".", ",");
const LAG = csv(M("gecikme_egrisi.csv"));

const THEME = { name: "Nabiz", headFontFace: "Calibri", bodyFontFace: "Calibri", colors: {
  dk1: "16302F", lt1: "FFFFFF", dk2: "0B3B3A", lt2: "EAF3F1", accent1: "0F766E", accent2: "E4572E", accent3: "9DB8B4",
  accent4: "5B7370", accent5: "F2A58E", accent6: "CFE3DF", hlink: "0F766E", folHlink: "5B7370" } };
const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE";
pres.theme = { headFontFace: "Calibri", bodyFontFace: "Calibri" };
pres.title = "Telefon kamerasıyla temassız nabız ölçümü";
pres.author = "Nisa Güven";
pres.lang = "tr-TR";
const C = pres.SchemeColor;

const ph = (name, type, x, y, w, h, o) => ({ placeholder: { options: { name, type, x, y, w, h, margin: 0, ...o }, text: "" } });
pres.defineSlideMaster({ title: "KAPAK", background: { color: C.text2 }, objects: [
  ph("title", "title", 0.8, 1.2, 11.7, 1.9, { fontSize: 50, bold: true, color: C.background1, align: "left", valign: "bottom" }),
  ph("body", "body", 0.8, 5.75, 11.7, 1.0, { fontSize: 20, color: C.accent6, align: "left", valign: "top" })] });
pres.defineSlideMaster({ title: "ICERIK", background: { color: C.background1 }, objects: [
  ph("title", "title", 0.7, 0.5, 11.9, 0.95, { fontSize: 36, bold: true, color: C.text2, align: "left", valign: "middle" })],
  slideNumber: { x: 12.2, y: 6.95, w: 0.5, h: 0.3, fontSize: 11, color: C.accent4, align: "right" } });
pres.defineSlideMaster({ title: "KOYU", background: { color: C.text2 }, objects: [
  ph("title", "title", 0.7, 0.5, 8.6, 0.95, { fontSize: 36, bold: true, color: C.background1, align: "left", valign: "middle" })] });

const T = (s, text, x, y, w, h, o = {}) => s.addText(text, { isTextBox: true, margin: 0, x, y, w, h, valign: "top", color: C.text1, fontSize: 18, ...o });
const add = (masterName, title) => { const s = pres.addSlide({ masterName }); s.addText(title, { placeholder: "title" }); return s; };

// 1 ------------------------------------------------------------------ kapak
let s = add("KAPAK", "Telefon kamerasıyla\ntemassız nabız ölçümü");
// Nabız çizgisi: süsleme amaçlı, ölçüm değildir
const pts = []; const beat = [[0, 0], [0.5, 0], [0.62, -0.18], [0.76, 0], [0.9, 0], [0.98, 0.18], [1.1, -1.05], [1.24, 0.45], [1.34, 0], [1.6, 0], [1.8, -0.28], [2.0, 0], [2.34, 0]];
for (let b = 0; b < 5; b++) for (const [x, y] of beat) pts.push({ x: b * 2.34 + x, y: 1.1 + y, moveTo: pts.length === 0 });
s.addShape(pres.ShapeType.custGeom, { x: 0.8, y: 3.45, w: 11.7, h: 1.6, points: pts, line: { color: C.accent2, width: 3.5 }, objectName: "Nabız çizgisi", altText: "Süsleme: kalp atımı çizgisi" });
s.addText("Nisa Güven  ·  230541066\nFırat Üniversitesi, Yazılım Mühendisliği  ·  Sayısal Görüntü İşleme", { placeholder: "body" });
s.addNotes("[0:00–0:15]\nMerhaba, ben Nisa Güven. Projem, hiçbir şey takmadan, yalnızca telefonun kamerasıyla nabız ölçüyor. Görüntü telefondan dışarı çıkmıyor.");

// 2 ------------------------------------------------------------------ problem + kanıt
s = add("ICERIK", "Yüzün rengi her kalp atışında çok az değişir");
s.addImage({ path: M("sunum_dalga.png"), x: 0.7, y: 1.75, w: 11.9, h: 3.4, altText: "Yüz videosundan kestirilen nabız dalgası ile parmak PPG'sinin karşılaştırması", objectName: "Nabız dalgası" });
[["Göz göremez", "Değişim, kamera gürültüsünden bile küçük."],
 ["Her şey bozar", "Hareket, ışık ve video sıkıştırma."],
 ["Referans", "Aynı anda parmaktan alınan nabız dalgası."]].forEach(([h, t], i) => {
  const x = 0.7 + i * 4.1;
  T(s, [{ text: h, options: { bold: true, fontSize: 22, color: i === 2 ? C.accent2 : C.accent1, breakLine: true } }, { text: t, options: { fontSize: 18 } }], x, 5.45, 3.7, 1.2);
});
s.addNotes("[0:15–0:55]\nKalp her attığında yüze kan gelir ve cildin rengi çok az değişir. Bunu göz göremez; kameranın gürültüsünden bile küçüktür. Baş hareketi, ışık ve video sıkıştırma da bu sinyali kolayca bozar.\nGrafikte turuncu çizgi parmaktaki sensör, yeşil çizgi bizim yüz videosundan bulduğumuz dalga. En iyi kaydı değil, tipik bir telefon kaydını seçtim. Dalgalar birebir aynı değil, ama atım aralıkları benzer; nabız için gereken de bu.\n(Sorulursa: iki dalga, karşılaştırma için zamanda 0,33 saniye hizalandı.)");

// 3 ------------------------------------------------------------------ yöntem
s = add("ICERIK", "Görüntüden nabza dört adımda ulaşıyoruz");
const steps = [["1", "Yüzü bul", "Yüz tespiti, kırpma ve 72 × 72 piksele küçültme"], ["2", "Dalgayı çıkar", "FactorizePhys ağı, 161 kareden nabız dalgası üretir"],
  ["3", "Temizle", "Bant geçiren süzgeç: dakikada 42⁠–⁠210 atım"], ["4", "Nabzı oku", "Frekans spektrumunun tepesi ve zaman içinde takip"]];
steps.forEach(([n, h, t], i) => {
  const x = 0.7 + i * 3.05;
  s.addShape(pres.ShapeType.roundRect, { x, y: 1.85, w: 2.75, h: 2.85, rectRadius: 0.12, fill: { color: i === 1 ? C.accent1 : C.background2 }, objectName: `Adım ${n} kutusu` });
  s.addText(n, { shape: pres.ShapeType.ellipse, x: x + 0.22, y: 2.05, w: 0.55, h: 0.55, margin: 0, align: "center", valign: "middle", bold: true, fontSize: 18, color: i === 1 ? C.accent1 : C.background1, fill: { color: i === 1 ? C.background1 : C.accent1 }, objectName: `Adım ${n}` });
  T(s, h, x + 0.22, 2.78, 2.35, 0.45, { bold: true, fontSize: 22, color: i === 1 ? C.background1 : C.text2 });
  T(s, t, x + 0.22, 3.28, 2.35, 1.3, { fontSize: 16, color: i === 1 ? C.background1 : C.text1 });
});
[["634", "kişiden eğitim verisi"], ["39,4 saat", "yüz videosu"], ["0", "test kişisi eğitimde kullanıldı"]].forEach(([a, b], i) => {
  const x = 0.7 + i * 4.1;
  T(s, a, x, 5.15, 3.7, 0.8, { fontSize: 44, bold: true, color: C.accent1, valign: "bottom" });
  T(s, b, x, 6.0, 3.7, 0.4, { fontSize: 18 });
});
s.addNotes("[0:55–1:45]\nSistem dört adımda çalışıyor. Önce yüzü bulup küçük bir kareye kırpıyoruz. Sonra FactorizePhys adlı küçük bir sinir ağı, arka arkaya gelen karelerden nabız dalgasını çıkarıyor. Üçüncü adımda bant geçiren süzgeçle insan nabzı olamayacak frekansları atıyoruz. Son adımda frekans spektrumunun tepesi bize nabzı veriyor.\nAğ hazır bir modeldi; ben onu 634 kişinin yaklaşık 39 saatlik videosuyla yeniden eğittim. Test ettiğim kişileri eğitimde hiç kullanmadım.");

// 4 ------------------------------------------------------------------ sonuç
s = add("ICERIK", "Eğitim, telefondaki hatayı 7,5'ten 1,6'ya indirdi");
s.addChart(pres.charts.BAR, [
  { name: "Klasik yöntem (POS)", labels: ["Önden webcam", "Telefon ve yan kamera"], values: [3.54, 15.63] },
  { name: "Hazır model", labels: ["Önden webcam", "Telefon ve yan kamera"], values: [2.57, 7.47] },
  { name: "Bizim eğittiğimiz model", labels: ["Önden webcam", "Telefon ve yan kamera"], values: [mae("Ana test"), mae("Telefon / yan USB")] }],
{ x: 0.6, y: 1.6, w: 8.1, h: 5.2, barDir: "col", barGapWidthPct: 60, chartColors: [C.accent3, C.accent4, C.accent2], altText: "Üç yöntemin iki testteki ortalama hatası",
  showTitle: true, title: "Ortalama hata (atım/dakika, düşük olan iyi)", titleFontSize: 16, titleColor: C.text1, titleFontFace: "+mn-lt",
  showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: "0.00", dataLabelFontSize: 16, dataLabelColor: C.text1, dataLabelFontFace: "+mn-lt",
  catAxisLabelFontSize: 16, catAxisLabelColor: C.text1, catAxisLabelFontFace: "+mn-lt", valAxisHidden: true, valGridLine: { style: "none" }, catGridLine: { style: "none" },
  showLegend: true, legendPos: "b", legendFontSize: 15, legendColor: C.text1, legendFontFace: "+mn-lt", lang: "tr-TR" });
[["10 ölçümün 9'undan fazlası", "telefon testinde en fazla 5 atım yanılıyor (%" + (+ST["Telefon / yan USB"]["≤5BPM%"]).toFixed(1).replace(".", ",") + ")"],
 ["Sistematik sapma yok", "ortalama sapma her testte 1 atımın altında"],
 ["Küçük test kümesi", "18 ve 10 kişi; tek kişi ortalamayı etkileyebilir"]].forEach(([h, t], i) => {
  T(s, [{ text: h, options: { bold: true, fontSize: 20, color: C.accent1, breakLine: true } }, { text: t, options: { fontSize: 17 } }], 9.15, 1.95 + i * 1.55, 3.5, 1.3);
});
s.addNotes("[1:45–2:35]\nEn önemli sonuç bu grafik. Çubuk ne kadar kısaysa o kadar iyi. Solda önden webcam, sağda telefon ve yan kamera var.\nTelefonda klasik yöntem ortalama 15 atım, hazır model 7,5 atım yanılıyor. Bizim eğittiğimiz modelde hata 1,64 atıma iniyor. Önden çekimde ise 1,10.\nYani kazancı sağlayan, modeli telefona benzer görüntülerle eğitmek oldu. Test kümesi küçük; o yüzden makalede güven aralıklarını da verdim.\n(Sorulursa: %95 güven aralığı kişi düzeyinde önden 0,69–1,91, telefonda 1,06–2,46.)");

// 5 ------------------------------------------------------------------ uygulama
s = add("ICERIK", "Uygulamadaki hatanın bir nedeni gecikmeydi");
s.addChart(pres.charts.LINE, [{ name: "Ortalama hata", labels: LAG.map((r) => String(+r.L_s).replace(".", ",")), values: LAG.map((r) => +r.MAE) }],
{ x: 0.6, y: 1.6, w: 7.4, h: 5.2, chartColors: [C.accent2], lineSize: 4, lineDataSymbol: "none", altText: "Sonuç geriye kaydırıldıkça ortalama hatanın değişimi",
  showTitle: true, title: "Ortalama hata (atım/dakika), 60 video kesiti", titleFontSize: 16, titleColor: C.text1, titleFontFace: "+mn-lt",
  showCatAxisTitle: true, catAxisTitle: "Sonuç kaç saniye önceye ait sayılırsa?", catAxisTitleFontSize: 16, catAxisTitleColor: C.text1, catAxisTitleFontFace: "+mn-lt",
  catAxisLabelFrequency: 4, catAxisLabelFontSize: 16, catAxisLabelColor: C.text1, catAxisLabelFontFace: "+mn-lt",
  valAxisMinVal: 0, valAxisMaxVal: 4, valAxisMajorUnit: 1, valAxisLabelFormatCode: "0", valAxisLabelFontSize: 16, valAxisLabelColor: C.text1, valAxisLabelFontFace: "+mn-lt",
  valGridLine: { color: "CFE3DF", size: 0.75 }, catGridLine: { style: "none" }, showLegend: false, lang: "tr-TR" });
T(s, "Ekrandaki sayı yaklaşık 2 saniye öncesine aitti. Doğru zamanla karşılaştırınca uygulama, modelin kendisi kadar iyi çıktı.", 8.5, 1.85, 4.1, 1.75, { fontSize: 20 });
[[tr(mae("Uygulama v20 (60 kesit)")), "uygulama", C.accent2], ["1,72", "aynı model, çevrimdışı", C.accent1]].forEach(([a, b, c], i) => {
  s.addShape(pres.ShapeType.roundRect, { x: 8.5 + i * 2.1, y: 4.0, w: 1.95, h: 2.0, rectRadius: 0.12, fill: { color: C.background2 }, objectName: `Sayı kutusu ${i + 1}` });
  T(s, a, 8.5 + i * 2.1, 4.2, 1.95, 0.85, { fontSize: 44, bold: true, color: c, align: "center" });
  T(s, b, 8.6 + i * 2.1, 5.1, 1.75, 0.75, { fontSize: 16, align: "center" });
});
T(s, "Ortalama hata, atım/dakika", 8.5, 6.15, 4.1, 0.35, { fontSize: 14, color: C.accent4 });
s.addNotes("[2:35–3:20]\nModeli telefon tarayıcısında çalışan bir uygulamaya koydum. İlk ölçümde uygulama, aynı modelden çok daha kötü görünüyordu. Kayıtları inceleyince önemli bir neden buldum: ekrandaki sayı yaklaşık iki saniye öncesine aitti, ben ise onu şu anki nabızla karşılaştırıyordum.\nSonucu doğru zamanla eşleştirince hata 1,78'e indi; modelin kendi hatası da 1,72. Yani gerçek zamanlı bir sistemi ölçerken sonucun hangi ana ait olduğunu bilmek gerekiyor.\n(Sorulursa: bu test bilgisayarda, kayıtlı 60 video kesitiyle yapıldı. İlk hata 4,28'di; bir kısmı da bilgisayarın yavaşlamasındandı.)");

// 6 ------------------------------------------------------------------ demo + kapanış
s = add("KOYU", "Şimdi canlı deneyelim");
s.addImage({ path: M("sekil_uygulama.png"), x: 9.75, y: 0.45, w: 3.05, h: 3.05 * 1062 / 489, altText: "Uygulamanın ekran görüntüsü; girdi sentetik yüz videosu", objectName: "Uygulama ekranı" });
s.addShape(pres.ShapeType.roundRect, { x: 0.7, y: 1.75, w: 3.2, h: 3.2, rectRadius: 0.08, fill: { color: "FFFFFF" }, objectName: "QR zemini" });
s.addImage({ path: path.join(ROOT, "docs", "mobil_qr.png"), x: 0.85, y: 1.9, w: 3.9, h: 3.9, sizing: { type: "crop", x: 0.5, y: 0.5, w: 2.9, h: 2.9 }, altText: "Uygulamanın QR kodu: nisagwn.github.io/rppg", objectName: "QR kodu" });
T(s, "nisagwn.github.io/rppg", 0.7, 5.1, 3.6, 0.4, { fontSize: 18, bold: true, color: C.background1 });
T(s, ["Yüzü aydınlık tut", "20 saniye hareketsiz kal"].map((t, i) => ({ text: t, options: { bullet: { type: "number" }, breakLine: i === 0 } })),
  4.5, 1.85, 4.8, 1.2, { fontSize: 24, color: C.background1, paraSpaceAfter: 8 });
T(s, "Görüntü telefondan dışarı çıkmaz.", 4.5, 3.2, 4.8, 0.45, { fontSize: 20, color: C.accent6 });
T(s, [{ text: "Sınırlar", options: { bold: true, fontSize: 22, color: C.accent5, breakLine: true } },
  { text: "Baş döndüğünde ya da yüz örtüldüğünde zayıflıyor. Tıbbi cihaz değildir.", options: { fontSize: 20, color: C.background1, breakLine: true } },
  { text: "Sırada: ", options: { bold: true, fontSize: 20, color: C.accent5 } }, { text: "gerçek telefonlarla yeni kişilerde ölçüm.", options: { fontSize: 20, color: C.background1 } }],
  4.5, 4.1, 4.8, 2.1, { paraSpaceAfter: 6 });
s.addNotes("[3:20–4:30]\nŞimdi canlı deneyelim. QR kodu okutup siz de açabilirsiniz. Yüzüm aydınlık, 20 saniye hareketsiz duruyorum.\n(Ölçüm sürerken:) Sistemin sınırları da var: baş döndüğünde ya da yüz örtüldüğünde hata artıyor. Tıbbi bir cihaz değil. Sıradaki adım, gerçek telefonlarla yeni kişilerde ölçüm yapmak.\n(Sayı çıkınca:) Nabzım şu an ... görünüyor. Teşekkür ederim, sorularınızı alabilirim.\n\nYEDEK: Canlı ölçüm çalışmazsa en fazla 10 saniye bekle, sağdaki ekran görüntüsünü göster ve bitir. Bu görüntüdeki yüz gerçek bir kişi değil, sentetik test videosudur.");

(async () => {
  await pres.writeFile({ fileName: OUT });
  // Tema renkleri: pptxgenjs Office paletini sabit yazar; burada THEME ile değiştirilir
  const z = await JSZip.loadAsync(fs.readFileSync(OUT));
  for (const n of Object.keys(z.files).filter((f) => /^ppt\/theme\/theme\d+\.xml$/.test(f))) {
    let x = await z.file(n).async("string");
    for (const [k, v] of Object.entries(THEME.colors)) x = x.replace(new RegExp(`<a:${k}>[\\s\\S]*?</a:${k}>`), `<a:${k}><a:srgbClr val="${v}"/></a:${k}>`);
    z.file(n, x);
  }
  const out = new JSZip();
  for (const [n, e] of Object.entries(z.files)) if (!e.dir) out.file(n, await e.async("nodebuffer"), { createFolders: false });
  fs.writeFileSync(OUT, await out.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
  console.log("yazıldı:", OUT);
})();
