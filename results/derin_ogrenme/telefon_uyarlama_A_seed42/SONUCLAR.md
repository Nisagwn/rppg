# Telefon uyarlama A — seed 42

14 Aralık 2026. Kaynak: kullanıcının indirdiği `results (22).zip`. Deney A, MCD üç kamera verisiyle telefon artırması kapalı kontrol ince ayarıdır. FactorizePhys, tur5 `last.pth` ağırlıklarından başlatıldı; Kaggle günlüğü eğitimin CUDA kullandığını ve 20 epoch × 300 adımın tamamlandığını gösteriyor.

## Sonuç ve karar

**A koşusu tur5'i genel olarak iyileştirmedi; uygulamanın varsayılanını değiştirmiyoruz.** Doğrulama MAE'si epoch 5'te en düşük 1,7725 BPM oldu; epoch 20'de 1,8756 BPM'ye çıktı. `best.pth` epoch 5 seçimi, `last.pth` epoch 20 ağırlıklarıdır.

Birincil test karşılaştırması aynı 48 MCD videosunda, 160 karelik pencerelerde, hop=80 (%50 örtüşme) ve Viterbi ile yapılmıştır. Küçük pencere MAE daha iyidir.

| Model | Pencere MAE (BPM) | ±5 BPM içinde (%) |
| --- | ---: | ---: |
| Mevcut tur5 | **1,2704** | **94,68** |
| A `best.pth` — epoch 5 | 1,3295 | 94,31 |
| A `last.pth` — epoch 20 | 1,3299 | 94,35 |

A'nın `best` hatası tur5'ten 0,0591 BPM (yaklaşık %4,6) daha yüksek; ±5 BPM oranı 0,37 yüzde puanı daha düşük. Hop=160 kontrolünde best+Viterbi 1,3035, tur5 1,3148 BPM ile A lehine yalnızca 0,0114 BPM fark verdi. Bu küçük, protokole bağlı fark uygulama modelini değiştirmeyi desteklemiyor. Bütün video spektral MAE ayrı ölçüttür ve pencere MAE'siyle karıştırılmamalıdır.

## Eğitim ve veri denetimi

- Deney manifesti seed 42, 90 eğitim / 10 doğrulama / 10 test kişisi bildiriyor; kişi listeleri birbirinden ayrıdır.
- Hazırlık günlüklerinde 600 MCD kaydı görülüyor. Kalite ve `--val-max 40` seçimi sonrasında eğitim günlüğü 442 eğitim videosu (89 kişi), 39 doğrulama videosu kullanıldığını bildiriyor.
- Test için 60 video hazırlanmış; yüz kalite filtresinden geçen 48 video (10 kişi) sonuçlara girmiş, 12 video dışarıda kalmıştır.
- Başlangıç checkpoint SHA-256 değeri deney manifestindeki değerle eşleşti. CPU'da 16 ağırlık tensörü kontrol edildi; best ve last checkpoint'lerinin ikisi de başlangıçtan farklıdır.
- Test raporunda aynı 48 kayıt ve aynı yüz kırpıntıları tur5 ile karşılaştırılmıştır. Bu, telefon tarayıcısı/canlı kullanıcı testi değildir. MCD dışı genellemeyi veya diğer veri kümelerinde başarıyı göstermez.

## Yorum sınırı

A, B koşusuyla birlikte kontrollü A/B değerlendirmesine yardımcı olur; tek seed ve tek test kümesi nedeniyle genelleme iddiası kurmaya yetmez. Ayrıntılar [B koşusu raporunda](../telefon_uyarlama_B_seed42/SONUCLAR.md). Nihai model seçimi, yeni ve dokunulmamış kişilerde ve mümkünse gerçek telefon kayıtlarında doğrulanmalıdır. `best.pth` ve `last.pth` uygulamanın ONNX dosyası değildir; mevcut uygulama modeli olarak kullanılmadılar.

## Arşiv ve dosyalar

Arşiv SHA-256: `4c642f30fc05857285626ee2cf0a64482e002e5a67d8e8988a544122e6154f39`. `cikti/` altındaki çıktılar arşivden değiştirilmeden çıkarılmıştır. Hugging Face repo listesi boş olduğu için boş `__huggingface_repos__.json` dosyası eklenmedi. Bu incelemede yerel GPU kullanılmadı.

- [Makinece okunur kontrol, ayrım ve checkpoint hashleri](kontrol.json)
- [Eğitim geçmişi](cikti/gecmis.json) · [deney manifesti](cikti/deney.json) · [eğitim günlüğü](cikti/gunlukler/egitim.log)
- [Best karşılaştırma raporu](cikti/karsilastirma_best/SONUCLAR.md) · [Last karşılaştırma raporu](cikti/karsilastirma_last/SONUCLAR.md)
