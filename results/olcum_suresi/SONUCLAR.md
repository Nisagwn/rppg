# Tek ölçüm kaç saniye sürmeli?

`python scripts/olcum_suresi.py` (hızlı telefon, model adımı 40 kare) ve `--hop 80` (yavaş telefon).

**Soru:** "Nabzımı ölç" 20 saniyeden kısa sürebilir mi, hata artar mı?

**Yöntem:** 56 test videosu (ana 28, telefon/USB 28) art arda 20 s'lik 404 klibe bölündü. Uygulamanın modeli (5. tur) ve tek
ölçüm hesabı kullanıldı. Hata, ölçülen sürenin kendi parmak PPG referansına göre. p: 20 s'ye karşı, kişi ortalamalarında
eşleştirilmiş Wilcoxon (düzeltmesiz).

**Erken bitirme kuralı** sonuçlar görülmeden, uygulamanın var olan eşikleriyle sabitlendi: en az 12 s, SNR > 3 dB ve art arda
iki tahmin arasındaki fark ≤ 2 BPM; sağlanmazsa 20 s. İki tahmin gerektiği için en erken bitiş 13,3 s (yavaş telefonda 16 s).

## Hızlı telefon (adım 40)

| Küme | Süre | Ort. süre (s) | MAE (BPM) | ≤5 BPM % | >10 BPM % | p (kişi) |
|---|---|---:|---:|---:|---:|---:|
| Telefon/USB (224 klip, 10 kişi) | sabit 12 s | 12,0 | 3,09 | 87,5 | 9,8 | 0,32 |
| | sabit 14 s | 14,0 | 3,38 | 87,9 | 8,9 | 0,13 |
| | sabit 16 s | 16,0 | 2,97 | 88,8 | 7,6 | 0,08 |
| | sabit 20 s | 20,0 | 2,03 | 91,1 | 3,1 | – |
| | **erken bitirme** | **16,4** | **1,94** | 92,0 | 3,1 | 0,16 |
| Ana (180 klip, 18 kişi) | sabit 12 s | 12,0 | 1,31 | 96,1 | 3,3 | 0,007 |
| | sabit 14 s | 14,0 | 1,05 | 97,8 | 1,1 | 0,006 |
| | sabit 20 s | 20,0 | 1,77 | 93,9 | 1,7 | – |
| | **erken bitirme** | **14,8** | **1,32** | 96,1 | 1,7 | 0,002 |

Erken biten klip: ana %81, telefon/USB %58.

## Yavaş telefon (adım 80)

| Küme | Süre | Ort. süre (s) | MAE (BPM) | >10 BPM % | p (kişi) |
|---|---|---:|---:|---:|---:|
| Telefon/USB | sabit 20 s | 20,0 | 2,13 | 4,0 | – |
| | erken bitirme | 18,2 | 2,09 | 4,0 | 0,50 |
| Ana | sabit 20 s | 20,0 | 2,13 | 3,3 | – |
| | erken bitirme | 17,3 | 2,00 | 3,3 | 0,036 |

## Yorum

- **Süreyi herkes için kısaltmak riskli:** telefon/USB'de 12 s'de 10 BPM'yi aşan hata üç katına çıkıyor (%3,1 → %9,8). Ortalama
  hatadaki artış 10 kişiyle anlamlı değil, ama yönü bütün kısa sürelerde aynı.
- **Erken bitirme hatayı artırmadı:** iki kümede de MAE 20 s'ninkinden yüksek değil, büyük hata oranı aynı. Uygulamaya alındı (v23).
- **Ana kümede kısa ölçümün daha iyi görünmesi** modelin daha iyi olduğu anlamına gelmez: nabız ölçüm boyunca değişiyor, tek sayı
  (medyan) uzun kaydın ortalamasını daha kötü temsil ediyor olabilir. Sınanmadı.

## Sınırlar

- Anlamlı fark bulunmaması eşdeğerlik kanıtı değildir (telefon/USB'de 10 kişi). Test videoları model seçiminde de kullanıldı.
- Kareler çevrimdışı ve düzenli; telefondaki kare düşmesi ve kamera kilidi benzetimde yok. Gerçek telefonda denenmedi.
- Toplu çıkarım PyTorch ile yapıldı; bir videoda ONNX çıktısıyla korelasyon 0,99999.
