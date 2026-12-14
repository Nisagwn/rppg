# Kaggle 5. tur A koşusu — devam notu

Son güncelleme: 14 Aralık 2026

## Durum

- Kaggle defteri: [5. tur FactorizePhys — A kontrol ince ayarı](https://www.kaggle.com/code/nisagwn/notebook2f710fe8cc)
- Eski kuyruk işi Version #3 iptal edildi. Aynı defterin Version #4 sürümü `Save & Run All` ile yeniden başlatıldı.
- Kaggle arayüzü yeni işi önce `Running / Fetching worker time` gösterdi. Kullanıcı daha sonra eğitimin başladığını doğruladı.
- Görünen hızlandırıcı: GPU T4 x2. İlk epoch günlükleri ve tamamlanmış sonuç dosyaları henüz bu notta doğrulanmadı.

## Defterdeki deney ayarları

- Deney A: telefon artırması kapalı kontrol koşusu; seed 42.
- MCD için kişi sayısı üst sınırı 100; hazırlıkta üç kamera ve ilk 30 saniye hedefleniyor.
- Başlangıç ağırlığı: `results/derin_ogrenme/kaggle_tur5/last.pth`.
- Öğrenme oranı `5e-5`; 20 epoch, epoch başına 300 adım.
- Test kişileri eğitim/doğrulama dışında tutulmalı. Sonuç çıkınca manifestte kişi ayrımı ve gerçekten kullanılan video sayısı kontrol edilmeli.
- Bu çalışma yeni bir uygulama modeli olarak otomatik seçilmez. Başlangıç modeliyle aynı test kayıtlarında karşılaştırma yapılmadan performans iddiası yazılmamalı.

## Sonuçları alırken

Kaggle defterinde **Logs** bölümünden epoch ve GPU satırlarını takip et. Bittikten sonra **Output** içindeki koşu klasöründen `comparison.json`, `coverage.json`, `gecmis.json`, checkpoint'ler ve günlükleri indir. Gerçek epoch, veri sayıları, hata/karşılaştırma metrikleri görülünce bu notu ve `results/derin_ogrenme/` altındaki sonuç raporunu güncelle.

