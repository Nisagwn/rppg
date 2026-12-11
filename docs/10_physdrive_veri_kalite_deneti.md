# PhysDrive / EMPD veri kalite denetimi

Son denetim: 11 Aralık 2026. Kaynaklar: `Downloads/comparison.json`, `Downloads/coverage.json` ve `Downloads/results (21).zip`.

## Son koşunun özeti

11 Aralık tarihli `comparison.json`, 5 epoch ve epoch başına 160 adımlı düşük öğrenme oranlı koşuyu içeriyor. A ve B kollarının ikisi de epoch 0 başlangıç ağırlıklarını seçmiş. PhysDrive doğrulama MAE'si başlangıçta 13,93 BPM iken ince ayar epoch'larında 14,88–16,41 BPM aralığına çıkmış. Sonuç olarak eğitim ağırlıkları uygulamadaki modelin yerine geçmiyor.

Son raporun test sonuçları başlangıç checkpoint'i için PhysDrive'da 10,95 BPM (8 kişi, 38 oturum, 114 blok), EMPD'de 4,19 BPM (14 kişi, 32 oturum, 96 blok). A ve B aynı checkpoint'i seçtiği için rapordaki A/B farkı sıfır; bu, ince ayarın kazanç sağladığı anlamına gelmiyor.

**Dosya sürümü notu:** `results (21).zip` içindeki `comparison.json` 3 epoch'luk eski koşuyu gösteriyor. İndirilen ayrı `comparison.json` 5 epoch'luk daha yeni koşu. İki dosyanın `coverage.json` içerikleri aynı. ZIP'teki test blokları başlangıç checkpoint'inden gelen ayrıntılı hataları içeriyor; bunların gruplanmış MAE'si daha yeni rapordaki test MAE'leriyle uyuşuyor.

## Veri kapsamı ve doğrulama farkı

PhysDrive'da toplam 283 oturum kaydı var. 71'i dışlanmış: 60'ında yüz tespit oranı %50 eşiğinin altında, 10'unda geçerli BVP/nabız kesiti bulunamamış, birinde video zaman tabanı uyumsuz. Kullanılabilir küme eğitimde 151, doğrulamada 23, testte 38 oturumdan oluşuyor.

Yüz tespit oranı dağılımı kümeler arasında belirgin biçimde farklı:

| Küme | Kullanılabilir oturum | Yüz oranı < %75 | Medyan yüz oranı |
|---|---:|---:|---:|
| Eğitim | 151 | 30 | 0,924 |
| Doğrulama | 23 | 18 | 0,622 |
| Test | 38 | 4 | 0,936 |

Doğrulama oturumlarının 18/23'ünde yüz oranı %75'in altında; eğitimde bu sayı 30/151. Bu, doğrulama kümesinin görüntü kalitesinin eğitimden belirgin biçimde daha zor olduğunu gösteriyor ve ince ayar seçimini etkileyebilir. Fakat mevcut çıktı doğrulama hatasını oturum bazında vermediği için yüz kalitesinin hataya neden olduğunu kanıtlamıyor.

## Test hatalarının nerede toplandığı

ZIP'teki başlangıç ağırlıklarının 114 PhysDrive test bloğunu oturum bazında inceledim. En yüksek oturum MAE'leri `CFZ2/CT` için 28,38 BPM, `BFY2/AS` için 19,06 BPM ve `BMZ1/BS` için 18,23 BPM. İlk iki oturumun yüz oranları sırasıyla 0,962 ve 0,993; dolayısıyla yalnızca yüz bulunma oranı yüksek test hatalarını açıklamıyor. 38 test oturumunda yüz oranı ile oturum MAE korelasyonu zayıf (r = −0,145); bu küçük örneklemde neden-sonuç çıkarımı yapılmamalı.

Kişi bazında da hatalar eşit dağılmıyor. Örneğin `AMW3` 3 blokta 15,84 BPM, `AMH2` 3 blokta 13,58 BPM, `BFY2` 18 blokta 11,09 BPM MAE verdi. Üç blokluk kişi sonuçları tek oturumdan geldiğinden belirsizlikleri yüksektir.

## Zaman hizası ve sinyal kalitesi hakkında eksik ölçüm

`coverage.json` içindeki 283 PhysDrive kaydının tamamında `timing` alanı boş. Bu nedenle mevcut çıktılar video ile BVP arasındaki gerçek gecikmeyi, dalga uyumunu veya bunların hata ile ilişkisini göstermiyor. Hazırlama akışı 30 FPS ve video/BVP uzunluk farkı en fazla 30 kare varsayımıyla başlıyor; ayrıca işaret kontrolü yapıyor. Bunlar kaydın başındaki zaman hizasını ölçen bir doğrulamanın yerini tutmuyor.

Yerel Windows Python ortamında OpenCV (`cv2`) kurulu olmadığı için ZIP'teki RGB kesitleriyle bağımsız POS/zamanlama hesabı çalıştırılamadı. Yeni paket kurulmadı ve eğitim başlatılmadı. Bu yüzden zaman hizası şu an **kanıtlanmış hata nedeni değil, ölçülmesi gereken boşluk**.

## Önerilen sonraki adım

Yeni eğitim yerine [eğitim çalıştırmayan Kaggle tanı defterini](../kaggle/rppg_physdrive_diagnostic.ipynb) kullan. Son 5 epoch'luk Notebook Output'u Input olarak bağla; defter CPU'da doğrulama tahminlerini kişi/oturum bazında çıkarıp örneklenmiş RGB/BVP kesitlerinde POS uyumunu ölçer. Eğitim ağırlıklarını değiştirmez.

Tanıda şunları üret:

1. PhysDrive eğitim/doğrulama/test her oturum için yüz oranı, geçerli blok sayısı ve dışlama nedenini yazdır.
2. Doğrulama için kişi ve oturum bazında MAE/bias üret; özellikle düşük yüz oranlı oturumları yüksek oranlılarla karşılaştır.
3. Her PhysDrive oturumunda RGB'den çıkarılan POS dalgası ile BVP arasındaki kaliteyi ve gecikme aralığını kaydet. Kısa blokta bulunan gecikmeyi tek başına kesin senkron kanıtı sayma; mümkünse tam oturumda hesapla.
4. Etiket hizası ve kişi ayrımı doğrulanana kadar yüz filtresini gevşetme veya test kümesini değiştirme. Ardından küçük bir eğitim pilotunun gerekip gerekmediğine karar ver.

Bu denetim, yeni modelin mevcut tur5'in yerine alınmasını önermiyor.
