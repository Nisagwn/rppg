# Makale istatistikleri

tur5 (`kaggle_tur5/last.pth`) + Viterbi, 10 s pencere, 1 s adım. MAE_video: video başına MAE'lerin ortalaması (önceki raporlar ve Tablo 3 bu tanımı kullanır); MAE_pencere: bütün pencerelerin ortalaması. MAE_kişi: kişi başına ortalama mutlak hata; GA: kişiler üzerinden küme bootstrap %95 (10 000). Bland–Altman pencere düzeyinde (uyum sınırları pencereler bağımsız sayıldığından iyimser). Uygulama satırı: v20, sahte kamera, referans `t_dalga`'ya göre.

| küme                    |   kişi |   video |   pencere |   MAE_video |   MAE_pencere |   MAE_kişi |   GA_alt |   GA_üst |   RMSE |    r |   ≤5BPM% |   BA_sapma |   BA_alt |   BA_üst |
|:------------------------|-------:|--------:|----------:|------------:|--------------:|-----------:|---------:|---------:|-------:|-----:|---------:|-----------:|---------:|---------:|
| Ana test                |     18 |      28 |      3798 |        1.1  |          0.93 |       1.23 |     0.69 |     1.91 |   2.71 | 0.98 |    96.81 |       0.25 |    -5.04 |     5.54 |
| Telefon / yan USB       |     10 |      28 |      4746 |        1.64 |          1.64 |       1.69 |     1.06 |     2.46 |   3.81 | 0.96 |    92.84 |      -0.12 |    -7.58 |     7.34 |
| Uygulama v20 (60 kesit) |     10 |      60 |      1488 |        1.78 |          1.79 |       1.78 |     0.84 |     3.21 |   4.54 | 0.95 |    93.21 |      -0.08 |    -8.99 |     8.83 |
| Ana test — MCD önden    |     10 |      20 |      3395 |        0.86 |          0.86 |       0.86 |     0.43 |     1.53 |   2.52 | 0.98 |    97.26 |       0.19 |    -4.73 |     5.11 |
| Ana test — UBFC         |      8 |       8 |       403 |        1.7  |          1.56 |       1.7  |     0.73 |     2.94 |   3.98 | 0.93 |    93.05 |       0.73 |    -6.94 |     8.41 |

![Bland–Altman](sekil_bland_altman.png)
