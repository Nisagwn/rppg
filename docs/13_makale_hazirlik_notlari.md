# Makale hazırlık incelemesi

**Tarih:** 14 Aralık 2026  
**Amaç:** Makale taslağına başlamadan önce proje belgelerindeki kapsam, sonuç ve anlatım farklarını kaydetmek.

## Taslakta izlenen kapsam

İlk makale taslağı [makale_taslagi.md](makale_taslagi.md) güncel uygulamanın nabız tahmini hattını, FactorizePhys tur5 sonuçlarını ve tarayıcı prototipinin sınırlı uçtan uca sınamasını anlatır. Örnek olarak verilen dönem makalesinin bölüm düzenini izler: Öz, Giriş, Materyal ve Metot, Deneysel Bulgular, Tartışma ve Sonuçlar, Kaynaklar. Örneğin konu ve metni kopyalanmamıştır.

## Belgelerde görülen farklar

1. **Proje önerisi eski kapsamı yansıtıyor.** `01_proje_onerisi.md` klasik yöntemleri merkezde tutuyor; derin öğrenme ve mobil tarayıcı sonradan eklendi. Öneride planlanan kendi katılımcı kayıtları tamamlanmış çalışma verisi gibi yazılmamalı.
2. **Eski rapor/taslak güncel sonuç kaynağı değil.** `rapor_sablon.md` yalnız klasik/sentetik aşama için arşiv notu içeriyor. `05_rapor.md` güncel derin öğrenme sonuçlarının tümünü kapsamıyor. Nihai rakamlar tur klasörlerindeki `SONUCLAR.md` ve güncel araştırma günlüğüyle karşılaştırılmalı.
3. **Deney tabloları farklı test protokollerini bir araya getirebiliyor.** 5. tur ana test (28 video), telefon/yan USB test (28 video), telefon uyarlama A testi (48 MCD videosu) ve PURE→UBFC değerlendirmesi aynı test kümesi değildir. Tek bir “en iyi model” tablosu olarak sunulmamalı.
4. **En yeni ince ayar ana modeli geçmedi.** A/42'nin MAE'si aynı 48 MCD videosunda tur5'ten az miktarda yüksektir. Makale taslağı A'yı iyileşme olarak değil olumsuz kontrol olarak anlatıyor.
5. **Tarayıcı testi canlı kullanıcı çalışması değildir.** MCD kesitleri sahte kamera girdisiyle uygulamada oynatılmıştır. Bu, uçtan uca yazılım doğrulamasıdır; gerçek telefon, yeni katılımcı veya klinik doğrulama değildir.
6. **Solunum özelliği iddiası çıkarıldı.** Araştırma günlüğü senkron solunum referansı olmadığını ve denenen solunum tahmininin doğrulanmadığını kaydediyor. Makale taslağı yalnız HR'ı sonuç olarak raporlar.
7. **Etiket hizalama ve veri hakları dikkat gerektiriyor.** Günlükte MCD, VIPL ve diğer kaynaklarda görüntü/PPG hizası veya işaret sorunları anlatılıyor. Bu düzeltmelerin her veri kümesi ve model koşusu için aynı biçimde uygulandığı kesinleşmeden genel bir yöntem katkısı gibi yazılmamalı. DLCN ve erişim kontrollü veri kümelerinin izin/yayın koşulları ayrıca kontrol edilmeli.
8. **İstatistiksel raporlama eksik.** Makaleden önce kişi düzeyinde belirsizlik aralıkları, Bland–Altman, korelasyon ve kıyaslamalarda aynı kişi/kayıtların bağımlılığını ele alan analizler eklenmeli. Mevcut pencere MAE'leri bağımsız örnek sayısı gibi yorumlanmamalı.

## Bu turda yapılan değişiklik

- `makale_taslagi.md` eklendi; örnek belge yapısı ile güncel proje verileri arasında ilk taslak oluşturuldu.
- Sonuçlar `README.md`, araştırma günlüğü ve deney klasörlerindeki raporlarla çapraz kontrol edildi.
- Taslağa klinik iddia, gerçek mobil kullanıcı testi veya her koşulda genelleme iddiası eklenmedi.
- Tamamlanmamış doğrulamalar `[TAMAMLANACAK]` ve kontrol listesi olarak işaretlendi.

## Kaynak kayıtları

- Projenin güncel kapsamı ve uygulama durumu: kök `README.md`.
- Eğitim kronolojisi, veri ayrımı ve yayın öncesi eksikler: `07_arastirma_gunlugu.md`.
- Ana derin model ölçümleri: `../results/derin_ogrenme/kaggle_tur5/SONUCLAR.md`.
- Telefon/yan USB saha dışı video karşılaştırmaları: araştırma günlüğündeki deney kayıtları.
- En yeni MCD kontrol deneyi: `../results/derin_ogrenme/telefon_uyarlama_A_seed42/SONUCLAR.md`.
- Tarayıcı uçtan uca değerlendirmesi: `../results/mobil_dogrulama_yuz/SONUCLAR.md`.

## Sonraki revizyon sırası

1. Deney CSV'lerinden makale tablolarını programatik biçimde üret ve video/kişi düzeyini açıkça belirt.
2. Kişi düzeyinde güven aralığı, Bland–Altman ve uygun eşleştirilmiş karşılaştırma ekle.
3. Eğitim manifestlerinden tur5'in eksiksiz eğitim ayrıntılarını ve veri sürümlerini sabitle.
4. Kaynakça ile veri lisansı/izin metnini yayın hedefinin koşullarına göre doğrula.
5. Bulgular ve yöntem kesinleşince örnek Word belgesine uygun biçimde son dizgiyi yap.
