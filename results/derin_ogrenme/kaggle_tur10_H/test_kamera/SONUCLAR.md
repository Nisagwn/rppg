# FacePhys ince ayarlı (10. tur H) — Test Sonuçları

FacePhys (Tang vd., NeurIPS 2026; FacePhys Academic Community License, https://facephys.com) resmî RLAP ağırlığından ince ayarlandı. Eğitimde yalnızca test **dışı** kişiler kullanıldı; test kümesi `test_kamera`. Test kişileri eğitim ve doğrulamada hiç kullanılmadı.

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

## Ortalama MAE (BPM) — 28 test videosu

| Yöntem | MCD dinlenme (USB) | MCD dinlenme (telefon) | MCD egzersiz (USB) | MCD egzersiz (telefon) | Hepsi | ≤5 BPM % | Medyan |
|---|---:|---:|---:|---:|---:|---:|---:|
| 5. tur+Viterbi | 2.30 | 2.16 | 1.09 | 1.07 | 1.64 | 92.84 | 0.97 |
| 7. tur C son epoch+Viterbi | 2.19 | 2.83 | 1.40 | 1.30 | 1.96 | 91.26 | 1.04 |
| 5. tur | 3.71 | 3.89 | 1.69 | 1.64 | 2.74 | 89.59 | 1.05 |
| FacePhys ince ayarlı (10. tur H)+Viterbi | 3.13 | 3.96 | 2.48 | 2.18 | 2.97 | 85.92 | 1.49 |
| H en iyi epoch+Viterbi | 3.43 | 3.87 | 2.63 | 2.16 | 3.00 | 85.71 | 1.52 |
| 7. tur C son epoch | 4.25 | 4.11 | 1.96 | 2.26 | 3.17 | 87.23 | 1.53 |
| H en iyi epoch | 3.96 | 4.85 | 3.44 | 3.27 | 3.92 | 81.83 | 2.04 |
| FacePhys ince ayarlı (10. tur H) | 4.22 | 5.28 | 3.02 | 3.28 | 4.05 | 81.79 | 2.06 |
| FacePhys hazır (RLAP)+Viterbi | 6.86 | 6.74 | 7.20 | 4.24 | 5.93 | 65.80 | 5.43 |
| FactorizePhys PURE (hazır)+Viterbi | 6.37 | 8.43 | 9.07 | 6.83 | 7.58 | 59.21 | 5.43 |
| FacePhys hazır (RLAP) | 9.26 | 10.52 | 10.42 | 7.98 | 9.37 | 59.08 | 8.88 |
| FactorizePhys PURE (hazır) | 9.80 | 13.27 | 14.16 | 11.43 | 12.12 | 49.59 | 11.12 |
| POS (yüz kırpıntısı)+Viterbi | 12.29 | 14.25 | 15.67 | 18.53 | 15.63 | 33.05 | 13.66 |
| POS (yüz kırpıntısı) | 16.01 | 16.31 | 20.23 | 18.43 | 17.58 | 31.97 | 16.41 |

## Referans etiketi temiz test videoları (28/28)

Referans sensör sinyalinin ≥%80'i iyi olan videolar (`scripts/dl_quality.py`: SNR ≥ 0 dB, nabız 40–180, sıçrama yok). Çıkarılanlar: .

| Yöntem | MCD dinlenme (USB) | MCD dinlenme (telefon) | MCD egzersiz (USB) | MCD egzersiz (telefon) | Hepsi | ≤5 BPM % | Medyan |
|---|---:|---:|---:|---:|---:|---:|---:|
| 5. tur+Viterbi | 2.30 | 2.16 | 1.09 | 1.07 | 1.64 | 92.84 | 0.97 |
| 7. tur C son epoch+Viterbi | 2.19 | 2.83 | 1.40 | 1.30 | 1.96 | 91.26 | 1.04 |
| 5. tur | 3.71 | 3.89 | 1.69 | 1.64 | 2.74 | 89.59 | 1.05 |
| FacePhys ince ayarlı (10. tur H)+Viterbi | 3.13 | 3.96 | 2.48 | 2.18 | 2.97 | 85.92 | 1.49 |
| H en iyi epoch+Viterbi | 3.43 | 3.87 | 2.63 | 2.16 | 3.00 | 85.71 | 1.52 |
| 7. tur C son epoch | 4.25 | 4.11 | 1.96 | 2.26 | 3.17 | 87.23 | 1.53 |
| H en iyi epoch | 3.96 | 4.85 | 3.44 | 3.27 | 3.92 | 81.83 | 2.04 |
| FacePhys ince ayarlı (10. tur H) | 4.22 | 5.28 | 3.02 | 3.28 | 4.05 | 81.79 | 2.06 |
| FacePhys hazır (RLAP)+Viterbi | 6.86 | 6.74 | 7.20 | 4.24 | 5.93 | 65.80 | 5.43 |
| FactorizePhys PURE (hazır)+Viterbi | 6.37 | 8.43 | 9.07 | 6.83 | 7.58 | 59.21 | 5.43 |
| FacePhys hazır (RLAP) | 9.26 | 10.52 | 10.42 | 7.98 | 9.37 | 59.08 | 8.88 |
| FactorizePhys PURE (hazır) | 9.80 | 13.27 | 14.16 | 11.43 | 12.12 | 49.59 | 11.12 |
| POS (yüz kırpıntısı)+Viterbi | 12.29 | 14.25 | 15.67 | 18.53 | 15.63 | 33.05 | 13.66 |
| POS (yüz kırpıntısı) | 16.01 | 16.31 | 20.23 | 18.43 | 17.58 | 31.97 | 16.41 |

Ayrıntı: `test_sonuclari.csv` (video × yöntem), `test_ozet.csv`, `gecmis.json` (epoch geçmişi).
Yeniden üretmek: `scripts/dl_prepare.py` → `scripts/dl_train.py` → `scripts/dl_evaluate.py` (ya da hepsi: `scripts/dl_pipeline.py`).

<img width="320" alt="FacePhys logosu" src="https://github.com/user-attachments/assets/f5f7529c-6242-4e48-94a2-b48b2fba34f2" />
