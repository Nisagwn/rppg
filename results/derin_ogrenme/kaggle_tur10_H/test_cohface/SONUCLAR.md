# FacePhys ince ayarlı (10. tur H) — Test Sonuçları

FacePhys (Tang vd., NeurIPS 2026; FacePhys Academic Community License, https://facephys.com) resmî RLAP ağırlığından ince ayarlandı. Eğitimde yalnızca test **dışı** kişiler kullanıldı; test kümesi `test_cohface`. Test kişileri eğitim ve doğrulamada hiç kullanılmadı.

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

## Ortalama MAE (BPM) — 32 test videosu

| Yöntem | COHFACE | Hepsi | ≤5 BPM % | Medyan |
|---|---:|---:|---:|---:|
| 5. tur+Viterbi | 1.37 | 1.37 | 94.64 | 0.80 |
| FacePhys ince ayarlı (10. tur H)+Viterbi | 1.44 | 1.44 | 95.68 | 1.11 |
| H en iyi epoch+Viterbi | 1.52 | 1.52 | 94.79 | 1.02 |
| 5. tur | 1.53 | 1.53 | 93.90 | 0.84 |
| 7. tur C son epoch | 1.55 | 1.55 | 94.35 | 0.87 |
| FacePhys ince ayarlı (10. tur H) | 1.61 | 1.61 | 94.49 | 1.14 |
| 7. tur C son epoch+Viterbi | 1.66 | 1.66 | 92.86 | 0.86 |
| H en iyi epoch | 1.70 | 1.70 | 93.75 | 1.06 |
| FacePhys hazır (RLAP)+Viterbi | 5.77 | 5.77 | 68.15 | 4.00 |
| FacePhys hazır (RLAP) | 6.62 | 6.62 | 67.26 | 5.18 |
| FactorizePhys PURE (hazır)+Viterbi | 9.29 | 9.29 | 49.55 | 7.65 |
| POS (yüz kırpıntısı)+Viterbi | 12.12 | 12.12 | 33.33 | 10.92 |
| FactorizePhys PURE (hazır) | 12.67 | 12.67 | 43.75 | 11.60 |
| POS (yüz kırpıntısı) | 13.78 | 13.78 | 36.90 | 14.16 |

## Referans etiketi temiz test videoları (32/32)

Referans sensör sinyalinin ≥%80'i iyi olan videolar (`scripts/dl_quality.py`: SNR ≥ 0 dB, nabız 40–180, sıçrama yok). Çıkarılanlar: .

| Yöntem | COHFACE | Hepsi | ≤5 BPM % | Medyan |
|---|---:|---:|---:|---:|
| 5. tur+Viterbi | 1.37 | 1.37 | 94.64 | 0.80 |
| FacePhys ince ayarlı (10. tur H)+Viterbi | 1.44 | 1.44 | 95.68 | 1.11 |
| H en iyi epoch+Viterbi | 1.52 | 1.52 | 94.79 | 1.02 |
| 5. tur | 1.53 | 1.53 | 93.90 | 0.84 |
| 7. tur C son epoch | 1.55 | 1.55 | 94.35 | 0.87 |
| FacePhys ince ayarlı (10. tur H) | 1.61 | 1.61 | 94.49 | 1.14 |
| 7. tur C son epoch+Viterbi | 1.66 | 1.66 | 92.86 | 0.86 |
| H en iyi epoch | 1.70 | 1.70 | 93.75 | 1.06 |
| FacePhys hazır (RLAP)+Viterbi | 5.77 | 5.77 | 68.15 | 4.00 |
| FacePhys hazır (RLAP) | 6.62 | 6.62 | 67.26 | 5.18 |
| FactorizePhys PURE (hazır)+Viterbi | 9.29 | 9.29 | 49.55 | 7.65 |
| POS (yüz kırpıntısı)+Viterbi | 12.12 | 12.12 | 33.33 | 10.92 |
| FactorizePhys PURE (hazır) | 12.67 | 12.67 | 43.75 | 11.60 |
| POS (yüz kırpıntısı) | 13.78 | 13.78 | 36.90 | 14.16 |

Ayrıntı: `test_sonuclari.csv` (video × yöntem), `test_ozet.csv`, `gecmis.json` (epoch geçmişi).
Yeniden üretmek: `scripts/dl_prepare.py` → `scripts/dl_train.py` → `scripts/dl_evaluate.py` (ya da hepsi: `scripts/dl_pipeline.py`).

<img width="320" alt="FacePhys logosu" src="https://github.com/user-attachments/assets/f5f7529c-6242-4e48-94a2-b48b2fba34f2" />
