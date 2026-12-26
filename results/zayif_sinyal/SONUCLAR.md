# "Sinyal zayıf" neden çıkıyor, ne değişti? (v39–v40)

`python scripts/zayif_sinyal.py bozulma` ve `python scripts/zayif_sinyal.py uzatma`. Model tur5; uygulama SNR ≤ −1 dB'de sonuç göstermez.

## 1. Eşik doğru yerde

404 klipte (`results/olcum_suresi`, adım 40) SNR −1 dB'nin üstünde 5 BPM içinde kalma oranı %89–100, −3 dB'nin altında %39–50.
Eşik düşürülmedi: düşürmek yanlış nabız gösterirdi.

## 2. Sinyali en çok parlaklık oynaması bozuyor

40 MCD test kaydı (20 önden webcam, 20 telefon; 10 kişi), 20 s, yapay bozulma:

| Bozulma | Zayıf %, webcam | Zayıf %, telefon |
|---|---:|---:|
| yok | 0 | 20 |
| 15 kare/s | 5 | 30 |
| 10 kare/s | 5 | 25 |
| gürültü (std 5) | 10 | 65 |
| karanlık ×0,4 + gürültü | 15 | 60 |
| parlaklık oynaması %1 | 15 | 70 |
| parlaklık oynaması %3 | 30 | **90** |

Düşük kare hızı tek başına az etkili; v38'deki "kamera yavaşladı" uyarısı asıl nedeni göstermiyordu.

## 3. Çözüm A: pozlama telafisi (`mobile/dl_pack.js`, `compensateExposure`)

Pozlama bütün kareyi aynı oranda değiştirir, nabız arka planda yoktur. Arka plan köşeleri %1'den fazla oynuyor **ve** yüzle birlikte
oynuyorsa (r > 0,8) pencere arka plan parlaklığına göre ölçeklenir; değilse girdiye dokunulmaz.

| Oynama | Kamera | Zayıf %: önce → sonra | MAE: önce → sonra (BPM) |
|---|---|---:|---:|
| %2 | webcam | 30 → 20 | 6,29 → 5,02 |
| %2 | telefon | 75 → 65 | 12,52 → 8,26 |
| %3 | webcam | 30 → 15 | 6,29 → 2,38 |
| %3 | telefon | 90 → 55 | 10,95 → 7,87 |

Kişi düzeyinde Wilcoxon (n = 10, düzeltmesiz): %2'de hata p = 0,039, SNR p = 0,13; %3'te hata p = 0,084, SNR p = 0,010.
Bozulmasız kayıtlarda telafi 40 videonun yalnız birinde devreye girdi (hata farkı yok, p = 1,0; o telefon kaydı eşiğin altına
düştü: zayıf %20 → %25). %1'lik oynamada ve gürültüde yararı yok.

## 4. Çözüm B: 20 s'de sinyal zayıfsa ölçümü en çok 40 s'ye uzatma

Eşik aynı; son 20 s'lik pencere eşiği geçip art arda iki tahmin 2 BPM içinde uyuşunca biter.

| Küme (adım 40) | Sonuç veren % | Gösterilenin MAE'si | >10 BPM % | Ort. süre (s) |
|---|---:|---:|---:|---:|
| Ana (88 klip) | 90,9 → 98,9 | 0,65 → 0,78 | 0 → 0 | 14,8 → 15,8 |
| Telefon/USB (112 klip) | 79,5 → 91,1 | 0,83 → 1,11 | 0 → 2,0 | 16,5 → 19,0 |

**v40: üst sınır 30 s.** 40 s kullanıcıya uzun geldi. Aynı koşudan (`uzatma.csv`) 30 s'de kesilince sonuç veren klip ana kümede %95,5,
telefon/USB'de %89,3 (MAE 0,75 ve 1,10; ort. süre 15,4 ve 18,1 s); yavaş telefonda (adım 80) %92,0 ve %86,6.

Bedeli: önceden sonuçsuz kalan zor ölçümler de gösterildiği için ortalama hata biraz artıyor.

## 5. Tarayıcıda (Chrome, sahte kamera, gerçek MCD kaydı)

| Video | v38 | v39 |
|---|---|---|
| 1035 önden (referans 67–68) | 67, 7,7 dB | 67, 8,0 dB |
| aynı kayıt, parlaklık oynaması %3 | 66, −0,7 dB "orta" | 67, 3,2 dB "iyi" |
| ilk 26 s nabızsız (donmuş yüz + gürültü), sonra gerçek | denenmedi | uzadı, 67,5 BPM |
| tamamen nabızsız | denenmedi | 40 s sonra "Sinyal zayıf", sayı yok |

## Sınırlar

- Bozulmalar yapay. Kullanıcının kendi kamerasında nedenin parlaklık oynaması olduğu **ölçülmedi**; gerçek telefonda denenmeli.
- Telafinin eşikleri aynı 40 kaydın üzerinde seçildi; sonuçlar iyimser olabilir.
- Çok karanlık ve gürültülü görüntüyü bu değişiklikler kurtarmıyor; ışık hâlâ gerekli.
