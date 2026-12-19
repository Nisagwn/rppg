# FacePhys ince ayarlı (10. tur H) — Test Sonuçları

FacePhys (Tang vd., NeurIPS 2026; FacePhys Academic Community License, https://facephys.com) resmî RLAP ağırlığından ince ayarlandı. Eğitimde yalnızca test **dışı** kişiler kullanıldı; test kümesi `test_vipl`. Test kişileri eğitim ve doğrulamada hiç kullanılmadı.

## Eğitim verisi

- 4202 video, 720 kişi, 49.0 saat (yüz bulunma oranı <%50 olan 561 video çıkarıldı)
- MCD: 3006 video (3 kamera: önden webcam, sol USB, sağ telefon; dinlenme + egzersiz sonrası), video başına ilk 45 s
- UBFC: 34 denek
- PURE: 58 oturum (10 kişi × 6 hareket senaryosu; HF kopyası)
- VIPL-HR (source1/3): 1104 video (etiket model tabanlı video başına hizalandı; hizalı korelasyonu zayıf olanlar eğitimde çıkarıldı)
- Ön işleme toolbox ile aynı (Haar ×1.5, 30 karede bir tespit, 72×72, ham kare); hepsi 30 fps'e yeniden örneklendi
- MCD parmak PPG'si UBFC/PURE'a göre ters işaretli (ön-eğitimli model çıktısıyla korelasyon ≈ −0.75, gecikme ≈ 0); eğitimde ters çevrildi
- Artırma: yatay çevirme, hız 0.8–1.25× (HR aralığını genişletir), parlaklık ×0.8–1.2
- Kayıp: negatif Pearson; AdamW, cosine öğrenme oranı, karışık hassasiyet (float16)
- Seçim: en iyi epoch doğrulama kişilerinde pencere MAE (argmax) ile

Eğitim: 80 epoch (300 adım × 4 parça, 320 kare). Doğrulama MAE: başlangıç 4.30 → en iyi 1.60 BPM (epoch 53).

## Ortalama MAE (BPM) — 282 test videosu

| Yöntem | VIPL (source1) | VIPL (source3) | Hepsi | ≤5 BPM % | Medyan |
|---|---:|---:|---:|---:|---:|
| H en iyi epoch+Viterbi | 3.48 | 3.27 | 3.37 | 84.45 | 1.26 |
| FacePhys ince ayarlı (10. tur H)+Viterbi | 3.49 | 3.26 | 3.37 | 84.21 | 1.27 |
| 7. tur C son epoch+Viterbi | 3.64 | 3.50 | 3.57 | 83.05 | 1.18 |
| H en iyi epoch | 4.04 | 3.65 | 3.83 | 82.66 | 1.38 |
| FacePhys ince ayarlı (10. tur H) | 4.06 | 3.81 | 3.93 | 82.64 | 1.35 |
| FacePhys hazır (RLAP)+Viterbi | 3.55 | 4.59 | 4.10 | 80.96 | 1.47 |
| FactorizePhys PURE (hazır)+Viterbi | 4.24 | 4.80 | 4.53 | 77.47 | 1.47 |
| POS (yüz kırpıntısı)+Viterbi | 5.61 | 4.10 | 4.81 | 76.07 | 1.57 |
| 7. tur C son epoch | 5.43 | 5.03 | 5.22 | 78.71 | 1.56 |
| 5. tur+Viterbi | 5.34 | 5.13 | 5.23 | 75.57 | 1.76 |
| FacePhys hazır (RLAP) | 4.55 | 6.75 | 5.71 | 77.68 | 1.88 |
| FactorizePhys PURE (hazır) | 6.13 | 6.41 | 6.28 | 73.53 | 3.18 |
| POS (yüz kırpıntısı) | 8.29 | 7.16 | 7.69 | 70.04 | 4.60 |
| 5. tur | 8.09 | 8.46 | 8.28 | 69.98 | 4.68 |

## Referans etiketi temiz test videoları (275/282)

Referans sensör sinyalinin ≥%80'i iyi olan videolar (`scripts/dl_quality.py`: SNR ≥ 0 dB, nabız 40–180, sıçrama yok). Çıkarılanlar: p10_v3_source1 (iyi %40, SNR -0.6 dB), p10_v3_source3 (iyi %40, SNR -0.8 dB), p35_v7_source1 (iyi %76, SNR 2.2 dB), p35_v7_source3 (iyi %76, SNR 2.2 dB), p40_v3_source1 (iyi %60, SNR 4.8 dB), p40_v3_source3 (iyi %60, SNR 4.8 dB), p45_v3_source3 (iyi %66, SNR 4.2 dB).

| Yöntem | VIPL (source1) | VIPL (source3) | Hepsi | ≤5 BPM % | Medyan |
|---|---:|---:|---:|---:|---:|
| H en iyi epoch+Viterbi | 3.27 | 2.99 | 3.12 | 85.17 | 1.24 |
| FacePhys ince ayarlı (10. tur H)+Viterbi | 3.28 | 3.04 | 3.15 | 84.87 | 1.21 |
| 7. tur C son epoch+Viterbi | 3.34 | 3.23 | 3.28 | 83.71 | 1.18 |
| H en iyi epoch | 3.79 | 3.40 | 3.59 | 83.37 | 1.31 |
| FacePhys ince ayarlı (10. tur H) | 3.82 | 3.57 | 3.69 | 83.36 | 1.30 |
| FacePhys hazır (RLAP)+Viterbi | 3.36 | 4.40 | 3.91 | 81.70 | 1.39 |
| FactorizePhys PURE (hazır)+Viterbi | 3.98 | 4.60 | 4.31 | 78.23 | 1.42 |
| POS (yüz kırpıntısı)+Viterbi | 5.49 | 3.82 | 4.60 | 76.96 | 1.53 |
| 7. tur C son epoch | 5.16 | 4.81 | 4.98 | 79.29 | 1.52 |
| 5. tur+Viterbi | 5.12 | 4.87 | 4.99 | 76.23 | 1.67 |
| FacePhys hazır (RLAP) | 4.31 | 6.44 | 5.43 | 78.49 | 1.73 |
| FactorizePhys PURE (hazır) | 5.82 | 6.14 | 5.99 | 74.37 | 3.06 |
| POS (yüz kırpıntısı) | 8.18 | 6.54 | 7.32 | 70.85 | 4.20 |
| 5. tur | 7.88 | 8.23 | 8.07 | 70.72 | 4.29 |

Ayrıntı: `test_sonuclari.csv` (video × yöntem), `test_ozet.csv`, `gecmis.json` (epoch geçmişi).
Yeniden üretmek: `scripts/dl_prepare.py` → `scripts/dl_train.py` → `scripts/dl_evaluate.py` (ya da hepsi: `scripts/dl_pipeline.py`).

<img width="320" alt="FacePhys logosu" src="https://github.com/user-attachments/assets/f5f7529c-6242-4e48-94a2-b48b2fba34f2" />
