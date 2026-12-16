# PhysDrive ±5 s kayma taraması — 1b adımı sonucu

**Koşu:** Kaggle CPU, `kaggle/rppg_physdrive_kayma_tarama.ipynb`, `scripts/physdrive_kayma_tarama.py` (16 Aralık 2026).
283 oturum işlendi, beklenmeyen hata yok; 169 eğitim/doğrulama ve 37 test oturumu ölçüldü, 77 oturum yüz oranı,
bozuk BVP ya da zamanlama nedeniyle elendi (1. adımla aynı). Kaynak: [`tarama.log`](tarama.log).

Soru: 1. adımda düşük çıkan model–etiket korelasyonunun nedeni (a) modelin araç içi görüntüde nabzı yakalayamaması
mı, yoksa (b) etiketin görüntüye göre ±1,5 s'den büyük ve **ortak** bir süre kayık olması mı?

## Bulgular (eğitim + doğrulama, 169 oturum)

1. **Ortak bir kayma yok.** Oturumların ortalama korelasyon eğrisi ±5 s boyunca düz: işaretli ortalamanın en büyük
   değeri tur5 için |r| = 0,023, POS için 0,024 (sahne grupları A/B/C/S/T'de 0,05'in altında, tepe kaymaları
   gruptan gruba −125 ile +133 kare arasında dağınık). Mutlak eğride +52..54 karede hafif bir tümsek (0,13) var;
   işaretsiz ortalamanın taban düzeyi de yüksek olduğundan tek başına kanıt sayılmaz.
2. **Oturum başına tepeler aralığa düzgün dağılıyor.** tur5 tepelerinin 10/50/90. yüzdelikleri −102 / +36 / +129 kare,
   POS için −125 / +29 / +127. ±45 kare içinde kalan tur5 tepesi 52/169; düzgün dağılımda beklenen 51.
3. **Tepe korelasyonları gürültü düzeyinde.** Medyan |r| tur5 0,23, POS 0,25. Aralık 91'den 301 kaymaya
   genişleyince medyan 0,17'den 0,23'e çıktı: daha çok kayma arandıkça rastgele en büyük değer büyüyor. Eşiği (0,4)
   geçen oturum tur5'te 22, POS'ta 34; ortalama eğrinin tepesinde (±5 kare) sabit kaymayla yalnız 7 ve 6.
4. **Az sayıda oturumda gerçek ve oturuma özgü bir sinyal var.** tur5 ve POS'un tepeleri 35 oturumda ±10 kare
   içinde aynı yere düşüyor (şansla beklenen ~12). İkisi de |r| ≥ 0,4 olan 22 oturum var; bunlardan kaymaları
   ±10 karede uyuşan 10 oturumda kayma −10 ile +98 kare arasında değişiyor (ör. BFZ3/BS +9, AMH1/BS +40,
   AMZ3/AT +92) ve 4'ünde iki referansın işareti ters.
   Kayma oturumdan oturuma değişiyor; tek bir düzeltmeyle giderilemez.
5. BVP ile `HR.mat` çoğu oturumda tutarlı kalıyor (1. adımdaki gibi); etiketlerin nabız bilgisi var, fakat bu kırpıntılardan
   elde edilen görüntü dalgasıyla zaman eşleşmesi kurulamıyor.

## Yorum ve karar

Önceden yazılan okuma kuralına göre ([plan](../../../docs/14_physdrive_hizalama_egitim.md)) sonuç "ortak tepe yok,
POS da düşük" durumudur. İki bağımsız referans da etiketle tutarlı bir zaman ilişkisi bulamıyor; ortalamada sinyal
yok, oturum tepeleri rastgele dağılıyor. Model tabanlı hizalamanın VIPL'de işe yaramasının koşulu (modelin nabzı
yakaladığı ve etiketin sabit ya da ölçülebilir biçimde kaydığı veri) PhysDrive'ın bu RGB kırpıntılarında sağlanmıyor.
Kırpıntılarda yüz bulunma oranının sık sık düşük kalması ve araç içi ışık/hareket de görüntü
dalgasını zayıflatıyor olabilir; bu çalışma iki nedeni ayıramıyor.

**Karar:** PhysDrive bu projede eğitim verisi olarak kullanılmaz; 2. adım (GPU ince ayarı) çalıştırılmaz. PhysDrive
yalnız zor koşul (araç içi) **test kümesi** olarak tutulabilir. Pencere nabzı birkaç saniyelik kaymaya duyarsız
olduğundan nabız değerlendirmesi için etiketler kullanılabilir; fakat referansın kendisi tutarsız olabileceğinden
sonuçlar BVP–`HR.mat` uyumu ≥ %50 olan oturumlarla ayrıca raporlanmalıdır (model sonucuna bakılmadan uygulanan,
modelden bağımsız bir etiket kalitesi filtresi).

Makale için olumsuz sonuç: açık bir sürüş veri setinde RGB–BVP zaman eşleşmesi iki bağımsız referansla
doğrulanamadı; etiket senkronu bulgusunun (günlük 3.1, 3.3) en uç örneği.
