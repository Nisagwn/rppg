# Uygulama içi ve çevrimdışı hata farkı

Aynı 60 MCD kesiti, aynı saniyeler (30–70 s), aynı referans. Çevrimdışı: aynı model, uygulama kutusuyla hazırlanmış kırpıntılar (`data/dl/test_app`), hop 80. Uygulama: tarayıcıda gerçek zamanlı, çevrimiçi takipçi. Eşleştirilmiş Wilcoxon.

| Kamera | n | Uygulama | Çevrimdışı (argmax) | Çevrimdışı (Viterbi) | p (uyg. / Viterbi) | Kare/sn medyan |
|---|---:|---:|---:|---:|---:|---:|
| Hepsi | 59 | 4.28 | 1.87 | 1.74 | 3.12e-09 | 29.0 |
| USB (yan) | 20 | 4.16 | 1.99 | 1.98 | 0.00121 | 29.5 |
| telefon | 20 | 5.01 | 2.80 | 2.49 | 0.000322 | 29.0 |
| webcam (önden) | 19 | 3.64 | 0.78 | 0.69 | 3.81e-06 | 29.0 |

Farkın Spearman korelasyonu: kare/sn -0.38, model süresi 0.27.
Model pencereleri (toplam): çalıştı 674, geride kalıp atlandı 9, bellekte yok 0, boşluk 5.

## En büyük farklar

| ad                       | kamera         | durum            |   uygulama_MAE |   cevrimdisi_MAE |   cevrimdisi_viterbi_MAE |   kare_sn |   model_ms |   pencere_run |   pencere_jump |   pencere_nomem |   pencere_gap |   yuz_kare% |   fark |
|:-------------------------|:---------------|:-----------------|---------------:|-----------------:|-------------------------:|----------:|-----------:|--------------:|---------------:|----------------:|--------------:|------------:|-------:|
| 1024_IriunWebcam_after   | telefon        | egzersiz sonrası |          20.07 |             0.61 |                     0.61 |      23   |     372.1  |             9 |              1 |               0 |             0 |         100 |  19.46 |
| 1024_USBVideo_after      | USB (yan)      | egzersiz sonrası |          13.15 |             0.41 |                     0.41 |      19   |    3154.7  |             5 |              2 |               0 |             0 |         100 |  12.74 |
| 1020_IriunWebcam_before  | telefon        | dinlenme         |          12.91 |             0.38 |                     0.38 |      17   |    2080.7  |             8 |              1 |               0 |             0 |         100 |  12.52 |
| 1020_USBVideo_before     | USB (yan)      | dinlenme         |          11.45 |             0.81 |                     0.8  |      17.5 |    2688.5  |             8 |              0 |               0 |             3 |         100 |  10.65 |
| 1020_FullHDwebcam_before | webcam (önden) | dinlenme         |           8.98 |             0.34 |                     0.34 |      27   |    1249.25 |            12 |              0 |               0 |             0 |         100 |   8.64 |
| 1020_FullHDwebcam_after  | webcam (önden) | egzersiz sonrası |           7.82 |             0.32 |                     0.32 |      27   |    1306.75 |            12 |              0 |               0 |             0 |         100 |   7.5  |
| 1024_FullHDwebcam_after  | webcam (önden) | egzersiz sonrası |           7.66 |             0.23 |                     0.23 |      17   |    2708    |             7 |              1 |               0 |             0 |         100 |   7.43 |
| 1097_FullHDwebcam_before | webcam (önden) | dinlenme         |           8.13 |             7.77 |                     2.68 |      29.5 |     322.2  |            12 |              0 |               0 |             0 |         100 |   5.46 |
| 1115_FullHDwebcam_before | webcam (önden) | dinlenme         |           6.69 |             0.5  |                     2.39 |      29   |     334.2  |            12 |              0 |               0 |             0 |         100 |   4.3  |
| 1113_FullHDwebcam_before | webcam (önden) | dinlenme         |           4.99 |             0.39 |                     0.77 |      29   |     340.4  |            12 |              0 |               0 |             0 |         100 |   4.23 |
