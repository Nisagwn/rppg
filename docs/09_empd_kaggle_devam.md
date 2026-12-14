# EMPD Kaggle koşusu — devam notu

Son güncelleme: 14 Aralık 2026

## Amaç

Kaggle GPU'da PhysDrive verisiyle yalnız eğitim yapan A koşusunu, aynı ayarlarla PhysDrive kesitlerinin %25'ini EMPD'den alan B koşusuyla karşılaştırmak. Aynı başlangıç ağırlıkları, öğrenme oranı, optimizer, eğitim adımları ve kişi bazında ayrılmış doğrulama/test kümeleri kullanılır. İki modelin testinde özellikle EMPD egzersiz sonrası ve referans HR ≥90 BPM alt grupları raporlanır.

## Kaggle defteri

- [EMPD karşılaştırma defteri](../kaggle/rppg_empd_karsilastirma.ipynb)
- [İçe aktarma bağlantısı](https://raw.githubusercontent.com/Nisagwn/rppg/main/kaggle/rppg_empd_karsilastirma.ipynb)
- Kaggle hesabındaki defter adı: `nisagwn/notebooke86d43c5be`
- Gereken girdiler: `nisagwn/physdrive` veri seti ve önceki EMPD hazırlık çıktısının **başarılı** Notebook Output sürümü.
- GPU ve Internet açık olmalı. Defter önce veriyi hazırlar, sonra A ve B modellerini eğitir. Her Kaggle koşusu kullanıcının Kaggle hesabında başlatılır.

## Doğrulanmış önceki çıktı

Yerel `Downloads/results (20).zip` arşivinin içindekiler 10 Aralık'ta kontrol edildi. Boyut yaklaşık 1,44 GB, toplam 358 dosya.

- EMPD metadata'sında 193 kayıt var.
- 133 kaydın işlem kaydı mevcut. Bunların 112'si kesitleri hazırlanmış kullanılabilir kayıt, 21'i dışlanmış.
- Dışlamaların nedeni yüz tespit oranının %50'nin altında olması veya AVI zaman tabanının beklenen 30 FPS'ten uzak olması.
- Çıktıda hiç PhysDrive önbellek kaydı, `ready.json`, `comparison.json`, `A_best.pth` veya `B_best.pth` yok.
- Bu çıktı eğitim sonucu değildir. Kalan 60 EMPD kaydı ve PhysDrive hazırlığı ile A/B eğitimi henüz doğrulanmadı.

## 10 Aralık'taki son Kaggle durumu

Önceki kullanıcı ekran görüntüsünde yeni Kaggle sürümü GPU T4 x2 ile çalışıyor görünüyordu. Logun son görünen satırları kod depolarının klonlanmasıydı. Bu, veri hazırlığının veya eğitimin başladığını doğrulamaz. Bu not yazılırken daha yeni bir Kaggle logu, yeni Notebook Output ya da sonuç ZIP'i incelenmedi.

## 11 Aralık — düşük öğrenme oranlı A/B koşusu ve karar

Yerel `Downloads/comparison.json` dosyası, Kaggle'daki son `LR=1e-5` koşusunun raporudur. Eğitim 5 epoch ve 160 adım/epoch ile tamamlandı. A ve B'de seçim ölçütü her iki veri kümesinin dengeli doğrulama MAE ortalamasıdır.

- Her iki koşuda da epoch 0, yani başlangıç ağırlıkları seçildi.
- Başlangıç PhysDrive doğrulama MAE'si 13,93 BPM. A'nın epoch 1–5 PhysDrive doğrulama MAE'si 14,88–15,87 BPM; B'ninki 15,27–16,41 BPM oldu.
- Eğitim kaybı epoch'lar boyunca düştü, fakat PhysDrive doğrulama hatası başlangıç değerinin altına inmedi.
- Seçilen A ve B ağırlıkları başlangıç checkpoint'i olduğundan test tahminleri birebir aynı. PhysDrive test MAE'si 10,95 BPM, EMPD test MAE'si 4,19 BPM. Raporlanan A/B test farkı bütün gruplarda 0 BPM.
- Bu koşu EMPD eklemesinin iyileşme sağladığını göstermiyor. Düşük öğrenme oranlı bir eğitim daha başlatılmayacak; şimdilik başlangıç modeli en iyi aday olarak korunacak.
- Sonraki araştırma adımı yeni eğitim değil, PhysDrive eğitim/validasyon kayıtlarının sinyal kalitesi, zaman hizası ve kişi bazında hata dağılımını incelemek.

## Sonraki adım

Bu A/B eğitimi tamamlandı ve iyileşme göstermedi; aynı deneyi yeniden başlatmak şu an önerilmiyor. Sonraki adım,
eğitimden bağımsız [PhysDrive tanı defterini](../kaggle/rppg_physdrive_diagnostic.ipynb) kullanarak mevcut
Notebook Output'taki doğrulama kayıtlarını, kişi/oturum hata dağılımını ve RGB–BVP zaman uyumunu incelemek.
Tanı sonucuna göre yeni bir eğitim deneyi gerekip gerekmediğine karar verilmeli.

Deney tekrarlanacaksa önce Kaggle girdilerinde `nisagwn/physdrive` ve başarılı EMPD hazırlık Notebook Output'unun
bağlı olduğu, ardından `comparison.json` ve `coverage.json` dosyalarının doğru koşuya ait olduğu doğrulanmalı.

## Geçmiş

- 30 Kasım: İlk deneme `/kaggle/input` içinde PhysDrive oturumlarını bulamadı (0/283) ve eğitim başlamadan sonlandı.
- 2 Aralık: Sonraki çıktı 133 EMPD kaydını işledi. Yerel `results (20).zip` içinde 112 kullanılabilir kesit ve 21 dışlama kaydı doğrulandı.
- 10 Aralık: İlk EMPD ve PhysDrive A/B koşusu tamamlandı. İki model de epoch 0 checkpoint'ini seçti; A/B test tahminleri birebir aynıydı.
- 11 Aralık: `LR=1e-5`, 5 epoch koşusu tamamlandı. Doğrulamada başlangıç checkpoint'i seçildi. Yeni eğitim durduruldu, başlangıç modeli mevcut en iyi aday olarak tutuluyor.
