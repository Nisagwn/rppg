# Kod çalışma rehberi (sunum soruları için)

Bir ölçümün telefonda baştan sona izlediği yol aşağıda adım adım anlatılıyor. Her adımın yanında kodun yeri var; dosyayı açıp o satırı okuyun. Sonda olası sorular ve kısa cevapları var.

## 1. Büyük resim

```
Kamera karesi ─► yüz bulma ─► 72×72 yüz kırpıntısı ─► 161 karelik pencere ─► FactorizePhys (ONNX)
     ─► 160 örneklik nabız dalgası ─► pencereleri birleştirme ─► filtre ─► spektrum ─► takip ─► BPM
```

- Her şey telefonun tarayıcısında çalışır; video hiçbir sunucuya gitmez. Uygulama bir PWA: [mobile/sw.js](../mobile/sw.js) dosyaları önbelleğe alır, internet olmadan da açılır.
- Ağır işler ayrı iş parçacıklarında (Web Worker) yapılır, arayüz donmaz: model [mobile/dl_worker.js](../mobile/dl_worker.js), yüz bulucu [mobile/face_worker.js](../mobile/face_worker.js).
- Ana akış [mobile/app.js](../mobile/app.js) içinde. Sinyal işleme [mobile/dsp.js](../mobile/dsp.js) içinde; bu dosya Python paketi [rppg/](../rppg/) ile birebir aynı hesapları yapar ve testlerle karşılaştırılır.

## 2. Adım adım

**a) Yüz bulma** — [app.js:106-200](../mobile/app.js#L106)
- İki dedektör birlikte çalışır ("karma"): YuNet, ONNX biçiminde küçük bir CNN; pico ise hızlı bir kaskad sınıflandırıcı.
- Kutu titremesin diye yumuşatılır (`smoothBox`, üstel ortalama).
- Eğitim verisinin ön işlemesinde (rPPG-Toolbox) Haar kaskadı kullanıldı.

**b) Kırpma** — `dlCapture`, [app.js:633](../mobile/app.js#L633)
- Yüz kutusu **1,5 kat** büyütülür ve **72×72** boyuta küçültülür; eğitimdeki ön işlemeyle aynı.
- Kutu yaklaşık **1 saniye sabit** tutulur. Eğitimde de 30 karede bir yüz bulunuyordu; her karede kayan bir kutu, modelin hiç görmediği yapay bir hareket olurdu. Yüz %20'den fazla kayarsa kutu hemen güncellenir.

**c) 30 fps'e hizalama** — `planWindow`/`packWindow`, [dl_pack.js](../mobile/dl_pack.js)
- Telefon kareleri düzensiz aralıklarla verir. Kareler zaman damgalarına göre tam 30 fps'lik ızgaraya **doğrusal enterpolasyonla** yerleştirilir.
- İki kare arası 0,35 saniyeden uzunsa (yüz kayboldu, kare düştü) o pencere atlanır.
- Çıktı tensörü `[1, 3, 161, 72, 72]`: kanal, zaman, yükseklik, genişlik. Değerler ham 0–255 RGB.

**d) Model** — [dl_worker.js:30](../mobile/dl_worker.js#L30), mimari: [FactorizePhys.py](../external/rPPG-Toolbox/neural_methods/model/FactorizePhys/FactorizePhys.py)

| Aşama | Ne yapar | Boyut |
|---|---|---|
| `torch.diff` (satır 205) | Ardışık karelerin farkı: sabit ten rengi ve ışık düşer, değişim (nabız) kalır | 161 → 160 kare |
| `InstanceNorm3d` | Her videoyu kendi içinde normalleştirir (parlaklık farkı önemsizleşir) | |
| Özellik çıkarıcı (satır 62) | 6 adet 3B evrişim (3×3×3) + Tanh + InstanceNorm; uzay 72 → 13'e iner, **zaman 160'ta kalır** | [16, 160, 13, 13] |
| BVP başı (satır 92) | 3 evrişim daha | [16, 160, 7, 7] |
| **FSAM** (dikkat) | Özellikleri NMF ile rank-1 çarpanlarına ayırır; bütün deride ortak olan tek zamansal sinyali bulur (nabız) ve bunu maske olarak çarpar | aynı |
| Son katmanlar | Uzayı 1×1'e indirir | [1, 160, 1, 1] → **160 örnek** |

- Toplam yaklaşık **52 bin parametre**; ONNX dosyası 252 KB. 3B evrişimde zaman ekseninde dolgu var (padding 1), uzayda yok; bu yüzden zaman boyu korunur, görüntü küçülür.
- NMF negatif olmayan değer ister; bu yüzden girişten minimum çıkarılır (satır 124).

**e) Pencereleri birleştirme** — `dlAddBvp`, [app.js:690](../mobile/app.js#L690)
- Pencereler örtüşür: her 40 ya da 80 karede yeni bir pencere başlar, model yavaşsa 80 kullanılır.
- Her pencerenin dalgası standartlaştırılır ve **sin² ağırlıkla** üst üste toplanır (overlap-add); pencere kenarları az, ortası çok sayılır.

**f) Sinyal işleme** — [dsp.js](../mobile/dsp.js)
- `detrendTarvainen` (satır 40): yavaş kaymayı (eğilim) çıkarır, λ = 100.
- `bandpass` (satır 107): 3. derece Butterworth, **0,7–3,5 Hz = 42–210 BPM**. İleri-geri uygulanır (filtfilt); faz kayması olmaz.
- `spectrumBpm` (satır 135): Hann pencereli güç spektrumu, doğrudan 42–210 BPM ızgarasında, 0,5 BPM adımla.
- `windowSnr` (satır 168): nabız ±6 BPM ve ikinci harmonik ±12 BPM içindeki güç, geri kalan güce oranlanır (dB). Sinyal kalitesi göstergesi budur.
- `OnlineHRTracker` (satır 178): Viterbi'nin çevrimiçi hâli (Bayes takibi). Nabız saniyede en çok ~4 BPM değişebilir (Gauss geçiş). Böylece tek bir gürültülü pencere değeri sıçratamaz.

**g) Sonuç ve erken bitirme** — `quickEstimate`/`quickInterim`, [app.js:800-823](../mobile/app.js#L800)
- Birleşik dalga 10 saniyelik kayan pencerelere bölünür. Takipçinin verdiği değerlerin **medyanı** sonuçtur; ilk 3 saniye ısınma sayılıp atılır.
- **Erken bitirme:** en az 12 saniye geçmişse, SNR 3 dB'nin üstündeyse ve art arda iki tahmin arasındaki fark ≤ 2 BPM ise ölçüm durur. Bunlar sağlanmazsa en geç 20 saniyede durur.
- Ortalama süre 14,8–16,4 saniye; doğruluk sabit 20 saniyelik ölçümle aynı ([results/olcum_suresi/SONUCLAR.md](../results/olcum_suresi/SONUCLAR.md)).
- SNR kötüyse sayı gösterilmez ("Sinyal zayıf").

## 3. Eğitim (masaüstünde, Kaggle GPU'su)

- Başlangıç: PURE veri setinde ön-eğitilmiş FactorizePhys. Biz mimariyi değiştirmedik, **ince ayar** yaptık.
- Veri: MCD-rPPG + UBFC + PURE; 3098 video, 634 kişi, 39 saat. Test kişileri eğitimde hiç yok. Ayrıntı: [kaggle_tur5/SONUCLAR.md](../results/derin_ogrenme/kaggle_tur5/SONUCLAR.md).
- Kayıp: **negatif Pearson** korelasyonu, `neg_pearson` ([dl_train.py:350](../scripts/dl_train.py#L350)). Kayıp dalganın genliğini değil şeklini ve zamanlamasını öğretir.
- AdamW, kosinüs öğrenme oranı, 100 epoch. Artırma: yatay çevirme, hız 0,8–1,25 kat (nabız aralığını genişletir), parlaklık 0,8–1,2 kat.
- MCD'nin parmak sensörü sinyali ters işaretliydi; eğitimde çevrildi.
- ONNX'e çevirme: [dl_export_onnx.py](../scripts/dl_export_onnx.py). ONNX `torch.diff` işlemini desteklemediği için çevirme sırasında eşdeğer bir dilim farkı kullanıldı. PyTorch ile çıktı aynı (korelasyon ≈ 1).
- Sonuç: 28 test videosunda MAE **1,04 BPM** (Viterbi ile); hazır model 2,57 BPM veriyordu.

## 4. Klasik yöntemler (karşılaştırma için) — [rppg/methods.py](../rppg/methods.py)

- **GREEN:** yalnız yeşil kanalın ortalaması. Hemoglobin en çok yeşili soğurur.
- **POS** (satır 88): RGB, kanal ortalamasına bölünerek normalleştirilir ve ten rengine dik bir düzleme izdüşürülür (`P = [[0,1,-1],[-2,1,1]]`). İki izdüşüm standart sapmalarıyla dengelenip toplanır. 1,6 saniyelik pencereler üst üste eklenir.
- **CHROM, ICA, LGI:** benzer renk temelli yöntemler. Derin model hepsinden belirgin şekilde daha iyi.

## 5. Olası sorular — kısa cevaplar

- **Model sizin mi?** Mimari değil: FactorizePhys (Joshi ve ark., NeurIPS 2024, rPPG-Toolbox). Bizim işimiz ince ayar (veri, artırma, değerlendirme), telefon hattı (kırpma, hizalama, birleştirme, takip, erken bitirme) ve uygulama.
- **Neden kare farkı?** Ten rengi ve ortam ışığı sabit kısımdır; nabız küçük değişimdir (~%0,5). Fark almak sabiti atar.
- **Neden 72×72?** Model öyle eğitildi. Küçük girdi, telefonda hızlı çalışma demek. Nabız rengin ortalamasında olduğu için ince ayrıntıya gerek yok.
- **Neden 160 kare?** 30 fps'te 5,3 saniye; birkaç nabız atımı sığar. Model bu uzunlukla eğitildi.
- **Neden 3B evrişim?** Nabız zamanda değişen bir sinyal; çekirdek hem uzayda hem zamanda bakmalı.
- **FSAM ne işe yarar?** Bütün deri bölgeleri aynı nabzı taşır. Rank-1 çarpanlara ayırma bu ortak bileşeni bulur ve ağın dikkatini ona yöneltir; hareket ve gürültü bu ortak bileşene girmez.
- **0,7–3,5 Hz neden?** 42–210 BPM, insan nabzının makul aralığı.
- **SNR nedir?** Spektrumda nabız tepesinin (ve harmoniğinin) gücü / geri kalan güç. Düşükse sonuç gösterilmez.
- **Viterbi / takip neden?** Spektrumda bazen yanlış tepe kazanır. Nabız bir saniyede 30 BPM sıçramaz; takip bu bilgiyi kullanır.
- **Neden tarayıcıda, ONNX ile?** Kurulum yok, video telefondan çıkmaz (gizlilik), internetsiz çalışır. onnxruntime-web modeli WebAssembly ile işlemcide (varsa WebGPU ile ekran kartında) çalıştırır.
- **Kamera ayarları?** Otomatik pozlama ve beyaz dengesi rengi nabızdan çok daha fazla değiştirir. Uygulama bunları sabitlemeye çalışır ([app.js:911-960](../mobile/app.js#L911)).
- **Sınırlar?** Tıbbi cihaz değil. Kötü ışık, hareket, konuşma ve koyu ten tonlarında hata artabilir.
