# Telefon uyarlama A, seed 42 last ve Uygulama tur5

Her iki model aynı yerel test kayıtları ve aynı 72×72 yüz kırpıntıları üzerinde yeniden çalıştırıldı.
Kullanılan kümeler: mcd_uc_kamera: 48 video.
Dosya listeleri ayarlar.json'dadır. Yüz kalitesi filtresinden geçen gerçek sayılar tabloda verilir.
Hop 80 uygulamadaki %50 örtüşmeye karşılık gelir; hop 160 önceki çevrimdışı protokoldür.
Pencere MAE: her videonun pencere hatası hesaplanıp videolar eşit ağırlıkla ortalanır.
Video MAE: bütün kaydın spektral tepesinin mutlak hatasıdır; Viterbi bu sütunu değiştirmez.
Bu ölçüm telefon tarayıcısının hızını veya canlı kullanıcı performansını ölçmez.

Yeni çıkarım aygıtı: cpu. Temel model önbelleği: yok; aynı koşuda yeniden ölçüldü.

Ağ ayarları ve yüklenmeyen ağırlıklar ayarlar.json'da kayıtlıdır. Ortak yüz kırpıntıları kullanıldığı için bu sonuçlar yazarların tüm ön işleme hattının yeniden üretimi değildir.

| test          |   hop | yöntem                                   |   video |   pencere_MAE |   video_MAE |     p5 |
|:--------------|------:|:-----------------------------------------|--------:|--------------:|------------:|-------:|
| mcd_uc_kamera |    80 | Telefon uyarlama A, seed 42 last         |      48 |         2.215 |       0.785 | 92.232 |
| mcd_uc_kamera |    80 | Telefon uyarlama A, seed 42 last+Viterbi |      48 |         1.33  |       0.785 | 94.347 |
| mcd_uc_kamera |    80 | Uygulama tur5                            |      48 |         2.158 |       0.739 | 92.637 |
| mcd_uc_kamera |    80 | Uygulama tur5+Viterbi                    |      48 |         1.27  |       0.739 | 94.678 |
| mcd_uc_kamera |   160 | Telefon uyarlama A, seed 42 last         |      48 |         2.29  |       0.66  | 92.059 |
| mcd_uc_kamera |   160 | Telefon uyarlama A, seed 42 last+Viterbi |      48 |         1.391 |       0.66  | 94.224 |
| mcd_uc_kamera |   160 | Uygulama tur5                            |      48 |         2.162 |       0.681 | 92.416 |
| mcd_uc_kamera |   160 | Uygulama tur5+Viterbi                    |      48 |         1.315 |       0.681 | 94.679 |

## Eşleştirilmiş video karşılaştırması

Negatif fark aday lehine. p değerleri çoklu karşılaştırma düzeltmesi yapılmadan, keşif amaçlı verilmiştir.

| test          |   hop | takip    |   n |   aday_MAE |   mevcut_MAE |   fark_aday_eksi_mevcut |   p_Wilcoxon |
|:--------------|------:|:---------|----:|-----------:|-------------:|------------------------:|-------------:|
| mcd_uc_kamera |    80 | argmax   |  48 |    2.21547 |      2.15821 |                 0.05726 |      0.00042 |
| mcd_uc_kamera |    80 | +Viterbi |  48 |    1.32986 |      1.27045 |                 0.05941 |      1e-05   |
| mcd_uc_kamera |   160 | argmax   |  48 |    2.2898  |      2.16175 |                 0.12806 |      3e-05   |
| mcd_uc_kamera |   160 | +Viterbi |  48 |    1.39052 |      1.31482 |                 0.0757  |      0.00057 |
