# Telefon uyarlama A, seed 42 best ve Uygulama tur5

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
| mcd_uc_kamera |    80 | Telefon uyarlama A, seed 42 best         |      48 |         2.219 |       0.661 | 92.047 |
| mcd_uc_kamera |    80 | Telefon uyarlama A, seed 42 best+Viterbi |      48 |         1.33  |       0.661 | 94.309 |
| mcd_uc_kamera |    80 | Uygulama tur5                            |      48 |         2.158 |       0.739 | 92.637 |
| mcd_uc_kamera |    80 | Uygulama tur5+Viterbi                    |      48 |         1.27  |       0.739 | 94.678 |
| mcd_uc_kamera |   160 | Telefon uyarlama A, seed 42 best         |      48 |         2.284 |       0.66  | 91.814 |
| mcd_uc_kamera |   160 | Telefon uyarlama A, seed 42 best+Viterbi |      48 |         1.303 |       0.66  | 94.556 |
| mcd_uc_kamera |   160 | Uygulama tur5                            |      48 |         2.162 |       0.681 | 92.416 |
| mcd_uc_kamera |   160 | Uygulama tur5+Viterbi                    |      48 |         1.315 |       0.681 | 94.679 |

## Eşleştirilmiş video karşılaştırması

Negatif fark aday lehine. p değerleri çoklu karşılaştırma düzeltmesi yapılmadan, keşif amaçlı verilmiştir.

| test          |   hop | takip    |   n |   aday_MAE |   mevcut_MAE |   fark_aday_eksi_mevcut |   p_Wilcoxon |
|:--------------|------:|:---------|----:|-----------:|-------------:|------------------------:|-------------:|
| mcd_uc_kamera |    80 | argmax   |  48 |    2.21855 |      2.15821 |                 0.06034 |      0.00254 |
| mcd_uc_kamera |    80 | +Viterbi |  48 |    1.32951 |      1.27045 |                 0.05907 |      0       |
| mcd_uc_kamera |   160 | argmax   |  48 |    2.28436 |      2.16175 |                 0.12261 |      0       |
| mcd_uc_kamera |   160 | +Viterbi |  48 |    1.30346 |      1.31482 |                -0.01136 |      0.0034  |
