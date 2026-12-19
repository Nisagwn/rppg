// Makaleyi örnek dönem makalesinin biçiminde Word belgesine dönüştürür.
// Biçim: A4, kenar 1,2 cm (üst/alt) ve 2 cm (yanlar), Times New Roman 12 pt iki yana yaslı; başlık 18 pt kalın;
// bölüm başlıkları 14 pt kalın; şekil/tablo yazıları altta 8 pt kalın; denklemler Word denklemi; IEEE kaynakça.
// Sayılar results/makale/tablo_istatistik.csv'den okunur (scripts/makale_istatistik.py).
//
//   npm install docx@9.5.1      (bir kez, herhangi bir klasörde; NODE_PATH ile gösterilebilir)
//   node scripts/makale_docx.js [--out docs/makale.docx] [--sekil-mimari yol.png]
const fs = require("fs");
const path = require("path");
const {
  AlignmentType, BorderStyle, Document, Footer, ImageRun, Math: OMath, MathFraction, MathRun, MathSum, MathRadical,
  MathSubScript, Packer, PageNumber, Paragraph, ShadingType, Table, TableCell, TableRow, TextRun, VerticalAlign,
  WidthType,
} = require("docx");

const ROOT = path.join(__dirname, "..");
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const OUT = arg("out", path.join(ROOT, "docs", "makale.docx"));
const FIG_ARCH = arg("sekil-mimari", path.join(ROOT, "results", "makale", "sekil_mimari.png"));
const FIG_BA = path.join(ROOT, "results", "makale", "sekil_bland_altman.png");
const FIG_LAG = path.join(ROOT, "results", "makale", "sekil_gecikme.png");
const FIG_APP = path.join(ROOT, "results", "makale", "sekil_uygulama.png");
const LOGO_FP = path.join(ROOT, "results", "makale", "logo_facephys.png");   // FacePhys lisansı gösterilmesini şart koşar
const FIG_WAVE = path.join(ROOT, "results", "makale", "sekil_ornek_dalga.png");

// ---------------------------------------------------------------- istatistikler
function readCsv(p) {
  const [head, ...lines] = fs.readFileSync(p, "utf8").trim().split(/\r?\n/);
  const cols = head.split(",");
  return lines.map((l) => Object.fromEntries(l.split(",").map((v, i) => [cols[i], isNaN(+v) ? v : +v])));
}
const ST = Object.fromEntries(readCsv(path.join(ROOT, "results", "makale", "tablo_istatistik.csv")).map((r) => [r["küme"], r]));
const f = (x, n = 2) => x.toFixed(n).replace(".", ",");
const sg = (x, n = 2) => (x >= 0 ? "+" : "−") + f(Math.abs(x), n);

// ---------------------------------------------------------------- biçim yardımcıları
const FONT = "Times New Roman";
const run = (text, o = {}) => new TextRun({ text, font: FONT, size: o.size || 24, bold: o.bold, italics: o.italics,
  superScript: o.sup, subScript: o.sub });
// "**kalın**" ve "_italik_" işaretli basit metin
function rich(text, o = {}) {
  const parts = [];
  const re = /(\*\*[^*]+\*\*|_[^_]+_)/g;
  let last = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(run(text.slice(last, m.index), o));
    const s = m[0];
    parts.push(s.startsWith("**") ? run(s.slice(2, -2), { ...o, bold: true }) : run(s.slice(1, -1), { ...o, italics: true }));
    last = m.index + s.length;
  }
  if (last < text.length) parts.push(run(text.slice(last), o));
  return parts;
}
const P = (text, o = {}) => new Paragraph({ alignment: o.align || AlignmentType.JUSTIFIED, spacing: { after: o.after ?? 160, line: 276 },
  indent: o.indent, children: rich(text, o) });
const H1 = (text) => new Paragraph({ keepNext: true, spacing: { before: 280, after: 140 }, children: [run(text, { size: 28, bold: true })] });
const H2 = (text) => new Paragraph({ keepNext: true, spacing: { before: 200, after: 120 }, children: [run(text, { size: 28, bold: true })] });
const H3 = (text) => new Paragraph({ keepNext: true, spacing: { before: 160, after: 100 }, alignment: AlignmentType.JUSTIFIED,
  children: [run(text, { bold: true })] });
const caption = (text) => new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 60, after: 240 },
  children: rich(text, { size: 16, bold: true }) });
const bullet = (text) => new Paragraph({ alignment: AlignmentType.JUSTIFIED, spacing: { after: 80, line: 276 },
  numbering: { reference: "madde", level: 0 }, children: rich(text) });
const numbered = (text) => new Paragraph({ alignment: AlignmentType.JUSTIFIED, spacing: { after: 80, line: 276 },
  numbering: { reference: "sira", level: 0 }, children: rich(text) });

function figure(file, widthPx, text) {
  const buf = fs.readFileSync(file);
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);          // PNG IHDR
  return [new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 120, after: 0 },
    children: [new ImageRun({ type: "png", data: buf, transformation: { width: widthPx, height: Math.round((widthPx * h) / w) } })] }),
  caption(text)];
}

const BORDER = { style: BorderStyle.SINGLE, size: 4, color: "000000" };
const NONE = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
// Akademik tablo: üst/alt çizgi ve başlık altı çizgisi
function table(header, rows, widths, o = {}) {
  const total = widths.reduce((a, b) => a + b, 0);
  const cell = (text, i, ri, isHead) => new TableCell({
    width: { size: widths[i], type: WidthType.DXA }, verticalAlign: VerticalAlign.CENTER,
    margins: { top: 40, bottom: 40, left: 80, right: 80 },
    shading: isHead ? { type: ShadingType.CLEAR, color: "auto", fill: "F2F2F2" } : undefined,
    borders: { top: isHead ? BORDER : NONE, bottom: isHead || ri === rows.length - 1 ? BORDER : NONE, left: NONE, right: NONE },
    children: [new Paragraph({ alignment: i === 0 ? AlignmentType.LEFT : AlignmentType.CENTER,
      children: rich(String(text), { size: 20, bold: isHead || (o.boldRows || []).includes(ri) }) })],
  });
  return new Table({
    width: { size: total, type: WidthType.DXA }, columnWidths: widths, alignment: AlignmentType.CENTER,
    rows: [new TableRow({ tableHeader: true, children: header.map((h, i) => cell(h, i, -1, true)) }),
      ...rows.map((r, ri) => new TableRow({ cantSplit: true, children: r.map((c, i) => cell(c, i, ri, false)) }))],
  });
}

// Denklem satırı: ortalı denklem + sağda numara
const mr = (t) => new MathRun(t);
const eq = (children, n) => new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 80, after: 120 },
  children: [new OMath({ children }), run(`   (${n})`)] });
const sumN = (body) => new MathSum({ children: body, subScript: [mr("i=1")], superScript: [mr("N")] });
const frac = (a, b) => new MathFraction({ numerator: a, denominator: b });
const sub = (b, s) => new MathSubScript({ children: [mr(b)], subScript: [mr(s)] });

// ---------------------------------------------------------------- içerik
const A = ST["Ana test"], K = ST["Telefon / yan USB"], U = ST["Uygulama v20 (60 kesit)"];
const AU = ST["Ana test — UBFC"], AM = ST["Ana test — MCD önden"];

const body = [
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 240 },
    children: [run("Telefon Tarayıcısında Çalışan Derin Öğrenme Tabanlı Temassız Nabız Ölçümü: Geliştirme ve Uçtan Uca Doğrulama", { size: 36, bold: true })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 40 }, children: [run("Nisa Güven", { size: 22, bold: true })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 20 },
    children: [run("Fırat Üniversitesi Teknoloji Fakültesi Yazılım Mühendisliği Bölümü", { size: 18, bold: true })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 280 }, children: [run("230541066@firat.edu.tr", { size: 18 })] }),

  new Paragraph({ alignment: AlignmentType.JUSTIFIED, spacing: { after: 120 }, children: [run("Öz", { size: 28, bold: true })] }),
  P("Uzaktan fotopletismografi (remote photoplethysmography, rPPG), yüz videosundaki gözle görülmeyen renk değişimlerinden " +
    "nabız dalgasını ve kalp atım hızını (KAH) kestirir. Bu çalışmada klasik sinyal işlemeyle başlayıp derin öğrenmeye uzanan ve " +
    "sonunda telefonun tarayıcısında, internete görüntü göndermeden, gerçek zamanlı çalışan bir rPPG sistemi geliştirilmiştir. " +
    "Sistem yüzü bulur, 72 × 72 piksellik yüz kırpıntılarını FactorizePhys ağına verir, kestirilen kan hacmi nabız (BVP) dalgasından " +
    "10 saniyelik pencerelerde KAH hesaplar. Model; MCD-rPPG, UBFC-rPPG ve PURE veri setlerinden 634 kişilik, 39,4 saatlik veriyle " +
    "kişi ayrımı gözetilerek ince ayarlanmıştır. Eğitimde hiç kullanılmayan kişilerde ortalama mutlak hata (MAE), ana testte " +
    `(28 video, 18 kişi) ${f(A.MAE_video)} atım/dakika (BPM), telefon ve yan USB kamerası testinde (28 video, 10 kişi) ` +
    `${f(K.MAE_video)} BPM'dir; aynı testlerde klasik POS yöntemi 3,54 ve 15,63 BPM hata vermiştir.`),
  P("Tarayıcı uygulaması 60 MCD kesitinde sahte kamera girdisiyle uçtan uca sınanmıştır. İlk ölçümde uygulamanın hatası (4,28 BPM), " +
    "aynı modelin aynı saniyelerdeki çevrimdışı hatasının (1,74 BPM) iki katından fazla çıkmıştır. Saniyelik kayıtlar, uygulamanın " +
    "gösterdiği değerin yaklaşık 2,2 saniye önceki bir pencereye ait olduğunu ortaya koymuştur. Sonuç ait olduğu zamanla " +
    `eşleştirildiğinde uygulamanın hatası ${f(U.MAE_video)} BPM'ye inmiş ve çevrimdışı modele yaklaşmıştır. Kalan hatanın büyük kısmının ` +
    "etiketten değil, modelin başın döndüğü ve yüzün kısmen örtüldüğü durumlardaki zayıflığından geldiği ve birkaç kişide toplandığı " +
    "gösterilmiştir. Çalışma klinik doğrulama değildir; sonuçlar açık veri setleri ve önceden kaydedilmiş videolarla sınırlıdır."),
  new Paragraph({ alignment: AlignmentType.JUSTIFIED, spacing: { after: 240 },
    children: [run("Anahtar kelimeler: ", { bold: true }), run("uzaktan fotopletismografi, kalp atım hızı, derin öğrenme, FactorizePhys, " +
      "tarayıcıda çıkarım, Bland–Altman analizi")] }),

  H1("1. Giriş"),
  P("Fotopletismografi (PPG), deri altındaki kan hacmi değişimlerini optik olarak izleyen bir ölçüm tekniğidir. Parmak ucuna takılan " +
    "oksimetreler ışık kaynağını ve algılayıcıyı cilde temas ettirir. Uzaktan PPG ise sıradan bir RGB kamerayla yüz derisinden yansıyan " +
    "ışıktaki küçük değişimleri gözlemler; ortam ışığı ve tüketici kamerasıyla bu sinyalin ölçülebileceği gösterilmiştir [1]. Temas " +
    "gerektirmemesi, rPPG'yi telefonla hızlı ölçüm, uzaktan sağlık izleme ve sürücü izleme gibi uygulamalar için çekici kılar."),
  P("Nabızla ilişkili renk değişimi piksel değerlerinin yalnızca küçük bir kısmıdır. Baş hareketi, yüz ifadesi, aydınlatma değişimi, " +
    "kamera pozlaması ve video sıkıştırması bu sinyali kolayca bastırır. Klasik yöntemler (CHROM, POS) renk kanallarını nabız dışı " +
    "değişimleri bastıracak biçimde birleştirir [2], [3]. Derin öğrenme yöntemleri ise yüz videosundan BVP dalgasını uçtan uca " +
    "kestirir; FactorizePhys bu yöntemlerden biridir ve uzamsal, zamansal ve kanal bilgisini matris ayrıştırmasıyla birlikte ele alır [4]."),
  P("Yayınlanan çalışmalar çoğunlukla modelin çevrimdışı, tüm video üzerinde hesaplanan hatasını raporlar. Oysa bir telefon " +
    "uygulamasında model canlı kameradan gelen karelerle, sınırlı işlem gücüyle ve gecikmeyle çalışır. Bu çalışmada modelin çevrimdışı " +
    "başarımı ile aynı modelin tarayıcıdaki uçtan uca başarımı aynı videolar ve aynı saniyeler üzerinde karşılaştırılmıştır. Çalışmanın " +
    "katkıları şunlardır:"),
  numbered("Açık veri setleriyle ince ayarlanan bir FactorizePhys modelinin, kişi ayrımı gözetilmiş iki test kümesinde kişi düzeyinde " +
    "güven aralığı ve Bland–Altman analiziyle raporlanması."),
  numbered("Modelin telefon tarayıcısında, internete görüntü göndermeden çalışan bir uygulamaya aktarılması ve önceden kaydedilmiş " +
    "videolarla uçtan uca doğrulanması."),
  numbered("Uygulama ile çevrimdışı model arasındaki hata farkının kaynağının (sonucun zaman kayması) ölçülmesi ve giderilmesi; " +
    "kalan hatanın etiket, görüntü ve model kaynaklarına ayrılması."),

  H1("2. Materyal ve Metot"),
  H2("2.1. Veri Setleri"),
  P("Eğitimde üç açık veri seti kullanılmıştır. **MCD-rPPG** [5], her kişiyi aynı anda önden webcam, telefon (Iriun) ve yan USB " +
    "kamerasıyla, dinlenme ve egzersiz sonrası koşullarda kaydeder; referans parmak PPG'sidir. **UBFC-rPPG** [6] 42 kişinin önden webcam " +
    "kayıtlarını ve oksimetre dalgasını içerir. **PURE** [7] 10 kişinin altı farklı baş hareketi senaryosunda kaydedilmiş oturumlarından " +
    "oluşur. Yüzün karelerin yarısından azında bulunduğu videolar çıkarıldıktan sonra eğitim verisi 3.098 video, 634 kişi ve 39,4 saattir " +
    "(MCD 3.006 video, her videonun ilk 45 saniyesi; UBFC 34 kişi; PURE 58 oturum)."),
  P("Test kişileri eğitimde ve doğrulamada hiç kullanılmamıştır. Üç test kümesi Tablo 1'de verilmiştir. Aynı kişinin birden çok " +
    "videosu bulunduğundan video ve pencere sayısı bağımsız örnek sayısı olarak yorumlanmamış; belirsizlik kişi düzeyinde hesaplanmıştır."),
  table(["Test kümesi", "İçerik", "Video", "Kişi"], [
    ["Ana test", "8 UBFC kişisi + 10 MCD kişisinin önden webcam kayıtları (dinlenme ve egzersiz sonrası)", "28", "18"],
    ["Telefon / yan USB", "Aynı 10 MCD kişisinin telefon ve yan USB kamerası kayıtları (yüz filtresinden geçen)", "28", "10"],
    ["Uygulama testi", "10 MCD kişisi × 3 kamera × 2 durum; her videonun 30–70. saniyeleri", "60 kesit", "10"],
  ], [1900, 5300, 1100, 900]),
  caption("Tablo 1. Test kümeleri. Test kişileri eğitim ve doğrulamada kullanılmamıştır."),

  H2("2.2. Ön İşleme ve Etiket Düzeltmeleri"),
  P("Yüz, Haar kaskadı [8] ile 30 karede bir bulunur; kutu 1,5 kat büyütülerek 72 × 72 piksele küçültülür. Videolar kare zaman " +
    "damgalarıyla 30 Hz'e yeniden örneklenir; bu adım önemlidir, çünkü MCD'nin bazı videoları 24 fps'dir ve kareler 30 fps sayılırsa " +
    "zaman 1,25 kat hızlanır. Referans PPG dalgası aynı zaman eksenine enterpole edilir."),
  P("Veri hazırlığı sırasında iki etiket sorunu bulunmuş ve düzeltilmiştir. Birincisi, MCD'nin parmak PPG'si UBFC ve PURE'a göre ters " +
    "işaretlidir (ön eğitimli modelin çıktısıyla korelasyon yaklaşık −0,75); eğitimde işaret çevrilmiştir. İkincisi, MCD'nin yan " +
    "kameralarında etiket görüntüye göre sabit bir süre kayıktır: 150'şer videonun ortalama korelasyon eğrisinde önden kameraya göre " +
    "telefon 4, yan USB 8 kare (yaklaşık 270 ms, nabız periyodunun yarısı) geridedir. Bu kayma düzeltilmeden eğitilen modelde etiket yan " +
    "kamerada fiilen ters işaretli kalmaktadır."),

  H2("2.3. Derin Model ve Eğitim"),
  P("Model FactorizePhys'tir [4]: 3B evrişimli bir kodlayıcı ve uzamsal-zamansal-kanal dikkatini matris ayrıştırmasıyla hesaplayan " +
    "bir modülden oluşur. Girdi 161 kare × 72 × 72 RGB'dir (ağ kare farklarını kendi içinde alır), çıktı 160 örneklik (yaklaşık 5,3 s) " +
    "BVP dalgasıdır. Model, rPPG-Toolbox'ın [9] PURE üzerinde eğitilmiş ağırlıklarından başlatılmış ve ardışık ince ayar turlarıyla " +
    "geliştirilmiştir; uygulamada kullanılan model beşinci turun son epoch ağırlıklarıdır. Eğitim ayarları Tablo 2'de verilmiştir."),
  table(["Ayar", "Değer"], [
    ["Kayıp fonksiyonu", "Negatif Pearson korelasyonu"],
    ["Optimizasyon", "AdamW, cosine öğrenme oranı"],
    ["Eğitim süresi", "100 epoch × 500 adım × 8 parça (160 kare)"],
    ["Veri artırma", "Yatay çevirme, hız 0,8–1,25×, parlaklık ×0,8–1,2"],
    ["Model seçimi", "Son epoch (doğrulama kümesi küçük olduğundan en iyi epoch seçimi gürültülüdür)"],
    ["Donanım", "Kaggle, NVIDIA T4 GPU"],
  ], [2600, 6400]),
  caption("Tablo 2. Beşinci tur ince ayarının hiperparametreleri."),

  H2("2.4. Nabız Kestirimi"),
  P("Modelin ürettiği dalganın yavaş eğilimi Tarvainen yöntemiyle giderilir, dalga 0,7–3,5 Hz (42–210 BPM) aralığında 3. dereceden " +
    "Butterworth bant geçiren süzgeçten geçirilir. KAH, 10 saniyelik " +
    "pencerelerde 1 saniyelik adımlarla güç spektrumunun tepesinden bulunur. Tek tek pencerelerde gürültü tepeleri yanlış seçilebildiği " +
    "için çevrimdışı değerlendirmede Viterbi algoritmasıyla [10] ardışık pencereler arasında fizyolojik olarak ani olmayan frekans yolu " +
    "seçilir. Canlı uygulama geleceği bilmediğinden aynı fikrin çevrimiçi biçimini (ileri yönlü olasılık takibi) kullanır. Referans KAH " +
    "parmak PPG'sinden aynı pencerelerde spektrum tepesiyle hesaplanır."),

  H2("2.5. Tarayıcı Uygulaması"),
  P("Uygulama, telefonda kurulum gerektirmeyen bir web uygulamasıdır (PWA) ve bütün görüntü işleme cihazda yapılır (Şekil 1). Yüz, hızlı " +
    "pico dedektörüyle [11] aranır; bulunamazsa (yan açı, telefon görüntüsü) YuNet [12] devreye girer. Model ONNX biçimindedir ve " +
    "onnxruntime-web ile ayrı bir iş parçacığında (Web Worker) WebAssembly ya da WebGPU üzerinde çalışır. Model, son 161 karelik pencereyi " +
    "düzenli aralıklarla işler; ardışık pencerelerin çıktıları sin² ağırlığıyla üst üste eklenerek sürekli bir dalga elde edilir ve KAH " +
    "bu dalganın son 10 saniyesinden hesaplanır. Arayüz nabzı, sinyal kalitesini, dalgayı ve spektrumu birlikte gösterir (Şekil 2)."),
  ...figure(FIG_ARCH, 620, "Şekil 1. Tarayıcı uygulamasının mimarisi. Kamera kareleri cihazdan çıkmaz."),
  ...figure(FIG_APP, 205, "Şekil 2. Uygulamanın ekran görüntüsü (sürüm 20). Girdi, gerçek bir kişi değil, sentetik yüz videosudur."),

  H2("2.6. Değerlendirme Ölçütleri"),
  P("Pencere başına tahmin edilen KAH ŷᵢ ve referans KAH yᵢ olmak üzere ortalama mutlak hata (MAE), kök ortalama kare hata (RMSE) ve " +
    "Pearson korelasyonu (r) Denklem 1–3 ile hesaplanır:"),
  eq([mr("MAE="), frac([mr("1")], [mr("N")]), sumN([mr("|"), sub("ŷ", "i"), mr("−"), sub("y", "i"), mr("|")])], 1),
  eq([mr("RMSE="), new MathRadical({ children: [frac([mr("1")], [mr("N")]), sumN([mr("("), sub("ŷ", "i"), mr("−"), sub("y", "i"), mr(")²")])] })], 2),
  eq([mr("r="), frac([sumN([mr("("), sub("ŷ", "i"), mr("−ȳ̂)("), sub("y", "i"), mr("−ȳ)")])],
    [new MathRadical({ children: [sumN([mr("("), sub("ŷ", "i"), mr("−ȳ̂)²")]), sumN([mr("("), sub("y", "i"), mr("−ȳ)²")])] })])], 3),
  P("Aynı kişiye ait pencereler bağımsız olmadığından MAE ayrıca önce kişi başına ortalanmış, %95 güven aralığı (GA) kişiler üzerinden " +
    "10.000 tekrarlı küme bootstrap ile [13] hesaplanmıştır. Tahmin ile referansın uyumu Bland–Altman analiziyle [14] incelenmiştir: " +
    "farkların ortalaması (sapma) ve ortalama ± 1,96 standart sapma (uyum sınırları). İki yöntem aynı videolarda video başına " +
    "eşleştirilmiş Wilcoxon işaretli sıra testiyle [15] karşılaştırılmış, p < 0,05 anlamlı kabul edilmiştir."),

  H1("3. Deneysel Bulgular"),
  H2("3.1. Çevrimdışı Test Sonuçları"),
  P("Tablo 3, ince ayarlanan modeli aynı test videolarında klasik POS yöntemiyle ve PURE üzerinde eğitilmiş hazır FactorizePhys " +
    "ağırlıklarıyla karşılaştırır. İnce ayar, özellikle telefon ve yan USB kameralarında belirleyicidir: hazır model bu kameralarda " +
    "7,47 BPM hata verirken ince ayarlı model 1,64 BPM vermektedir. Bu kazancın önemli bir kısmı, eğitimde aynı kamera türlerinin " +
    "bulunmasından ve 2.2'deki etiket düzeltmelerinden gelmektedir."),
  table(["Yöntem (Viterbi ile)", "Ana test", "Telefon / yan USB"], [
    ["POS (klasik)", "3,54", "15,63"],
    ["FactorizePhys, PURE hazır ağırlık", "2,57", "7,47"],
    ["FactorizePhys, ince ayarlı (bu çalışma)", f(A.MAE_video), f(K.MAE_video)],
  ], [4600, 2000, 2400], { boldRows: [2] }),
  caption("Tablo 3. Video başına pencere MAE'lerinin ortalaması (BPM). POS'un telefon/USB değeri modelle aynı yüz kırpıntısı üzerinde hesaplanmıştır."),
  P("Şekil 3, telefon ve yan USB testinden tipik bir kaydı göstermektedir. En iyi kayıt değil, hatası 28 videonun medyanına (0,97 BPM) " +
    "en yakın telefon kaydı seçilmiştir. Kestirilen dalganın biçimi parmak PPG'sinden yer yer ayrılsa da iki spektrumun tepesi birbirine " +
    "yakındır ve kestirilen nabız referansı izlemektedir."),
  ...figure(FIG_WAVE, 560, "Şekil 3. Telefon kamerasıyla tipik bir kayıt (MAE 0,96 BPM): (a) nabız dalgası, (b) güç spektrumu, (c) nabzın zamanla değişimi. Turuncu: parmak PPG'si, yeşil: yüz videosu. (a)'da dalgalar görsel karşılaştırma için sabit bir kaymayla (333 ms) hizalanmıştır."),
  P("Tablo 4 ince ayarlı modelin ayrıntılı istatistiklerini verir. Kişi düzeyindeki MAE video ortalamasına yakındır, ancak güven " +
    "aralıkları test kümesinin küçüklüğünü yansıtmaktadır: ana testte kişi başına MAE " +
    `${f(A.MAE_kişi)} BPM (%95 GA ${f(A.GA_alt)}–${f(A.GA_üst)}), telefon/USB testinde ${f(K.MAE_kişi)} BPM ` +
    `(%95 GA ${f(K.GA_alt)}–${f(K.GA_üst)}) olmuştur. Ana testte UBFC kişilerinin hatası (${f(AU.MAE_video)} BPM) MCD kişilerinden ` +
    `(${f(AM.MAE_video)} BPM) yüksektir; UBFC'nin iki videosunda referans sinyalin kendisi düşük kalitelidir.`),
  table(["Küme", "Kişi / pencere", "MAE (video ort.)", "Kişi MAE [%95 GA]", "RMSE", "r", "≤5 BPM", "Sapma [uyum sınırları]"],
    ["Ana test", "Telefon / yan USB", "Uygulama v20 (60 kesit)"].map((k) => {
      const s = ST[k];
      return [k.replace(" (60 kesit)", ""), `${s["kişi"]} / ${s.pencere}`, f(s.MAE_video), `${f(s.MAE_kişi)} [${f(s.GA_alt)}–${f(s.GA_üst)}]`,
        f(s.RMSE), f(s.r, 3), `%${f(s["≤5BPM%"], 1)}`, `${sg(s.BA_sapma)} [${sg(s.BA_alt)}, ${sg(s.BA_üst)}]`];
    }), [1500, 1150, 700, 1750, 750, 750, 900, 2000]),
  caption("Tablo 4. İnce ayarlı modelin istatistikleri (BPM). GA: kişiler üzerinden küme bootstrap. Uygulama satırı 3.2'deki düzeltilmiş eşleştirmeyle."),
  P("Şekil 4'teki Bland–Altman grafikleri sistematik bir sapma olmadığını göstermektedir (sapma her kümede 1 BPM'nin altında). " +
    "Noktaların büyük çoğunluğu sıfır çevresinde toplanmakta, hata birkaç videodaki uzak noktalardan gelmektedir. Uyum sınırları " +
    "pencereler bağımsız sayılarak hesaplandığından iyimser kabul edilmelidir."),
  ...figure(FIG_BA, 640, "Şekil 4. Bland–Altman grafikleri: ana test, telefon/yan USB testi ve tarayıcı uygulaması (v20). Düz çizgi sapma, kesikli çizgiler uyum sınırlarıdır."),

  H2("3.2. Tarayıcı Uygulamasının Uçtan Uca Doğrulaması"),
  P("Uygulama, 60 MCD kesiti Chrome'a sahte kamera olarak verilerek sınanmıştır. Her kesitte aynı model, aynı saniyelerde ve " +
    "uygulamanın kendi yüz kutusuyla hazırlanmış kırpıntılarda çevrimdışı olarak da çalıştırılmıştır. Böylece iki ölçüm arasındaki fark " +
    "yalnızca canlı hattan (kare akışı, zamanlama, çevrimiçi takip) kaynaklanabilir."),
  P("İlk ölçümde uygulamanın hatası 4,28 BPM, aynı kesitlerde çevrimdışı modelin hatası 1,74 BPM olmuştur (Wilcoxon p = 3·10⁻⁹). " +
    "Modelin hiçbir penceresi atlanmamıştır. Saniyelik kayıtların incelenmesi farkın nedenini göstermiştir: uygulama her sonucu en son " +
    "karenin zamanına yazmakta, oysa bu sonuç model dalgasının daha geride biten bir bölümünden hesaplanmaktadır. Model 80 karede (2,7 s) " +
    "bir çalıştığı ve dalganın kenarındaki düşük ağırlıklı kısım atıldığı için sonuç ortalama 2,2 saniye geriden gelmektedir. Şekil 5, " +
    "sonucun ait olduğu zaman geriye kaydırıldıkça hatanın 2,89 BPM'den 1,84 BPM'ye düştüğünü göstermektedir. Ölçümün ilk turunda " +
    "makine yükü nedeniyle yavaş çalışan kesitlerde (model süresi 2–3 s) hatanın 10–20 BPM'ye çıktığı da görülmüştür."),
  ...figure(FIG_LAG, 470, "Şekil 5. Uygulamanın sonucunun L saniye önce biten pencereye ait olduğu varsayıldığında ortalama MAE (60 kesit). Kesikli çizgi uygulamanın kaydettiği gerçek gecikmedir."),
  P("Uygulama, sürüm 20'de her sonucun ait olduğu zamanı da kaydedecek biçimde değiştirilmiştir. Bu zamana göre eşleştirildiğinde " +
    `uygulamanın hatası ${f(U.MAE_video)} BPM, çevrimdışı modelin hatası 1,72 BPM'dir (Tablo 5). Telefon ve yan USB kameralarında ` +
    "iki ölçüm arasında anlamlı fark kalmamış, yalnızca önden webcam'de küçük bir fark sürmüştür. Ayrıca model hızlı çalışıyorsa " +
    "(çıkarım ≤ 600 ms) 80 yerine 40 karede bir çalıştırılmaktadır. Bu ayar doğruluğu değiştirmemiş (p = 0,79), ancak gecikmeyi " +
    "2,20 s'den 1,83 s'ye, ekranda o an görülen değerin hatasını üç kamerada da 2,89'dan 2,75 BPM'ye indirmiştir (p < 0,001)."),
  table(["Kamera", "Uygulama v20", "Çevrimdışı model", "p"], [
    ["Önden webcam", "0,82", "0,68", "0,015"],
    ["Telefon", "2,49", "2,49", "0,47"],
    ["Yan USB", "2,05", "1,98", "0,57"],
    ["Hepsi (60 kesit)", f(U.MAE_video), "1,72", "0,030"],
  ], [3000, 2000, 2200, 1200], { boldRows: [3] }),
  caption("Tablo 5. Aynı 60 kesitte uygulama ile çevrimdışı modelin pencere MAE'si (BPM) ve eşleştirilmiş Wilcoxon testi."),

  H2("3.3. Kalan Hatanın Kaynağı"),
  P("Kalan hatanın nereden geldiğini görmek için 60 kesitin her 10 saniyelik penceresinde üç bağımsız nabız karşılaştırılmıştır: " +
    "referans PPG'nin nabzı ve sinyal-gürültü oranı, modelin nabzı ve modelden bağımsız POS'un nabzı. 1.800 pencerenin 125'inde " +
    "(%6,9) model 5 BPM'den fazla yanılmıştır. Bu pencerelerin 96'sında etiket temiz ve POS ile model birbirinden farklıdır, yani hata " +
    "modelden gelmektedir; 29'unda etiketin kendisi şüphelidir. Modelin nabzın iki katına ya da yarısına kilitlendiği hiçbir pencere " +
    "yoktur."),
  P("Hata kişiler arasında eşit dağılmamaktadır: tek bir kişi toplam hatanın %44'ünü, en kötü üç kişi %72'sini oluşturmaktadır. " +
    "Bu kişinin önden webcam kayıtlarında model iyi çalışmakta (0,7 BPM), telefon ve yan kamerada ise baş kameraya göre dönük, saç " +
    "yanağı kısmen örtmekte ve bir bölümde el çeneye değmektedir. Etiket bu kesitlerde temizdir (sinyal-gürültü oranı medyanı ~8 dB), " +
    "fakat POS da nabzı bulamamaktadır; yani görüntüdeki nabız sinyali zayıftır. Parlaklık ve doymuş/karanlık piksel oranı hatayla " +
    "ilişkili bulunmamıştır."),

  H2("3.4. Hazır Ağırlığın Katkısı"),
  P("Başarının ne kadarının PURE üzerinde eğitilmiş hazır ağırlıklardan geldiğini görmek için aynı ağ rastgele ağırlıklarla, " +
    "sıfırdan eğitilmiştir (143 epoch; MCD, UBFC, PURE ve ek olarak VIPL-HR [16], 712 kişi). Ana testte iki model arasında " +
    "anlamlı fark saptanmamıştır (Tablo 6). Telefon ve yan USB testinde ince ayarlı model daha iyidir; fark video düzeyinde " +
    "anlamlı (p = 0,001), kişi düzeyinde ise sınırdadır (p = 0,064; 10 kişi). Hazır ağırlıkların tek başına bu testteki hatası " +
    "7 BPM'nin üzerinde olduğundan (Tablo 3), kazancın büyük bölümü hazır ağırlıktan değil, eğitim verisinden gelmektedir."),
  table(["Model (Viterbi ile)", "Ana test", "Telefon / yan USB"], [
    ["FactorizePhys, hazır ağırlıktan ince ayarlı", "1,10", "1,64"],
    ["FactorizePhys, sıfırdan", "1,19", "1,96"],
    ["p (video / kişi düzeyi)", "0,55 / 0,87", "0,001 / 0,064"],
  ], [4600, 2000, 2400]),
  caption("Tablo 6. Hazır ağırlıktan başlayan ve sıfırdan eğitilen modelin MAE'si (BPM) ve eşleştirilmiş Wilcoxon testi."),
  P("Bu karşılaştırmada tek değişken başlangıç ağırlıkları değildir: ince ayarlı model daha uzun eğitilmiş ve VIPL-HR verisini " +
    "görmemiştir; ayrıca VIPL-HR etiketleri ince ayarlı modelin yardımıyla hizalanmıştır. Fark bulunmaması iki modelin eşdeğer olduğunu " +
    "kanıtlamaz."),

  H2("3.5. Olumsuz Sonuçlar"),
  P("Bazı deneyler iyileşme sağlamamıştır; bunlar da raporlanmıştır:"),
  bullet("**Telefon verisine ek ince ayar:** MCD'nin üç kamerasında 20 epoch ek eğitim, aynı 48 test videosunda mevcut modeli geçmemiştir " +
    "(1,33'e karşı 1,27 BPM). Telefon benzeri bozulma artırmasıyla yapılan koşuda da son model başlangıçtan kötü olmuştur."),
  bullet("**Sıfırdan eğitilen MMRPhys:** Yalnızca PURE ile eğitilen MMRPhys, standart PURE → UBFC-rPPG protokolünde 0,74 BPM ile resmî " +
    "hazır FactorizePhys ağırlıklarına (0,68 BPM) yaklaşmış, ancak telefon/USB testinde uygulamadaki modelden kötü kalmıştır."),
  bullet("**Sürüş veri seti (PhysDrive):** Etiketin görüntüyle zaman eşleşmesi oturum başına ölçülmüş, 238 eğitim/doğrulama oturumunun " +
    "yalnız 11'i ölçütleri geçmiştir. ±5 saniyelik taramada hem model hem POS ile ortak bir kayma bulunamamış; veri eğitimde kullanılmamıştır."),
  bullet("**Eğitim teknikleri:** MMRPhys modelinde spektral kayıp, ağırlıkların hareketli ortalaması, nabız dengeli örnekleme ve yüz " +
    "kutusu kaydırma birlikte denendiğinde hiçbir testte anlamlı kazanç görülmemiştir."),
  bullet("**Daha yeni bir mimari (FacePhys):** 2026 tarihli FacePhys modeli [17], Bölüm 3.4'teki sıfırdan eğitimle aynı veri setleriyle " +
    "ince ayarlanmıştır. Hazır modelin hatası ana testte 2,76'dan 1,46 BPM'ye, telefon/USB testinde 5,93'ten 2,97 BPM'ye inmiş, ancak " +
    "uygulamadaki model (1,10 ve 1,64 BPM) geçilememiştir. Telefon/USB farkı kişi düzeyinde de anlamlıdır (p = 0,004); ana testte " +
    "kişi düzeyinde anlamlı fark saptanmamıştır (p = 0,37). Tek tohum ve tek öğrenme oranı denendiğinden sonuç, mimarinin genel olarak " +
    "daha zayıf olduğunu göstermez."),
  ...figure(LOGO_FP, 150, "FacePhys logosu, modelin lisans koşulu gereği gösterilmiştir [17]."),

  H1("4. Tartışma ve Sonuçlar"),
  P("Bu çalışmada açık veri setleriyle ince ayarlanan bir FactorizePhys modeli, telefonun tarayıcısında çalışan bir uygulamaya " +
    `aktarılmıştır. Eğitimde kullanılmayan kişilerde model ana testte ${f(A.MAE_video)} BPM, telefon ve yan USB kamerasında ` +
    `${f(K.MAE_video)} BPM hata vermiş, klasik POS yöntemini belirgin biçimde geçmiştir. Bland–Altman analizi sistematik bir sapma ` +
    "göstermemiştir."),
  P("Çalışmanın en öğretici bulgusu uygulama doğrulamasından gelmiştir. Uygulamanın hatası başlangıçta modelin iki katından fazla " +
    "görünmüş ve bu fark kolayca \"telefonda model kötü çalışıyor\" diye yorumlanabilirdi. Ayrıntılı kayıtlar farkın büyük kısmının " +
    "modelden değil, sonucun zamanlamasından ve değerlendirmedeki eşleştirmeden geldiğini göstermiştir. Doğru eşleştirmeyle uygulama " +
    "çevrimdışı modelle neredeyse aynı doğrulukta çalışmaktadır. Bu, gerçek zamanlı rPPG sistemlerinin değerlendirilmesinde sonucun " +
    "hangi zamana ait olduğunun açıkça kaydedilmesi gerektiğini göstermektedir. Kullanıcı açısından da gösterilen nabız, 10 saniyelik " +
    "pencerenin ortası ve işleme gecikmesi nedeniyle yaklaşık 7 saniye önceki anı yansıtmaktadır; oksimetreyle anlık karşılaştırmada " +
    "bu hesaba katılmalıdır."),
  P("Kalan hata etiketten değil, modelin baş döndüğünde ve yüz kısmen örtüldüğünde zayıflamasından gelmekte ve birkaç kişide " +
    "toplanmaktadır. Test kümesi 10 MCD kişisi ve 8 UBFC kişisiyle sınırlı olduğundan tek bir kişi ortalamayı belirgin biçimde " +
    "etkilemektedir; bu nedenle sonuçlar kişi düzeyinde güven aralığıyla birlikte verilmiştir."),
  P("Çalışmanın sınırlılıkları şunlardır: (i) bütün testler açık veri setleri ve önceden kaydedilmiş videolarla yapılmıştır; gerçek " +
    "telefonlarda, yeni katılımcılarla canlı ölçüm yapılmamıştır. (ii) Uygulama testi masaüstü bilgisayarda yapılmıştır; yavaş " +
    "telefonlarda model süresi uzadığında hatanın arttığı görülmüştür. (iii) Her deney tek bir eğitim tohumuyla yapılmıştır. (iv) Test " +
    "kişilerinin cilt tonu çeşitliliği sınırlıdır. Sistem bir araştırma prototipidir ve klinik tanı amacıyla kullanılmamalıdır."),
  P("Gelecek çalışmada öncelik, sürekli dalga kaydeden bir oksimetreyle telefonla kayıt alınarak yeni katılımcı verisi toplamaktır. " +
    "Özellikle baş hareketi, elde tutulan telefon ve yüzün kısmen örtüldüğü koşullar modelin en zayıf olduğu durumlardır. Ayrıca farklı " +
    "telefonlarda model süresi ölçülmeli ve uygulama yavaş cihazlara göre uyarlanmalıdır."),
];

const REFS = [
  "W. Verkruysse, L. O. Svaasand, and J. S. Nelson, \"Remote plethysmographic imaging using ambient light,\" Optics Express, vol. 16, no. 26, pp. 21434–21445, 2008.",
  "G. de Haan and V. Jeanne, \"Robust pulse rate from chrominance-based rPPG,\" IEEE Transactions on Biomedical Engineering, vol. 60, no. 10, pp. 2878–2886, 2013.",
  "W. Wang, A. C. den Brinker, S. Stuijk, and G. de Haan, \"Algorithmic principles of remote PPG,\" IEEE Transactions on Biomedical Engineering, vol. 64, no. 7, pp. 1479–1491, 2017.",
  "J. Joshi, S. S. Agaian, and Y. Cho, \"FactorizePhys: Matrix factorization for multidimensional attention in remote physiological sensing,\" in Advances in Neural Information Processing Systems 37, 2024.",
  "K. Egorov, S. Botman, P. Blinov, G. Zubkova, A. Ivaschenko, A. Kolsanov, and A. Savchenko, \"Gaze into the heart: A multi-view video dataset for rPPG and health biomarkers estimation,\" in Proceedings of the 33rd ACM International Conference on Multimedia, 2025.",
  "S. Bobbia, R. Macwan, Y. Benezeth, A. Mansouri, and J. Dubois, \"Unsupervised skin tissue segmentation for remote photoplethysmography,\" Pattern Recognition Letters, vol. 124, pp. 82–90, 2019.",
  "R. Stricker, S. Müller, and H.-M. Gross, \"Non-contact video-based pulse rate measurement on a mobile service robot,\" in Proceedings of the 23rd IEEE International Symposium on Robot and Human Interactive Communication (RO-MAN), pp. 1056–1062, 2014.",
  "P. Viola and M. Jones, \"Rapid object detection using a boosted cascade of simple features,\" in Proceedings of the IEEE Conference on Computer Vision and Pattern Recognition (CVPR), 2001.",
  "X. Liu et al., \"rPPG-Toolbox: Deep remote PPG toolbox,\" in Advances in Neural Information Processing Systems 36 (Datasets and Benchmarks Track), 2023.",
  "G. D. Forney, \"The Viterbi algorithm,\" Proceedings of the IEEE, vol. 61, no. 3, pp. 268–278, 1973.",
  "N. Markuš, M. Frljak, I. S. Pandžić, J. Ahlberg, and R. Forchheimer, \"Object detection with pixel intensity comparisons organized in decision trees,\" arXiv preprint arXiv:1305.4537, 2013.",
  "W. Wu, H. Peng, and S. Yu, \"YuNet: A tiny millisecond-level face detector,\" Machine Intelligence Research, vol. 20, no. 5, pp. 656–665, 2023.",
  "B. Efron and R. J. Tibshirani, An Introduction to the Bootstrap. New York: Chapman & Hall, 1993.",
  "J. M. Bland and D. G. Altman, \"Statistical methods for assessing agreement between two methods of clinical measurement,\" The Lancet, vol. 327, no. 8476, pp. 307–310, 1986.",
  "F. Wilcoxon, \"Individual comparisons by ranking methods,\" Biometrics Bulletin, vol. 1, no. 6, pp. 80–83, 1945.",
  "X. Niu, H. Han, S. Shan, and X. Chen, \"VIPL-HR: A multi-modal database for pulse estimation from less-constrained face video,\" in Asian Conference on Computer Vision (ACCV), 2018.",
  "J. Tang, K. Wang, Y. Wang, X. Liu, Y. Fan, J. Ji, Y. Shi, and D. McDuff, \"FacePhys: State of the heart learning,\" in Advances in Neural Information Processing Systems (NeurIPS), 2026.",
];
body.push(new Paragraph({ spacing: { before: 280, after: 120 }, children: [run("KAYNAKLAR", { bold: true })] }));
REFS.forEach((r, i) => body.push(new Paragraph({ alignment: AlignmentType.JUSTIFIED, spacing: { after: 60 },
  indent: { left: 454, hanging: 454 }, children: [run(`[${i + 1}]\t${r}`, { size: 20 })],
  tabStops: [{ type: "left", position: 454 }] })));

const doc = new Document({
  creator: "Nisa Güven", title: "Telefon Tarayıcısında Çalışan Derin Öğrenme Tabanlı Temassız Nabız Ölçümü", language: "tr-TR",
  styles: { default: { document: { run: { font: FONT, size: 24 } } } },
  numbering: { config: [
    { reference: "madde", levels: [{ level: 0, format: "bullet", text: "•", alignment: AlignmentType.LEFT,
      style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
    { reference: "sira", levels: [{ level: 0, format: "decimal", text: "%1.", alignment: AlignmentType.LEFT,
      style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
  ] },
  sections: [{
    properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 680, bottom: 680, left: 1134, right: 1134 } } },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER,
      children: [new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 18 })] })] }) },
    children: body,
  }],
});

// ZIP'teki klasör kayıtları çıkarılır: Word, bulut ortak düzenlemede bunları içeren dosyayı reddedebiliyor.
const JSZip = require("jszip");                       // docx'in bağımlılığı
Packer.toBuffer(doc)
  .then((b) => JSZip.loadAsync(b, { createFolders: false }))
  .then(async (z) => {                               // z.remove("word/") içindekileri de siler: yalnız dosyalar kopyalanır
    const out = new JSZip();
    for (const [n, e] of Object.entries(z.files)) if (!e.dir) out.file(n, await e.async("nodebuffer"), { createFolders: false });
    return out.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }); })
  .then((b) => { fs.writeFileSync(OUT, b); console.log("yazıldı:", OUT); });
