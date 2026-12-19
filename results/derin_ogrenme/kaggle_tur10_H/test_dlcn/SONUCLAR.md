# FacePhys ince ayarlı (10. tur H) — Test Sonuçları

FacePhys (Tang vd., NeurIPS 2026; FacePhys Academic Community License, https://facephys.com) resmî RLAP ağırlığından ince ayarlandı. Eğitimde yalnızca test **dışı** kişiler kullanıldı; test kümesi `test_dlcn`. Test kişileri eğitim ve doğrulamada hiç kullanılmadı.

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

## Ortalama MAE (BPM) — 152 test videosu

| Yöntem | DLCN gece dinlenme | DLCN gece egzersiz | Hepsi | ≤5 BPM % | Medyan |
|---|---:|---:|---:|---:|---:|
| FacePhys ince ayarlı (10. tur H)+Viterbi | 1.55 | 3.28 | 2.42 | 92.04 | 0.85 |
| FacePhys hazır (RLAP)+Viterbi | 1.56 | 3.29 | 2.43 | 91.73 | 0.94 |
| H en iyi epoch+Viterbi | 1.79 | 3.25 | 2.52 | 92.01 | 0.84 |
| 5. tur+Viterbi | 1.93 | 3.73 | 2.83 | 87.72 | 1.10 |
| 7. tur C son epoch+Viterbi | 1.88 | 3.91 | 2.90 | 88.60 | 1.03 |
| FacePhys ince ayarlı (10. tur H) | 1.99 | 4.11 | 3.05 | 90.41 | 0.94 |
| H en iyi epoch | 2.01 | 4.44 | 3.23 | 90.19 | 0.93 |
| FacePhys hazır (RLAP) | 2.50 | 5.05 | 3.77 | 87.97 | 1.19 |
| 7. tur C son epoch | 3.17 | 5.65 | 4.41 | 84.81 | 1.61 |
| FactorizePhys PURE (hazır)+Viterbi | 2.58 | 6.59 | 4.58 | 82.86 | 1.31 |
| 5. tur | 3.80 | 6.06 | 4.93 | 82.46 | 2.15 |
| FactorizePhys PURE (hazır) | 4.88 | 8.08 | 6.48 | 77.04 | 3.10 |
| POS (yüz kırpıntısı)+Viterbi | 5.99 | 14.71 | 10.35 | 68.42 | 2.56 |
| POS (yüz kırpıntısı) | 9.04 | 15.26 | 12.15 | 64.25 | 7.82 |

## Referans etiketi temiz test videoları (152/152)

Referans sensör sinyalinin ≥%80'i iyi olan videolar (`scripts/dl_quality.py`: SNR ≥ 0 dB, nabız 40–180, sıçrama yok). Çıkarılanlar: .

| Yöntem | DLCN gece dinlenme | DLCN gece egzersiz | Hepsi | ≤5 BPM % | Medyan |
|---|---:|---:|---:|---:|---:|
| FacePhys ince ayarlı (10. tur H)+Viterbi | 1.55 | 3.28 | 2.42 | 92.04 | 0.85 |
| FacePhys hazır (RLAP)+Viterbi | 1.56 | 3.29 | 2.43 | 91.73 | 0.94 |
| H en iyi epoch+Viterbi | 1.79 | 3.25 | 2.52 | 92.01 | 0.84 |
| 5. tur+Viterbi | 1.93 | 3.73 | 2.83 | 87.72 | 1.10 |
| 7. tur C son epoch+Viterbi | 1.88 | 3.91 | 2.90 | 88.60 | 1.03 |
| FacePhys ince ayarlı (10. tur H) | 1.99 | 4.11 | 3.05 | 90.41 | 0.94 |
| H en iyi epoch | 2.01 | 4.44 | 3.23 | 90.19 | 0.93 |
| FacePhys hazır (RLAP) | 2.50 | 5.05 | 3.77 | 87.97 | 1.19 |
| 7. tur C son epoch | 3.17 | 5.65 | 4.41 | 84.81 | 1.61 |
| FactorizePhys PURE (hazır)+Viterbi | 2.58 | 6.59 | 4.58 | 82.86 | 1.31 |
| 5. tur | 3.80 | 6.06 | 4.93 | 82.46 | 2.15 |
| FactorizePhys PURE (hazır) | 4.88 | 8.08 | 6.48 | 77.04 | 3.10 |
| POS (yüz kırpıntısı)+Viterbi | 5.99 | 14.71 | 10.35 | 68.42 | 2.56 |
| POS (yüz kırpıntısı) | 9.04 | 15.26 | 12.15 | 64.25 | 7.82 |

Ayrıntı: `test_sonuclari.csv` (video × yöntem), `test_ozet.csv`, `gecmis.json` (epoch geçmişi).
Yeniden üretmek: `scripts/dl_prepare.py` → `scripts/dl_train.py` → `scripts/dl_evaluate.py` (ya da hepsi: `scripts/dl_pipeline.py`).

<img width="320" alt="FacePhys logosu" src="https://github.com/user-attachments/assets/f5f7529c-6242-4e48-94a2-b48b2fba34f2" />
