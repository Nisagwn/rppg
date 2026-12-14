# Araştırma kaydı akışı: plan ve kararlar

Güncelleme: 14 Aralık 2026

## Mevcut durum

- **Canlı ölçüm** kareleri yalnızca ölçüm ve kısa süreli sinyal hesabı için bellekte işler; kullanıcı ayrıca dosya indirmedikçe yüz kırpıntısı dışa aktarılmaz.
- **Hızlı ölçüm** 20 saniyelik kırpıntıları bellekte tutup bir nabız tahmini üretir; kayıt dosyası oluşturmaz.
- **Veri kaydı** 60 saniyelik 72×72 RGB yüz kırpıntılarını, zamanları ve yüz kutularını bellekte tutar; kullanıcı ayrıca `.rppgrec` dosyasını indirir.
- Kayıt sonrasında girilen tek oksimetre değeri, videonun tamamına ait senkron dalga değildir. `scripts/import_own.py` bu durumda sabit sinüs üretir ve kaydı yalnız test için işaretler; bunu gerçek BVP eğitim etiketi gibi kullanmamak gerekir.

## Hedef akış

1. Normal yüz ölçümü aynı kalsın: kareleri diske yazmasın, sadece kullanıcı istediğinde ölçüm CSV'si indirsin.
2. 60 saniyelik araştırma kaydı ayrı ve açık bir kullanıcı eylemi olsun. Başlamadan önce neyin (tam video değil, 72×72 yüz kırpıntıları) bellekte tutulduğu ve dosyanın yalnız indirilince dışa çıktığı açıkça söylensin ve onay alınsın.
3. Kayıt sürerken kullanıcı, oksimetrede gördüğü nabız değerini birden fazla kez zaman damgasıyla ekleyebilsin. Bu seyrek BPM örnekleri `.rppgrec` başlığına yazılsın; mevcut `ref_bpm` alanı geriye dönük uyumluluk için korunsun.
4. `scripts/import_own.py`, zaman damgalı BPM örneklerini ayrı bir CSV olarak dışa aktarsın. Tek başına bu örneklerden yapay dalga üretip eğitim etiketine çevirmesin. Dalga biçimi eğitimi için senkron ham PPG/BVP kaydı gerekir.
5. Eski `.rppgrec` dosyaları içe aktarılmaya devam etsin. Eski tek değerli kayıtların davranışı açıkça test amaçlı olarak belgeli kalsın.

## Sınırlar ve sonraki donanım adımı

- Tarayıcı uygulamasına Bluetooth/USB oksimetre entegrasyonu bu aşamada eklenmiyor; desteklenen cihaz ve veri protokolü henüz belirlenmiş değil.
- Elle eklenen zaman damgalı BPM değerleri kalite kontrolü ve BPM düzeyinde değerlendirme içindir. Kamera kareleriyle fazı eşleşmiş PPG dalgası yerine geçmez ve dalga tahmin modelini eğitmek için kullanılmaz.
- Gelecekte sensör entegrasyonu yapılırsa cihaz türü, örnekleme hızı, saat kayması ve kullanıcı onayı ayrıca ele alınmalı.

## Uygulama adımları

- [x] Eski akış, veri sınırları ve hedef tasarım bu belgede kaydedildi.
- [ ] Araştırma kaydına açıklamalı onay ve kayıt sırasında referans BPM ekleme arayüzü ekle.
- [ ] `.rppgrec` dışa aktarımına zaman damgalı referans örnekleri ekle.
- [ ] İçe aktarıcıda örnekleri CSV olarak koru; örnek serisi varsa uydurma sinüs etiketi üretme.
- [ ] README ve uygulama yardımını yeni davranışla eşitle; statik diff/biçim kontrolü yap.

## Gerekçe

Bu tasarım, gündelik kullanımda yüz verisi saklamaz; araştırma kaydını açıkça seçilen ayrı bir işleme dönüştürür. Tek seferlik oksimetre değeriyle bütün 60 saniyeyi etiketleme hatasını önler. Ham dalga entegrasyonu olmadığı için eğitim desteği varmış gibi davranmaz; ileride eklenmesi gereken donanım işini de görünür bırakır.
