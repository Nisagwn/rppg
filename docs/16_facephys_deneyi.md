# FacePhys deneyi (10. tur, H)

Soru: FacePhys (Wang vd., "FacePhys: State of the Heart Learning", NeurIPS 2026) bizim verimizle ince ayarlanınca
uygulamadaki tur5'i geçer mi?

## Uyarlama

Resmî eğitim kodu yayınlanmadı (Keras/JAX çıkarım kodu ve ağırlık var). `scripts/facephys_torch.py` modeli PyTorch'a taşır.
Resmî ONNX modeliyle aynı 450 karede en büyük fark 0,0001, r = 1,000000; videoyu parça parça işlemek tek seferde işlemekle aynı.

## Eğitimsiz sonuç (18 Aralık 2026)

Pencere MAE (Viterbi), video ortalaması, BPM; resmî RLAP ağırlığı, video baştan sona akış hâlinde.

| Model | Ana (28) | Telefon/USB (28) |
|---|---:|---:|
| FacePhys, 72×72 kırpıntımızın tamamı | 2,76 | 5,93 |
| FacePhys, ortadaki 48×48 (daha dar yüz) | 2,32 | 5,75 |
| tur5 | 1,10 | 1,64 |

Çıktı işareti ve gecikmesi bizim etiket düzenimizle aynı; telefon/USB'deki 4 karelik kayma tur5'te de görülen, bilinen etiket kaymasıdır.
Kırpıntı genişliği az fark ediyor; eğitimde 72×72'nin tamamı kullanılır (mevcut veri hazırlığı değişmez).

## Eğitim

`kaggle/rppg_facephys.ipynb`. Veri deney C ile aynı. Karar kuralı koşudan önce deftere yazıldı: son epoch + Viterbi; telefon/USB'de
ortalama düşmeli ve kişi düzeyinde p < 0,05 olmalı, ana testte anlamlı kötüleşme olmamalı.

## Lisans

FacePhys Academic Community License ([metin](../scripts/FACEPHYS_LICENSE.txt)): ticari olmayan akademik makale araştırması. Makaleye
kaynak gösterme ve logo zorunlu. **Uygulamada yayınlamak için yazılı izin gerekir**; ince ayarlı ağırlıklar bu depoya konmaz.

<img width="420" alt="FacePhys logosu" src="https://github.com/user-attachments/assets/f5f7529c-6242-4e48-94a2-b48b2fba34f2" />
