# FacePhys ince ayarlı (10. tur H) — Test Sonuçları

FacePhys (Wang vd., NeurIPS 2026; FacePhys Academic Community License, https://facephys.com) resmî RLAP ağırlığından ince ayarlandı. Eğitimde yalnızca test **dışı** kişiler kullanıldı; test kümesi `test`. Test kişileri eğitim ve doğrulamada hiç kullanılmadı.

**Karar (koşudan önce yazılan kurala göre): tur5'i geçmedi, uygulama modeli değişmez.** Telefon/USB'de 2,97'ye karşı 1,64 BPM
(kişi düzeyinde p = 0,004, kötü yönde). Bütün karşılaştırmalar: `wilcoxon.csv` (`scripts/tur10h_karsilastir.py`), yorum:
[docs/16](../../../docs/16_facephys_deneyi.md). Ağırlıklar lisans gereği depoda yok.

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

| Yöntem | UBFC | MCD dinlenme | MCD egzersiz | Hepsi | ≤5 BPM % | Medyan |
|---|---:|---:|---:|---:|---:|---:|
| 5. tur+Viterbi | 1.70 | 0.80 | 0.92 | 1.10 | 95.84 | 0.57 |
| 7. tur C son epoch+Viterbi | 1.63 | 0.76 | 1.26 | 1.19 | 95.57 | 0.54 |
| 7. tur C son epoch | 0.92 | 1.18 | 1.49 | 1.22 | 96.61 | 0.46 |
| 5. tur | 1.09 | 1.43 | 1.27 | 1.28 | 96.50 | 0.49 |
| FacePhys ince ayarlı (10. tur H) | 0.67 | 1.67 | 1.79 | 1.43 | 94.80 | 0.63 |
| H en iyi epoch | 0.66 | 1.59 | 1.90 | 1.44 | 94.76 | 0.63 |
| FacePhys ince ayarlı (10. tur H)+Viterbi | 1.39 | 1.44 | 1.53 | 1.46 | 93.98 | 0.64 |
| H en iyi epoch+Viterbi | 1.39 | 1.45 | 1.67 | 1.51 | 93.50 | 0.63 |
| FactorizePhys PURE (hazır)+Viterbi | 1.42 | 2.19 | 3.88 | 2.57 | 88.94 | 1.07 |
| FacePhys hazır (RLAP)+Viterbi | 1.77 | 3.07 | 3.23 | 2.76 | 87.97 | 1.00 |
| FactorizePhys PURE (hazır) | 1.00 | 3.42 | 4.78 | 3.21 | 88.56 | 1.33 |
| POS tüm yüz+Viterbi | 2.04 | 3.69 | 4.59 | 3.54 | 88.70 | 1.16 |
| FacePhys hazır (RLAP) | 0.80 | 4.39 | 6.01 | 3.94 | 87.52 | 1.08 |
| POS (yüz kırpıntısı)+Viterbi | 1.74 | 5.73 | 6.12 | 4.73 | 84.48 | 1.27 |
| POS ortalama+Viterbi | 1.96 | 4.09 | 7.60 | 4.73 | 85.54 | 1.38 |
| POS klasik (ortalama+argmax) | 1.68 | 5.77 | 7.87 | 5.35 | 84.18 | 2.43 |
| POS (yüz kırpıntısı) | 2.54 | 6.50 | 7.64 | 5.77 | 81.63 | 3.26 |

## Video bazında (ince ayarlı + Viterbi vs POS tüm yüz + Viterbi)

- 28 videonun 13'inde fark ≤0.5 BPM, 13'inde ince ayarlı model daha iyi, 2'inde daha kötü.

En zor 5 video (POS'a göre):

| Video | POS+Viterbi | PURE hazır+Viterbi | FacePhys ince ayarlı (10. tur H)+Viterbi |
|---|---:|---:|---:|
| 1097_FullHDwebcam_before | 23.17 | 9.10 | 6.65 |
| 1097_FullHDwebcam_after | 23.03 | 11.00 | 8.19 |
| 1107_FullHDwebcam_after | 14.53 | 19.98 | 1.16 |
| 1107_FullHDwebcam_before | 5.71 | 4.33 | 0.91 |
| subject4 | 4.87 | 3.86 | 3.87 |

## Referans etiketi temiz test videoları (26/28)

Referans sensör sinyalinin ≥%80'i iyi olan videolar (`scripts/dl_quality.py`: SNR ≥ 0 dB, nabız 40–180, sıçrama yok). Çıkarılanlar: subject3 (iyi %57, SNR 1.8 dB), subject4 (iyi %39, SNR -0.4 dB).

| Yöntem | UBFC | MCD dinlenme | MCD egzersiz | Hepsi | ≤5 BPM % | Medyan |
|---|---:|---:|---:|---:|---:|---:|
| 5. tur+Viterbi | 0.80 | 0.80 | 0.92 | 0.85 | 97.49 | 0.52 |
| 7. tur C son epoch+Viterbi | 0.70 | 0.76 | 1.26 | 0.94 | 97.20 | 0.51 |
| 7. tur C son epoch | 0.50 | 1.18 | 1.49 | 1.14 | 96.96 | 0.44 |
| 5. tur | 0.71 | 1.43 | 1.27 | 1.20 | 96.84 | 0.48 |
| FacePhys ince ayarlı (10. tur H)+Viterbi | 0.57 | 1.44 | 1.53 | 1.28 | 94.99 | 0.62 |
| H en iyi epoch+Viterbi | 0.57 | 1.45 | 1.67 | 1.33 | 94.47 | 0.62 |
| FacePhys ince ayarlı (10. tur H) | 0.49 | 1.67 | 1.79 | 1.44 | 94.69 | 0.60 |
| H en iyi epoch | 0.48 | 1.59 | 1.90 | 1.45 | 94.65 | 0.60 |
| FactorizePhys PURE (hazır)+Viterbi | 0.78 | 2.19 | 3.88 | 2.51 | 89.34 | 0.95 |
| FacePhys hazır (RLAP)+Viterbi | 0.72 | 3.07 | 3.23 | 2.59 | 89.25 | 0.98 |
| FactorizePhys PURE (hazır) | 0.73 | 3.42 | 4.78 | 3.32 | 88.15 | 1.15 |
| POS tüm yüz+Viterbi | 1.31 | 3.69 | 4.59 | 3.49 | 89.67 | 1.12 |
| FacePhys hazır (RLAP) | 0.55 | 4.39 | 6.01 | 4.13 | 87.00 | 1.01 |
| POS (yüz kırpıntısı)+Viterbi | 0.81 | 5.73 | 6.12 | 4.75 | 85.23 | 1.17 |
| POS ortalama+Viterbi | 1.29 | 4.09 | 7.60 | 4.79 | 86.34 | 1.32 |
| POS klasik (ortalama+argmax) | 1.29 | 5.77 | 7.87 | 5.54 | 84.10 | 2.16 |
| POS (yüz kırpıntısı) | 2.54 | 6.50 | 7.64 | 6.03 | 80.97 | 3.38 |

Ayrıntı: `test_sonuclari.csv` (video × yöntem), `test_ozet.csv`, `gecmis.json` (epoch geçmişi).
Yeniden üretmek: `scripts/dl_prepare.py` → `scripts/dl_train.py` → `scripts/dl_evaluate.py` (ya da hepsi: `scripts/dl_pipeline.py`).

<img width="320" alt="FacePhys logosu" src="https://github.com/user-attachments/assets/f5f7529c-6242-4e48-94a2-b48b2fba34f2" />
