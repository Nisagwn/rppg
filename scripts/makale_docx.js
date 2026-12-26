// Makaleyi örnek dönem makalesinin biçiminde Word belgesine dönüştürür.
// Biçim: A4, kenar 1,2 cm (üst/alt) ve 2 cm (yanlar), Times New Roman 12 pt iki yana yaslı; başlık 18 pt kalın;
// bölüm başlıkları 14 pt kalın; şekil/tablo yazıları altta 8 pt kalın; denklemler Word denklemi; IEEE kaynakça.
// Sayılar results/makale/tablo_istatistik.csv'den okunur (scripts/makale_istatistik.py).
//
//   npm install docx@9.5.1      (bir kez, herhangi bir klasörde; NODE_PATH ile gösterilebilir)
//   node scripts/makale_docx.js [--out docs/makale.docx]
const fs = require("fs");
const path = require("path");
const {
  AlignmentType, BorderStyle, Document, Footer, ImageRun, Math: OMath, MathFraction, MathRun, MathSum, MathRadical,
  MathSubScript, MathSuperScript, Packer, PageNumber, Paragraph, ShadingType, Table, TableCell, TableRow, TextRun, VerticalAlign,
  WidthType,
} = require("docx");

const ROOT = path.join(__dirname, "..");
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const OUT = arg("out", path.join(ROOT, "docs", "makale.docx"));
const FIG = (ad) => path.join(ROOT, "results", "makale", `sekil_${ad}.png`);   // scripts/makale_gorselleri.py, 17 cm
const TAM = 643;                                                                // 17 cm, metin genişliği (96 dpi)
const LOGO_FP = path.join(ROOT, "results", "makale", "logo_facephys.png");   // FacePhys lisansı gösterilmesini şart koşar

// ---------------------------------------------------------------- istatistikler
function readCsv(p) {
  const [head, ...lines] = fs.readFileSync(p, "utf8").trim().split(/\r?\n/);
  const split = (l) => l.match(/("[^"]*"|[^,]*)(,|$)/g).map((v) => v.replace(/,$/, "").replace(/^"|"$/g, ""));   // tırnaklı virgül
  const cols = split(head);
  return lines.map((l) => Object.fromEntries(split(l).slice(0, cols.length).map((v, i) => [cols[i], v === "" || isNaN(+v) ? v : +v])));
}
const ST = Object.fromEntries(readCsv(path.join(ROOT, "results", "makale", "tablo_istatistik.csv")).map((r) => [r["küme"], r]));
const f = (x, n = 2) => x.toFixed(n).replace(".", ",");
const sg = (x, n = 2) => (x >= 0 ? "+" : "−") + f(Math.abs(x), n);

// ---------------------------------------------------------------- biçim yardımcıları
const FONT = "Times New Roman";
const run = (text, o = {}) => new TextRun({ text, font: FONT, size: o.size || 24, bold: o.bold, italics: o.italics,
  superScript: o.sup, subScript: o.sub });
// "**kalın**", "x_{alt}" ve "[@anahtar]" (atıf; numara ilk geçiş sırasına göre) işaretli basit metin
const CITED = [];
function rich(text, o = {}) {
  text = text.replace(/\[@(\w+)\]/g, (_, k) => { if (!CITED.includes(k)) CITED.push(k); return `[${CITED.indexOf(k) + 1}]`; });
  const parts = [];
  const re = /(\*\*[^*]+\*\*|_\{[^}]+\})/g;
  let last = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(run(text.slice(last, m.index), o));
    const s = m[0];
    parts.push(s.startsWith("**") ? run(s.slice(2, -2), { ...o, bold: true }) : run(s.slice(2, -1), { ...o, sub: true }));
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
    children: [new Paragraph({ keepNext: true, alignment: i === 0 ? AlignmentType.LEFT : AlignmentType.CENTER,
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
const csv = (n) => readCsv(path.join(ROOT, "results", "makale", n));
const ANA = "Ana test", TEL = "Telefon / yan USB", UYG = "Uygulama v20 (60 kesit)";
const A = ST[ANA], K = ST[TEL], U = ST[UYG];
const CMP = csv("tablo_karsilastirma.csv");
const LOA = Object.fromEntries(csv("tablo_uyum_sinirlari.csv").map((r) => [r["küme"], r]));
const SABIT = Object.fromEntries(csv("tablo_sabit_tahmin.csv").map((r) => [r["küme"], r]));
const APP = Object.fromEntries(csv("tablo_uygulama.csv").map((r) => [r.kamera, r]));
const pv = (p) => (p < 0.001 ? "<0,001" : p < 0.1 ? f(p, 3) : f(p, 2));
const ozGa = (s) => `${f(s["MAE_kişi"])} [${f(s.GA_alt)}–${f(s["GA_üst"])}]`;
const cmpRow = (ad, test, y) => {
  const r = CMP.find((q) => q.test === test && q["yöntem"] === y);
  if (!r) throw new Error(`tabloda yok: ${test} / ${y}`);
  return [ad, f(r.MAE), ozGa(r), pv(r["p_kişi"]), pv(r["p_kişi_Holm"])];
};
const sumT = (body, from = "t=1") => new MathSum({ children: body, subScript: [mr(from)], superScript: [mr("T")] });

const body = [
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 240 },
    children: [run("Telefon Tarayıcısında Çalışan Derin Öğrenme Tabanlı Temassız Nabız Ölçümü: Geliştirme ve Uçtan Uca Doğrulama", { size: 36, bold: true })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 40 }, children: [run("Hayrunnisa Güven", { size: 22, bold: true })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 20 },
    children: [run("Fırat Üniversitesi Teknoloji Fakültesi Yazılım Mühendisliği Bölümü", { size: 18, bold: true })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 280 }, children: [run("230541066@firat.edu.tr", { size: 18 })] }),

  new Paragraph({ alignment: AlignmentType.JUSTIFIED, spacing: { after: 120 }, children: [run("Öz", { size: 28, bold: true })] }),
  P("Uzaktan fotopletismografi (remote photoplethysmography, rPPG), yüz videosundaki küçük renk değişimlerinden kalp atım hızını (KAH) " +
    "kestirir. Derin öğrenme modellerinin başarımı çoğunlukla kaydedilmiş videolarda raporlanır; aynı modelin canlı bir uygulama içinde " +
    "ne kadar doğru çalıştığı ise daha az bilinmektedir. Bu çalışmada FactorizePhys ağı 634 kişinin 39,4 saatlik verisiyle ince " +
    "ayarlanmış, telefon tarayıcısında çalışan ve görüntüyü cihazdan çıkarmayan bir uygulamaya aktarılmış ve iki ortamdaki başarım aynı " +
    "kayıtlar üzerinde karşılaştırılmıştır. Eğitimde bulunmayan kişilerde ortalama mutlak hata (MAE), ana testte (28 video, 18 kişi) " +
    `${f(A.MAE_video)}, telefon ve yan USB kamera testinde (28 video, 10 kişi) ${f(K.MAE_video)} atım/dakika (BPM) bulunmuştur. Hazır ` +
    "ağırlıklara göre kazanç telefon ve yan kamerada belirgindir (7,47 BPM'den; düzeltilmiş p = 0,023), ana testte ise kişi düzeyinde " +
    "anlamlı değildir. Aynı ağ hazır ağırlık kullanılmadan, rastgele başlatılarak sıfırdan eğitildiğinde de telefon ve yan kamerada " +
    "1,96 BPM elde edilmiştir; kazancın büyük bölümü başlangıç ağırlığından değil eğitim verisinden gelmektedir. Uygulama, 60 kayıt kesitinin sahte kamera girdisi olarak verilmesiyle sınanmıştır. Uygulamanın görünen hatasının " +
    "(2,89 BPM) önemli bir bölümünün, gösterilen değerin yaklaşık 2,2 saniye önce biten bir pencereye ait olmasından kaynaklandığı " +
    `belirlenmiştir. Sonuç ait olduğu pencereyle eşleştirildiğinde hata ${f(U.MAE_video)} BPM'ye inmiş ve çevrimdışı modele ` +
    `(${f(APP.Hepsi.cevrimdisi)} BPM) yaklaşmıştır. Bulgular, gerçek zamanlı rPPG sistemlerinde her kestirimin hangi zaman aralığına ait ` +
    "olduğunun kaydedilmesi gerektiğini göstermektedir. Testler kayıtlı videolarla ve az sayıda kişiyle yapılmıştır; çalışma klinik " +
    "doğrulama niteliği taşımaz."),
  new Paragraph({ alignment: AlignmentType.JUSTIFIED, spacing: { after: 240 },
    children: [run("Anahtar kelimeler: ", { bold: true }), run("uzaktan fotopletismografi, kalp atım hızı, derin öğrenme, görüntü işleme, " +
      "tarayıcıda çıkarım, uçtan uca doğrulama")] }),

  new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 120, after: 120 },
    children: [run("Deep Learning-Based Contactless Heart Rate Measurement in a Smartphone Browser: Development and End-to-End Validation", { size: 26, bold: true })] }),
  new Paragraph({ alignment: AlignmentType.JUSTIFIED, keepNext: true, spacing: { after: 120 }, children: [run("Abstract", { size: 28, bold: true })] }),
  P("Remote photoplethysmography (rPPG) estimates heart rate from subtle colour changes in facial video. Deep learning models are mostly " +
    "evaluated offline on recorded videos, and less is known about how accurately the same model performs inside a live application. In " +
    "this study, a FactorizePhys network was fine-tuned on 39.4 hours of video from 634 subjects, deployed in a smartphone browser " +
    "application that keeps all images on the device, and evaluated in both settings on the same recordings. On subjects unseen during " +
    `training, the mean absolute error (MAE) was ${A.MAE_video.toFixed(2)} beats per minute (BPM) on the main test set (28 videos, 18 ` +
    `subjects) and ${K.MAE_video.toFixed(2)} BPM on phone and side-view USB camera recordings (28 videos, 10 subjects). The gain over the ` +
    "pretrained weights was clear for phone and side-view cameras (from 7.47 BPM; adjusted p = 0.023) but not significant at the subject " +
    "level on the main test set. The same network trained from scratch, without pretrained weights, reached 1.96 BPM on phone " +
    "and side-view cameras, suggesting that most of the gain comes from the training data rather than the initial weights. The application was tested by feeding 60 recorded clips as a virtual camera. A substantial part of its " +
    "apparent error (2.89 BPM) arose because each displayed value belonged to a window that had ended about 2.2 seconds earlier. When " +
    `matched to the correct window, the error decreased to ${U.MAE_video.toFixed(2)} BPM, close to that of the offline model ` +
    `(${APP.Hepsi.cevrimdisi.toFixed(2)} BPM). These findings indicate that real-time rPPG systems should record the time interval to which each ` +
    "estimate belongs. The tests used recorded videos and a small number of subjects, and do not constitute clinical validation."),
  new Paragraph({ alignment: AlignmentType.JUSTIFIED, spacing: { after: 240 },
    children: [run("Keywords: ", { bold: true }), run("remote photoplethysmography, heart rate, deep learning, image processing, in-browser " +
      "inference, end-to-end validation")] }),

  // ------------------------------------------------------------ 1
  H1("1. Giriş"),
  H2("1.1. Problem ve Motivasyon"),
  P("Fotopletismografi (PPG), doku içindeki kan hacmi değişimini ışığın soğurulmasındaki değişimden izleyen optik bir yöntemdir ve " +
    "parmak ucu oksimetrelerinin temelini oluşturur [@allen]. Uzaktan PPG, aynı değişimi cilde dokunmadan, bir kamerayla yüzden yansıyan " +
    "ışıkta arar. Bu sinyalin ortam ışığında ve tüketici kameralarıyla ölçülebildiği 2008'den beri bilinmektedir [@verkruysse], [@poh]. " +
    "Ek donanım gerektirmemesi, yöntemi uzaktan sağlık izleme gibi uygulamalar için çekici kılmaktadır [@mcduff]."),
  P("Yöntemin temel güçlüğü sinyalin zayıflığıdır. Nabza bağlı renk değişimi, piksel değerinin çok küçük bir bölümüdür; baş hareketi, " +
    "yüz ifadesi, aydınlatma ve pozlama değişimi ile video sıkıştırması bu değişimi kolayca bastırabilir. Telefonla yapılan ölçümde " +
    "bunlara sınırlı işlem gücü, değişken kare hızı ve kullanıcının kamerayı tutuş açısı eklenir."),

  H2("1.2. İlgili Çalışmalar"),
  P("**Sinyal işleme tabanlı yöntemler.** İlk çalışmalar yeşil kanalın doğrudan kullanılmasına [@verkruysse] ve bağımsız bileşen " +
    "analizine [@poh] dayanır. CHROM [@dehaan] ve POS [@wang], cilt yansımasının optik modelinden yola çıkarak renk kanallarını " +
    "aydınlatma ve hareket kaynaklı değişimi bastıracak biçimde birleştirir. Bu yöntemler eğitim verisi gerektirmez, ancak yüzün yandan " +
    "görüldüğü kayıtlarda başarımları belirgin biçimde düşmektedir [@egorov]."),
  P("**Derin öğrenme yöntemleri.** DeepPhys [@chen] evrişimli dikkat ağlarıyla, PhysNet [@yu19] uzamsal-zamansal evrişimle nabız " +
    "sinyalini videodan uçtan uca kestirmiştir. PhysFormer [@yu22] uzun erimli zamansal ilişkileri dönüştürücü mimarisiyle modeller. " +
    "FactorizePhys [@joshi24] uzamsal, zamansal ve kanal dikkatini negatif olmayan matris ayrıştırmasıyla birlikte hesaplar; MMRPhys " +
    "[@joshi25] bu yaklaşımı hedef sinyale bağlı bir kısıtla genişletir. FacePhys [@tang] ise durum uzayı modellerini kullanır. " +
    "rPPG-Toolbox [@toolbox] bu tür yöntemlerin ortak koşullarda karşılaştırılmasını sağlayan açık bir yazılımdır."),
  P("**Cihaz üzerinde çalışma.** MTTS-CAN [@liu20] mobil işlemcilerde gerçek zamanlı çalışan bir ağ, EfficientPhys [@liu23] ise basit ve " +
    "hızlı bir mimari önermiştir. MMRPhys'in tarayıcıda çalışan bir gösterimi de bulunmaktadır [@joshi25]. Dolayısıyla bir rPPG " +
    "modelinin cihaz üzerinde gerçek zamanlı çalıştırılabildiği bilinmektedir."),
  P("**Etiket kalitesi.** Zhan ve ark. [@zhan], referans sinyalin faz ve spektral içerik gibi özelliklerinin evrişimli ağların eğitiminde " +
    "beklenenden daha kritik olabileceğini bildirmiştir. Bu çalışmada kullanılan MCD-rPPG veri setinin yazarları da önden kamerada " +
    "eşzamanlamanın yan kameralara göre belirgin biçimde daha iyi olduğunu göstermiş, farkı en azından kısmen POS yönteminin " +
    "yetersizliğine bağlamıştır [@egorov]."),

  H2("1.3. Araştırma Soruları ve Katkılar"),
  P("Kaydedilmiş video üzerindeki değerlendirme, canlı uygulamanın koşullarını tam olarak yansıtmaz: uygulamada kareler düzensiz gelir, " +
    "model gecikmeyle çalışır ve gelecekteki kareler kullanılamaz. Bu farkın ölçülen doğruluğa etkisi ayrıca incelenmelidir. " +
    "Çalışma üç soruya yanıt aramaktadır:"),
  numbered("Açık veri setleriyle yapılan ince ayar, eğitimde bulunmayan kişilerde ve farklı kamera açılarında hatayı ne ölçüde düşürür?"),
  numbered("Aynı model, aynı kayıtlarda, tarayıcı uygulaması içinde çevrimdışı koşudakiyle aynı doğruluğa ulaşır mı; ulaşmıyorsa fark " +
    "nereden kaynaklanır?"),
  numbered("Kalan hata referans sinyalden mi, modelden mi gelmektedir ve kişiler arasında nasıl dağılmaktadır?"),
  P("Çalışmanın başlıca katkısı, çevrimdışı model ile tarayıcı uygulamasını aynı kayıtların aynı saniyelerinde karşılaştıran bir " +
    "uçtan uca doğrulama düzeni ve bu düzenle ortaya çıkarılan zaman eşleştirme hatasıdır. Buna ek olarak, MCD-rPPG'nin yan " +
    "kameralarındaki etiket kayması ölçülmüş, aynı ağ ince ayarın yanında sıfırdan da eğitilerek iki eğitim yolu karşılaştırılmış, sonuçlar kişi düzeyinde belirsizlikleriyle verilmiş ve iyileşme sağlamayan deneyler de " +
    "raporlanmıştır."),

  // ------------------------------------------------------------ 2
  H1("2. Materyal ve Metot"),
  P("Yöntem dört adımdan oluşur (Şekil 1): videoda yüz bulunur, derin ağ yüz kırpıntılarından nabız dalgasını kestirir, dalga süzülür ve " +
    "nabız, güç spektrumunun tepesinden okunur. Aynı hat, çevrimdışı değerlendirmede ve tarayıcı uygulamasında kullanılır; iki ortam " +
    "yüz bulma ve zamansal izleme yöntemlerinde ayrılır."),
  ...figure(FIG("akis"), TAM, "Şekil 1. Yöntemin adımları ve aynı kayıttaki gerçek çıktıları. Birinci adımdaki yüz yapay zekâyla üretilmiş bir fotoğraftır; diğer adımların girdisi 30 saniyelik sentetik yüz videosudur (gerçek ortalama nabız 76,2 BPM). Spektrum 10 saniyelik tek bir pencereye aittir."),
  H2("2.1. Kuramsal Temel"),
  P("Kameranın k. cilt pikselinde t anında kaydettiği renk vektörü, iki renkli yansıma modeline göre Denklem 1 ile ifade edilir [@wang]:"),
  eq([sub("C", "k"), mr("(t)=I(t)·("), sub("v", "s"), mr("(t)+"), sub("v", "d"), mr("(t))+"), sub("v", "n"), mr("(t)")], 1),
  P("Burada I(t) aydınlatma şiddetini, v_{s}(t) cilt yüzeyinden doğrudan yansıyan bileşeni, v_{d}(t) doku içinden dönen ve kan hacmiyle değişen " +
    "bileşeni, v_{n}(t) algılayıcı gürültüsünü gösterir. rPPG'nin amacı, doku içinden dönen bileşendeki nabız değişimini diğer terimlerden " +
    "ayırmaktır. Karşılaştırma yöntemi olarak kullanılan POS [@wang], zamansal ortalamasına bölünmüş renk kanallarını (Rₙ, Gₙ, Bₙ) cilt " +
    "tonuna dik bir düzleme izdüşürür ve iki izdüşümü standart sapmalarının oranıyla birleştirir:"),
  eq([sub("S", "1"), mr("="), sub("G", "n"), mr("−"), sub("B", "n"), mr(",   "), sub("S", "2"), mr("=−2"), sub("R", "n"), mr("+"),
    sub("G", "n"), mr("+"), sub("B", "n"), mr(",   h="), sub("S", "1"), mr("+"),
    frac([mr("σ("), sub("S", "1"), mr(")")], [mr("σ("), sub("S", "2"), mr(")")]), sub("S", "2")], 2),
  P("Derin öğrenme yöntemi ise bu ayrımı sabit bir izdüşümle değil, veriden öğrenilen doğrusal olmayan bir fonksiyonla yapar."),

  H2("2.2. Veri Setleri ve Veri Ayrımı"),
  P("Eğitimde üç açık veri seti kullanılmıştır. **MCD-rPPG** [@egorov] 600 kişiyi önden web kamerası, telefon kamerası (Iriun) ve yan " +
    "USB kamerasıyla, dinlenme durumunda ve egzersizden sonra kaydeder; referans parmak PPG'sidir. **UBFC-rPPG** [@bobbia] 42 kişinin " +
    "önden web kamerası kayıtlarını ve oksimetre dalgasını içerir. **PURE** [@stricker], 10 kişinin altı baş hareketi senaryosundaki " +
    "kayıtlarından oluşur. Yüzün karelerin yarısından azında bulunduğu videolar çıkarıldıktan sonra eğitim ve doğrulama havuzu 3.098 " +
    "video, 634 kişi ve 39,4 saattir (Şekil 2a): MCD'den 3.006 video (her videonun ilk 45 saniyesi), UBFC'den 34 kişi ve PURE'dan 58 oturum. " +
    "Kişilerin yaklaşık %10'u doğrulamaya ayrılmıştır."),
  P("Ayrım video değil kişi düzeyinde yapılmış, test kişileri eğitimde ve doğrulamada hiç kullanılmamıştır. Üç test kümesi Tablo 1'de " +
    "ve Şekil 2b'de verilmiştir. Telefon/yan USB testi ve uygulama testi, ana testteki 10 MCD kişisinin kayıtlarını kullandığından üç küme " +
    "birbirinden bağımsız değildir. MCD test kayıtları eğitimdekilerle aynı kamera türlerinden ve aynı kayıt ortamından geldiği için bu " +
    "testler yeni kişilere genellemeyi ölçer, yeni bir ortama ya da cihaza genellemeyi ölçmez."),
  ...figure(FIG("veri"), TAM, "Şekil 2. (a) Eğitim ve doğrulama havuzu; her simge bir kişidir. (b) Test kayıtları; din.: dinlenme, egz.: egzersiz sonrası. MCD kişilerinin 60 kaydının tümü uygulama testinde kullanılmıştır."),
  table(["Test kümesi", "İçerik", "Video", "Kişi"], [
    ["Ana test", "8 UBFC kişisi ve 10 MCD kişisinin önden web kamerası kayıtları (dinlenme ve egzersiz sonrası)", "28", "18"],
    ["Telefon / yan USB", "Aynı 10 MCD kişisinin telefon (19 video) ve yan USB kamera (9 video) kayıtları; yüzü yeterli karede bulunanlar", "28", "10"],
    ["Uygulama testi", "10 MCD kişisi × 3 kamera × 2 durum; her videonun 30–70. saniyeleri", "60 kesit", "10"],
  ], [1900, 5300, 1100, 900]),
  caption("Tablo 1. Test kümeleri. Test kişileri eğitim ve doğrulamada kullanılmamıştır."),

  H2("2.3. Ön İşleme ve Etiket Düzeltmeleri"),
  P("Yüz, Haar kaskadı [@viola] ile 30 karede bir bulunur; yüz kutusu 1,5 kat büyütülür ve kırpıntı 72 × 72 piksele küçültülür. Videolar, " +
    "kare zaman damgaları kullanılarak 30 Hz'e yeniden örneklenir ve referans dalga aynı zaman eksenine enterpole edilir. Zaman " +
    "damgalarının kullanılması gereklidir: MCD'deki bazı videolar 24 kare/saniyedir ve bunların 30 kare/saniye varsayılması nabzı 1,25 " +
    "kat yüksek gösterir."),
  P("Veri hazırlığında iki etiket sorunu belirlenmiştir. Birincisi, MCD'nin parmak PPG'si UBFC ve PURE'a göre ters işaretlidir: hazır " +
    "modelin çıktısıyla korelasyon MCD'de yaklaşık −0,75, UBFC'de +0,86'dır. Eğitimde MCD etiketinin işareti çevrilmiştir. İkincisi, yan " +
    "kameralarda etiket görüntüye göre kayıktır. Her kamera için 150 videonun ortalama çapraz korelasyon eğrisi, önden kameraya göre " +
    "telefonda 4 kare (yaklaşık 130 ms), yan USB kamerada 8 kare (yaklaşık 270 ms) kayma göstermiştir (Şekil 3). İkinci değer, nabız periyodunun " +
    "yarısına yakındır; düzeltilmediğinde etiket bu kamerada fiilen ters işaretli kalır. Etiketler bu sabit kaymalar kadar geciktirilmiştir."),
  ...figure(FIG("etiket"), TAM, "Şekil 3. Etiket kaymasının anlamı (şematik, 80 BPM). Etiket telefonda ve yan USB kamerada görüntüdeki nabızdan önce gelir; yan USB kamerada iki dalga neredeyse zıt fazdadır."),
  P("Her iki sorun da güç spektrumunu, dolayısıyla etiketten hesaplanan nabzı etkilemez. Bu nedenle yalnız nabız değerine bakan bir " +
    "kalite kontrolünde görünmezler; dalga biçimini hedefleyen bir kayıp fonksiyonunda ise çelişkili eğitim hedefi oluştururlar."),

  H2("2.4. Derin Model ve Eğitim"),
  P("Kullanılan model FactorizePhys'tir [@joshi24] (Şekil 4). Üç boyutlu evrişimli bir kodlayıcıdan ve dikkat haritasını negatif olmayan matris " +
    "ayrıştırmasıyla hesaplayan bir modülden oluşur; toplam 52.169 parametresi vardır. Ağ, 161 ardışık RGB karenin farklarından 160 " +
    "örneklik (yaklaşık 5,3 saniye) bir kan hacmi nabız (BVP) dalgası üretir. Eğitimde, kestirilen dalga x ile referans dalga y " +
    "arasındaki Pearson korelasyonuna dayanan kayıp en aza indirilmiştir (T = 160):"),
  eq([mr("L=1−"), frac([sumT([mr("("), sub("x", "t"), mr("−x̄)("), sub("y", "t"), mr("−ȳ)")])],
    [new MathRadical({ children: [sumT([mr("("), sub("x", "t"), mr("−x̄)²")]), sumT([mr("("), sub("y", "t"), mr("−ȳ)²")])] })])], 3),
  ...figure(FIG("ag"), TAM, "Şekil 4. FactorizePhys ağının yapısı. Gri değerler blok çıkışının boyutudur (kanal × zaman × yükseklik × genişlik)."),
  P("Bu kayıp genlikten bağımsızdır, ancak dalganın fazına ve işaretine duyarlıdır; Bölüm 2.3'teki etiket düzeltmeleri bu nedenle önem taşır."),
  P("Eğitim, rPPG-Toolbox'ın [@toolbox] PURE üzerinde eğitilmiş ağırlıklarından başlatılmış ve ardışık aşamalarla sürdürülmüştür: önce 160 " +
    "MCD kişisiyle kısa bir eğitim, ardından 590 MCD kişisine genişletilen eğitim (toplam 200 epoch) ve düzeltilmiş etiketlerle iki ek " +
    "ince ayar (100'er epoch). Uygulamada kullanılan model son aşamanın son epoch ağırlıklarıdır; bu aşamanın ayarları Tablo 2'dedir. " +
    "Doğrulama hatası 29 videoya dayandığından epoch'tan epoch'a oynamaktadır; bu nedenle en düşük doğrulama hatalı epoch yerine son " +
    "epoch kullanılmıştır."),
  P("**Sıfırdan eğitim.** Hazır ağırlığın gerekli olup olmadığını sınamak için aynı ağ, rastgele ağırlıklardan başlatılarak ayrıca " +
    "eğitilmiştir. Bu eğitimde MCD, UBFC ve PURE'a ek olarak VIPL-HR [@niu] verisi kullanılmış (4.152 video, 712 kişi), öğrenme oranı " +
    "10⁻³'e yükseltilmiş ve eğitim tek bir Kaggle oturumunda 143 epoch sürmüştür. Diğer ayarlar ve test kişileri ince ayarla aynıdır. " +
    "Uygulamada ince ayarlı model kullanılmaktadır; sıfırdan eğitilen model karşılaştırma için raporlanmıştır (Tablo 3)."),
  table(["Ayar", "Değer"], [
    ["Kayıp fonksiyonu", "1 − Pearson korelasyonu (Denklem 3)"],
    ["Optimizasyon", "AdamW [@adamw], ağırlık sönümü 10⁻⁴, gradyan normu sınırı 5"],
    ["Öğrenme oranı", "10⁻⁴, kosinüs azalma"],
    ["Eğitim süresi", "100 epoch × 500 adım × 8 parça (her parça 160 kare)"],
    ["Veri artırma", "Yatay çevirme, 0,8–1,25 kat hız değişimi, 0,8–1,2 kat parlaklık"],
    ["Donanım", "Kaggle, NVIDIA T4 GPU"],
  ], [2600, 6400]),
  caption("Tablo 2. Son ince ayar aşamasının hiperparametreleri."),

  H2("2.5. Dalgadan Nabız Kestirimi"),
  P("Dalganın yavaş eğilimi Tarvainen yöntemiyle [@tarvainen] giderilir, ardından 0,7–3,5 Hz (42–210 BPM) aralığında üçüncü dereceden " +
    "Butterworth bant geçiren süzgeç uygulanır. Güç spektrumu 10 saniyelik pencerelerde, 1 saniyelik adımlarla ve 0,5 BPM aralıklı bir " +
    "ızgarada hesaplanır. Pencereler tek tek ele alındığında gürültü tepeleri yanlış seçilebildiğinden, çevrimdışı değerlendirmede nabız " +
    "dizisi Viterbi algoritmasıyla [@forney] bütün kayıt üzerinden seçilir:"),
  eq([new MathSuperScript({ children: [mr("f")], superScript: [mr("*")] }), mr(" = arg "), new MathSubScript({ children: [mr("max")], subScript: [mr("f")] }), mr(" [ "),
    sumT([mr("log("), sub("P", "t"), mr("("), sub("f", "t"), mr(")+ε)")]), mr(" − "),
    sumT([frac([mr("("), sub("f", "t"), mr("−"), sub("f", "t−1"), mr(")²")], [mr("2σ²")])], "t=2"), mr(" ]")], 4),
  P("Burada Pₜ(f) t. pencerenin en büyük değerine bölünmüş güç spektrumu, T pencere sayısı, ε = 10⁻⁶ ve σ = 4 BPM'dir. İkinci terim, " +
    "ardışık pencereler arasındaki ani nabız değişimlerini cezalandırır. Viterbi bütün kaydı gerektirdiğinden canlı uygulamada " +
    "kullanılamaz; uygulama aynı gözlem ve geçiş modelini yalnız geçmiş veriyle güncelleyen ileri yönlü bir Bayes süzgeci kullanır. " +
    "Referans nabız, parmak PPG'sinden aynı pencerelerde spektrum tepesiyle hesaplanır."),

  H2("2.6. Tarayıcı Uygulaması"),
  P("Uygulama, telefonda kurulum gerektirmeyen bir web uygulamasıdır ve bütün görüntü işleme cihazda yapılır (Şekil 5). Yüz önce hızlı " +
    "pico dedektörüyle [@markus] aranır; bulunamazsa YuNet [@yunet] devreye girer. Model ONNX biçimine dönüştürülmüş (252 KB) ve " +
    "onnxruntime-web ile ayrı bir iş parçacığında, WebAssembly ya da WebGPU üzerinde çalıştırılmıştır. Model 161 karelik pencereyi " +
    "düzenli aralıklarla işler. Ardışık çıktılar, i. örnekte wᵢ = sin²(π(i + ½)/160) ağırlığıyla üst üste eklenir; böylece parça " +
    "ortaları öne çıkar ve bağlamı kısa olan kenarlar bastırılır. Nabız, bu birleşik dalganın son 10 saniyesinden hesaplanır. Uygulamanın " +
    "iki ölçüm kipi vardır (Şekil 6). Tek ölçüm kipinde model kayıt sürerken çalışır; en az 12 saniye geçtiğinde sinyal-gürültü oranı " +
    "3 dB'nin üzerindeyse ve art arda iki kestirim arasındaki fark 2 BPM'yi aşmıyorsa ölçüm erken biter, aksi halde 20 saniyede durur ve " +
    "tek bir değer verilir. Sonuçtan sonra kullanıcıya ölçüm sırasındaki durumu (dinlenme, hareket, spor) sorulur ve değerin bu duruma göre " +
    "genel bilgi niteliğinde bir yorumu gösterilir. Canlı izleme kipi nabzı her saniye günceller. Ekranda nabız dalgası kayan bir " +
    "çizgi olarak gösterilir; dalgada bulunan her atım noktayla işaretlenir ve çizginin ucundaki kalp simgesi bu atımlarda bir kez atar. " +
    "Atımlar arası süreler (IBI) tepe bulma ile çıkarılır, medyandan %20'den fazla sapanlar atılır ve kalp hızı değişkenliği RMSSD olarak " +
    "hesaplanır. RMSSD'den üç düzeyli kaba bir stres tahmini (40 ms ve üstü düşük, 20–40 ms orta, altı yüksek) ve sinyal-gürültü oranından " +
    "dört kademeli bir sinyal kalitesi göstergesi türetilir. HRV ve stres deneysel olarak işaretlenmiştir: tamamen düzenli 84 BPM'lik " +
    "sentetik videoda (gerçek RMSSD ≈ 0) uygulama 21–37 ms ölçmüş, yani yaklaşık 20 ms'lik bir gürültü tabanı görülmüş ve değerler " +
    "referans PPG'ye karşı sınanmamıştır. Bu makaledeki uçtan uca test canlı kipte " +
    "yapılmıştır; tek ölçüm kipinin süresi Bölüm 3.4'te kayıtlı videolarla incelenmiştir."),
  ...figure(FIG("mimari"), 580, "Şekil 5. Tarayıcı uygulamasının mimarisi. Altta, örtüşen model pencerelerinin ağırlıkları gösterilmiştir."),
  ...figure(FIG("ekranlar"), TAM, "Şekil 6. Uygulamanın ekranları (sürüm 35): (a) başlangıç, (b) tek ölçüm sürerken ara değer, (c) sonuç ve durum sorusu, (d) canlı izleme. Testlerin yapıldığı sürüm 20'den sonra nabız kestirim yöntemi değişmemiştir; sürüm 23'te tek ölçüme erken bitirme, sürüm 24'te durum sorusu, sürüm 26–35'te kayan nabız çizgisi ile deneysel HRV, stres ve sinyal kartları eklenmiştir. Girdi gerçek bir kişi değildir: yapay zekâyla üretilmiş bir yüz fotoğrafının cildine 84 BPM'lik yapay nabız eklenerek elde edilen videodur. Ekrandaki değerler uygulamanın bu video üzerindeki gerçek çıktılarıdır."),

  H2("2.7. Değerlendirme Düzeni ve İstatistiksel Analiz"),
  P("Pencere başına kestirilen nabız ŷᵢ, referans nabız yᵢ ve pencere sayısı N olmak üzere ortalama mutlak hata (MAE), kök ortalama kare " +
    "hata (RMSE) ve Pearson korelasyonu (r) hesaplanmıştır:"),
  eq([mr("MAE="), frac([mr("1")], [mr("N")]), sumN([mr("|"), sub("ŷ", "i"), mr("−"), sub("y", "i"), mr("|")])], 5),
  eq([mr("RMSE="), new MathRadical({ children: [frac([mr("1")], [mr("N")]), sumN([mr("("), sub("ŷ", "i"), mr("−"), sub("y", "i"), mr(")²")])] })], 6),
  eq([mr("r="), frac([sumN([mr("("), sub("ŷ", "i"), mr("−ȳ̂)("), sub("y", "i"), mr("−ȳ)")])],
    [new MathRadical({ children: [sumN([mr("("), sub("ŷ", "i"), mr("−ȳ̂)²")]), sumN([mr("("), sub("y", "i"), mr("−ȳ)²")])] })])], 7),
  P("Aynı kişinin pencereleri ve videoları bağımsız gözlem değildir. Bu nedenle video başına MAE'lerin ortalamasının yanında kişi başına " +
    "MAE de verilmiş ve %95 güven aralığı (GA) kişiler üzerinden 10.000 tekrarlı bootstrap ile [@efron] hesaplanmıştır. Yöntemler, kişi " +
    "başına MAE üzerinde eşleştirilmiş Wilcoxon işaretli sıra testiyle [@wilcoxon] karşılaştırılmış; Tablo 3 ve Tablo 5'teki 13 " +
    "karşılaştırma tek bir aile sayılarak p değerleri Holm yöntemiyle [@holm] düzeltilmiştir. Anlamlılık sınırı 0,05'tir. Anlamlı fark " +
    "bulunmaması eşdeğerlik olarak yorumlanmamıştır."),
  P("Kestirim ile referansın uyumu Bland–Altman analiziyle [@ba86] incelenmiştir. Uyum sınırları, tekrarlı ölçümlere uygun biçimde, farkın " +
    "kişiler arası ve kişi içi varyans bileşenlerinin toplamından hesaplanmıştır [@ba07]. Alt ölçüt olarak, bütün pencerelere kümenin " +
    "referans medyanını yazan sabit bir kestirici de değerlendirilmiştir; hatası bu ölçütten yüksek olan bir yöntem, o koşulda " +
    "kullanılabilir nabız bilgisi sağlamıyor demektir."),
  P("**Uçtan uca test.** Uygulama testinin 60 kesiti, masaüstü bilgisayardaki Chrome tarayıcısına sahte kamera olarak gerçek zamanlı " +
    "verilmiştir. Aynı model, aynı saniyelerde ve uygulamanın yüz bulma yöntemiyle hazırlanmış kırpıntılarda çevrimdışı olarak da " +
    "çalıştırılmıştır. Böylece iki ölçüm arasındaki farkın büyük ölçüde canlı hattan (kare akışı, zamanlama ve çevrimiçi izleme) " +
    "kaynaklanması sağlanmıştır."),

  // ------------------------------------------------------------ 3
  H1("3. Deneysel Bulgular"),
  H2("3.1. Çevrimdışı Test Sonuçları"),
  P("Tablo 3 ve Şekil 7, bu çalışmada eğitilen iki modeli (ince ayarlı ve sıfırdan eğitilmiş) POS ve hazır FactorizePhys ağırlıklarıyla karşılaştırmaktadır. Telefon ve yan USB " +
    "kameralarında ince ayar belirleyicidir: hazır ağırlıkların 7,47 BPM olan hatası 1,64 BPM'ye inmiş, 28 videonun tümünde hata azalmış, " +
    "27'sinde azalma 0,5 BPM'yi aşmıştır (Şekil 8b). Bu testte POS'un hatası (15,63 BPM), sabit kestiricininkinden " +
    `(${f(SABIT[TEL].MAE)} BPM) de yüksektir; yani POS bu kamera açılarında kullanılabilir bir nabız bilgisi sağlamamıştır.`),
  P("Ana testte ince ayarlı model en düşük hatayı vermiştir, ancak hazır ağırlıklara üstünlüğü kişi düzeyinde anlamlı değildir (düzeltilmiş " +
    "p = 0,32). Alt gruplar bunun nedenini göstermektedir. MCD'nin önden kayıtlarında hata 3,03'ten 0,86 BPM'ye düşerken UBFC " +
    "kayıtlarında düşmemiş, 1,42 yerine 1,70 BPM olmuştur (Şekil 8a). Dolayısıyla kazanç, eğitim verisinin büyük bölümünü oluşturan MCD koşullarında " +
    "toplanmaktadır. UBFC grubunda iki videonun (subject3 ve subject4) referans sinyali düşük kalitelidir; sonuçlar bu videolar " +
    "çıkarılmadan verilmiştir."),
  table(["Yöntem", "MAE (video)", "MAE (kişi) [%95 GA]", "p", "p (Holm)"], [
    ["**Ana test (28 video, 18 kişi)**", "", "", "", ""],
    ["Sabit kestirici (referans medyanı)", f(SABIT[ANA].MAE), "–", "–", "–"],
    cmpRow("POS, yüz kırpıntısı", ANA, "POS (yüz kırpıntısı)"),
    cmpRow("POS, tüm yüz bölgesi", ANA, "POS (tüm yüz)"),
    cmpRow("FactorizePhys, hazır ağırlık", ANA, "FactorizePhys, PURE hazır ağırlık"),
    cmpRow("FactorizePhys, sıfırdan eğitilmiş (bu çalışma)", ANA, "FactorizePhys, sıfırdan"),
    ["FactorizePhys, ince ayarlı (bu çalışma)", `**${f(A.MAE_video)}**`, `**${ozGa(A)}**`, "–", "–"],
    ["**Telefon / yan USB (28 video, 10 kişi)**", "", "", "", ""],
    ["Sabit kestirici (referans medyanı)", f(SABIT[TEL].MAE), "–", "–", "–"],
    cmpRow("POS, yüz kırpıntısı", TEL, "POS (yüz kırpıntısı)"),
    cmpRow("FactorizePhys, hazır ağırlık", TEL, "FactorizePhys, PURE hazır ağırlık"),
    cmpRow("FactorizePhys, sıfırdan eğitilmiş (bu çalışma)", TEL, "FactorizePhys, sıfırdan"),
    ["FactorizePhys, ince ayarlı (bu çalışma)", `**${f(K.MAE_video)}**`, `**${ozGa(K)}**`, "–", "–"],
  ], [4000, 1250, 2350, 900, 1000]),
  caption("Tablo 3. Yöntemlerin MAE'si (BPM). Sabit kestirici dışındaki yöntemlerin tümünde Viterbi kullanılmıştır. p: ince ayarlı modelle kişi düzeyinde eşleştirilmiş Wilcoxon testi."),
  ...figure(FIG("yontemler"), TAM, "Şekil 7. Yöntemlerin kişi başına MAE'si ve %95 güven aralığı. POS, yüz kırpıntısı üzerinde hesaplanmıştır. Bu çalışmada eğitilen iki model (FactorizePhys, ince ayarlı ve sıfırdan) renkli ve kalın gösterilmiştir; FacePhys sonuçları Bölüm 3.3'te ele alınmıştır."),
  ...figure(FIG("eslesmis"), TAM, "Şekil 8. Hazır ağırlıklardan ince ayara geçişte her test videosunun hatası. İki koşulda da Viterbi kullanılmıştır."),
  P("Şekil 9, telefon ve yan USB testinden tipik bir kaydı göstermektedir. Kayıt, hatası 28 videonun medyanına (0,97 BPM) en yakın telefon " +
    "kaydı olarak seçilmiştir. Kestirilen dalganın biçimi parmak PPG'sinden yer yer ayrılsa da iki spektrumun tepesi birbirine yakındır ve " +
    "kestirilen nabız referansı izlemektedir."),
  ...figure(FIG("ornek_dalga"), TAM, "Şekil 9. Telefon kamerasıyla tipik bir kayıt (MAE 0,96 BPM): (a) nabız dalgası, (b) güç spektrumu, (c) nabzın zamanla değişimi. Turuncu: parmak PPG'si, yeşil: yüz videosu. (a)'da dalgalar görsel karşılaştırma için sabit bir kaymayla (333 ms) hizalanmıştır."),

  H2("3.2. Referansla Uyum"),
  P("Tablo 4 ve Şekil 10, kestirimlerin referansla uyumunu özetlemektedir. Referansa 5 BPM'den yakın pencerelerin oranı ana testte " +
    `%${f(A["≤5BPM%"], 1)}, telefon/yan USB testinde %${f(K["≤5BPM%"], 1)}'dir. Ana testte küçük bir pozitif sapma vardır: kişi ortalamasında ` +
    `${sg(LOA[ANA]["sapma_kişi_ort"])} BPM (%95 GA ${f(LOA[ANA].sapma_GA_alt)}–${f(LOA[ANA]["sapma_GA_üst"])}). Diğer iki kümede sapmanın ` +
    "güven aralığı sıfırı içermektedir. Uyum sınırlarının genişliği neredeyse tümüyle kişi içi değişkenlikten gelmektedir; hata, genel bir " +
    "kaymadan çok bazı pencerelerdeki büyük yanılmalardan oluşmaktadır. Korelasyon katsayısı bütün kişilerin pencereleri birleştirilerek " +
    "hesaplandığından kişiler arası nabız farkını da yansıtır ve tek başına doğruluk ölçütü sayılmamalıdır."),
  table(["Küme", "Kişi / pencere", "RMSE", "r", "≤5 BPM", "Sapma [%95 GA]", "Uyum sınırları"],
    [ANA, TEL, UYG].map((k) => {
      const s = ST[k], b = LOA[k];
      return [k === UYG ? "Uygulama (sürüm 20)" : k, `${s["kişi"]} / ${s.pencere}`, f(s.RMSE), f(s.r, 3), `%${f(s["≤5BPM%"], 1)}`,
        `${sg(b["sapma_kişi_ort"])} [${sg(b.sapma_GA_alt)}; ${sg(b["sapma_GA_üst"])}]`, `${sg(b.alt)}; ${sg(b["üst"])}`];
    }), [2100, 1300, 750, 750, 900, 2150, 1650]),
  caption("Tablo 4. İnce ayarlı modelin referansla uyumu (BPM). Sapma, kişi ortalamalarının ortalamasıdır. Uygulama satırı Bölüm 3.4'teki zaman eşleştirmesiyledir."),
  ...figure(FIG("uyum"), TAM, "Şekil 10. Kestirim ile referansın uyumu; her nokta 10 saniyelik bir penceredir. Üst: dağılım. Alt: Bland–Altman grafiği; düz çizgi bütün pencerelerin ortalama farkı, kesikli çizgiler tekrarlı ölçüme göre uyum sınırlarıdır. Yeşil bant ±5 BPM'yi, turuncu noktalar bu bandın dışını gösterir."),

  H2("3.3. Bileşenlerin Katkısı ve Alternatif Modeller"),
  P("Başarımın hangi bileşenden geldiğini incelemek için üç soru ele alınmıştır: zamansal izleme gerekli midir, hazır ağırlık gerekli " +
    "midir ve daha yeni bir mimari daha iyi sonuç verir mi? Sonuçlar Tablo 5'tedir."),
  table(["Model", "MAE (video)", "MAE (kişi) [%95 GA]", "p", "p (Holm)"], [
    ["**Ana test**", "", "", "", ""],
    ["Bu çalışma", `**${f(A.MAE_video)}**`, `**${ozGa(A)}**`, "–", "–"],
    cmpRow("Bu çalışma, Viterbi olmadan", ANA, "Bu çalışma, Viterbi'siz"),
    cmpRow("FacePhys, hazır ağırlık", ANA, "FacePhys, hazır ağırlık"),
    cmpRow("FacePhys, ince ayarlı", ANA, "FacePhys, ince ayarlı"),
    ["**Telefon / yan USB**", "", "", "", ""],
    ["Bu çalışma", `**${f(K.MAE_video)}**`, `**${ozGa(K)}**`, "–", "–"],
    cmpRow("Bu çalışma, Viterbi olmadan", TEL, "Bu çalışma, Viterbi'siz"),
    cmpRow("FacePhys, hazır ağırlık", TEL, "FacePhys, hazır ağırlık"),
    cmpRow("FacePhys, ince ayarlı", TEL, "FacePhys, ince ayarlı"),
  ], [4000, 1250, 2350, 900, 1000]),
  caption("Tablo 5. Bileşen ve mimari karşılaştırması (BPM). p değerleri, aynı testte \"bu çalışma\" satırıyla kişi düzeyinde karşılaştırmadır."),
  P("**Zamansal izleme.** Viterbi, telefon ve yan USB testinde hatayı 2,74'ten 1,64 BPM'ye düşürmüştür (düzeltilmiş p = 0,039). Ana testte " +
    "anlamlı bir etkisi yoktur; UBFC kayıtlarında ortalama hata artmıştır (1,09'dan 1,70 BPM'ye). İzleme, tek tek pencerelerin güvenilmez " +
    "olduğu kayıtlarda yarar sağlamakta, diğer kayıtlarda ise gereksiz bir kısıt oluşturabilmektedir."),
  P("**Başlangıç ağırlığı.** Bölüm 2.4'te anlatılan sıfırdan eğitilmiş model Tablo 3'te verilmiştir: ana testte " +
    "1,19, telefon/yan USB testinde 1,96 BPM. İki testte de ince ayarlı modelle arasında düzeltme sonrası anlamlı fark bulunmamıştır. Sıfırdan " +
    "eğitilen modelin telefon/yan USB hatası (1,96 BPM) hazır ağırlıklarınkinden (7,47 BPM) çok düşük olduğundan, kazancın büyük bölümü " +
    "başlangıç ağırlığından değil eğitim verisinden geliyor görünmektedir. Bununla birlikte iki eğitim; süre, öğrenme oranı ve VIPL-HR " +
    "verisi bakımından da farklıdır ve VIPL-HR etiketlerinin hizalanmasında ince ayarlı modelden yararlanılmıştır."),
  P("**Daha yeni bir mimari.** FacePhys [@tang], sıfırdan eğitimle aynı veri setleriyle ince ayarlanmıştır. Hatası hazır ağırlıklarına göre " +
    "telefon/yan USB testinde 5,93'ten 2,97 BPM'ye inmiş, ancak bu çalışmadaki modelden yüksek kalmıştır (düzeltilmiş p = 0,031). Ana " +
    "testte anlamlı fark yoktur. FacePhys tek bir öğrenme oranıyla ve daha az eğitim örneğiyle denendiğinden bu sonuç, mimarinin genel " +
    "olarak daha zayıf olduğunu göstermez."),
  ...figure(LOGO_FP, 150, "FacePhys logosu, modelin lisans koşulu gereği gösterilmiştir [@tang]."),
  P("**Etiket düzeltmesi.** Kayma düzeltmesinden önceki ve sonraki eğitim aşamaları arasında telefon/yan USB hatası 1,90'dan 1,71 BPM'ye " +
    "düşmüştür, ancak fark anlamlı değildir (kişi düzeyinde p = 0,49) ve iki aşamanın eğitim verisi tümüyle aynı değildir. Kaymanın " +
    "varlığı ölçümle ortaya konmuş olmakla birlikte, düzeltmenin doğruluğa katkısı bu çalışmada gösterilememiştir."),

  H2("3.4. Tarayıcı Uygulamasının Uçtan Uca Doğrulaması"),
  P("Uygulamanın ilk ölçümünde (sürüm 19) hata 4,28 BPM bulunmuştur; karşılaştırılabilen 59 kesitte çevrimdışı modelin hatası 1,74 BPM'dir. Saniyelik " +
    "kayıtlar bu farkın iki ayrı nedenine işaret etmiştir."),
  P("**İşlem yükü.** İlk ölçümün bir bölümünde bilgisayarda başka işler de çalışmaktaydı. Model süresinin 800 ms'ye ulaştığı ya da aştığı " +
    "9 kesitte ortalama hata 8,84 BPM, kalan 51 kesitte 3,57 BPM olmuştur. Ölçüm bilgisayar boştayken yinelendiğinde (sürüm 20; yavaş " +
    "kalan 5 kesit yeniden ölçülmüştür) aynı değerlendirme kuralıyla hata 2,89 BPM'ye inmiştir."),
  P("**Zaman eşleştirmesi.** Uygulama her sonucu son karenin zamanına yazmaktaydı. Oysa model 80 karede (2,7 saniye) bir çalıştığı ve " +
    "dalganın düşük ağırlıklı kenarı atıldığı için sonuç, son kareden daha önce biten bir dalga bölümüne aittir (Şekil 11a). Şekil 11b'de, sonucun ait " +
    "olduğu varsayılan zaman geriye kaydırıldıkça hatanın 2,89'dan 1,84 BPM'ye düştüğü görülmektedir. Sürüm 20, her sonucun ait olduğu " +
    "zamanı da kaydeder; kaydedilen gecikmenin medyanı 2,2 saniyedir."),
  ...figure(FIG("zaman"), TAM, "Şekil 11. (a) Ekrandaki değerin ait olduğu zaman aralığı. (b) Sonucun L saniye önce biten pencereye ait olduğu varsayıldığında ortalama MAE (60 kesit); kesikli çizgi, kaydedilen gecikmenin medyanıdır. (c) Eşleştirmeden sonra kesit başına hata (logaritmik eksen); çizgi eşit hatayı gösterir."),
  P(`Sonuçlar kaydedilen zamana göre eşleştirildiğinde uygulamanın hatası ${f(U.MAE_video)} BPM, çevrimdışı modelinki ` +
    `${f(APP.Hepsi.cevrimdisi)} BPM'dir (Tablo 6, Şekil 11c). Aradaki 0,07 BPM'lik fark kesit düzeyinde anlamlı (p = ${pv(APP.Hepsi.p_kesit)}), kişi ` +
    `düzeyinde anlamlı değildir (p = ${pv(APP.Hepsi["p_kişi"])}) ve uygulama açısından önemsiz büyüklüktedir. Fark önden web kamerasında ` +
    "belirginleşmekte, telefon ve yan USB kameralarında görülmemektedir."),
  table(["Kamera", "Kesit", "Uygulama", "Çevrimdışı model", "p (kesit)", "p (kişi)"],
    [["webcam (önden)", "Önden web kamerası"], ["telefon", "Telefon"], ["USB (yan)", "Yan USB"], ["Hepsi", "Hepsi"]].map(([k, ad]) => {
      const r = APP[k];
      return [ad, String(r.kesit), f(r.uygulama), f(r.cevrimdisi), pv(r.p_kesit), pv(r["p_kişi"])];
    }), [2600, 900, 1400, 2000, 1200, 1200], { boldRows: [3] }),
  caption("Tablo 6. Aynı 60 kesitte uygulama ile çevrimdışı modelin MAE'si (BPM) ve eşleştirilmiş Wilcoxon testi (çoklu karşılaştırma düzeltmesi yapılmamıştır)."),
  P("Zaman eşleştirmesi ölçümün doğru yapılmasını sağlar, ancak kullanıcının gördüğü gecikmeyi ortadan kaldırmaz. Modelin 80 yerine 40 " +
    "karede bir çalıştırılması gecikmeyi 2,20'den 1,83 saniyeye, ekranda o an görülen değerin hatasını da 2,89'dan 2,75 BPM'ye " +
    "düşürmüştür (kesit düzeyinde p < 0,001). Bu ayar, çıkarımın en fazla 600 ms sürdüğü cihazlarda kullanılmaktadır."),
  P("Tek ölçüm kipinin süresi, 56 test videosundan ardışık 20 saniyelik 404 klip üzerinde incelenmiştir. Erken bitirme kuralı sonuçlar " +
    "görülmeden sabitlenmiştir. Telefon ve yan USB kliplerinde (224 klip, 10 kişi) süre herkes için 12 saniyeye indirildiğinde 10 BPM'yi " +
    "aşan hata oranı %3,1'den %9,8'e çıkmıştır. Erken bitirmede ortalama süre 16,4 saniye, MAE 1,94 BPM (20 saniyede 2,03; kişi düzeyinde " +
    "p = 0,16) ve büyük hata oranı %3,1'dir. Ana testte ortalama süre 14,8 saniyedir. Anlamlı fark bulunmaması eşdeğerlik kanıtı " +
    "olmadığından bu sonuç, erken bitirmenin sınanan kayıtlarda hatayı belirgin biçimde artırmadığı şeklinde yorumlanmalıdır."),

  H2("3.5. Kalan Hatanın Kaynağı"),
  P("60 kesitin her 10 saniyelik penceresinde üç nabız karşılaştırılmıştır: referans, çevrimdışı model ve modelden bağımsız çalışan POS. " +
    "Çevrimdışı model 1.800 pencerenin 125'inde (%6,9) 5 BPM'den fazla yanılmıştır. Bunların 29'unda referans şüphelidir (sinyal-gürültü " +
    "oranı 0 dB'nin altındadır ya da model ile POS birbirine yakın, referanstan uzaktır). Kalan 96 pencerede referansla ilgili bir sorun " +
    "belirlenmemiş, hata modele atfedilmiştir. Modelin nabzın iki katına ya da yarısına kilitlendiği pencere görülmemiştir."),
  P("Hata kişiler arasında eşit dağılmamaktadır: bir kişi toplam hatanın %44'ünü, en yüksek hatalı üç kişi %72'sini oluşturmaktadır; canlı uygulamadaki dağılım da benzerdir (Şekil 12). " +
    "Hatası en yüksek kişide referans temizdir (sinyal-gürültü oranı medyanı yaklaşık 8 dB). Bu kişinin önden kamera kesitlerinde hata " +
    "0,71 ve 2,68 BPM iken telefon kesitlerinde 8,26 ve 20,88 BPM'ye çıkmaktadır. Telefon ve yan kamera kayıtlarında baş kameraya dönük " +
    "değildir, saç yanağı kısmen örtmektedir ve bir bölümde el yüze değmektedir. Bu gözlemler, hatanın yan açı ve kısmi örtülmeyle " +
    "ilişkili olabileceğini düşündürmektedir; tek bir kişiye dayandığı için nedensel bir sonuç olarak değerlendirilmemelidir. Parlaklık " +
    "ile doymuş ve karanlık piksel oranı hatayla ilişkili bulunmamıştır."),

  ...figure(FIG("kisi"), TAM, "Şekil 12. Uygulama testinde hatanın kişilere (a) ve kameralara (b) dağılımı (BPM). Her kişi için kamera başına iki kesit vardır."),

  H2("3.6. İyileşme Sağlamayan Diğer Deneyler"),
  bullet("**Telefon verisine ek ince ayar:** MCD'nin üç kamerasında 20 epoch ek eğitim, 48 videoluk ayrı bir karşılaştırmada mevcut modeli " +
    "geçmemiştir (1,27'ye karşı 1,33 BPM)."),
  bullet("**Yalnız PURE ile eğitilen MMRPhys** [@joshi25]**:** UBFC-rPPG'nin 42 kişisinde 0,74 BPM ile, yine PURE ile eğitilmiş hazır " +
    "FactorizePhys'e (0,68 BPM) yaklaşmış, ancak bu çalışmanın ana testinde 12,1 BPM hata vermiştir. Tek bir çapraz veri seti " +
    "karşılaştırmasındaki başarım, farklı koşullara genelleme için yeterli gösterge değildir."),
  bullet("**PhysDrive** [@physdrive]**:** Etiket ile görüntünün zaman eşleşmesi oturum bazında incelenmiş, 238 eğitim ve doğrulama " +
    "oturumunun yalnız 11'i ölçütleri karşılamıştır. Kullanılan kopyada güvenilir bir eğitim hedefi oluşturulamadığından veri eğitime " +
    "alınmamıştır."),
  bullet("**Ek eğitim teknikleri:** MMRPhys üzerinde spektral kayıp, ağırlıkların hareketli ortalaması, nabız dengeli örnekleme ve yüz kutusu " +
    "kaydırma birlikte denenmiş, hiçbir testte anlamlı kazanç görülmemiştir."),

  // ------------------------------------------------------------ 4
  H1("4. Tartışma"),
  H2("4.1. Bulguların Yorumu"),
  P("Birinci araştırma sorusunun yanıtı kayıt koşuluna bağlıdır. İnce ayar, hazır modelin yetersiz kaldığı telefon ve yan kameralarda " +
    "hatayı yaklaşık dörtte bire düşürmüştür. Önden kayıtlarda kazanç MCD kişileriyle sınırlıdır, UBFC'de görülmemiştir. Aynı ağın " +
    "sıfırdan eğitildiğinde de benzer sonuç vermesi, eğitim verisinde hedef kamera açılarının bulunmasının başlangıç ağırlığından daha " +
    "belirleyici olduğu yorumunu desteklemektedir. Bu sonuç, yeni bir kamera türünde ya da ortamda aynı başarımın elde edileceği anlamına " +
    "gelmez."),
  P("İkinci soruya ilişkin bulgu yöntemseldir. Uygulamanın hatası ilk ölçümde çevrimdışı modelin iki katından fazla görünmüştür; bu " +
    "sonuç kolaylıkla modelin canlı koşullarda yetersiz kaldığı biçiminde yorumlanabilirdi. İnceleme, farkın büyük bölümünün işlem " +
    "yüküyle ve kestirimin yanlış zaman aralığıyla karşılaştırılmasıyla açıklandığını göstermiştir. Nabız sabitken birkaç saniyelik " +
    "kayma fark edilmez; nabız değişirken ise hata olarak ortaya çıkar. Bu nedenle gerçek zamanlı rPPG çalışmalarında kestirimin ait " +
    "olduğu zaman aralığının ve kullanılan eşleştirme kuralının raporlanması önerilir. Ekranda görülen değer, 10 saniyelik pencerenin " +
    "ortası ve işleme gecikmesi birlikte düşünüldüğünde yaklaşık 7 saniye önceki nabzı temsil eder; oksimetreyle anlık karşılaştırmada " +
    "bu göz önünde bulundurulmalıdır."),
  P("Üçüncü soruda, kalan hatanın çoğunun referanstan değil modelden geldiği ve birkaç kişide toplandığı görülmüştür. Bu dağılım, yalnız " +
    "ortalama hata vermenin yanıltıcı olabileceğini göstermektedir: uygulama testindeki 10 kişinin 7'sinde hata 1,3 BPM'nin altındayken " +
    "bir kişide 7,8 BPM'dir. Sistem belirli kişilerde ve koşullarda güvenilir olmayabilir."),

  H2("4.2. Literatürle Karşılaştırma"),
  P("MCD-rPPG'nin yazarları, 10 saniyelik bölümlerde önden ve yan kameralar için sırasıyla POS'ta 3,80 ve 16,40 BPM, karşılaştırdıkları " +
    "modellerin en iyisinde 2,82 ve 7,33 BPM MAE bildirmiştir [@egorov]. Bu çalışmada aynı veri setinden seçilen 10 kişide, benzer biçimde " +
    "zamansal izleme kullanılmadan, önden kamerada 1,35, telefon ve yan USB kameralarında 2,74 BPM elde edilmiştir. Test kişileri, eğitim " +
    "verisi, kırpma ve referans hesabı farklı olduğundan bu değerler bir üstünlük kanıtı değildir. Bununla birlikte POS'un önden olmayan " +
    "kameralarda başarısız olduğu iki çalışmada da görülmektedir (16,40 ve 15,63 BPM)."),
  P("Yan kameralardaki eşzamanlama sorunu da iki çalışmada ortaktır. Veri setinin yazarları bu kameralardaki düşük uyumu en azından kısmen " +
    "POS'un sınırlılığına bağlamıştır [@egorov]. Burada çok sayıda videonun ortalama korelasyon eğrisinin kameraya özgü sabit bir gecikmede " +
    "tepe yapması, buna ek olarak sistematik bir kayma bulunduğuna işaret etmektedir. Bu bulgu, referans sinyalin fazının eğitim için " +
    "önemli olabileceğini bildiren Zhan ve ark. [@zhan] ile uyumludur; ancak düzeltmenin doğruluğa etkisi burada istatistiksel olarak " +
    "gösterilememiştir."),

  H2("4.3. Sınırlılıklar"),
  bullet("**Örneklem:** Testlerde toplam 18 farklı kişi vardır ve telefon/yan USB testi 10 kişiye dayanmaktadır. Güven aralıkları geniştir " +
    "ve küçük farkları saptama gücü düşüktür."),
  bullet("**Test kümesinin yeniden kullanılması:** Aynı test kümeleri geliştirme boyunca farklı eğitim aşamalarını karşılaştırmak ve " +
    "uygulama modelini seçmek için de kullanılmıştır. Bu nedenle raporlanan hatalar iyimser olabilir; kesin değerlendirme için daha " +
    "önce hiç kullanılmamış bir test kümesi gereklidir."),
  bullet("**Gerçek kullanım:** Uygulama masaüstü bilgisayarda, kayıtlı videolarla sınanmıştır. Gerçek telefonlarda yeni katılımcılarla ölçüm " +
    "yapılmamıştır. İşlem yükü altında hatanın arttığı görüldüğünden yavaş telefonlarda başarım daha düşük olabilir."),
  bullet("**Tekrar sayısı:** Her eğitim tek bir rastgele tohumla yapılmıştır; eğitimler arası değişkenlik bilinmemektedir."),
  bullet("**Kişi çeşitliliği:** Başarım cilt tonuna göre incelenmemiştir. Önceki bir üst analizde en koyu cilt tipinde başarımın anlamlı " +
    "biçimde düştüğü bildirilmiştir [@nowara]."),
  bullet("**Klinik kapsam:** Sistem bir araştırma prototipidir. Ritim bozukluğu olan kişilerde ayrıca sınanmamıştır ve tanı amacıyla " +
    "kullanılmamalıdır."),

  // ------------------------------------------------------------ 5
  H1("5. Sonuç"),
  P("Bu çalışmada açık veri setleriyle ince ayarlanan bir FactorizePhys modeli telefon tarayıcısında çalışan bir uygulamaya aktarılmış ve " +
    `çevrimdışı model ile uygulama aynı kayıtlarda karşılaştırılmıştır. Model, eğitimde bulunmayan kişilerde ana testte ${f(A.MAE_video)}, ` +
    `telefon ve yan USB kameralarında ${f(K.MAE_video)} BPM hata vermiştir. Kestirimler ait oldukları zamanla eşleştirildiğinde uygulamanın ` +
    `hatası (${f(U.MAE_video)} BPM) çevrimdışı modelinkine (${f(APP.Hepsi.cevrimdisi)} BPM) yakındır. Bu sonuç, modelin tarayıcıya ` +
    "aktarılmasının sınanan koşullarda belirgin bir doğruluk kaybına yol açmadığını, zaman eşleştirmesinin göz ardı edilmesinin ise hatayı " +
    "olduğundan büyük gösterebileceğini ortaya koymaktadır. Aynı ağın sıfırdan eğitilmiş hâli de benzer hata vermiştir (ana testte 1,19, " +
    "telefon ve yan USB kameralarında 1,96 BPM); bu da hedef kamera açılarını içeren eğitim verisinin, hazır ağırlıktan daha belirleyici " +
    "olduğunu düşündürmektedir."),
  P("Gelecek çalışmada öncelik, gerçek telefonlarla ve sürekli dalga kaydeden bir referans cihazla yeni katılımcılardan veri " +
    "toplanmasıdır. Bu veri hem bağımsız bir test kümesi oluşturacak hem de baş dönüklüğü, kısmi örtülme ve cilt tonunun etkisinin " +
    "sistematik olarak incelenmesini sağlayacaktır. Ana modelin birden çok tohumla eğitilmesi ve farklı telefonlarda çıkarım süresinin " +
    "ölçülmesi de önerilmektedir."),

  H3("Veri, Kod ve Etik Bilgisi"),
  P("Çalışmada yeni katılımcı verisi toplanmamış, araştırmacıların kullanımına sunulmuş mevcut veri setlerinden yararlanılmıştır. " +
    "Makalede veri setlerindeki kişilerin yüz görüntüsüne yer verilmemiştir. Kaynak kod, uygulama ve sonuç tabloları " +
    "https://github.com/Nisagwn/rppg adresindedir. FacePhys'ten türetilen ağırlıklar lisans koşulları nedeniyle paylaşılmamıştır."),
];

// Anahtar -> kaynak; numaralar metindeki ilk atıf sırasına göre verilir ([@anahtar])
const REFS = {
  allen: "J. Allen, \"Photoplethysmography and its application in clinical physiological measurement,\" Physiological Measurement, vol. 28, no. 3, pp. R1–R39, 2007.",
  verkruysse: "W. Verkruysse, L. O. Svaasand, and J. S. Nelson, \"Remote plethysmographic imaging using ambient light,\" Optics Express, vol. 16, no. 26, pp. 21434–21445, 2008.",
  poh: "M.-Z. Poh, D. J. McDuff, and R. W. Picard, \"Non-contact, automated cardiac pulse measurements using video imaging and blind source separation,\" Optics Express, vol. 18, no. 10, pp. 10762–10774, 2010.",
  mcduff: "D. McDuff, \"Camera measurement of physiological vital signs,\" ACM Computing Surveys, vol. 55, no. 9, pp. 1–40, 2023.",
  dehaan: "G. de Haan and V. Jeanne, \"Robust pulse rate from chrominance-based rPPG,\" IEEE Transactions on Biomedical Engineering, vol. 60, no. 10, pp. 2878–2886, 2013.",
  wang: "W. Wang, A. C. den Brinker, S. Stuijk, and G. de Haan, \"Algorithmic principles of remote PPG,\" IEEE Transactions on Biomedical Engineering, vol. 64, no. 7, pp. 1479–1491, 2017.",
  egorov: "K. Egorov, S. Botman, P. Blinov, G. Zubkova, A. Ivaschenko, A. Kolsanov, and A. Savchenko, \"Gaze into the heart: A multi-view video dataset for rPPG and health biomarkers estimation,\" in Proceedings of the 33rd ACM International Conference on Multimedia, pp. 13053–13059, 2025.",
  chen: "W. Chen and D. McDuff, \"DeepPhys: Video-based physiological measurement using convolutional attention networks,\" in European Conference on Computer Vision (ECCV), pp. 356–373, 2018.",
  yu19: "Z. Yu, X. Li, and G. Zhao, \"Remote photoplethysmograph signal measurement from facial videos using spatio-temporal networks,\" in British Machine Vision Conference (BMVC), 2019.",
  yu22: "Z. Yu, Y. Shen, J. Shi, H. Zhao, P. Torr, and G. Zhao, \"PhysFormer: Facial video-based physiological measurement with temporal difference transformer,\" in IEEE/CVF Conference on Computer Vision and Pattern Recognition (CVPR), pp. 4176–4186, 2022.",
  joshi24: "J. Joshi, S. S. Agaian, and Y. Cho, \"FactorizePhys: Matrix factorization for multidimensional attention in remote physiological sensing,\" in Advances in Neural Information Processing Systems 37, 2024.",
  joshi25: "J. Joshi and Y. Cho, \"Efficient and robust multidimensional attention in remote physiological sensing through target signal constrained factorization,\" arXiv preprint arXiv:2505.07013, 2025.",
  tang: "J. Tang, K. Wang, Y. Wang, X. Liu, Y. Fan, J. Ji, Y. Shi, and D. McDuff, \"FacePhys: State of the heart learning,\" in Advances in Neural Information Processing Systems (NeurIPS), 2026.",
  toolbox: "X. Liu et al., \"rPPG-Toolbox: Deep remote PPG toolbox,\" in Advances in Neural Information Processing Systems 36 (Datasets and Benchmarks Track), 2023.",
  liu20: "X. Liu, J. Fromm, S. Patel, and D. McDuff, \"Multi-task temporal shift attention networks for on-device contactless vitals measurement,\" in Advances in Neural Information Processing Systems 33, 2020.",
  liu23: "X. Liu, B. Hill, Z. Jiang, S. Patel, and D. McDuff, \"EfficientPhys: Enabling simple, fast and accurate camera-based cardiac measurement,\" in IEEE/CVF Winter Conference on Applications of Computer Vision (WACV), pp. 4997–5006, 2023.",
  zhan: "Q. Zhan, W. Wang, and G. de Haan, \"Analysis of CNN-based remote-PPG to understand limitations and sensitivities,\" Biomedical Optics Express, vol. 11, no. 3, pp. 1268–1283, 2020.",
  bobbia: "S. Bobbia, R. Macwan, Y. Benezeth, A. Mansouri, and J. Dubois, \"Unsupervised skin tissue segmentation for remote photoplethysmography,\" Pattern Recognition Letters, vol. 124, pp. 82–90, 2019.",
  stricker: "R. Stricker, S. Müller, and H.-M. Gross, \"Non-contact video-based pulse rate measurement on a mobile service robot,\" in Proceedings of the 23rd IEEE International Symposium on Robot and Human Interactive Communication (RO-MAN), pp. 1056–1062, 2014.",
  viola: "P. Viola and M. Jones, \"Rapid object detection using a boosted cascade of simple features,\" in Proceedings of the IEEE Computer Society Conference on Computer Vision and Pattern Recognition (CVPR), vol. 1, pp. I-511–I-518, 2001.",
  adamw: "I. Loshchilov and F. Hutter, \"Decoupled weight decay regularization,\" in International Conference on Learning Representations (ICLR), 2019.",
  tarvainen: "M. P. Tarvainen, P. O. Ranta-aho, and P. A. Karjalainen, \"An advanced detrending method with application to HRV analysis,\" IEEE Transactions on Biomedical Engineering, vol. 49, no. 2, pp. 172–175, 2002.",
  forney: "G. D. Forney, \"The Viterbi algorithm,\" Proceedings of the IEEE, vol. 61, no. 3, pp. 268–278, 1973.",
  markus: "N. Markuš, M. Frljak, I. S. Pandžić, J. Ahlberg, and R. Forchheimer, \"Object detection with pixel intensity comparisons organized in decision trees,\" arXiv preprint arXiv:1305.4537, 2013.",
  yunet: "W. Wu, H. Peng, and S. Yu, \"YuNet: A tiny millisecond-level face detector,\" Machine Intelligence Research, vol. 20, no. 5, pp. 656–665, 2023.",
  efron: "B. Efron and R. J. Tibshirani, An Introduction to the Bootstrap. New York: Chapman & Hall, 1993.",
  wilcoxon: "F. Wilcoxon, \"Individual comparisons by ranking methods,\" Biometrics Bulletin, vol. 1, no. 6, pp. 80–83, 1945.",
  holm: "S. Holm, \"A simple sequentially rejective multiple test procedure,\" Scandinavian Journal of Statistics, vol. 6, pp. 65–70, 1979.",
  ba86: "J. M. Bland and D. G. Altman, \"Statistical methods for assessing agreement between two methods of clinical measurement,\" The Lancet, vol. 327, no. 8476, pp. 307–310, 1986.",
  ba07: "J. M. Bland and D. G. Altman, \"Agreement between methods of measurement with multiple observations per individual,\" Journal of Biopharmaceutical Statistics, vol. 17, no. 4, pp. 571–582, 2007.",
  niu: "X. Niu, H. Han, S. Shan, and X. Chen, \"VIPL-HR: A multi-modal database for pulse estimation from less-constrained face video,\" in Asian Conference on Computer Vision (ACCV), pp. 562–576, 2018.",
  physdrive: "J. Wang, X. Yang, Q. Hu, J. Tang, C. Liu, D. He, Y. Wang, Y. Chen, and K. Wu, \"PhysDrive: A multimodal remote physiological measurement dataset for in-vehicle driver monitoring,\" arXiv preprint arXiv:2507.19172, 2025.",
  nowara: "E. M. Nowara, D. McDuff, and A. Veeraraghavan, \"A meta-analysis of the impact of skin type and gender on non-contact photoplethysmography measurements,\" in IEEE/CVF Conference on Computer Vision and Pattern Recognition Workshops (CVPRW), pp. 1148–1155, 2020.",
};
for (const k of Object.keys(REFS)) if (!CITED.includes(k)) throw new Error(`atıf yapılmayan kaynak: ${k}`);
body.push(new Paragraph({ keepNext: true, spacing: { before: 280, after: 120 }, children: [run("KAYNAKLAR", { bold: true })] }));
CITED.forEach((k, i) => {
  if (!REFS[k]) throw new Error(`kaynakçada yok: ${k}`);
  body.push(new Paragraph({ alignment: AlignmentType.JUSTIFIED, spacing: { after: 60 },
    indent: { left: 454, hanging: 454 }, children: [run(`[${i + 1}]\t${REFS[k]}`, { size: 20 })],
    tabStops: [{ type: "left", position: 454 }] }));
});

const doc = new Document({
  creator: "Hayrunnisa Güven", title: "Telefon Tarayıcısında Çalışan Derin Öğrenme Tabanlı Temassız Nabız Ölçümü", language: "tr-TR",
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
