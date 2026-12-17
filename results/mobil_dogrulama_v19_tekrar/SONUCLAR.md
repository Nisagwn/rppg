# Mobil Uygulama — Gerçek Veri Doğrulaması

Her kesit (40 s) Chrome'a sahte kamera olarak verildi; uygulama tarayıcıda gerçek zamanlı ölçtü. Referans: parmak PPG'sinden 10 s pencere başına spektral tepe. İlk 10 s (ısınma) hariç.

## Özet

| kaynak   | kamera         | durum            |   kesit |   uygulama_MAE |   uygulama_≤5BPM% |   python_MAE |
|:---------|:---------------|:-----------------|--------:|---------------:|------------------:|-------------:|
| MCD      | USB (yan)      | dinlenme         |       2 |           1.63 |                96 |          nan |
| MCD      | USB (yan)      | egzersiz sonrası |       2 |           2.34 |                88 |          nan |
| MCD      | telefon        | dinlenme         |       2 |           2.1  |                96 |          nan |
| MCD      | telefon        | egzersiz sonrası |       2 |           2.29 |                94 |          nan |
| MCD      | webcam (önden) | dinlenme         |       4 |           3.63 |                85 |          nan |
| MCD      | webcam (önden) | egzersiz sonrası |       2 |           2.18 |                88 |          nan |

**Genel:** uygulama MAE 2.54 BPM, pencerelerin %90'i ≤5 BPM; aynı kesitlerde Python hattı MAE nan BPM (14 kesit).

## Kesitler

| kaynak   | ad                       | kamera         | durum            |   pencere |   uygulama_MAE |   uygulama_≤5BPM% |   python_MAE |   referans_ort |   yuz_kare% |   tespit% |   sn_yuz_yok |   sn_isinma |   sn_model_isinma |   sn_olcum |   kare_sn |   model_ms |   pencere_run |   pencere_jump |   pencere_nomem |   pencere_gap |
|:---------|:-------------------------|:---------------|:-----------------|----------:|---------------:|------------------:|-------------:|---------------:|------------:|----------:|-------------:|------------:|------------------:|-----------:|----------:|-----------:|--------------:|---------------:|----------------:|--------------:|
| MCD      | 1020_FullHDwebcam_after  | webcam (önden) | egzersiz sonrası |        25 |           3.09 |                76 |          nan |          77.5  |         100 |       100 |            0 |           0 |                 3 |         25 |      28   |     343.6  |            12 |              0 |               0 |             0 |
| MCD      | 1020_USBVideo_after      | USB (yan)      | egzersiz sonrası |        25 |           3.39 |                76 |          nan |          77.5  |         100 |       100 |            0 |           0 |                 3 |         25 |      28   |     340.2  |            12 |              0 |               0 |             0 |
| MCD      | 1020_IriunWebcam_after   | telefon        | egzersiz sonrası |        25 |           2.96 |                88 |          nan |          77.51 |         100 |       100 |            0 |           0 |                 3 |         25 |      28   |     342.6  |            12 |              0 |               0 |             0 |
| MCD      | 1020_FullHDwebcam_before | webcam (önden) | dinlenme         |        25 |           1.66 |                96 |          nan |          75.37 |         100 |       100 |            0 |           0 |                 3 |         25 |      29   |     337.8  |            12 |              0 |               0 |             0 |
| MCD      | 1020_USBVideo_before     | USB (yan)      | dinlenme         |        25 |           1.99 |                92 |          nan |          75.37 |         100 |       100 |            0 |           0 |                 3 |         25 |      28.5 |     332.4  |            12 |              0 |               0 |             0 |
| MCD      | 1020_IriunWebcam_before  | telefon        | dinlenme         |        25 |           1.54 |                96 |          nan |          75.37 |         100 |       100 |            0 |           0 |                 3 |         25 |      29   |     332.3  |            12 |              0 |               0 |             0 |
| MCD      | 1024_FullHDwebcam_after  | webcam (önden) | egzersiz sonrası |        25 |           1.26 |               100 |          nan |          69.16 |         100 |       100 |            0 |           0 |                 3 |         25 |      29   |     338.7  |            12 |              0 |               0 |             0 |
| MCD      | 1024_USBVideo_after      | USB (yan)      | egzersiz sonrası |        25 |           1.29 |               100 |          nan |          69.16 |         100 |       100 |            0 |           0 |                 3 |         25 |      30   |     341.8  |            12 |              0 |               0 |             0 |
| MCD      | 1024_IriunWebcam_after   | telefon        | egzersiz sonrası |        25 |           1.62 |               100 |          nan |          69.16 |         100 |       100 |            0 |           0 |                 3 |         25 |      28.5 |     329.1  |            12 |              0 |               0 |             0 |
| MCD      | 1024_FullHDwebcam_before | webcam (önden) | dinlenme         |        25 |           1.37 |               100 |          nan |          74.74 |         100 |       100 |            0 |           0 |                 3 |         25 |      28   |     335.5  |            12 |              0 |               0 |             0 |
| MCD      | 1024_USBVideo_before     | USB (yan)      | dinlenme         |        25 |           1.26 |               100 |          nan |          74.75 |         100 |       100 |            0 |           0 |                 3 |         25 |      29   |     339.2  |            12 |              0 |               0 |             0 |
| MCD      | 1024_IriunWebcam_before  | telefon        | dinlenme         |        25 |           2.66 |                96 |          nan |          74.75 |         100 |       100 |            0 |           0 |                 3 |         25 |      28   |     334.8  |            12 |              0 |               0 |             0 |
| MCD      | 1113_FullHDwebcam_before | webcam (önden) | dinlenme         |        25 |           4.9  |                76 |          nan |          83.51 |         100 |       100 |            0 |           0 |                 3 |         25 |      28.5 |     335.3  |            12 |              0 |               0 |             0 |
| MCD      | 1115_FullHDwebcam_before | webcam (önden) | dinlenme         |        25 |           6.58 |                68 |          nan |          75.51 |         100 |       100 |            0 |           0 |                 3 |         25 |      29   |     337.45 |            12 |              0 |               0 |             0 |
