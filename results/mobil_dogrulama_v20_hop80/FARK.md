# Uygulama içi ve çevrimdışı hata farkı

Aynı 60 MCD kesiti, aynı saniyeler (30–70 s), aynı referans. Çevrimdışı: aynı model, uygulama kutusuyla hazırlanmış kırpıntılar (`data/dl/test_app`), hop 80. Uygulama: tarayıcıda gerçek zamanlı, çevrimiçi takipçi. Eşleştirilmiş Wilcoxon.

| Kamera | n | Uygulama | Çevrimdışı (argmax) | Çevrimdışı (Viterbi) | p (uyg. / Viterbi) | Kare/sn medyan |
|---|---:|---:|---:|---:|---:|---:|
| Hepsi | 60 | 1.78 | 1.85 | 1.72 | 0.0299 | 29.0 |
| USB (yan) | 20 | 2.05 | 1.99 | 1.98 | 0.571 | 30.0 |
| telefon | 20 | 2.49 | 2.80 | 2.49 | 0.475 | 29.0 |
| webcam (önden) | 20 | 0.82 | 0.77 | 0.68 | 0.0153 | 29.0 |

Farkın Spearman korelasyonu: kare/sn -0.14, model süresi 0.43.
Model pencereleri (toplam): çalıştı 711, geride kalıp atlandı 0, bellekte yok 0, boşluk 8.

## En büyük farklar

| ad                       | kamera         | durum            |   uygulama_MAE |   cevrimdisi_MAE |   cevrimdisi_viterbi_MAE |   kare_sn |   model_ms |   pencere_run |   pencere_jump |   pencere_nomem |   pencere_gap |   yuz_kare% |   fark |
|:-------------------------|:---------------|:-----------------|---------------:|-----------------:|-------------------------:|----------:|-----------:|--------------:|---------------:|----------------:|--------------:|------------:|-------:|
| 1097_IriunWebcam_after   | telefon        | egzersiz sonrası |          13.14 |             9.58 |                     8.26 |        29 |     570.6  |            12 |              0 |               0 |             0 |         100 |   4.88 |
| 1115_USBVideo_before     | USB (yan)      | dinlenme         |           6.66 |             3.95 |                     4.41 |        30 |     319.2  |            12 |              0 |               0 |             0 |         100 |   2.25 |
| 1097_USBVideo_after      | USB (yan)      | egzersiz sonrası |           3.33 |             3.56 |                     1.6  |        30 |     575.4  |            12 |              0 |               0 |             0 |         100 |   1.73 |
| 1113_FullHDwebcam_before | webcam (önden) | dinlenme         |           2.35 |             0.39 |                     0.77 |        30 |     330.15 |            12 |              0 |               0 |             0 |         100 |   1.58 |
| 1099_IriunWebcam_after   | telefon        | egzersiz sonrası |           1.87 |             0.46 |                     0.46 |        28 |     628.7  |            12 |              0 |               0 |             0 |         100 |   1.4  |
| 1020_USBVideo_after      | USB (yan)      | egzersiz sonrası |           1.97 |             0.83 |                     0.84 |        29 |     364.6  |            12 |              0 |               0 |             0 |         100 |   1.13 |
| 1099_IriunWebcam_before  | telefon        | dinlenme         |           1.32 |             0.51 |                     0.51 |        27 |     642.5  |             6 |              0 |               0 |             5 |         100 |   0.81 |
| 1035_USBVideo_before     | USB (yan)      | dinlenme         |           1.42 |             0.9  |                     0.9  |        30 |     340.5  |            12 |              0 |               0 |             0 |         100 |   0.53 |
| 1091_FullHDwebcam_before | webcam (önden) | dinlenme         |           0.71 |             0.32 |                     0.32 |        28 |     345.7  |            12 |              0 |               0 |             0 |         100 |   0.38 |
| 1020_FullHDwebcam_after  | webcam (önden) | egzersiz sonrası |           0.7  |             0.32 |                     0.32 |        29 |     339    |            12 |              0 |               0 |             0 |         100 |   0.38 |
