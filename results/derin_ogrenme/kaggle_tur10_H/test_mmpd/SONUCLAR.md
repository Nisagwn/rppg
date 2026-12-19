# FacePhys ince ayarlı (10. tur H) — Test Sonuçları

FacePhys (Tang vd., NeurIPS 2026; FacePhys Academic Community License, https://facephys.com) resmî RLAP ağırlığından ince ayarlandı. Eğitimde yalnızca test **dışı** kişiler kullanıldı; test kümesi `test_mmpd`. Test kişileri eğitim ve doğrulamada hiç kullanılmadı.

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

## Ortalama MAE (BPM) — 115 test videosu

| Yöntem | MMPD (telefon) | Hepsi | ≤5 BPM % | Medyan |
|---|---:|---:|---:|---:|
| H en iyi epoch+Viterbi | 11.39 | 11.39 | 62.10 | 5.94 |
| FacePhys ince ayarlı (10. tur H)+Viterbi | 11.46 | 11.46 | 61.58 | 5.26 |
| FacePhys hazır (RLAP)+Viterbi | 11.65 | 11.65 | 58.23 | 6.37 |
| H en iyi epoch | 12.45 | 12.45 | 59.20 | 7.51 |
| 5. tur+Viterbi | 12.65 | 12.65 | 56.77 | 6.74 |
| 7. tur C son epoch+Viterbi | 12.80 | 12.80 | 56.24 | 7.08 |
| FacePhys ince ayarlı (10. tur H) | 12.82 | 12.82 | 58.45 | 9.05 |
| FactorizePhys PURE (hazır)+Viterbi | 13.71 | 13.71 | 55.18 | 6.56 |
| FacePhys hazır (RLAP) | 15.06 | 15.06 | 51.44 | 11.38 |
| 7. tur C son epoch | 15.35 | 15.35 | 50.56 | 12.27 |
| FactorizePhys PURE (hazır) | 16.38 | 16.38 | 48.33 | 12.81 |
| 5. tur | 16.85 | 16.85 | 49.29 | 14.28 |
| POS (yüz kırpıntısı)+Viterbi | 18.75 | 18.75 | 40.38 | 14.52 |
| POS (yüz kırpıntısı) | 20.66 | 20.66 | 36.21 | 17.75 |

## Referans etiketi temiz test videoları (110/115)

Referans sensör sinyalinin ≥%80'i iyi olan videolar (`scripts/dl_quality.py`: SNR ≥ 0 dB, nabız 40–180, sıçrama yok). Çıkarılanlar: p10_16 (iyi %40, SNR 0.4 dB), p15_11 (iyi %17, SNR -1.8 dB), p15_15 (iyi %70, SNR 1.7 dB), p15_7 (iyi %70, SNR 0.6 dB), p5_19 (iyi %0, SNR -2.0 dB).

| Yöntem | MMPD (telefon) | Hepsi | ≤5 BPM % | Medyan |
|---|---:|---:|---:|---:|
| H en iyi epoch+Viterbi | 10.42 | 10.42 | 64.51 | 5.33 |
| FacePhys ince ayarlı (10. tur H)+Viterbi | 10.47 | 10.47 | 63.96 | 4.70 |
| FacePhys hazır (RLAP)+Viterbi | 10.65 | 10.65 | 60.58 | 5.88 |
| H en iyi epoch | 11.39 | 11.39 | 61.49 | 6.68 |
| 5. tur+Viterbi | 11.48 | 11.48 | 59.07 | 6.23 |
| FacePhys ince ayarlı (10. tur H) | 11.72 | 11.72 | 60.71 | 8.18 |
| 7. tur C son epoch+Viterbi | 11.79 | 11.79 | 58.20 | 6.75 |
| FactorizePhys PURE (hazır)+Viterbi | 12.94 | 12.94 | 56.85 | 6.25 |
| FacePhys hazır (RLAP) | 14.02 | 14.02 | 53.55 | 11.01 |
| 7. tur C son epoch | 14.43 | 14.43 | 52.45 | 11.54 |
| FactorizePhys PURE (hazır) | 15.52 | 15.52 | 50.02 | 12.50 |
| 5. tur | 15.83 | 15.83 | 51.16 | 13.88 |
| POS (yüz kırpıntısı)+Viterbi | 18.13 | 18.13 | 41.98 | 13.07 |
| POS (yüz kırpıntısı) | 20.06 | 20.06 | 37.44 | 17.73 |

Ayrıntı: `test_sonuclari.csv` (video × yöntem), `test_ozet.csv`, `gecmis.json` (epoch geçmişi).
Yeniden üretmek: `scripts/dl_prepare.py` → `scripts/dl_train.py` → `scripts/dl_evaluate.py` (ya da hepsi: `scripts/dl_pipeline.py`).

<img width="320" alt="FacePhys logosu" src="https://github.com/user-attachments/assets/f5f7529c-6242-4e48-94a2-b48b2fba34f2" />
