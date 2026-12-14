# Kaggle 5. tur A koşusu — devam notu

Son güncelleme: 14 Aralık 2026

## Durum

- Kaggle defteri: [5. tur FactorizePhys — A kontrol ince ayarı](https://www.kaggle.com/code/nisagwn/notebook2f710fe8cc)
- Version #4 tamamlandı; indirilen arşiv `results (22).zip` olarak alındı ve sonuçları aşağıdaki deney klasörüne kaydedildi.
- Kaggle eğitim günlüğü CUDA kullandığını ve 20 epoch × 300 adımın tamamlandığını doğruluyor.
- Yerel karşılaştırma yalnız CPU'da yapıldı; değerlendirme raporları aynı MCD test videolarında A ve tur5'i kıyaslıyor.

## Defterdeki deney ayarları

- Deney A: telefon artırması kapalı kontrol koşusu; seed 42.
- MCD için 100 kişilik üst sınır kullanıldı; hazırlıkta üç kamera ve ilk 30 saniye hedeflendi.
- Başlangıç ağırlığı: `results/derin_ogrenme/kaggle_tur5/last.pth`.
- Öğrenme oranı `5e-5`; 20 epoch, epoch başına 300 adım.
- Manifestte test kişileri eğitim/doğrulamadan ayrı; kalite filtresi sonrası kullanılabilir kayıt sayıları sonuç raporunda belgelendi.
- Bu çalışma yeni bir uygulama modeli olarak otomatik seçilmez. Başlangıç modeliyle aynı test kayıtlarında karşılaştırma yapılmadan performans iddiası yazılmamalı.

## Sonuç arşivleme

Bu koşunun tamamlanmış çıktısı `results/derin_ogrenme/telefon_uyarlama_A_seed42/cikti/` altında arşivlendi. Yeni bir Kaggle koşusunda **Logs** bölümünden epoch/GPU satırlarını takip et; bittikten sonra **Output** klasörünü indir ve her koşuyu ayrı deney klasörüne kaydet.

## İndirilen A/42 koşusunun sonucu

En iyi doğrulama sonucu epoch 5'te **1,7725 BPM**; epoch 20'de doğrulama MAE'si **1,8756 BPM** oldu. 48 MCD test videosunda hop=80 + Viterbi pencere MAE'si A `best.pth` için **1,3295**, tur5 için **1,2704 BPM**. A bu birincil ölçütte tur5'i geçmedi; uygulamanın varsayılanı tur5 kaldı. Hop=160'taki 0,0114 BPM fark küçük ve ayara bağlı olduğundan model değişikliği gerekçesi sayılmadı.

Manifestte 90/10/10 kişi bölmesi kesişmiyor; hazırlık günlüklerinde 442 kullanılabilir eğitim, 39 doğrulama videosu ve testte 60 hazırlanmış / 48 değerlendirilmiş video raporlanıyor. Ayrıntı, checkpoint hashleri ve tam tablolar: [A sonuç raporu](../results/derin_ogrenme/telefon_uyarlama_A_seed42/SONUCLAR.md).

