# Zor kesitler: hatanın kaynağı

60 MCD kesiti, 30–70 s, uygulama kutusu kırpıntıları, tur5 + Viterbi. Pencere 10 s, adım 1 s. Hatalı pencere: |model − etiket| > 5 BPM.

Toplam pencere 1800, hatalı 125 (%6.9). Hatalı pencerelerin sınıfı:

| Sınıf | Pencere | Toplam mutlak hatadaki payı |
|---|---:|---:|
| etiket_supheli | 29 | %13 |
| harmonik | 0 | %0 |
| model | 96 | %50 |

Sınıflar: *etiket_supheli* = etiket SNR'ı < 0 dB ya da model ile POS birbirine yakın (≤ 5) ama etiketten uzak; *harmonik* = model ≈ 2× ya da 0.5× etiket; *model* = kalanlar.

## Kesitler (model hatasına göre)

| ad                       |   kisi | kamera         | durum   |   model_MAE |   pos_MAE |   model_pos_fark |   etiket_snr_med |   etiket_ort |   etiket_aralik |   n_dogru |   n_etiket_supheli |   n_harmonik |   n_model |
|:-------------------------|-------:|:---------------|:--------|------------:|----------:|-----------------:|-----------------:|-------------:|----------------:|----------:|-------------------:|-------------:|----------:|
| 1097_IriunWebcam_before  |   1097 | telefon        | before  |       20.88 |     23.96 |            30    |             8.51 |        93.41 |           14.52 |         2 |                  2 |            0 |        26 |
| 1097_USBVideo_before     |   1097 | USB (yan)      | before  |       11.59 |     37.96 |            28.55 |             8.34 |        93.42 |           14.64 |        16 |                  0 |            0 |        14 |
| 1097_IriunWebcam_after   |   1097 | telefon        | after   |        8.26 |     18.76 |            16.23 |             8.32 |        88.64 |           15.66 |         7 |                  7 |            0 |        16 |
| 1113_USBVideo_before     |   1113 | USB (yan)      | before  |        4.69 |     18.56 |            22.48 |             4.86 |        83.47 |           19.57 |        24 |                  1 |            0 |         5 |
| 1113_IriunWebcam_before  |   1113 | telefon        | before  |        4.67 |     19.41 |            17.2  |             4.79 |        83.46 |           19.51 |        22 |                  2 |            0 |         6 |
| 1115_USBVideo_before     |   1115 | USB (yan)      | before  |        4.41 |      8.17 |             5.53 |             4.56 |        75.71 |           28.36 |        25 |                  1 |            0 |         4 |
| 1115_IriunWebcam_before  |   1115 | telefon        | before  |        3.44 |     13.3  |            12.3  |             4.75 |        75.74 |           28.32 |        25 |                  2 |            0 |         3 |
| 1099_USBVideo_after      |   1099 | USB (yan)      | after   |        3.38 |     32.48 |            29.98 |             9.88 |        86.14 |            9.59 |        23 |                  0 |            0 |         7 |
| 1113_USBVideo_after      |   1113 | USB (yan)      | after   |        3.23 |     33.23 |            33.12 |             1.16 |        82.12 |           14.98 |        24 |                  2 |            0 |         4 |
| 1097_FullHDwebcam_before |   1097 | webcam (önden) | before  |        2.68 |     30.76 |            30.84 |             8.37 |        93.43 |           14.55 |        25 |                  0 |            0 |         5 |
| 1024_IriunWebcam_before  |   1024 | telefon        | before  |        2.6  |     15.51 |            14.4  |             9.7  |        74.74 |            5.36 |        27 |                  3 |            0 |         0 |
| 1115_FullHDwebcam_before |   1115 | webcam (önden) | before  |        2.39 |      3.16 |             2.35 |             4.7  |        75.73 |           28.22 |        26 |                  2 |            0 |         2 |
| 1113_IriunWebcam_after   |   1113 | telefon        | after   |        2.22 |     25.22 |            23.67 |             1.23 |        82.7  |           17.93 |        27 |                  3 |            0 |         0 |
| 1099_USBVideo_before     |   1099 | USB (yan)      | before  |        1.86 |      8.74 |            10.13 |             9.7  |        74.24 |           13.52 |        26 |                  0 |            0 |         4 |
| 1097_USBVideo_after      |   1097 | USB (yan)      | after   |        1.6  |     15.81 |            15.43 |             8.32 |        88.64 |           15.81 |        30 |                  0 |            0 |         0 |
| 1113_FullHDwebcam_after  |   1113 | webcam (önden) | after   |        1.52 |      1.61 |             0.58 |             1.06 |        82.71 |           18.43 |        27 |                  3 |            0 |         0 |
| 1107_IriunWebcam_before  |   1107 | telefon        | before  |        0.99 |     32.21 |            32.25 |             9.1  |        89.07 |           19.7  |        30 |                  0 |            0 |         0 |
| 1035_USBVideo_after      |   1035 | USB (yan)      | after   |        0.93 |      3.96 |             4.25 |             7.65 |        74.41 |           14.99 |        30 |                  0 |            0 |         0 |
| 1035_USBVideo_before     |   1035 | USB (yan)      | before  |        0.9  |      3.27 |             3.36 |             7.06 |        68.72 |            7.36 |        30 |                  0 |            0 |         0 |
| 1020_USBVideo_after      |   1020 | USB (yan)      | after   |        0.84 |     11.17 |            10.56 |             6.53 |        77.44 |           10.04 |        30 |                  0 |            0 |         0 |
| 1020_USBVideo_before     |   1020 | USB (yan)      | before  |        0.8  |     10.41 |             9.94 |             8.73 |        75.35 |            5.97 |        30 |                  0 |            0 |         0 |
| 1107_USBVideo_before     |   1107 | USB (yan)      | before  |        0.79 |     22.09 |            22.01 |             9.12 |        89.08 |           19.88 |        30 |                  0 |            0 |         0 |
| 1149_USBVideo_before     |   1149 | USB (yan)      | before  |        0.78 |      5.22 |             4.94 |            11.01 |        71.26 |            4.14 |        30 |                  0 |            0 |         0 |
| 1113_FullHDwebcam_before |   1113 | webcam (önden) | before  |        0.77 |      1.29 |             1.15 |             4.53 |        83.46 |           19.54 |        29 |                  1 |            0 |         0 |
| 1097_FullHDwebcam_after  |   1097 | webcam (önden) | after   |        0.71 |     16.06 |            16.02 |             8.16 |        88.64 |           15.78 |        30 |                  0 |            0 |         0 |
| 1149_USBVideo_after      |   1149 | USB (yan)      | after   |        0.68 |      1    |             1.12 |            10.55 |        67.26 |            3.11 |        30 |                  0 |            0 |         0 |
| 1091_IriunWebcam_before  |   1091 | telefon        | before  |        0.66 |     12.79 |            12.92 |            10.25 |        85.67 |            8.13 |        30 |                  0 |            0 |         0 |
| 1035_IriunWebcam_after   |   1035 | telefon        | after   |        0.64 |      6.37 |             6.43 |             7.7  |        74.42 |           14.99 |        30 |                  0 |            0 |         0 |
| 1024_IriunWebcam_after   |   1024 | telefon        | after   |        0.61 |      9.8  |            10.22 |             9.08 |        69.21 |            7.81 |        30 |                  0 |            0 |         0 |
| 1091_USBVideo_after      |   1091 | USB (yan)      | after   |        0.6  |     42.12 |            42.01 |            10.57 |       102.46 |            7.74 |        30 |                  0 |            0 |         0 |
| 1091_USBVideo_before     |   1091 | USB (yan)      | before  |        0.59 |     10.78 |            10.71 |            10.12 |        85.67 |            8.04 |        30 |                  0 |            0 |         0 |
| 1091_IriunWebcam_after   |   1091 | telefon        | after   |        0.59 |     26.15 |            26.32 |            10.68 |       102.46 |            7.67 |        30 |                  0 |            0 |         0 |
| 1035_FullHDwebcam_after  |   1035 | webcam (önden) | after   |        0.57 |      1.2  |             0.95 |             7.72 |        74.42 |           15.08 |        30 |                  0 |            0 |         0 |
| 1035_IriunWebcam_before  |   1035 | telefon        | before  |        0.57 |     15.62 |            15.4  |             7.17 |        68.73 |            7.44 |        30 |                  0 |            0 |         0 |
| 1149_IriunWebcam_before  |   1149 | telefon        | before  |        0.56 |      4.73 |             4.57 |            10.95 |        71.26 |            4.17 |        30 |                  0 |            0 |         0 |
| 1099_IriunWebcam_before  |   1099 | telefon        | before  |        0.51 |      8.67 |             8.51 |             9.75 |        74.22 |           13.55 |        30 |                  0 |            0 |         0 |
| 1107_USBVideo_after      |   1107 | USB (yan)      | after   |        0.51 |     43.44 |            43.55 |             9.38 |       123.78 |            7.06 |        30 |                  0 |            0 |         0 |
| 1035_FullHDwebcam_before |   1035 | webcam (önden) | before  |        0.5  |      1.66 |             1.23 |             7.12 |        68.73 |            7.46 |        30 |                  0 |            0 |         0 |
| 1020_IriunWebcam_after   |   1020 | telefon        | after   |        0.49 |     10.3  |            10.15 |             6.4  |        77.45 |           10.14 |        30 |                  0 |            0 |         0 |
| 1115_USBVideo_after      |   1115 | USB (yan)      | after   |        0.49 |     33.22 |            33.2  |             7.26 |        91.98 |           10.98 |        30 |                  0 |            0 |         0 |
| 1115_IriunWebcam_after   |   1115 | telefon        | after   |        0.48 |     20.1  |            20.24 |             7.06 |        91.97 |           10.97 |        30 |                  0 |            0 |         0 |
| 1024_USBVideo_before     |   1024 | USB (yan)      | before  |        0.48 |      0.69 |             0.69 |             9.77 |        74.74 |            5.3  |        30 |                  0 |            0 |         0 |
| 1099_FullHDwebcam_after  |   1099 | webcam (önden) | after   |        0.47 |      1.64 |             1.69 |             9.79 |        86.13 |            9.63 |        30 |                  0 |            0 |         0 |
| 1107_FullHDwebcam_before |   1107 | webcam (önden) | before  |        0.47 |      6.06 |             6.38 |             9.04 |        89.08 |           19.68 |        30 |                  0 |            0 |         0 |
| 1107_FullHDwebcam_after  |   1107 | webcam (önden) | after   |        0.47 |     31.23 |            31.28 |             9.38 |       123.79 |            7.2  |        30 |                  0 |            0 |         0 |
| 1099_IriunWebcam_after   |   1099 | telefon        | after   |        0.46 |     12.82 |            12.88 |             9.67 |        86.13 |            9.64 |        30 |                  0 |            0 |         0 |
| 1099_FullHDwebcam_before |   1099 | webcam (önden) | before  |        0.42 |      1.47 |             1.34 |             9.78 |        74.2  |           13.7  |        30 |                  0 |            0 |         0 |
| 1024_USBVideo_after      |   1024 | USB (yan)      | after   |        0.41 |      1.82 |             1.63 |             9.09 |        69.2  |            7.78 |        30 |                  0 |            0 |         0 |
| 1107_IriunWebcam_after   |   1107 | telefon        | after   |        0.41 |     43.13 |            42.97 |             9.42 |       123.78 |            7.01 |        30 |                  0 |            0 |         0 |
| 1115_FullHDwebcam_after  |   1115 | webcam (önden) | after   |        0.41 |      3.74 |             3.71 |             7.19 |        91.95 |           10.92 |        30 |                  0 |            0 |         0 |
| 1020_IriunWebcam_before  |   1020 | telefon        | before  |        0.38 |      8.2  |             8.26 |             8.68 |        75.35 |            5.94 |        30 |                  0 |            0 |         0 |
| 1149_IriunWebcam_after   |   1149 | telefon        | after   |        0.37 |      2.75 |             2.59 |            10.6  |        67.26 |            3.08 |        30 |                  0 |            0 |         0 |
| 1020_FullHDwebcam_before |   1020 | webcam (önden) | before  |        0.34 |      0.58 |             0.38 |             8.78 |        75.35 |            5.95 |        30 |                  0 |            0 |         0 |
| 1091_FullHDwebcam_before |   1091 | webcam (önden) | before  |        0.32 |      0.43 |             0.3  |            10.22 |        85.67 |            8.23 |        30 |                  0 |            0 |         0 |
| 1020_FullHDwebcam_after  |   1020 | webcam (önden) | after   |        0.32 |      0.57 |             0.54 |             6.65 |        77.44 |            9.8  |        30 |                  0 |            0 |         0 |
| 1149_FullHDwebcam_after  |   1149 | webcam (önden) | after   |        0.29 |      1.77 |             1.69 |            10.54 |        67.26 |            3.13 |        30 |                  0 |            0 |         0 |
| 1091_FullHDwebcam_after  |   1091 | webcam (önden) | after   |        0.27 |      0.28 |             0.22 |            10.57 |       102.44 |            7.52 |        30 |                  0 |            0 |         0 |
| 1024_FullHDwebcam_before |   1024 | webcam (önden) | before  |        0.24 |      2.32 |             2.22 |             9.69 |        74.73 |            5.49 |        30 |                  0 |            0 |         0 |
| 1024_FullHDwebcam_after  |   1024 | webcam (önden) | after   |        0.23 |      1.45 |             1.32 |             9.11 |        69.2  |            7.71 |        30 |                  0 |            0 |         0 |
| 1149_FullHDwebcam_before |   1149 | webcam (önden) | before  |        0.22 |      0.67 |             0.7  |            10.96 |        71.25 |            4    |        30 |                  0 |            0 |         0 |
