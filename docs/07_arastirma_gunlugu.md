# Araştırma Günlüğü — Derin Öğrenme Aşaması

Bu belge, proje bittikten sonra yazılacak makalenin ham malzemesidir. Hangi deneyin neden yapıldığı, ne çıktığı,
hangi kararın alındığı ve neyin başarısız olduğu kronolojik olarak burada toplanır. Ayrıntılı tablolar ilgili
klasörlerdeki `SONUCLAR.md` dosyalarındadır; burada yalnızca özet ve kaynak gösterilir.

Son güncelleme 14 Aralık 2026.

---

## 1. Ortak deney düzeni

Bütün turlarda aynı kalanlar:

- **Ön işleme** (rPPG-Toolbox ile aynı): Haar yüz kutusu ×1.5, 30 karede bir yeniden tespit, 72×72 kırpıntı,
  ham RGB, 30 fps'e yeniden örnekleme. Model girdisi 160 kare (5.3 s).
- **Nabız çıkarımı:** model dalgası → detrend + bant geçiren → 10 s pencere / 1 s adım → argmax ya da
  **Viterbi takibi** (projenin klasik aşamadaki katkısı).
- **Referans:** parmak PPG'sinden pencere başına spektral tepe.
- **Test kişileri hiçbir eğitimde ve doğrulamada kullanılmaz.**

| Test kümesi | İçerik | Video | Kimler gördü |
|---|---|---:|---|
| Ana test | UBFC 8 denek + MCD önden webcam (10 kişi) | 28 | – |
| Telefon/USB | Aynı 10 MCD kişisinin telefon (Iriun) ve USB kamera videoları | 28 | – |
| VIPL | VIPL-HR source1 (webcam) + source3 (Huawei P9), kişi no %5 = 0 | 283 | 7. tur B, D, E |
| DLCN | Gece / değişen ışık (10–100 lux), dinlenme + egzersiz | 152 | 7. tur D, E |
| COHFACE | Yoğun sıkıştırılmış webcam | 32 | 7. tur D, E |
| MMPD | Samsung S22, 80×60 (mini sürüm) | 120 | hiçbiri |

**Metrik:** pencere MAE (BPM), ≤5 BPM yüzdesi, medyan. Anlamlılık: video başına eşleştirilmiş Wilcoxon
(`scripts/dl_compare.py`).

---

## 2. Kronoloji

Değerler Viterbi ile ortalama MAE (BPM). "Ana" = ana test, "Tel" = telefon/USB testi.

| Tur | Tarih | Model ve başlangıç | Eğitim verisi | Ne değişti | Ana | Tel | Kaynak |
|---|---|---|---|---|---:|---:|---|
| – | – | POS (klasik, tüm yüz) | – | taban çizgisi | 3.54 | 15.63* | `tum_sonuclar.csv` |
| – | – | FactorizePhys, PURE hazır ağırlık | – | taban çizgisi | 2.57 | 7.47 | |
| yerel | 28 Eyl | FactorizePhys ← PURE | MCD 160 kişi + UBFC 3 | ilk ince ayar (RTX 3050) | 1.19 | – | `egitim/` |
| 1 | 2 Eki | FactorizePhys ← yerel e73 | MCD 590 + PURE, 200 epoch | büyük veri (Kaggle T4) | 1.17 | 1.95 | `kaggle/` |
| 2 | 2 Eki | ← 1. tur | + UBFC-Phys | kayıp 100 epoch 0.41'de düz kaldı | 1.12 | 1.90 | `kaggle_tur2/` |
| 3 | 3 Eki | ← 1. tur | aynı, **temiz etiket** | MCD yan kamera kayması düzeltildi (bulgu 3.1) | 1.13 | 1.71 | `kaggle_tur3/` |
| 4 | 3 Eki | ← PURE (taze) | temiz + telefon benzeri bozulma | kamera bazında doğrulama | 1.10 | 2.27 | `kaggle_tur4/` |
| 5 | 6 Eki | ← 3. tur | aynı (yeni veri girmedi) | – | 1.10 | 1.64 | `kaggle_tur5/` |
| 6 | 11 Eki | ← 5. tur | + MMPD, VIPL, COHFACE, DLCN | 4.6 saatte durdu; kayıp 0.36 → 0.52 yükseldi | – | – | (bulgu 3.3) |
| **7B** | 14 Eki | **MMRPhys, sıfırdan** | MCD 45 s, UBFC, PURE, VIPL (hizalı) | yeni mimari, hazır ağırlık yok, 150 epoch | **1.13** | 1.96 | `kaggle_tur7_B/` |
| 7D | 16 Eki | MMRPhys ← 7B | + DLCN, COHFACE; MCD 30 s | ince ayar, lr 2e-4, 100 epoch | 1.29 | 2.36 | `kaggle_tur7_D/` |
| 7E | 17 Eki | MMRPhys ← 7B | D ile aynı | veri seti payları sabit (MCD %70), kamera başına doğrulama; son epoch | 1.13 | 2.04 | `kaggle_tur7_E/` |
| 8F | 19 Eki | MMRPhys ← 7E son epoch | E + UBFC-Phys (model tabanlı hizalı; s17-s56: 32 kişi eğitim, 8 kişi test_ubfcphys; part1-8 zip'leri okunamadı) | UBFC-Phys %4 pay; değerlendirme last.pth | 1.05 | 2.45 | `kaggle_tur8_F/` |

\* POS'un telefon/USB değeri yüz kırpıntısı üzerinde (`test_kamera/`).
Tüm klasörler `results/derin_ogrenme/` altında. 5. tur değerleri son epoch (`last.pth`); karşılaştırmalarda bu
model kullanıldı.

**Yeni test kümelerinde (7. tur):**

| Model | VIPL | DLCN | COHFACE | MMPD |
|---|---:|---:|---:|---:|
| POS (yüz kırpıntısı) | 4.81 | – | – | 18.75 |
| FactorizePhys PURE hazır | 4.53 | – | – | 13.71 |
| 5. tur | 5.23 | 2.83 | 1.37 | 12.65 |
| 7B (MMRPhys sıfırdan) | **3.49** | 1.69 | 1.53 | 13.24 |
| 7D (7B'den ince ayar) | 4.06 | **1.31** | 1.57 | 13.17 |
| 7E (D + sabit paylar, son epoch) | 3.57 | **1.31** | 1.50 | 13.84 |
| 8F (7E + UBFC-Phys, son epoch) | 3.64 | 1.60 | 1.39 | 13.53 |

### Kasım 2026 eğitim kayıtları

| Tarih | Deney | Durum ve sonuç |
|---|---|---|
| 11 Kasım | PURE → UBFC, MMRPhys S1, seed 42 | 30 epoch tamamlandı. PURE doğrulamasında seçilen epoch 2, UBFC'nin 42 kişisinde 0,69 BPM pencere MAE ve 0,89 BPM video MAE verdi. [PURE sonuçları](06_pure_sonraki_adimlar.md) |
| 12 Kasım | Telefon uyarlama B, seed 42 | 20 epoch tamamlandı. Aynı 48 MCD test kaydında tur5 ve doğrulamada seçilen başlangıç ağırlıkları 1,2704 BPM, son epoch 1,5030 BPM pencere MAE verdi. [B koşusunun raporu](../results/derin_ogrenme/telefon_uyarlama_B_seed42/SONUCLAR.md) |
| 26 Kasım | PhysDrive, PURE ağırlıklarından FactorizePhys ince ayarı | 3 epoch tamamlandı. Doğrulama MAE başlangıçta **18,84 BPM**, sonraki epoch'larda sırasıyla 26,26, 24,68 ve 22,45 BPM oldu. Doğrulamada başlangıç ağırlıkları seçildi. Bu ağırlıklarla 45 test kaydının değerlendirilebilen 38'inde oturum başına ortalama MAE **12,02 BPM** oldu. Kaynak, indirilen Kaggle çıktısındaki `physdrive_full/rapor.json`. [Eğitim defteri](../kaggle/rppg_physdrive_cpu_pilot.ipynb) |
| 30 Kasım | PhysDrive ve PhysDrive + EMPD karşılaştırması, Kaggle sürüm 1 | Girdi kontrolünde beklenen 283 PhysDrive oturumundan 0'ı bulundu. Koşu ilk eğitim adımından önce durdu. Bu sürüm için ağırlık veya test sonucu oluşmadı. [A/B deney defteri](../kaggle/rppg_empd_karsilastirma.ipynb) |

### 2 Aralık 2026 — EMPD veri hazırlığı

Kaggle çıktısı `results (20).zip` içinde 193 EMPD kaydından 133'ü için işlem kaydı var.
112 kaydın RGB ve nabız kesitleri hazır, 21 kayda dışlama nedeni yazılmış. Kalan 60 EMPD kaydı ve PhysDrive kesitleri sonraki koşuya kalmış.
Arşivde model ağırlığı veya `comparison.json` bulunmuyor. Sonraki koşu, bu sürümün **Notebook Output** girdisini kullanarak hazırlığı sürdürebilir. [Kaggle defteri](../kaggle/rppg_empd_karsilastirma.ipynb)

### 10–11 Aralık 2026 — PhysDrive + EMPD A/B koşusu

10 Aralık'taki koşuda A (yalnız PhysDrive) ve B (eğitim kesitlerinin %25'i EMPD) kolları aynı PURE başlangıç
ağırlıklarından ve aynı eğitim ayarlarından başlatıldı. Her ikisi de doğrulamada epoch 0 ağırlıklarını korudu;
test tahminleri bu nedenle birebir aynıydı. 11 Aralık'ta `LR=1e-5`, 5 epoch ve 160 adım/epoch ile yapılan tekrar da
başlangıç ağırlıklarını seçti. İnce ayar epoch'larında PhysDrive doğrulama MAE'si başlangıç değerinin üstüne çıktı.

Son raporda başlangıç modelinin PhysDrive test MAE'si 10,95 BPM (114 blok, 38 oturum), EMPD test MAE'si 4,19 BPM
(96 blok, 32 oturum). 26 Kasım'da raporlanan 12,02 BPM PhysDrive değeri oturum düzeyinde ortalamadır; blok ve
oturum düzeyindeki değerler doğrudan karşılaştırılamaz. Sıfır A/B farkı, EMPD eklemesinin yararını doğrulamaz; iki kol da aynı başlangıç modelini seçmiştir.
Bu ağırlıklar uygulamadaki tur5 modelinin yerine geçirilmedi. Ayrıntılar: [PhysDrive kalite denetimi](../docs/10_physdrive_veri_kalite_deneti.md)
ve [EMPD koşu notu](../docs/09_empd_kaggle_devam.md).

---

## 3. Bulgular (makale için katkı adayları)

### 3.1 MCD-rPPG yan kameralarında sabit etiket kayması
- Aynı oturumun üç kamerası aynı parmak sensörünü paylaşıyor; ama etiket–görüntü korelasyonunun tepesi
  önden webcam'e göre telefonda (Iriun, Wi-Fi) 4 kare, USB'de 8 kare (~270 ms, ~yarım nabız periyodu) kayık.
- USB videolarında etiket fiilen **ters işaretliydi**. 1–2. turlarda MCD verisinin ~%60'ı böyle eğitildi.
- Düzeltme sonrası telefon/USB testi 1.95 → 1.71 BPM (takipsiz argmax'ta %24). Ana testte fark yok: kayma yalnızca
  yan kameralardaydı.
- Kaynak: `results/derin_ogrenme/VERI_KALITESI.md`, `scripts/dl_common.py: CAMERA_SHIFT`.

### 3.2 MCD-rPPG parmak PPG'si UBFC/PURE'a göre ters işaretli
- Hazır modelin çıktısıyla korelasyon MCD'de ≈ −0.75, UBFC'de +0.86. Spektral nabız işarete duyarsız olduğu için
  klasik değerlendirmeler bunu göstermiyor; ama dalga düzeyinde kayıpla karışık eğitimde çelişkili hedef demek.

### 3.3 VIPL-HR'de videodan videoya değişen etiket kayması; model tabanlı hizalama
- 6. turda yeni veri geldikçe eğitim kaybı 0.36'dan 0.52'ye çıktı ve doğrulama iyileşmedi.
- POS ile ölçüm: VIPL source1/3'te kayma medyanı −12/−13 kare (referans −2), dağılım geniş. MMPD'de POS çözünürlük
  yüzünden güvenilmez.
- **Yöntem:** eğitilmiş model (5. tur) referans olarak kullanıldı. Model dalgası ile etiket ±45 kare kaydırılarak
  karşılaştırıldı (`scripts/dl_sync_check.py`). Senkronu bilinen ana test videolarında tepe tam 0 karede
  (r 0.82–0.84).
- VIPL source1/3: model–etiket nabız uyumu %81–83 (etiket doğru kişiye ait), ama kayma −27..+11 kare ve senaryoya
  bağlı (ör. source1 v1 −21, v2 −2). Bazı videolarda −34 kare.
- Etiket video başına kaydırıldıktan sonra tepe bütün videolarda 0 karede, r 0.65–0.96. Hizalı korelasyonu
  < 0.4 olan videolar çıkarıldı: source1 %80, source3 %78, DLCN %92, COHFACE %97 kaldı.
- **VIPL source2 (RealSense) kullanılamaz:** model–etiket uyumu %39, kaymalar rastgele.
- Bu, MCD bulgusunun (3.1) genelleşmiş hali: açık rPPG veri setlerinde etiket senkronu sessizce bozuk olabilir ve
  spektral değerlendirme bunu göstermez.

### 3.4 Sıfırdan eğitilen MMRPhys, ince ayarlı FactorizePhys ile ana testte eşit
- 7B: hiçbir hazır ağırlık yok; ana test 1.13 BPM, 5. tur 1.10 (**p = 0.074**, 28 videonun 24'ünde fark ≤ 0.5 BPM).
- Telefon/USB'de 7B geride: 1.96 / 1.64 (**p = 0.001**, 7 videoda daha kötü, hiçbirinde daha iyi değil).
  Olası sebep: 5. tur MCD yan kameralarını beş tur boyunca gördü; 7B'de MCD verisi eğitim sırasında geldi.
- **Eğitimde görmediği veri setlerinde genelleme:** DLCN'de 7B 1.69 / 5. tur 2.83 (**p < 0.001**, 46'ya 4 video).
  COHFACE'te 1.53 / 1.37 (p = 0.077, anlamlı değil). İki modelin de görmediği bir veri setinde MMRPhys anlamlı
  ölçüde daha iyi; ama 7B'nin VIPL'i görmüş olması da katkı yapmış olabilir (A/C deneyleri ayırırdı).

### 3.5 Veri dengesi: yeni veri eklemek eski koşulları bozabilir
- 7D: DLCN ve COHFACE eklenince DLCN testi 1.69 → 1.31 (**p < 0.001**, 16'ya 2 video).
- Telefon/USB 1.96 → 2.36 (p = 0.048, sınırda). Ana test (1.13 → 1.29, p = 0.70) ve VIPL (p = 0.61) farkları
  **anlamlı değil**.
- Sebep adayı: örnekleme kare sayısıyla orantılı; MCD 30 s'ye inip yeni veri gelince MCD'nin payı %78 → %62.
  Ayrıca doğrulamada MCD'nin 3 kamerası 6 videoyla temsil ediliyordu.
- **7E sonucu (hipotez doğrulandı):** paylar sabitlenince (gerçekleşen MCD %73) telefon/USB 2.36 → 2.04
  (D'ye göre **p = 0.013**), ana test B ile aynı (1.13; p = 0.19), DLCN kazancı korundu (B'ye göre 1.69 → 1.31,
  **p < 0.001**). Bedeli: VIPL B'ye göre 3.49 → 3.57 (**p = 0.026**). Telefon/USB'de 5. tur hâlâ en iyi (1.64,
  p = 0.001). E, tek bir modelin bütün testlerde en dengeli sonucu.

### 3.8 Küçük doğrulama kümesiyle en iyi epoch seçimi güvenilmez
- 7E'de en iyi epoch 7 seçildi (doğrulama 1.32), sonraki 93 epoch geçemedi. Ama son epoch **bütün test kümelerinde**
  daha iyi: ana test 1.27 → 1.13 (**p = 0.001**), telefon/USB 2.16 → 2.04, VIPL 3.76 → 3.57, DLCN 1.39 → 1.31.
- Sebep: grup başına 6 video; MCD önden webcam grubu epoch'tan epoch'a 2.0–4.7 BPM oynuyor ve ortalamayı belirliyor.
- Karar: E için son epoch kullanılıyor. Sonraki deneylerde son epoch ya da birkaç epoch ortalaması.

### 3.10 8F: UBFC-Phys eklemek ölçülebilir bir fark yaratmadı
- 7E son epoch'tan, UBFC-Phys (%4 pay, model tabanlı hizalı, 95 video) eklenerek 100 epoch.
- Ortalama MAE (son epoch): ana 1.05 (şimdiye kadarki en düşük), telefon/USB 2.45, VIPL 3.64, DLCN 1.60, COHFACE 1.39.
- **Hiçbir fark anlamlı değil:** F vs E ana p = 0.095, telefon/USB p = 0.61, VIPL p = 0.49, DLCN p = 0.98, COHFACE
  p = 0.08, MMPD p = 0.15. Ortalamadaki oynamalar birkaç videodan geliyor (ör. DLCN'de 5'e 1 video).
  F vs 5. tur ana p = 0.27; telefon/USB'de 5. tur hâlâ anlamlı ölçüde iyi (1.64, p < 0.001).
- **UBFC-Phys testi kullanılamaz:** bütün yöntemler ~20 BPM (POS dahil); konuşma ve aritmetik görevlerinde bilek
  sensörü referansı bozuk. Bu test kümesi sonuç tablolarına alınmamalı; yalnızca dinlenme görevi (~8 BPM) bakılabilir.
- En iyi epoch yine erken (6) ve son epoch'tan kötü (ana 1.19 / 1.05): 3.8'deki bulgu tekrarlandı.

### 3.9 Mobil uygulama gerçek veri doğrulaması (v12, 3. tur FactorizePhys)
- MCD test kişilerinin 60 kesiti (10 kişi × 3 kamera × 2 durum, 40 s) Chrome'a sahte kamera olarak verildi
  (`scripts/validate_mobile.py`, `results/mobil_dogrulama_v12/`).
- Sonuç verilen pencerelerde MAE: önden 3.24 (kapsama %81, sonuçsuz kesit 0/20), telefon 2.31 (%48, 7/20),
  USB yan 4.41 (%23, 13/20). Aynı kesitlerde Python POS hattı 6.39 / 10.34 / 17.53.
- Uygulama vs Python hattı (ikisinin de sonuç verdiği 40 kesit): 3.14 / 9.37, **p = 0.011**.
- Eski POS uygulaması vs yeni (iki doğrulamada da 30 fps olan 13 önden kesit): 8.99 → 2.45, **p = 0.013**; ama
  kapsama %97 → %81.
- Zayıf nokta: pico yüz bulucusu yan açıda ve telefon görüntüsünde yüzü kaçırıyor. Sonraki iş: yüz bulucu ve kalite
  eşiği; uygulamaya 5. tur ya da 7E modeli.

### 3.11 Mobil yüz dedektörü: pico → karma pico + YuNet (v13)
- Teşhis (saniyelik `window.__rppg.diag`): v12'de sonuçsuz 20 kesitte ölçümsüz saniyelerin %81'i yüz bulunamadığı
  için; SNR kapısı yok, kalan kayıp model penceresinin kare boşluğuyla bölünmesi (o da aralıklı yüz kaybından).
- pico parametreleri (eşik, ince tarama, döndürme, bellek) telefonu %57 → %99'a çıkarabiliyor ama USB yan açıda
  en iyi %61 (çevrimdışı, 29 kesit); yetmedi.
- YuNet (230 KB ONNX, MIT, wasm Worker) karelerin ≥ %99'unda yüz buluyor; kutusu önden karelerde öğrenilen eşlemeyle
  pico kutusuna çevriliyor. Karma: önce pico, bulamazsa YuNet (önden kamerada YuNet hiç çağrılmıyor).
- 60 kesit (`results/mobil_dogrulama_yuz/`): kapsama önden/telefon/USB 81/48/23 → 93/95/94 %, sonuçsuz kesit
  20 → 0; iki koşuda da ölçülen 40 kesitte MAE 3.14 → 2.85 (**p = 0.17**, fark yok); pencere sayısı telefon
  **p = 0.001**, USB **p = 0.0001**. Yeni kesitlerde MAE USB 3.28, telefon 6.64.

### 3.12 Uygulama içinde model karşılaştırması: 3. tur / 5. tur / 7E (v13)
- Aynı 60 kesit, her kesit üç modelle art arda (sıra döndürülerek) ölçüldü (`validate_mobile.py --models`,
  `results/mobil_dogrulama_modeller/KARSILASTIRMA.md`). Makine yüklüydü; ilk 14 kesit GPU açık, kalanı kapalı.
- MAE (kesit ortalaması) / kapsama: tur3 4.17 / %53, tur5 4.35 / %52, 7E 3.98 / %52; medyan 2.24 / 2.42 / 2.09.
  Üçünün de ölçtüğü 36 kesitte Friedman **p = 0.56**; ikili Wilcoxon'ların hiçbiri anlamlı değil (en küçük: önden
  webcam tur5 vs 7E, p = 0.081). Aynı 3. tur modelinin v12 koşusuyla farkı da anlamlı değil (p = 0.69).
- **Olumsuz sonuç:** gerçek zamanlı tarayıcı doğrulaması ±0.3 BPM'lik model farklarını ayıramıyor; tekrar gürültüsü
  (aynı kesit ve modelde 1.3 / 2.4 BPM, ara sıra takibin yanlış tepeye kilitlenmesi) model farkından büyük.
- Tarayıcıda çıkarım medyanı: 509 / 584 / 409 ms (tur3 ve tur5 aynı mimari: aradaki fark yük gürültüsü).
- Ajanın önerisi 7E idi (çevrimdışı DLCN/VIPL çok daha iyi, dosya 163 KB, çıkarım daha hızlı). **Karar (19 Eki):
  uygulamaya 5. tur FactorizePhys** (v14): uygulama içinde fark yok; çevrimdışı telefon/USB testinde 5. tur anlamlı
  ölçüde iyi (1.64 / 2.04, p = 0.001) ve telefon kamerası uygulamanın asıl kullanımı; MMRPhys lisansı yalnızca
  araştırma amaçlı kullanıma izin verdiği için herkese açık uygulamada FactorizePhys daha güvenli.
- Bu koşu pico'lu (v12/v13 öncesi) yüz dedektörüyle yapıldı; kapsama ~%52. Karma dedektörle (3.11) yeniden
  ölçülmedi.

### 3.6 Viterbi takibi derin öğrenme çıktısında da büyük kazanç sağlıyor
- Klasik aşamanın katkısı derin modellerde de çalışıyor: 7B telefon/USB'de argmax 3.80 → Viterbi 1.96 BPM
  (**p < 0.001**, 15'e 1 video). Bütün modellerde ve test kümelerinde benzer.

### 3.7 Veri setlerine özgü notlar
- **MMPD mini (80×60):** bütün modeller ~13 BPM. İşaret doğru, kayma ~−5 kare; sorun çözünürlük.
- **COHFACE:** POS uyumu düşük (%45), ama 5. tur modeli 1.0 BPM. Sıkıştırma klasik yöntemi bozuyor, derin modeli
  daha az.
- **DLCN:** etiket iyi (SNR 8.4 dB, POS uyumu %73), 780 videonun 752'sinde işaret +.

### 3.13 Test zamanı artırma ve model birleşimi yeniden eğitimsiz kazanç vermedi (uygulama için)
- `scripts/dl_ensemble.py`, CPU'da, ana test (28) ve telefon/USB (28); `results/derin_ogrenme/birlesim/`.
  TTA: %50 örtüşmeli parçalar + yatay çevirme ortalaması. Birleşim: modellerin standartlaştırılmış dalgalarının ortalaması.
- 5. tur TTA: ana test 1.10 → 1.03 (**p < 0.001**, ama yalnızca 2 videoda > 0.5 BPM fark); telefon/USB 1.64 → 1.67
  (p = 0.10). 7E'de TTA ana testi kötüleştirdi (1.13 → 1.20, p = 0.010). 8F'de telefon/USB 2.45 → 2.10.
- Birleşimler 5. turu hiçbir testte geçmedi; 5. tur + 7E telefon/USB'de kötü (1.82 / 1.64, **p = 0.003**).
- Karar: uygulamaya eklenmez (telefon/USB'de kazanç yok, çıkarım süresi ~2 kat). TTA ana testte "küçük ama tutarlı"
  bir kazanç olarak raporlanabilir.

### 3.14 Uygulamadaki hata takipçiden gelmiyor
- `scripts/dl_tracker_sim.py`: uygulamanın çevrimiçi takipçisi 5. tur dalgasında (ana test) 1.25 BPM, bütün videoda
  Viterbi 1.10. Takipçiye sıçrama payı (0.005–0.05) fark yaratmadı (1.23–1.27); varsayılan 0 kaldı.
- 20/30 s'lik "tek seferlik ölçüm" (klip başına Viterbi medyanı) ~1.3 BPM: algoritma kazancı yok.
- Uygulamadaki 3–4 BPM ile çevrimdışı 1.1–1.6 arasındaki fark model girdisinden (kırpma farkı, kare kaybı) gelmeli:
  9. tur G'deki yüz kutusu kayması artırması bunu hedefliyor.

### 3.15 Standart protokol (PURE → UBFC-rPPG): sıfırdan MMRPhys hazır FactorizePhys'e çok yakın
- 9. tur S1: MMRPhys **sıfırdan**, yalnızca PURE ile 30 epoch; UBFC-rPPG'nin **42 kişisinin hepsinde** test
  (`results/derin_ogrenme/kaggle_tur9_S1/`).
- 10 s pencere MAE: **0.74 BPM** (Viterbi 0.83), ≤5 BPM %98.5. rPPG-Toolbox'un PURE'da eğitilmiş resmî FactorizePhys
  ağırlıkları aynı ölçümde 0.68 (Viterbi 0.82). Fark küçük ama anlamlı (0.74 / 0.68, **p = 0.007**; 42 videonun
  3'ünde biri, 3'ünde öbürü > 0.5 BPM iyi). POS 1.86 (p < 0.001).
- Referansı temiz 40 videoda: MMRPhys 0.68, FactorizePhys hazır 0.62.
- Yorum: hiç hazır ağırlık kullanmadan, aynı protokolde yayımlanmış modelin resmî ağırlıklarına 0.06 BPM yaklaşıldı.
  Literatürdeki tablolar çoğunlukla video düzeyinde (bütün videonun spektrumu) MAE verir; bizim metrik 10 s pencere,
  daha zor. Doğrudan rakam karşılaştırması için aynı metrik gerekir (bkz. 5).
- Bu protokolde Viterbi kazanç vermedi (UBFC temiz, hareketsiz; takip ancak hatalı pencerelerde işe yarıyor).
- **Ama genelleme zayıf:** aynı S1 modeli ana testte (UBFC 8 + MCD önden 20) 12.1 BPM (Viterbi), hazır FactorizePhys
  2.57; MCD dinlenme 10.7, egzersiz 22.0. Yalnızca PURE'un ~1 saatlik verisiyle sıfırdan eğitilen MMRPhys UBFC'ye
  (PURE'a benzer, laboratuvar, sabit ışık) iyi aktarılıyor, MCD'ye aktarılamıyor; hazır FactorizePhys aynı veriyle
  eğitildiği hâlde daha sağlam. Bizim asıl modellerimizin (7B/7E) iyi sonucu büyük ölçüde çok kaynaklı veriden geliyor.
  Makalede iki tablo birlikte verilmeli: standart protokol (karşılaştırma) + çapraz veri seti (genelleme).
- Video düzeyi MAE artık `dl_evaluate.py`'de (`test_ozet_video.csv`); S1'in UBFC-42 için video düzeyi değeri bir
  sonraki değerlendirmede çıkacak.

### 3.16 9. tur G: yeni eğitim teknikleri birlikte kazanç vermedi (olumsuz sonuç)
- 7E son epoch'tan 100 epoch; spektral kayıp 0.2, EMA 0.999, nabız dengeli örnekleme 3×, hız 0.7–1.5×, yüz kutusu
  kayması ±%10 (`results/derin_ogrenme/kaggle_tur9_G/`).
- Pencere MAE (Viterbi), G / 7E: ana 1.29 / 1.13 (p = 0.074), telefon/USB 2.27 / 2.04 (p = 0.78), VIPL 3.84 / 3.57
  (p = 0.37), DLCN 1.45 / 1.31 (p = 0.82), COHFACE 1.54 / 1.50, MMPD 12.77 / 13.84 (p = 0.24). **Hiçbiri anlamlı değil**;
  telefon/USB'de 5. tur hâlâ anlamlı ölçüde iyi (1.64, p < 0.001).
- Video düzeyi MAE (yeni ölçüm), G / 7E / 5. tur: ana 0.50 / 0.67 / 0.62, telefon/USB 0.75 / 1.21 / 0.71, VIPL 3.47 / 3.00 /
  6.12 (G-7E p = 0.021, G kötü), DLCN 1.64 / 1.74 / 2.62. Ana ve telefon/USB farkları anlamlı değil (p > 0.4).
- Yorum: eğitim tarafındaki iyileştirmeler doygunlukta; mevcut veriyle pencere hatası ~1.1 (ana) ve ~1.6–2.0 BPM
  (telefon/USB) civarında kalıyor. Kutu kaymasının uygulama içi etkisi bu testlerde görülemez (çevrimdışı kırpıntılar
  Haar kutusundan); uygulama içi ölçüm ±0.3 BPM'yi ayıramıyordu (3.12). Kalan en büyük kaldıraç gerçek telefon verisi
  (`docs/08_veri_toplama_yol_haritasi.md`).
- **Video düzeyi rakamlar literatür tablolarıyla aynı tür:** ana test 0.50–0.67, telefon/USB 0.71–0.75, DLCN 1.64, VIPL
  3.0 BPM (bizim modeller); hazır FactorizePhys (PURE) aynı testlerde 1.39 / 7.34 / 4.69 / 4.12.

---

### 3.17 Solunum hızı model dalgasından tahmin edilemedi (olumsuz sonuç, uygulamaya eklenmedi)

`scripts/resp_experiment.py`, `results/solunum/`. MCD-rPPG'nin klinik solunum sayımı (`db.csv` "respiratory",
kayıt başına tek değer, 16–22 nefes/dk) 48 test videosunda (10 kişi × önden/telefon/USB × dinlenme/egzersiz) 5. tur
model dalgasından üç klasik modülasyonla (Karlen vd. 2013) ve kırpıntının yeşil kanalından tahmin edildi:

| Yöntem | MAE (nefes/dk) | ±3 içinde | r |
|---|---|---|---|
| RIIV (taban çizgisi) | 5.43 | %38 | 0.07 |
| RIAV (genlik) | 7.00 | %15 | −0.06 |
| RIFV (atım aralığı) | 8.04 | %17 | −0.10 |
| füzyon (medyan) | 6.56 | %19 | 0.04 |
| yeşil kanal (kırpıntı) | 9.13 | %6 | 0.13 |
| **herkese sabit 18** | **0.88** | **%96** | — |

Hiçbir yöntem sabit tahmini geçemedi, korelasyonlar sıfıra yakın. **Yorum:** (1) model nabız dalgasını üretmeye
eğitildiği için (Pearson kaybı, 0.7–3 Hz) solunum bileşenleri büyük ölçüde bastırılmış olabilir; (2) referans
kayıt sırasında senkron bir solunum sinyali değil, tek bir klinik sayım ve aralığı çok dar (sabit tahmin bu yüzden
güçlü). Doğrulanamayan bir sayı kullanıcıya gösterilmemeli: solunum uygulamaya eklenmedi. Kesin hüküm için senkron
solunum sinyali gerekir: COHFACE'in HDF5 dosyalarında göğüs kemeri solunum sinyali var (zaten eğitim verisinde
kullanılan veri seti); bir sonraki adım bu sinyalle hem bu yöntemleri hem MMRPhys'in solunum çıkışını denemek.

### 3.18 Uygulamanın yüz kutusu (YuNet/pico) modelin hatasını anlamlı artırmıyor

Soru: uygulamadaki hatanın (3.9, 3.12) kaynağı, modelin eğitimde gördüğü Haar kutusuyla telefonda gördüğü kutunun
farkı mı? `dl_prepare.py --detector app` (`AppCropper`: `mobile/app.js`'in birebir Python eşi; 480 px çalışma
karesi, 256 px YuNet, 4 karede bir tespit, YuNet→pico eşlemesi, 0.3 yumuşatma, x1.5 kare kutu, 1 s sabit tutma) ile
60 MCD test videosu (10 kişi × 3 kamera × 2 durum) uygulama kutusuyla yeniden hazırlandı (`data/dl/test_app`), aynı
videoların Haar kırpıntılarıyla karşılaştırıldı. `results/kirpma_farki/`.

**Geometri** (`scripts/crop_compare.py`, 60 karede bir, Haar kutusuna göre): önden webcam'de kutular neredeyse aynı
(merkez farkı %0/−%1, boyut 1.01, IoU medyan 0.89); telefonda yatay −%8 kayma, boyut 1.06, IoU 0.78; USB (yan) IoU
medyan 0.80 ama p10 0.21 (Haar yan yüzde yanlış/eksik buluyor).

**Model hatası** (pencere MAE, Viterbi; video başına eşleştirilmiş Wilcoxon, 48 eşleşen video):

| Yöntem | Haar | Uygulama kutusu | p |
|---|---|---|---|
| 5. tur (uygulamadaki model) | 1.32 | 1.47 | 0.67 |
| — önden / telefon / USB | 0.86 / 1.59 / 1.76 | 0.99 / 2.14 / 1.12 | 0.23 / 0.18 / 0.20 |
| FactorizePhys PURE (hazır) | 5.62 | **4.37** | **0.012** |
| POS (kırpıntı ortası) | 11.59 | **10.05** | **0.006** |

**Yorum:** (1) Kutu farkı 5. turun hatasını anlamlı artırmıyor (video düzeyinde de: 0.68 → 0.90, p=0.35); uygulama ile
çevrimdışı arasındaki fark başka yerden geliyor: canlı kameradaki kare düşmeleri ve zamanlama, yavaş telefonda
model pencerelerinin atlanması (3.14; v15–v17'de çok iş parçacığı ve hızlı ölçümle ele alındı). (2) Eğitimden bağımsız
yöntemler (hazır model, POS) uygulama kutusunda anlamlı daha iyi: YuNet kutusu daha iyi bir kırpıntı. 5. turun buna
rağmen kazanmaması, Haar kutusuna uyum sağladığını düşündürüyor. (3) Kapsam: Haar yan kamerada 20 videonun 11'inde
yüzü yarıdan az karede buldu (test dışı kaldı); uygulama kutusu 20'sinin hepsinde. Haar'la hazırlanan eğitim
verisi de aynı nedenle yan açılı videoları kaybediyor. **Sonuç:** uygulama kutusuyla yeniden eğitim olası ama küçük
bir kazanç (yan açı kapsamı, daha iyi kırpıntı) için uzun bir CPU hazırlığı + GPU turu ister; öncelik kendi telefon
verisinde (3.19).

### 3.19 Uygulama v18: veri kaydı, WebGPU seçimi, yönlendirme, geçmiş

- **Veri kaydı (60 s):** hızlı ölçümün 60 s'lik hâli; modelin gördüğü 72×72 kırpıntılar, kutular, zaman damgaları ve
  kullanıcının girdiği oksimetre değeri tek dosyada (`.rppgrec`, 60 s ≈ 25 MB). `scripts/import_own.py` 30 fps
  `dl_prepare` biçimine çevirir. Tek oksimetre değeriyle dalganın zamanlaması bilinmediğinden (Pearson kaybı fazı
  ister) bu kayıtlar **telefon test kümesi** olur (`label=sabit_nabiz`, `dl_train` atlar); oksimetre dalga kaydı
  (`--ppg`) ile eğitime girer. Uçtan uca denendi (sahte kamera, 61 s'de 1610 kare, 26 fps; içe aktarma, test:
  `tests/test_own_data.py`). Kendi verinin uygulamanın tam girdisiyle toplanması 3.18'deki kutu sorununu da kendiliğinden
  ortadan kaldırır.
- **WebGPU:** onnxruntime-web 1.30.0 WebGPU paketi; FactorizePhys'in bütün katmanları destekleniyor, çıktı wasm ile aynı
  (aynı gürültülü girdide korelasyon 0.99999999, en büyük fark 0.0006; `mobile/test/webgpu_check.mjs`). Hız cihaza göre
  değiştiğinden ilk açılışta iki arka uç aynı denemeyle ölçülür, WebGPU ≥1.5 kat hızlıysa seçilir ve hatırlanır;
  teşhis dosyasında `ep`, `ep_bench`. Ders: deneme girdisi sabit (her piksel 128) olunca kare farkları sıfır, model içinde
  denormal sayılar oluşuyor ve wasm 50 kat yavaşlıyordu (12.5 s); gürültülü girdiyle 149 ms.
- **int8 nicemleme yapılmadı:** model dosyası 0.25 MB (14 MB olan, ONNX Runtime'ın kendisi); süre ağırlıklarda değil
  160×72×72'lik etkinliklerde.
- **Yönlendirme:** yüz kutusu kısa kenarın %18'inden küçükse "yaklaştırın", %80'inden büyükse "uzaklaştırın", model
  kutusu kareden taşıyorsa "ortalayın", ışık yetersiz/çok parlak. Sinyal iyiyken gösterilmez.
- **Ölçüm geçmişi:** son 50 ölçüm, oksimetre değeri ve farkıyla, yalnızca tarayıcıda.
- Gerileme yok: aynı videoda canlı ölçüm v17 72.2 / v18 71.1 BPM, hızlı ölçüm 68.1 (videonun nabzı 66–72 arasında oynuyor).

## 4. Olumsuz sonuçlar ve mühendislik dersleri

- **2. tur (UBFC-Phys):** bilek sensörünün senkronu kişiden kişiye değişiyor; video başına hizalama gerekti. 8. turda POS
  yerine 5. tur modeliyle hizalanıyor (konuşma/aritmetikte POS |r| ~0.1, hizalamaya yetmiyordu). 18 Eki hazırlaması:
  konuşma/aritmetikte bilek sinyalinin kendisi bozuk (iyi pencere medyan %20-30, SNR < 0 dB; dinlenmede %100, 5.9 dB).
- **Yeni veri seti taraması (18 Eki):** açık ve eğitime hazır yeni gerçek veri bulunamadı. PhysDrive (HF WeiQian98,
  elle onay), RLAP ve iBVP (imzalı sözleşme) erişim bekliyor; SCAMPS açık ama sentetik (600 GB); 4TU açık ama ECG.
- **6. tur ve 7B'nin ilk iki oturumu Kaggle'da iz bırakmadan durdu** ("Read-only file system", başarısız sürüm
  çıktıyı saklamıyor). RAM sorunu değildi (izleme: 30/34 GB boş). Ortak nokta: 43 GB'lık DLCN Kaggle girdisinin
  okunması + oturumun ~90–100 GB veri yazması. DLCN'siz ~92 GB'lık oturum bitti. Çözüm: büyük girdiler GPU'suz
  hazırlama oturumunda işlenip Hugging Face'e konuyor; eğitim oturumu yalnızca hazır veriyi indiriyor.
- **Doğrulama kümesi her epoch değişince** aynı model 1.4–4.3 BPM arasında ölçüldü; en iyi epoch seçimi gürültülü.
  Çözüm: önceki seçim korunur.
- **Hugging Face anahtarı "Refresh" edilince** eski değer anında geçersiz oluyor; Kaggle'daki secret eski kaldığı için
  COHFACE "erişim yok" sanıldı. Ayrıca gated veri setlerinin dosya listesi anahtarsız istenince Kaggle'ın ortak
  IP'lerinden boş dönebiliyor.
- **Colab ücretsiz katmanı** uzun eğitimde sürekli koptu; eğitime hiç ulaşılamadı.
- **Mobil doğrulama betiği bütün videoları 30 fps sayıyordu.** MCD'nin telefon videolarının çoğu ve önden webcam
  videolarının bir kısmı 24 fps; zaman 1.25 kat hızlanınca HR şişti (telefonda MAE 17–26 BPM göründü). Kareler
  artık zaman damgalarıyla 30 fps'e taşınıyor. Eski POS dönemi doğrulamasındaki (`results/mobil_dogrulama/`) 24 fps
  MCD kesitleri de bu hatadan etkilenmişti; UBFC (30 fps) etkilenmedi. Eğitim verisi (`dl_prepare.py`) zaten zaman
  damgasıyla yeniden örnekliyordu.
- **Kaggle'da E'nin raporu yazılamadı:** başlangıç ağırlığı verilen MMRPhys için kayıp metni tanımsızdı
  (`UnboundLocalError`); test sonuçları tamamdı, rapor elle yazıldı, betik düzeltildi.
- **Hazır MMRPhys ağırlıkları** yayımlanan kodla birebir uyuşmuyor (eksik/fazla katman); zaten sıfırdan eğitildi.

---

## 5. Makaleden önce yapılması gerekenler

- [x] **7E sonucu** (3.5, 3.8). [x] Uygulamadaki model: 5. tur (3.12).
- [x] **Mobil kapsama:** yan açı ve telefon görüntüsünde yüz bulunamıyordu (3.9); karma pico + YuNet ile çözüldü (3.10).
- [~] **A/C kontrolleri:** MCD telefon artırması kapalı A koşusu 14 Aralık'ta başlatıldı; sonuç bekleniyor ([takip notu](11_kaggle_tur5_a_kosusu.md)). C, FactorizePhys'i sıfırdan eğitme kontrolü henüz yapılmadı. Ayrı PhysDrive/EMPD A/B koşusunda iki kol da epoch 0 başlangıç ağırlıklarını seçti; bu, yeni veride ince ayar kazanımı göstermedi ([koşu notu](09_empd_kaggle_devam.md)). Mimari ve veri katkısını ayıran sonuç hâlâ eksik.
- [~] **Tekrar (seed) sayısı:** `dl_train.py --seed` eklendi (0 = önceki turlar gibi); henüz koşulmadı. Her deney tek çalıştırma. En azından ana modeli 2–3 farklı tohumla eğitip ±
      aralık vermek.
- [~] **Literatürle karşılaştırılabilir protokol:** PURE → UBFC yapıldı (3.15); video düzeyi MAE ve UBFC → PURE (S2) kaldı. standart çapraz veri seti tabloları (ör. PURE → UBFC,
      UBFC → PURE) en azından ana model için. Şu anki test kümeleri bizim tanımımız.
- [ ] **Bland-Altman** ve Pearson r tabloları (ana model, her test kümesi).
- [~] **Telefonda hız ölçümü** (MMRPhys ONNX 163 KB; masaüstü işlemcide 160 kare 0.13 s). v18 teşhis dosyası arka uç ve süreyi (`ep_bench`, `model_ms`) kaydediyor; telefonlardan toplanacak.
- [ ] **Etiket senkronu bulgusu** (3.1 + 3.3) tek başına kısa bir makale/bildiri olabilir: açık veri setlerinde
      kayma ölçümü, model tabanlı hizalama yöntemi ve eğitime etkisi.

---

## 6. Dosya haritası

| Ne | Nerede |
|---|---|
| Tur sonuçları | `results/derin_ogrenme/<tur>/SONUCLAR.md`, `test_*/` alt klasörleri |
| Etiket kalitesi (MCD, UBFC-Phys) | `results/derin_ogrenme/VERI_KALITESI.md` |
| Model tabanlı senkron analizi | `results/derin_ogrenme/senkron_model.csv`, `scripts/dl_sync_check.py` |
| Hizalama kuralları ve kaymalar | `scripts/dl_common.py` (`CAMERA_SHIFT`, `MODEL_SYNC`, `DROP_*`) |
| Eğitim / değerlendirme | `scripts/dl_train.py`, `scripts/dl_evaluate.py`, `scripts/dl_compare.py` |
| Kırpma farkı (Haar / uygulama) | `results/kirpma_farki/`, `scripts/crop_compare.py`, `dl_prepare.py --detector app` |
| Solunum denemesi | `results/solunum/`, `scripts/resp_experiment.py` |
| Telefon veri kaydı | `scripts/import_own.py` (`.rppgrec`) |
| Kaggle defterleri | `kaggle/rppg_hazirla.ipynb` (veri), `kaggle/rppg_egitim_7.ipynb` (eğitim) |
| İş planı | `docs/04_is_plani.md` |
| Kronoloji (ayrıntı) | `git log` (her commit mesajı sonuçları içeriyor) |

### 3.20 Kaggle 5. tur A koşusunun yeniden başlatılması (14 Aralık 2026)

Kaggle `notebook2f710fe8cc` defterinde kuyrukta kalan Version #3 iptal edildi ve GPU T4 x2 seçili Version #4, `Save & Run All` ile yeniden gönderildi. Arayüz önce `Fetching worker time` gösterdi; kullanıcı daha sonra eğitimin başladığını bildirdi. Bu aşamada epoch çıktısı veya yeni sonuç arşivi henüz incelenmedi; dolayısıyla sonuç/başarı metriği kaydedilmedi. Deney ayarları, takip bağlantısı ve sonuçları doğrulama adımları [`docs/11_kaggle_tur5_a_kosusu.md`](11_kaggle_tur5_a_kosusu.md) dosyasında tutuluyor.

### 3.21 Kaggle 5. tur A kontrol koşusunun sonucu (14 Aralık 2026)

İndirilen `results (22).zip` tamamlanmış 20 epoch × 300 adımlık A/42 koşusunu içeriyor; eğitim CUDA'da yapılmış. En iyi doğrulama MAE'si epoch 5'te 1,7725 BPM, son epoch'ta 1,8756 BPM. Aynı 48 MCD test videosunda A `best` + Viterbi, hop=80 için 1,3295 BPM pencere MAE verdi; tur5 1,2704 BPM ile daha iyi kaldı. Hop=160'taki A lehine fark yalnızca 0,0114 BPM. Model uygulamanın varsayılanına alınmadı. Kişi bölmelerinin kesişmediği, checkpointlerin başlangıçtan farklı olduğu CPU'da doğrulandı. [A sonuçları, loglar ve checkpointler](../results/derin_ogrenme/telefon_uyarlama_A_seed42/SONUCLAR.md).


### 3.22 PhysDrive için model tabanlı hizalama ve kontrollü ince ayar planı (16 Aralık 2026)

Önceki üç PhysDrive ince ayarı (26 Kasım, 10–11 Aralık) etiket–görüntü hizası ölçülmeden yapılmıştı ve başlangıç
ağırlıklarını geçemedi. VIPL'de işe yarayan yöntem (3.3) PhysDrive'a uyarlandı: `scripts/physdrive_hizala.py`
her oturumda tur5 dalgasıyla etiket işaretini ve kaymasını ölçer, BVP nabzını `HR.mat` ile karşılaştırır ve yalnız
bütün ölçütleri geçen eğitim oturumlarını yazar; test etiketleri değiştirilmez. Ardından A/42 kontrolüyle aynı
kurulumda (tur5 başlangıcı, aynı MCD verisi, 20×300 adım, seed 42, model seçimi yalnız MCD doğrulamasıyla) %15
PhysDrive payıyla ince ayar yapılacak. `dl_train.py`'ye `--val-sources` eklendi. Karar kuralı koşudan önce
[`14_physdrive_hizalama_egitim.md`](14_physdrive_hizalama_egitim.md) dosyasına yazıldı. Koşular henüz yapılmadı.

### 3.23 PhysDrive hizalama sonucu: temiz veri çok az, 2. adım çalıştırılmadı (16 Aralık 2026)

283 oturumun hepsi işlendi. Eğitim/doğrulama kişilerinin 238 oturumundan yalnız 11'i (7 kişi, ~11 dakika) bütün
ölçütleri geçti; en büyük eleme nedeni model–etiket korelasyonunun düşüklüğü (153 oturum, medyan r 0,17; VIPL'de
hizalama sonrası 0,65–0,96). BVP ile `HR.mat` çoğu oturumda tutarlı (129/169, medyan uyum %71); yüz oranı 57
oturumu eledi. Kaymalar arama aralığının pozitif ucuna yığıldı (+30..+45 kare: 71/206 ölçüm). Önceden yazılan kurala
göre GPU ince ayarı çalıştırılmadı. Modelin mi yetersiz olduğu yoksa kaymanın mı ±1,5 s'den büyük olduğu, tur5 ve
POS ile ±5 s taramayla ayrılacak. [Sonuç](../results/derin_ogrenme/physdrive_hizalama/SONUCLAR.md) ·
[plan](14_physdrive_hizalama_egitim.md)

### 3.24 PhysDrive ±5 s kayma taraması: ortak kayma yok, eğitim kapatıldı (16 Aralık 2026)

169 eğitim/doğrulama oturumunda etiket, tur5 çıktısı ve modelden bağımsız POS ile ±150 karede tarandı. Ortalama
işaretli eğri iki referansta da düz (en büyük |r| 0,023/0,024); oturum tepeleri aralığa düzgün dağılıyor (tur5
10/50/90. yüzdelik −102/+36/+129 kare); medyan tepe |r| 0,23/0,25, daha geniş aramanın gürültü etkisi. Tek ortak
kaymayla eşiği geçen oturum 7 (tur5) ve 6 (POS). İki referansın uyuştuğu ve ikisinin de |r| ≥ 0,4 olduğu 10 oturum
var, ama kaymaları −10 ile +98 kare arasında dağınık. Okuma kuralına göre "ortak tepe yok, POS da düşük": PhysDrive
RGB kırpıntılarında etiketle zaman eşleşmesi kurulamıyor. PhysDrive eğitimde kullanılmayacak, yalnız zor koşul test
kümesi olarak kalacak. [Sonuç](../results/derin_ogrenme/physdrive_kayma_tarama/SONUCLAR.md)

### 3.25 Uygulama ile çevrimdışı arasındaki fark: sonuç ~2,2 s geriden geliyor (17 Aralık 2026)

Soru: uygulamadaki ~3–4 BPM ile çevrimdışı ~1,1–1,6 BPM arasındaki fark nereden geliyor (3.14, 3.18'de takipçi ve
yüz kutusu elenmişti)? v19 + tur5, 60 MCD kesiti (10 kişi × 3 kamera × 2 durum, 30–70 s), sahte kamera; aynı
saniyelerde aynı model, uygulama kutusuyla hazırlanmış kırpıntılarda çevrimdışı (`scripts/mobil_fark_analizi.py`).

- **İlk ölçüm:** uygulama 4,28, çevrimdışı 1,74 BPM (p = 3·10⁻⁹). Model pencerelerinin hiçbiri atlanmıyordu (yeni
  teşhis sayaçları). En kötü kesitler makine yüklüyken ölçülmüştü (17–23 kare/sn, model 2–3 s); makine boşken
  aynı 12 kesit 2,9–20,1 → 1,3–3,4 BPM. Yavaş cihazda hata patlıyor.
- **Asıl neden zamanlama:** saniyelik kayıtlarda 14/14 kesitte uygulamanın sonucu, yazıldığı andan 2–4 s önceki
  pencereye ait (ortalama 2,75 s; işaretli hata +0,2 BPM, sabit sapma yok). Model 80 karede bir çalışıyor ve dalganın
  kenarındaki düşük ağırlıklı yarım saniye atılıyor; sonuç ise en son karenin zamanına yazılıyordu.
- **Düzeltme (v20):** uygulama her sonucun ait olduğu zamanı (`t_dalga`, model dalgasının sonu) kaydediyor;
  `validate_mobile.py` referansı ona göre seçiyor. 60 kesitte (makine boş; model > 800 ms olan 5 kesit yeniden
  ölçüldü) uygulama **1,78**, çevrimdışı 1,72 BPM; telefon 2,49 / 2,49 (p = 0,47), USB 2,05 / 1,98 (p = 0,57),
  önden 0,82 / 0,68 (p = 0,015). Kalan büyük hatalar (1097 telefon/USB, 12–20 BPM) çevrimdışında da var.
- **hop 40 / 80:** doğru pencereyle fark yok (1,94 / 1,78, p = 0,79); gösterim anına göre hata 2,89 → 2,75
  (p < 0,001; üç kamerada da), gecikme 2,20 → 1,83 s. Gecikmenin ~1,2 s'si adımdan bağımsız. Uygulamada uyarlamalı:
  model ≤ 600 ms ise 40, değilse 80 (`?hop=` elle).
- **Yorum:** uygulamanın tahmini çevrimdışı modelle neredeyse aynı doğrulukta; önceki 3–4 BPM'nin çoğu
  değerlendirmedeki zaman eşleşmesinden ve yükten geliyordu. Gösterilen nabız doğası gereği ~7 s önceki anın
  (10 s pencere ortası + ~2 s) nabzı; oksimetreyle anlık karşılaştırmada bu hesaba katılmalı. Telefonlardan
  `model_ms` toplanması önemli: yavaş cihazda hata büyüyor.
- Ders: doğrulama betiği her kesitte ~90 MB'lık Chrome profilini silmiyordu; 159 koşuda 14 GB birikip diski
  doldurdu (`e2e.mjs` düzeltildi). Ölçüm sırasında makinede başka iş çalıştırılmamalı.

[İlk ölçüm ve fark](../results/mobil_dogrulama_v19/FARK.md) · [hop 80](../results/mobil_dogrulama_v20_hop80/SONUCLAR.md) ·
[hop 40](../results/mobil_dogrulama_v20_hop40/SONUCLAR.md)

### 3.26 Kalan hata nereden geliyor: etiket temiz, model belirli koşullarda zorlanıyor (17 Aralık 2026)

`scripts/zor_kesit_teshis.py`: 3.25'teki 60 MCD kesiti (30–70 s, uygulama kutusu), pencere başına etiket (parmak
PPG + SNR), tur5 + Viterbi ve modelden bağımsız POS. [Sonuç](../results/zor_kesitler/SONUCLAR.md)

- 1800 pencerenin 125'inde (%6,9) |model − etiket| > 5 BPM. Hatalı pencerelerin 96'sı **model**, 29'u etiket şüpheli
  (etiket SNR < 0 dB ya da model ve POS birbirine yakın ama etiketten uzak); **harmoniğe kilitlenme hiç yok**.
  Toplam mutlak hatanın %50'si model sınıfındaki, %13'ü etiket şüpheli pencerelerden.
- **Tek kişi (1097) toplam hatanın %44'ü**, ardından 1113 (%17) ve 1115 (%11). 1097'de etiket temiz (SNR medyanı
  ~8 dB) ama POS da tutarsız: görüntüdeki nabız sinyali zayıf. Önden webcam iyi (0,7 BPM); telefon/yan kamerada
  baş kameraya dönük, saç yanağı örtüyor, bir karede el çenede, belirgin makyaj (gözlem, ölçülmedi). Parlaklık,
  doyma, karanlık piksel oranı hatayla ilişkili değil (Spearman p > 0,1); kare farkı ters yönde zayıf ilişkili.
- Yorum: kalan hata etiketten değil, modelin dönük baş / kısmi örtülme koşullarındaki zayıflığından geliyor ve
  birkaç kişide toplanıyor. Test kümesi 10 kişi olduğundan ortalamalar kişi düzeyinde oynak; makalede kişi
  düzeyinde aralık verilmeli. Model tarafında hedef: yan açı ve kısmi örtülme içeren eğitim verisi (kendi kayıtlar,
  koşul 7 `bas_hareketi`).
- Telefon hızı için `scripts/telefon_teshis_ozet.py` eklendi: telefonlardan indirilen `rppg_teshis_*.json`
  dosyalarından cihaz başına model süresi, kare hızı, ölçüm kapısı ve oksimetre farkı. Gerçek telefon ölçümü henüz yok.

### 3.27 Makale istatistikleri: kişi düzeyinde GA ve Bland–Altman (17 Aralık 2026)

`scripts/makale_istatistik.py` (tur5 `last.pth` + Viterbi; uygulama v20 `t_dalga` eşleştirmesiyle). Video ortalaması
önceki raporları birebir yeniden üretti (ana 1,10, telefon/USB 1,64). Kişi başına MAE ve kişiler üzerinden küme
bootstrap %95 GA: ana test 1,23 [0,69–1,91] (18 kişi), telefon/USB 1,69 [1,06–2,46] (10 kişi), uygulama 1,78
[0,84–3,21] (10 kişi). Pearson r 0,984 / 0,955 / 0,947. Bland–Altman sapması +0,25 / −0,12 / −0,08 BPM (sistematik
sapma yok); uyum sınırları ±5,3 / ±7,5 / ±8,9 BPM (pencereler bağımsız sayıldığından iyimser). Ana testte UBFC 1,70,
MCD önden 0,86 BPM. Not: pencere ortalaması video ortalamasından farklıdır (ana test 0,93 / 1,10); karşılaştırmalarda
video ortalaması kullanılır. Makale: [`docs/makale.docx`](makale.docx) (üreteç `scripts/makale_docx.js`),
[istatistikler](../results/makale/SONUCLAR.md).

### 3.28 7. tur C: FactorizePhys sıfırdan; hazır ağırlık şart görünmüyor (18 Aralık 2026)

FactorizePhys rastgele başlatmayla (`--scratch --lr 1e-3`), 7B ile aynı tarifle eğitildi: MCD + UBFC + PURE + VIPL, 4152 video,
712 kişi. Tek Kaggle oturumu, 143/150 epoch (süre sınırı); veri hazırlama 98 GB'ta durdu (MCD 2956 video). Son epoch + Viterbi,
video ortalaması MAE; p: eşleştirilmiş Wilcoxon, video / kişi düzeyi, çoklu karşılaştırma düzeltmesi yok
(`scripts/tur7c_karsilastir.py`). [Sonuç](../results/derin_ogrenme/kaggle_tur7_C/SONUCLAR.md)

| Test (video / kişi) | C | tur5 | p | PURE hazır | 7B son epoch | p (C / 7B) |
|---|---:|---:|---:|---:|---:|---:|
| Ana (28 / 18) | 1,19 | 1,10 | 0,55 / 0,87 | 2,57 | 1,21 | 0,023 / 0,099 |
| Telefon/USB (28 / 10) | 1,96 | 1,64 | 0,001 / 0,064 | 7,58 | 2,27 | 0,081 / 0,23 |
| VIPL (282 / 21) | 3,57 | 5,23 | <0,001 / <0,001 | 4,53 | 3,59 | 0,92 / 1,0 |
| DLCN (152 / 19) | 2,90 | 2,83 | 0,26 / 0,98 | 4,58 | 1,63 | <0,001 / <0,001 |
| COHFACE (32 / 8) | 1,67 | 1,37 | 0,022 / 0,31 | 9,29 | 1,52 | 0,60 / 1,0 |
| MMPD (115 / 6) | 12,80 | 12,65 | 0,20 / 0,69 | 13,71 | 13,30 | 0,40 / 0,44 |

- **Hazır ağırlık şart görünmüyor:** ana testte C ile tur5 arasında fark saptanmadı (eşdeğerlik testi değildir). PURE'un hazır
  ağırlığı tek başına telefon/USB'de 7,58 BPM; aynı ağ bizim veriyle sıfırdan 1,96.
- **Telefon/USB'de tur5 önde** (7 videoda C > 0,5 BPM kötü, 1'inde iyi); kişi düzeyinde kanıt sınırda. Uygulama modeli değişmedi.
- **Tek değişken başlangıç değil:** tur5 art arda turlarla çok daha uzun eğitildi ve VIPL görmedi. VIPL'deki C üstünlüğü bu veriden
  gelebilir. Ayrıca VIPL etiketleri tur5 ile hizalandı, yani C'nin etiketlerinde hazır ağırlıktan dolaylı bir iz var.
- **Mimari (C / 7B):** ana, telefon/USB, VIPL'de kişi düzeyinde fark yok; gece ışığında (DLCN) MMRPhys belirgin iyi. Tek tohum.

### 3.29 Uygulama v21: POS yedeği kaldırıldı (18 Aralık 2026)

- **Neden:** model açılamadığında uygulama POS'a düşüyordu; POS'un telefon/USB hatası 15,63 BPM, aynı testte her videoya sabit
  81,6 (pencere medyanı) demek 10,04. Güvenilmez sayı göstermek yerine artık "Model açılamadı" deniyor; Durdur + Başlat yeniden dener.
- **Ölçüm hattı değişmedi**; v20 sonuçları (1,78 BPM) v21'de yeniden ölçülmedi. POS çevrimdışı karşılaştırma yöntemi olarak duruyor.
- **Sınama:** sabit 84 BPM sentetik yüzde canlı, hızlı ve `--model-hata` (model sunulmaz, sonra geri gelir) koşuları geçti.
  `data/ornek_ideal.avi` uçtan uca teste uygun değil: nabzı kayıt boyunca 63'ten 91'e çıkıyor, sabit beklenen değer yanıltır.

### 3.30 10. tur H: FacePhys ince ayarı tur5'i geçmedi (19 Aralık 2026)

2026 tarihli FacePhys, C ile aynı veri listesinde ince ayarlandı (80 epoch, 4202 video, 720 kişi). Karar kuralı koşudan önce
yazıldı. Son epoch + Viterbi, video ortalaması MAE; p: video / kişi (`scripts/tur10h_karsilastir.py`).
[Deney belgesi, lisans ve logo](16_facephys_deneyi.md) · [sonuç](../results/derin_ogrenme/kaggle_tur10_H/SONUCLAR.md)

| Test (video / kişi) | H | tur5 | p (H / tur5) | C | p (H / C) | FacePhys hazır | p (H / hazır) |
|---|---:|---:|---:|---:|---:|---:|---:|
| Ana (28 / 18) | 1,46 | 1,10 | 0,023 / 0,37 | 1,19 | 0,006 / 0,11 | 2,76 | <0,001 / <0,001 |
| Telefon/USB (28 / 10) | 2,97 | 1,64 | <0,001 / 0,004 | 1,96 | <0,001 / 0,002 | 5,93 | <0,001 / 0,002 |
| VIPL (282 / 21) | 3,37 | 5,23 | <0,001 / <0,001 | 3,57 | 0,26 / 0,47 | 4,10 | <0,001 / 0,14 |
| DLCN, gece (152 / 19) | 2,42 | 2,83 | <0,001 / 0,080 | 2,90 | <0,001 / 0,006 | 2,43 | 0,56 / 0,77 |
| COHFACE (32 / 8) | 1,44 | 1,37 | 0,18 / 0,64 | 1,67 | 0,60 / 0,31 | 5,77 | <0,001 / 0,008 |
| MMPD (115 / 6) | 11,46 | 12,65 | 0,013 / 0,22 | 12,80 | 0,003 / 0,063 | 11,65 | 0,15 / 0,69 |

- **Karar kuralı geçilmedi:** telefon/USB'de hata düşmedi, arttı. 28 videonun 17'sinde tur5'ten 0,5 BPM'den fazla kötü, hiçbirinde
  o kadar iyi değil. Uygulama modeli tur5 kalıyor. En iyi epoch (53) da sonucu değiştirmiyor (3,00).
- **İnce ayar işe yaradı:** hazır FacePhys'e göre telefon/USB 5,93 → 2,97, ana 2,76 → 1,46, COHFACE 5,77 → 1,44.
- **Adil karşılaştırma C ile** (aynı veri listesi): C telefon/USB'de iyi, H gece görüntüsünde (DLCN) iyi. DLCN'deki üstünlük ince
  ayardan gelmiyor; hazır FacePhys zaten 2,43. Aynı testte MMRPhys (7B son epoch) 1,63 ile daha iyi.
- **VIPL'de tur5'e üstünlük mimari kanıtı değil:** H ve C VIPL ile eğitildi, tur5 eğitilmedi; H ile C arasında fark saptanmadı.
- **Sınırlar:** tek tohum, tek öğrenme oranı. H'nin gördüğü kare sayısı C'nin yaklaşık üçte biri (96 bin × 320'ye karşı 572 bin × 160);
  doğrulama hatası son 25 epochta 1,64–1,74 arasında yatay. Sonuç "FacePhys kötü" değil, "bu tarifle tur5'i geçmedi" demektir.
  Girdinin 36×36'ya küçülmesi telefon/USB farkının nedeni olabilir, sınanmadı.

### 3.31 Makalenin yeniden yazımı: kişi düzeyinde, düzeltilmiş istatistikler (19 Aralık 2026)

`scripts/makale_karsilastirma.py` kayıtlı CSV'lerden kişi düzeyinde %95 GA, 13 karşılaştırmada Holm düzeltmeli Wilcoxon ve tekrarlı
ölçüme uygun Bland–Altman sınırları (Bland ve Altman 2007) üretir. Yeni model koşusu yok. [Tablo](../results/makale/tablo_karsilastirma.csv)

- **Telefon/USB kazancı sağlam:** tur5 / PURE hazır 1,64 / 7,47 (düzeltilmiş p = 0,023).
- **Ana test kazancı kişi düzeyinde anlamlı değil:** 1,10 / 2,57, p = 0,074 (düzeltilmiş 0,32). MCD önden 3,03 → 0,86; UBFC 1,42 → 1,70.
- **Viterbi yalnız telefon/USB'de yararlı:** 2,74 → 1,64 (düzeltilmiş p = 0,039); UBFC'de 1,09 → 1,70.
- **Etiket kayması düzeltmesinin katkısı gösterilemedi:** 2. → 3. tur telefon/USB 1,90 → 1,71, kişi düzeyinde p = 0,49.
- **Uygulama / çevrimdışı (v20):** 1,78 / 1,72; kesit p = 0,030, kişi p = 0,084.

Önceki anlatımdaki düzeltmeler: ana testte küçük bir pozitif sapma var (kişi ortalaması +0,48 BPM, GA 0,05–1,04), "sapma yok" denemez.
v19'da 9 model penceresi atlanmıştı, "hiç atlanmadı" yanlıştı. 4,28 → 1,78 düşüşünün tamamı zamanlamadan değil: yükün kalkmasıyla 2,89'a,
doğru zaman eşleştirmesiyle 1,78'e indi. Test kümeleri model seçiminde de kullanıldığı için hatalar iyimser olabilir; makaleye yazıldı.

### 3.32 Tek ölçümün süresi: sinyal iyiyse erken bitirme, v23 (21 Aralık 2026)

- **Neden:** kullanıcı 20 s kayıt ve ardından hesaplama ile ~26 s bekliyordu, bu sırada hiçbir değer görmüyordu.
- **Deney:** 56 test videosundan 404 adet 20 s'lik klip; sabit 12–20 s ve önceden sabitlenen erken bitirme kuralı (≥ 12 s, SNR > 3 dB,
  art arda iki tahmin ≤ 2 BPM). Telefon/USB'de 10 BPM'yi aşan hata sabit 12 s'de %9,8, 20 s'de %3,1; erken bitirmede %3,1 ve
  ortalama 16,4 s. MAE 1,94 / 2,03 (kişi p = 0,16). Ana testte 1,32 / 1,77, 14,8 s.
- **Karar:** sabit süre kısaltılmadı, erken bitirme uygulandı. Model kayıt sırasında çalışıyor, ilk (yaklaşık) değer ~12 s'de.
  Art arda iki pencere 1,2 s'yi aşarsa 4 s ara veriliyor; yetişmeyen pencereler kayıttan sonra hesaplanıyor.
- **Tarayıcı sınaması** (sentetik 84 BPM yüz, masaüstü): sonuç, sayfa açıldıktan 16–19 s sonra; v22'de 26,6 s. Yapay yavaşlatmada da
  84 BPM. Gerçek telefonda henüz ölçülmedi.

[Ayrıntı ve sınırlar](../results/olcum_suresi/SONUCLAR.md)

### 3.33 Arayüz: kayan nabız çizgisi, HRV ve stres kartları, gizli Gelişmiş, v26 (23 Aralık 2026)

- **Ne değişti:** "Gelişmiş" yalnızca `?gelistirici=1` ile görünür. Tek ölçüm ve canlı izleme yan yana iki eşit düğme. Model dalgası
  monitör gibi kayan bir çizgi olarak oynatılır; bulunan atımlar işaretlenir ve kalp simgesi bu atımlarla birlikte atar.
  Nabız eğilimi ana ekranda. Yeni `mobile/hrv.js`: tepe bulma (parabolik alt-örnek), IBI temizliği (medyandan %20), RMSSD,
  RMSSD'den kaba stres düzeyi (≥ 40 düşük, 20–40 orta, < 20 yüksek ms). Kanıtı yok, "deneysel" ve "tahmini" diye etiketli.
- **Tarayıcı sınaması** (sentetik 84 BPM yüz, nabız tamamen düzenli, yani gerçek RMSSD ≈ 0): uygulama canlıda 21 ms, tek ölçümde 23 ms
  gösterdi. **İdeal koşulda bile ~20 ms gürültü tabanı var.** Bu yüzden "yüksek stres" (< 20 ms) neredeyse hiç çıkmaz ve düşük HRV'li
  kişiler olduğundan iyi görünür. Gerçek yüzde taban daha yüksek olabilir.
- **Parmak modu** (yapay kırmızı video, 84 BPM, IBI'lerde %4 rastgele sapma, beklenen RMSSD ≈ 40 ms): 39 ms. Tepe bulma ve RMSSD
  hesabı doğru çalışıyor; yüzdeki gürültü tabanı model dalgasından/yüz hattından geliyor.
- **Açık iş:** HRV'nin geçerliliği sınanmadı. UBFC/PURE'un PPG etiketlerinden gerçek RMSSD'yi hesaplayıp model dalgasının RMSSD'siyle
  kişi düzeyinde karşılaştırmak gerekiyor (Bland–Altman, Wilcoxon). Sınanana kadar makalede HRV sonucu verilmez.

### 3.34 Arayüz akıcılığı: sürekli monitör, sabit düzen, oksimetre kutusu gizli, v28 (23 Aralık 2026)

- **Kullanıcı şikâyeti (v27):** çizgi akarken donuyordu; ölçüm başında "aranıyor" animasyonu ile gerçek dalga arasında kopma vardı;
  sonuç gelince kartlar sonradan açılıp sayfayı kaydırıyordu; her ölçümden sonra "Oksimetre / saat (BPM)" kutusu çıkıyordu.
- **Nedenler:** (1) çizginin başı en son model verisine yetişince duruyordu (`min(latest, …)`), model parçaları telefonda 1.3–3 s
  arayla geliyor. (2) Kamera kilidinden sonra (2. s) `resetMeasurement` dalgayı baştan başlatıyordu. (3) Her yeni parça bütün dalgayı
  yeniden süzüp z-puanladığı için ekrandaki geçmiş de değişiyordu. (4) Kartlar `hidden` idi; görüntü kutusunun en-boy oranı kamera
  açılınca videoya göre değişiyordu. (5) Kanvasta `shadowBlur` her karede telefonda pahalı.
- **Çözüm:** tek sürekli monitör: kalp çizginin ucunda, ölçüm başlar başlamaz düz çizgide yürür, veri gelince aynı çizgi dalgalanır.
  Baş gerçek zaman hızında ilerler (en çok ±%15 düzeltme), veri gecikirse durmaz, çizgi yumuşakça düzleşir ve gecikme payı büyür.
  Kalbin geçtiği örnekler sabitlenir (sonraki parça geçmişi değiştirmez). Kartlar ve dalga baştan görünür, görüntü kutusu sabit,
  durum sorusu düğmelerin altında. Parlama `shadowBlur` yerine geniş yarı saydam çizgi, tuval en çok 2x yoğunlukta.
  Oksimetre karşılaştırma kutusu ve yüz bölge kutuları yalnızca geliştirici modunda (`?gelistirici=1`); kullanıcı yüz köşelerini görür.
- **Tarayıcı sınaması** (sentetik 84 BPM yüz, 390x780 görünüm): akış sırasında çizginin en uzun duruşu 55 ms (v27'de veri
  aralarında saniyelerce duruyordu); kartların ve düğmenin dikey konumu ölçüm boyunca sabit, birikimli düzen kayması (CLS) 0.009;
  tek ölçüm 84 BPM, canlı izleme ve model-hata senaryosu BAŞARILI; "Tekrar ölç" aynı kamerayla 84 BPM.
- **Not:** 3x ekran yoğunluğu öykünmesinde bu dizüstü bilgisayarda kare aralıkları `DL_MAX_GAP`'i aşıp model pencereleri boş döndü
  (v27'de de aynı); zayıf telefonlarda kare atlaması ölçümü bozabilir, ayrıca izlenmeli.

### 3.35 Parmak modunda HRV şişiyordu: ham dalga ters yönlü, v36 (23 Aralık 2026)

- **Sorun:** Flaşla parmakta kan arttıkça geçen ışık azalır; kameranın ham dalgası ters yönlüdür. Parmak modu tepeleri bu ters
  dalgada arıyordu; tepe sanılan yer atımlar arasındaki düz bölgeydi, atım zamanları oynuyor ve RMSSD şişiyordu. Nabız (spektrum)
  işaretten etkilenmez. v26 sınaması (3.33) parlaklığı atımla artan yapay videoyla yapıldığı için bunu göstermemişti.
- **Sınama** (`mobile/dsp.js` + `hrv.js`, uygulamanın akışıyla; yapay parmak sinyali: 30 Hz, kare aralığı ±6 ms, dikrotik tümsekli
  dalga, AC %0,83, IBI'de %4 sapma): nabız hatası 56/71/96/129 BPM'de ortalama 0,6 / 1,4 / 1,0 / 1,9 BPM (değişmedi).
  RMSSD gerçek / önce / sonra: 39 / – / 36, 52 / 133 / 53, 40 / 67 / 51, 29 / 55 / 63 ms. 55–72 BPM'de düzeldi; 96 ve 129 BPM'de
  hâlâ fazla (30 Hz'de dikrotik tümsek tepeyi kaydırıyor olabilir). AC %0,22 ve altında nabız da güvenilmez, uygulama "Sinyal zayıf" diyor.
- **Düzeltme (v36):** parmak modunda analiz dalgası (`res.bvp`, 20 s'lik `vit.x`) işareti çevrilerek kullanılıyor.
- **Tarayıcı sınaması yapılamadı:** Chrome'un sahte kamerası y4m'yi dosyanın kare hızından yavaş veriyor (30 fps dosya → 18 fps,
  15 fps → 7,6 fps); video yavaş oynayınca nabız da düşük görünüyor. Bu düzenekle parmak modu ölçülemez. Gerçek telefonda,
  oksimetreyle birlikte denenmeli.

### 3.36 "Sinyal zayıf" şikâyeti: pozlama telafisi ve ölçümü uzatma, v39 (26 Aralık 2026)

- **Şikâyet:** uygulama kullanıcının cihazında sürekli "Sinyal zayıf" veriyordu. v38'in yayını da GitHub'daki geçici bir hata yüzünden
  başarısız olmuş, sitede v37 kalmıştı.
- **Deney:** 40 MCD test kaydına yapay kamera bozulmaları. Düşük kare hızı az etkili (zayıf: webcam %0 → %5, telefon %20 → %25–30);
  kareden kareye %3 parlaklık oynaması çok etkili (webcam %30, telefon %90). −1 dB eşiği doğru yerde, değiştirilmedi.
- **Çözüm A, pozlama telafisi:** %3 oynamada zayıf oranı webcam %30 → %15, telefon %90 → %55 (kişi düzeyinde SNR p = 0,010, hata p = 0,084);
  bozulmasız 40 kaydın yalnız birinde devreye girdi.
- **Çözüm B, uzatma:** 20 s'de zayıfsa en çok 40 s. Sonuç veren klip telefon/USB'de %79,5 → %91,1, ana kümede %90,9 → %98,9;
  gösterilenlerin MAE'si 0,83 → 1,11 ve 0,65 → 0,78 BPM.
- **Sınır:** nedenin kullanıcının kamerasında da bu olduğu ölçülmedi. [Ayrıntı](../results/zayif_sinyal/SONUCLAR.md)
- **v40:** 40 s uzun bulundu, üst sınır 30 s yapıldı. Sonuç veren klip telefon/USB'de %89,3, ana kümede %95,5 (adım 40).
