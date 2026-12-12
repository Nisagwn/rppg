# PhysDrive yerel CPU tanısı

Tarih: 11 Aralık 2026

## Çalıştırma ve girdi kontrolü

- Tanı CPU'da çalıştı (`CUDA_VISIBLE_DEVICES=-1`); model eğitimi yapılmadı.
- Son indirilen `comparison.json` 5 epoch, `results (21).zip` içindeki rapor 3 epoch gösteriyor. Her iki raporda A/B seçili epoch 0. ZIP içindeki `coverage.json` indirilen dosyayla birebir aynı; ZIP'ten hesaplanan A test MAE'leri son raporla 1e-5 BPM içinde eşleşti. ZIP'in başlangıç ağırlıkları son raporun seçtiği başlangıç modelini temsil ediyor.
- Doğrulama A modelinin CPU'da yeniden hesaplanan MAE'si **13,9326751 BPM**; son `comparison.json` değeri **13,9326750 BPM**. 5 kişi, 23 oturum ve 69 blok yeniden ölçüldü.

## Doğrulama hatasının dağılımı

| HR aralığı (referans) | Blok | MAE (BPM) | Bias (BPM) |
|---|---:|---:|---:|
| < 75 | 7 | 23,27 | +13,79 |
| 75–90 | 37 | 10,07 | +0,06 |
| ≥ 90 | 25 | 21,70 | −20,92 |

En yüksek hatalar CFW2 kişisinde toplandı: 18 blokta MAE **24,73 BPM**, ortalama referans **107,86 BPM**, tahmin **83,83 BPM**; model ortalama **24,03 BPM düşük** tahmin etti. CFH2 kişisinde 18 blok MAE **15,79 BPM** oldu. En yüksek oturumlar CFW2/AT **41,45**, CFW2/BT **32,71**, CFH2/AS **25,60 BPM**.

Doğrulama görüntü kalitesi eğitimden belirgin biçimde daha zor: kullanılabilir doğrulama oturumlarının 18/23'ünde yüz tespit oranı <%75 (medyan 0,622); eğitimde 30/151 (medyan 0,924), testte 4/38 (medyan 0,933). Yalnızca yüz oranı hatayı açıklamıyor; test oturumlarında yüz oranı ile hata korelasyonu −0,145.

## Tam video ve etiket kontrolleri

Büyük ZIP'in tamamı açılmadan yalnızca CFW2'nin altı doğrulama videosu ve iki CFH2 kontrol videosu çözüldü. CFW2'de tam video boyunca POS nabzı ile BVP nabzı uyumu yalnızca 0,043–0,080; en yüksek mutlak dalga korelasyonu 0,072. En iyi gecikme araması −30 ile −21 kare sınırına yığıldı fakat korelasyon çok zayıf; bu değerlerden sabit senkron düzeltmesi çıkarmak güvenilir değil. CFH2/BS kontrolünde nabız frekansı uyumu 0,765 iken dalga korelasyonu yine zayıf (r=−0,059); bu da lag tahmininin tek başına senkron kanıtı olmadığını gösteriyor.

BVP dalgasından 10 saniyelik spektral nabız ile `HR.mat` referansı da karşılaştırıldı. Üç örnek bloktaki ortalama mutlak fark CFW2/AS 3,14; AT 5,92; BS 0,75; BT 9,77; CS 1,59; CT 20,30 BPM. Özellikle BT ve CT referanslarını ayrıca incelemek gerekiyor. Buna karşın CT'nin model hatası CFW2 oturumları içindeki en düşüklerdendi; bu yüzden sensör referansı farkı tek başına model hatalarının açıklaması değil.

## CFW2 model dalgasının spektrumu

Altı CFW2 oturumundaki 18 doğrulama bloğunda modeli tekrar çalıştırdım. Yeniden hesaplanan 18 tahminin tamamı önceki doğrulama CSV'sindeki değerle aynı çıktı. Model 16/18 blokta HR.mat referansından düşük tahmin etti; 10/18 blokta mutlak hata en az 20 BPM idi.

Bu hatalar düzenli biçimde yarım veya iki kat nabız seçimi değil: 18 bloğun hiçbirinde modelin en güçlü spektral tepesi referansın 0,45–0,55 veya 1,8–2,2 katına düşmedi. Yüksek hatalı 10 bloğun yalnızca 3'ünde gerçek nabız çevresindeki spektral güç en güçlü tepenin en az yarısıydı; diğer bloklarda gerçek nabız tepesinin desteği zayıftı. Bu, bazı bloklarda tepe seçimi belirsizliği olsa da çoğunda model dalgasının hedef nabız bilgisini yeterince taşımadığını düşündürüyor.

BVP'den bulunan spektral nabız ile HR.mat farkı CFW2'nin 18 bloğunda ortalama 6,91 BPM. BVP/HR farkı 5 BPM veya daha az olan 13 blokta bile model MAE'si **27,03 BPM**; bu yüzden BVP–HR etiket farkı tek başına ana nedeni açıklamıyor. Dört bloğun farkı 10 BPM'i aşıyor; örneğin CFW2/AT blok 1'de HR.mat 105, BVP spektrumu 89,3 ve model 88,7 BPM; bu blokta değerlendirme hatasının önemli kısmı iki referans arasındaki tutarsızlıkla ilişkili olabilir.

CFW2/AS blok 0'da ise HR.mat 116 ve BVP spektrumu 116 iken model 75,1 BPM verdi. Benzer etiket uyumuna rağmen başka bloklarda da büyük hatalar var. Dolayısıyla ana sorun yüksek nabızlı ve düşük yüz tespitli görüntülerde model dalgasının başarımı gibi görünüyor; kimi bloklardaki BVP/HR farkı ek bir sorun. Bu analiz bir neden kanıtı değil, küçük bir doğrulama alt kümesinin sinyal incelemesi.

## Spektrum dosyası

- `physdrive_cfw2_spectrum_blocks.csv` — HR.mat, BVP spektrumu, model tahmini, en güçlü frekans tepeleri ve hedef frekans çevresindeki göreli spektral güç.

## Sonuç ve sonraki adım

Şu an en net sorun yüksek nabızdaki sistematik eksik tahmin ve doğrulama kümesindeki düşük yüz kalitesi. Bazı CFW2 oturumlarında RGB–BVP nabız uyumu da çok zayıf; iki oturumda BVP ile HR referansı arasında ayrıca belirgin fark var. Tek bir ortak zaman kayması kanıtlanmadı.

Bu nedenle yeni eğitim veya global lag düzeltmesi önermiyorum. Önce CFW2/AT, CFW2/BT ve CFW2/CT için BVP–HR referansının nasıl üretildiğini; ardından yüksek nabızlı video tahminlerinin dalga/spektrogramını incelemek gerekiyor. Bu kontrollerden sonra veri dışlama ya da yüksek nabız örneklemesi için küçük bir pilot tasarlanabilir.

## Dosyalar

- `diagnostic_summary.json` — doğrulama MAE'si ve kapsam
- `physdrive_validation_by_person.csv`, `physdrive_validation_by_session.csv` — kişi/oturum hataları
- `physdrive_validation_blocks.json` — blok bazında referans ve tahmin
- `physdrive_rgb_bvp_quality_blocks.csv` — örneklenmiş RGB/BVP kalite ölçümleri
- `physdrive_full_session_sync_check.csv` — sekiz tam video üzerindeki sinyal ölçümleri
- `physdrive_bvp_hr_reference_check.csv` — aynı oturumların BVP/HR etiket karşılaştırması
- `physdrive_test_error_quality.csv` — seçilmiş test tahminlerini kalite ölçümleriyle eşleştirme

## Dondurulmuş modelde YuNet kırpma deneyi (CPU)

Aynı A ağırlıkları ve aynı 12 CFW2 doğrulama bloğu korunarak dört oturumun videoları uygulamadaki YuNet yüz kırpıcısıyla yeniden işlendi; model eğitilmedi, GPU kullanılmadı. Bu, yalnızca ön işleme etkisini ölçen tanısal bir karşılaştırmadır; ana metrik/rapor yerine geçmez.

- Haar kırpma yüz oranı ortalaması: **%61,3**; YuNet: **%96,1**.
- Aynı 12 blokta Haar MAE **27,65 BPM**, YuNet MAE **27,71 BPM**. Genel fark yalnızca **+0,06 BPM**; yüzlerin daha iyi bulunması bu testte model hatasını genel olarak düşürmedi.
- Oturumlar karışık: AS 24,82→24,66; AT 41,45→48,79; BT 32,71→21,87; CT 11,64→15,50 BPM. BT'deki iyileşme tüm gruba genellenmiyor.

Modelin eğitimi Haar ön işlemeyle yapıldığı için YuNet kareleri modelin gördüğü dağılımdan farklı olabilir. Bu yüzden bu sonuç “YuNet daha iyi/kötü” kararı değildir; yalnızca kırpıcıyı değiştirmenin tek başına sorunu çözmediğini gösterir. CSV'de blok bazındaki tüm tahminler var: `physdrive_yunet_crop_compare.csv`.

## Örtüşmeli çıkarım (TTA) — CPU, yeniden eğitim yok

Model ağırlıkları ve görüntü kırpımları değiştirilmeden 160 karelik parçalar %50 örtüştürülerek birleştirildi. Aynı değerlendirme koduyla varsayılan ve örtüşmeli çıkarım karşılaştırıldı; ayrıca yatay çevirme TTA'sı da doğrulama kümesinde ölçüldü.

| PhysDrive bölümü | Varsayılan kişi dengeli MAE | Örtüşmeli kişi dengeli MAE | Fark |
|---|---:|---:|---:|
| Doğrulama (5 kişi, 69 blok) | 13,933 | 12,979 | −0,953 BPM |
| Test (8 kişi, 114 blok) | 10,948 | 10,863 | −0,086 BPM |

Doğrulamadaki farkın büyük kısmı CFW2 oturumlarından geldi; test kümesinde aynı kazanım görülmedi. Dolayısıyla örtüşme doğrulama sonucunu iyileştiriyor gibi görünse de bağımsız testte fark çok küçük ve kişi bazında karışık. Bunu gerçek genelleme artışı veya yeni en iyi model olarak sunmuyorum; ana rapordaki model ve ölçüm değişmeden kalmalı. Yatay çevirme tek başına doğrulama MAE'sini **13,829**, örtüşme+çevirme **13,537 BPM** yaptı; ikisi de örtüşmenin tek başına sonucundan daha zayıf.

- `validation_tta_all.csv` — PhysDrive doğrulamasındaki 69 blok, dört çıkarım çeşidi
- `physdrive_test_tta.csv` — PhysDrive testindeki 114 blok, varsayılan ve örtüşmeli çıkarım
