# FactorizePhys sıfırdan (7. tur) — Test Sonuçları

FactorizePhys (rPPG-Toolbox) eğitildi (başlangıç ağırlıkları eğitim günlüğünde). Eğitimde yalnızca test **dışı** kişiler kullanıldı; test kümesi `test_cohface`. Test kişileri eğitim ve doğrulamada hiç kullanılmadı.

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

## Ortalama MAE (BPM) — 32 test videosu

| Yöntem | COHFACE | Hepsi | ≤5 BPM % | Medyan |
|---|---:|---:|---:|---:|
| 5. tur+Viterbi | 1.37 | 1.37 | 94.64 | 0.80 |
| 3. tur (uygulamadaki)+Viterbi | 1.37 | 1.37 | 94.64 | 0.87 |
| 7. tur B son epoch+Viterbi | 1.52 | 1.52 | 92.11 | 0.86 |
| C en iyi epoch+Viterbi | 1.53 | 1.53 | 93.60 | 0.90 |
| 7. tur B en iyi epoch+Viterbi | 1.53 | 1.53 | 92.11 | 0.85 |
| 5. tur | 1.53 | 1.53 | 93.90 | 0.84 |
| FactorizePhys sıfırdan (7. tur) | 1.55 | 1.55 | 94.35 | 0.87 |
| FactorizePhys sıfırdan (7. tur)+Viterbi | 1.66 | 1.66 | 92.86 | 0.86 |
| 3. tur (uygulamadaki) | 1.69 | 1.69 | 93.01 | 0.93 |
| C en iyi epoch | 1.85 | 1.85 | 93.01 | 0.92 |
| 7. tur B son epoch | 1.94 | 1.94 | 91.67 | 0.86 |
| 7. tur B en iyi epoch | 2.00 | 2.00 | 91.52 | 0.85 |
| FactorizePhys PURE (hazır)+Viterbi | 9.29 | 9.29 | 49.55 | 7.65 |
| POS (yüz kırpıntısı)+Viterbi | 12.12 | 12.12 | 33.33 | 10.92 |
| FactorizePhys PURE (hazır) | 12.67 | 12.67 | 43.75 | 11.60 |
| POS (yüz kırpıntısı) | 13.78 | 13.78 | 36.90 | 14.16 |

## Referans etiketi temiz test videoları (32/32)

Referans sensör sinyalinin ≥%80'i iyi olan videolar (`scripts/dl_quality.py`: SNR ≥ 0 dB, nabız 40–180, sıçrama yok). Çıkarılanlar: .

| Yöntem | COHFACE | Hepsi | ≤5 BPM % | Medyan |
|---|---:|---:|---:|---:|
| 5. tur+Viterbi | 1.37 | 1.37 | 94.64 | 0.80 |
| 3. tur (uygulamadaki)+Viterbi | 1.37 | 1.37 | 94.64 | 0.87 |
| 7. tur B son epoch+Viterbi | 1.52 | 1.52 | 92.11 | 0.86 |
| C en iyi epoch+Viterbi | 1.53 | 1.53 | 93.60 | 0.90 |
| 7. tur B en iyi epoch+Viterbi | 1.53 | 1.53 | 92.11 | 0.85 |
| 5. tur | 1.53 | 1.53 | 93.90 | 0.84 |
| FactorizePhys sıfırdan (7. tur) | 1.55 | 1.55 | 94.35 | 0.87 |
| FactorizePhys sıfırdan (7. tur)+Viterbi | 1.66 | 1.66 | 92.86 | 0.86 |
| 3. tur (uygulamadaki) | 1.69 | 1.69 | 93.01 | 0.93 |
| C en iyi epoch | 1.85 | 1.85 | 93.01 | 0.92 |
| 7. tur B son epoch | 1.94 | 1.94 | 91.67 | 0.86 |
| 7. tur B en iyi epoch | 2.00 | 2.00 | 91.52 | 0.85 |
| FactorizePhys PURE (hazır)+Viterbi | 9.29 | 9.29 | 49.55 | 7.65 |
| POS (yüz kırpıntısı)+Viterbi | 12.12 | 12.12 | 33.33 | 10.92 |
| FactorizePhys PURE (hazır) | 12.67 | 12.67 | 43.75 | 11.60 |
| POS (yüz kırpıntısı) | 13.78 | 13.78 | 36.90 | 14.16 |

Ayrıntı: `test_sonuclari.csv` (video × yöntem), `test_ozet.csv`, `gecmis.json` (epoch geçmişi).
Yeniden üretmek: `scripts/dl_prepare.py` → `scripts/dl_train.py` → `scripts/dl_evaluate.py` (ya da hepsi: `scripts/dl_pipeline.py`).
