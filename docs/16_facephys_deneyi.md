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

## Sonuç (19 Aralık 2026): tur5'i geçmedi

80 epoch tek oturumda bitti (7 saat; küme 4, 300 adım). Eğitimde 4202 video, 720 kişi. MCD indirmesi disk sınırında durdu;
yüz bulunan 3006 MCD videosu kullanıldı. Son epoch + Viterbi, video ortalaması MAE (BPM); p: eşleştirilmiş Wilcoxon, video / kişi
düzeyi, çoklu karşılaştırma düzeltmesi yok. [Rapor](../results/derin_ogrenme/kaggle_tur10_H/SONUCLAR.md)

| Test (video / kişi) | H | tur5 | p (H / tur5) | C | p (H / C) | FacePhys hazır | p (H / hazır) |
|---|---:|---:|---:|---:|---:|---:|---:|
| Ana (28 / 18) | 1,46 | 1,10 | 0,023 / 0,37 | 1,19 | 0,006 / 0,11 | 2,76 | <0,001 / <0,001 |
| Telefon/USB (28 / 10) | 2,97 | 1,64 | <0,001 / 0,004 | 1,96 | <0,001 / 0,002 | 5,93 | <0,001 / 0,002 |
| VIPL (282 / 21) | 3,37 | 5,23 | <0,001 / <0,001 | 3,57 | 0,26 / 0,47 | 4,10 | <0,001 / 0,14 |
| DLCN, gece (152 / 19) | 2,42 | 2,83 | <0,001 / 0,080 | 2,90 | <0,001 / 0,006 | 2,43 | 0,56 / 0,77 |
| COHFACE (32 / 8) | 1,44 | 1,37 | 0,18 / 0,64 | 1,67 | 0,60 / 0,31 | 5,77 | <0,001 / 0,008 |
| MMPD (115 / 6) | 11,46 | 12,65 | 0,013 / 0,22 | 12,80 | 0,003 / 0,063 | 11,65 | 0,15 / 0,69 |

- **Karar kuralı geçilmedi:** telefon/USB'de hata düşmedi, arttı. 28 videonun 17'sinde tur5'ten 0,5 BPM'den fazla kötü, hiçbirinde
  o kadar iyi değil. Uygulama modeli tur5 kalıyor. En iyi epoch (53) da sonucu değiştirmiyor (3,00).
- **İnce ayar işe yaradı:** hazır FacePhys'e göre telefon/USB 5,93 → 2,97, ana 2,76 → 1,46, COHFACE 5,77 → 1,44.
- **Adil karşılaştırma C ile** (aynı veri listesi): C telefon/USB'de iyi, H gece görüntüsünde (DLCN) iyi. DLCN'deki üstünlük ince
  ayardan gelmiyor; hazır FacePhys zaten 2,43. Aynı testte MMRPhys (7B son epoch) 1,63 ile daha iyi.
- **VIPL'de tur5'e üstünlük mimari kanıtı değil:** H ve C VIPL ile eğitildi, tur5 eğitilmedi; H ile C arasında fark saptanmadı.
- **Sınırlar:** tek tohum, tek öğrenme oranı. H'nin gördüğü kare sayısı C'nin yaklaşık üçte biri (96 bin × 320'ye karşı 572 bin × 160);
  doğrulama hatası son 25 epochta 1,64–1,74 arasında yatay. Sonuç "FacePhys kötü" değil, "bu tarifle tur5'i geçmedi" demektir.
  Girdinin 36×36'ya küçülmesi telefon/USB farkının nedeni olabilir, sınanmadı.

## Lisans

FacePhys Academic Community License ([metin](../scripts/FACEPHYS_LICENSE.txt)): ticari olmayan akademik makale araştırması. Makaleye
kaynak gösterme ve logo zorunlu. **Uygulamada yayınlamak için yazılı izin gerekir**; ince ayarlı ağırlıklar bu depoya konmaz.

<img width="420" alt="FacePhys logosu" src="https://github.com/user-attachments/assets/f5f7529c-6242-4e48-94a2-b48b2fba34f2" />
