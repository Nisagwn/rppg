# FactorizePhys sıfırdan (7. tur) — Test Sonuçları

FactorizePhys (rPPG-Toolbox) eğitildi (başlangıç ağırlıkları eğitim günlüğünde). Eğitimde yalnızca test **dışı** kişiler kullanıldı; test kümesi `test`. Test kişileri eğitim ve doğrulamada hiç kullanılmadı.

## Eğitim verisi

- 4152 video, 712 kişi, 48.4 saat (yüz bulunma oranı <%50 olan 558 video çıkarıldı)
- MCD: 2956 video (3 kamera: önden webcam, sol USB, sağ telefon; dinlenme + egzersiz sonrası), video başına ilk 45 s
- UBFC: 34 denek
- PURE: 58 oturum (10 kişi × 6 hareket senaryosu; HF kopyası)
- VIPL-HR (source1/3): 1104 video (etiket model tabanlı video başına hizalandı; hizalı korelasyonu zayıf olanlar eğitimde çıkarıldı)
- Ön işleme toolbox ile aynı (Haar ×1.5, 30 karede bir tespit, 72×72, ham kare); hepsi 30 fps'e yeniden örneklendi
- MCD parmak PPG'si UBFC/PURE'a göre ters işaretli (ön-eğitimli model çıktısıyla korelasyon ≈ −0.75, gecikme ≈ 0); eğitimde ters çevrildi
- Artırma: yatay çevirme, hız 0.8–1.25× (HR aralığını genişletir), parlaklık ×0.8–1.2
- Kayıp: negatif Pearson; AdamW, cosine öğrenme oranı
- Seçim: en iyi epoch doğrulama kişilerinde pencere MAE (argmax) ile

Eğitim: 143 epoch (500 adım × 8 parça). Doğrulama MAE: başlangıç 35.80 → en iyi 1.51 BPM (epoch 74).

## Ortalama MAE (BPM) — 28 test videosu

| Yöntem | UBFC | MCD dinlenme | MCD egzersiz | Hepsi | ≤5 BPM % | Medyan |
|---|---:|---:|---:|---:|---:|---:|
| 5. tur+Viterbi | 1.70 | 0.80 | 0.92 | 1.10 | 95.84 | 0.57 |
| 7. tur B en iyi epoch+Viterbi | 1.51 | 1.04 | 0.91 | 1.13 | 95.76 | 0.56 |
| 3. tur (uygulamadaki)+Viterbi | 1.70 | 0.90 | 0.90 | 1.13 | 95.50 | 0.55 |
| FactorizePhys sıfırdan (7. tur)+Viterbi | 1.63 | 0.76 | 1.26 | 1.19 | 95.57 | 0.54 |
| 7. tur B son epoch+Viterbi | 1.38 | 1.03 | 1.26 | 1.21 | 95.51 | 0.57 |
| FactorizePhys sıfırdan (7. tur) | 0.92 | 1.18 | 1.49 | 1.22 | 96.61 | 0.46 |
| C en iyi epoch+Viterbi | 1.56 | 0.85 | 1.35 | 1.23 | 95.41 | 0.54 |
| 5. tur | 1.09 | 1.43 | 1.27 | 1.28 | 96.50 | 0.49 |
| 3. tur (uygulamadaki) | 1.08 | 1.53 | 1.31 | 1.32 | 96.35 | 0.47 |
| C en iyi epoch | 0.94 | 1.41 | 1.61 | 1.34 | 96.46 | 0.50 |
| 7. tur B en iyi epoch | 1.06 | 1.58 | 1.49 | 1.40 | 96.20 | 0.53 |
| 7. tur B son epoch | 1.06 | 1.62 | 1.48 | 1.41 | 96.14 | 0.52 |
| FactorizePhys PURE (hazır)+Viterbi | 1.42 | 2.19 | 3.88 | 2.57 | 88.94 | 1.07 |
| FactorizePhys PURE (hazır) | 1.00 | 3.42 | 4.78 | 3.21 | 88.56 | 1.33 |
| POS tüm yüz+Viterbi | 2.04 | 3.69 | 4.59 | 3.54 | 88.70 | 1.16 |
| POS (yüz kırpıntısı)+Viterbi | 1.74 | 5.73 | 6.12 | 4.73 | 84.48 | 1.27 |
| POS ortalama+Viterbi | 1.96 | 4.09 | 7.60 | 4.73 | 85.54 | 1.38 |
| POS klasik (ortalama+argmax) | 1.68 | 5.77 | 7.87 | 5.35 | 84.18 | 2.43 |
| POS (yüz kırpıntısı) | 2.54 | 6.50 | 7.64 | 5.77 | 81.63 | 3.26 |

## Video bazında (ince ayarlı + Viterbi vs POS tüm yüz + Viterbi)

- 28 videonun 14'inde fark ≤0.5 BPM, 14'inde ince ayarlı model daha iyi, 0'inde daha kötü.

En zor 5 video (POS'a göre):

| Video | POS+Viterbi | PURE hazır+Viterbi | FactorizePhys sıfırdan (7. tur)+Viterbi |
|---|---:|---:|---:|
| 1097_FullHDwebcam_before | 23.17 | 9.10 | 2.03 |
| 1097_FullHDwebcam_after | 23.03 | 11.00 | 7.33 |
| 1107_FullHDwebcam_after | 14.53 | 19.98 | 0.71 |
| 1107_FullHDwebcam_before | 5.71 | 4.33 | 0.56 |
| subject4 | 4.87 | 3.86 | 5.00 |

## Referans etiketi temiz test videoları (26/28)

Referans sensör sinyalinin ≥%80'i iyi olan videolar (`scripts/dl_quality.py`: SNR ≥ 0 dB, nabız 40–180, sıçrama yok). Çıkarılanlar: subject3 (iyi %57, SNR 1.8 dB), subject4 (iyi %39, SNR -0.4 dB).

| Yöntem | UBFC | MCD dinlenme | MCD egzersiz | Hepsi | ≤5 BPM % | Medyan |
|---|---:|---:|---:|---:|---:|---:|
| 5. tur+Viterbi | 0.80 | 0.80 | 0.92 | 0.85 | 97.49 | 0.52 |
| 3. tur (uygulamadaki)+Viterbi | 0.79 | 0.90 | 0.90 | 0.87 | 97.13 | 0.53 |
| 7. tur B en iyi epoch+Viterbi | 0.66 | 1.04 | 0.91 | 0.90 | 97.26 | 0.53 |
| FactorizePhys sıfırdan (7. tur)+Viterbi | 0.70 | 0.76 | 1.26 | 0.94 | 97.20 | 0.51 |
| C en iyi epoch+Viterbi | 0.62 | 0.85 | 1.35 | 0.99 | 97.03 | 0.53 |
| 7. tur B son epoch+Viterbi | 0.66 | 1.03 | 1.26 | 1.03 | 96.76 | 0.53 |
| FactorizePhys sıfırdan (7. tur) | 0.50 | 1.18 | 1.49 | 1.14 | 96.96 | 0.44 |
| 5. tur | 0.71 | 1.43 | 1.27 | 1.20 | 96.84 | 0.48 |
| 3. tur (uygulamadaki) | 0.70 | 1.53 | 1.31 | 1.25 | 96.68 | 0.46 |
| C en iyi epoch | 0.52 | 1.41 | 1.61 | 1.28 | 96.80 | 0.49 |
| 7. tur B en iyi epoch | 0.62 | 1.58 | 1.49 | 1.33 | 96.60 | 0.51 |
| 7. tur B son epoch | 0.62 | 1.62 | 1.48 | 1.33 | 96.53 | 0.51 |
| FactorizePhys PURE (hazır)+Viterbi | 0.78 | 2.19 | 3.88 | 2.51 | 89.34 | 0.95 |
| FactorizePhys PURE (hazır) | 0.73 | 3.42 | 4.78 | 3.32 | 88.15 | 1.15 |
| POS tüm yüz+Viterbi | 1.31 | 3.69 | 4.59 | 3.49 | 89.67 | 1.12 |
| POS (yüz kırpıntısı)+Viterbi | 0.81 | 5.73 | 6.12 | 4.75 | 85.23 | 1.17 |
| POS ortalama+Viterbi | 1.29 | 4.09 | 7.60 | 4.79 | 86.34 | 1.32 |
| POS klasik (ortalama+argmax) | 1.29 | 5.77 | 7.87 | 5.54 | 84.10 | 2.16 |
| POS (yüz kırpıntısı) | 2.54 | 6.50 | 7.64 | 6.03 | 80.97 | 3.38 |

Ayrıntı: `test_sonuclari.csv` (video × yöntem), `test_ozet.csv`, `gecmis.json` (epoch geçmişi).
Yeniden üretmek: `scripts/dl_prepare.py` → `scripts/dl_train.py` → `scripts/dl_evaluate.py` (ya da hepsi: `scripts/dl_pipeline.py`).


## Eşleştirilmiş Wilcoxon (son epoch + Viterbi)

`scripts/tur7c_karsilastir.py`; p değerleri çoklu karşılaştırma için düzeltilmemiştir. Yorum ve sınırlar: araştırma günlüğü 3.28.

| test        | karşılaştırma    |   video |   kişi |     C |   diğer |   C iyi (>0,5) |   C kötü (>0,5) |   p video |   p kişi |
|:------------|:-----------------|--------:|-------:|------:|--------:|---------------:|----------------:|----------:|---------:|
| Ana test    | C / tur5         |      28 |     18 |  1.19 |    1.1  |              1 |               1 |  0.552    | 0.865    |
| Ana test    | C / PURE hazır   |      28 |     18 |  1.19 |    2.57 |              9 |               2 |  0.000135 | 0.0159   |
| Ana test    | C / 7B son epoch |      28 |     18 |  1.19 |    1.21 |              1 |               2 |  0.0232   | 0.0987   |
| Telefon/USB | C / tur5         |      28 |     10 |  1.96 |    1.64 |              1 |               7 |  0.00129  | 0.0645   |
| Telefon/USB | C / PURE hazır   |      28 |     10 |  1.96 |    7.58 |             27 |               0 |  7.45e-09 | 0.00195  |
| Telefon/USB | C / 7B son epoch |      28 |     10 |  1.96 |    2.27 |              4 |               2 |  0.0815   | 0.232    |
| VIPL        | C / tur5         |     282 |     21 |  3.57 |    5.23 |             83 |              23 |  9.92e-14 | 9.54e-07 |
| VIPL        | C / PURE hazır   |     282 |     21 |  3.57 |    4.53 |             71 |              31 |  1.66e-09 | 0.00118  |
| VIPL        | C / 7B son epoch |     282 |     21 |  3.57 |    3.59 |             41 |              38 |  0.916    | 1        |
| MMPD        | C / tur5         |     115 |      6 | 12.8  |   12.6  |             31 |              40 |  0.201    | 0.688    |
| MMPD        | C / PURE hazır   |     115 |      6 | 12.8  |   13.7  |             53 |              31 |  0.0392   | 0.156    |
| MMPD        | C / 7B son epoch |     115 |      6 | 12.8  |   13.3  |             29 |              36 |  0.401    | 0.438    |
| DLCN        | C / tur5         |     152 |     19 |  2.9  |    2.83 |             18 |              15 |  0.256    | 0.984    |
| DLCN        | C / PURE hazır   |     152 |     19 |  2.9  |    4.58 |             46 |              16 |  4.94e-06 | 9.54e-05 |
| DLCN        | C / 7B son epoch |     152 |     19 |  2.9  |    1.63 |              3 |              40 |  2.9e-13  | 0.00079  |
| COHFACE     | C / tur5         |      32 |      8 |  1.66 |    1.37 |              1 |               3 |  0.0216   | 0.312    |
| COHFACE     | C / PURE hazır   |      32 |      8 |  1.66 |    9.29 |             28 |               2 |  4.98e-07 | 0.00781  |
| COHFACE     | C / 7B son epoch |      32 |      8 |  1.66 |    1.52 |              2 |               3 |  0.599    | 1        |
