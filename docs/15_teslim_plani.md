# Teslim Planı

İstenenler: makale biçiminde PDF rapor, 5 dakikayı geçmeyen canlı sunum, kod dosyaları.

## Durum

| Teslim | Dosya | Durum |
|---|---|---|
| Makale (PDF) | `docs/makale.pdf` (kaynağı `docs/makale.docx`) | Hazır: 14 sayfa, 6 şekil, 6 tablo, İngilizce özet. Yazar bilgisi ve kaynakça kontrol edilecek |
| Sunum | `docs/sunum.pptx` | Hazır: 6 slayt, konuşma metni notlarda. Prova yapılacak |
| Kod | `rppg_kod.zip` (`python scripts/teslim_paketi.py`) | Hazır |

## Görseller

| Görsel | Nerede | Kaynak |
|---|---|---|
| Uygulamanın mimarisi | Makale Şekil 1 | `results/makale/sekil_mimari.png` |
| Uygulamanın ekran görüntüsü (sentetik yüz) | Makale Şekil 2, slayt 6 | `results/makale/sekil_uygulama.png` |
| Yöntemlerin hatası ve güven aralıkları | Makale Şekil 3 | `scripts/makale_yontem_sekli.py` |
| Nabız dalgası, spektrum, nabzın değişimi | Makale Şekil 4, slayt 2 | `scripts/makale_ornek_dalga.py` |
| Bland–Altman | Makale Şekil 5 | `scripts/makale_istatistik.py` |
| Gecikme ve hata | Makale Şekil 6, slayt 5 | `scripts/makale_gecikme_sekli.py` |
| Yöntem karşılaştırma grafiği | Slayt 4 (PowerPoint'te düzenlenebilir) | `scripts/sunum_pptx.js` |

İsteğe bağlı: uygulamayı gerçek telefonda kullanırken çekilmiş bir fotoğraf (yüzü görünen kişinin izniyle).
Veri setlerindeki kişilerin yüzleri lisans ve gizlilik nedeniyle kullanılmaz. `docs/canli_demo_arayuz.png` gerçek bir
ekran görüntüsü olarak sunulmaz.

## Yapılacaklar

1. [ ] Makaleyi baştan sona oku; ad, e-posta ve bölüm bilgisini kontrol et.
2. [ ] 33 kaynağın her birini yayıncı sayfasından doğrula (yazar, yıl, cilt, sayfa).
3. [ ] Hocanın sitesindeki teslim şartlarına bak: tarih, dosya adı, sayfa sınırı.
4. [ ] Sunumu süre tutarak en az üç kez prova et; hedef 4 dakika 30 saniye.
5. [ ] Canlı denemeyi sunumda kullanılacak telefonla ve mümkünse aynı sınıfta dene.
6. [ ] Yedek olarak telefonda 20 saniyelik bir ekran kaydı al.
7. [ ] Düzeltmelerden sonra PDF'i ve kod paketini yeniden üret, sonra teslim et.

## Sunum akışı

| Süre | Slayt | Mesaj |
|---|---|---|
| 0:00–0:15 | 1 | Temas olmadan, telefon kamerasıyla nabız |
| 0:15–0:55 | 2 | Yüzün rengi her atışta çok az değişir |
| 0:55–1:45 | 3 | Dört adım: yüz, dalga, süzgeç, spektrum |
| 1:45–2:35 | 4 | Telefondaki hata 7,47'den 1,64'e indi |
| 2:35–3:20 | 5 | Uygulamadaki hatanın bir nedeni gecikmeydi |
| 3:20–4:30 | 6 | Canlı deneme, sınırlar, kapanış |

Sunumdan önce: uygulama telefonda açık ve kamera izni verilmiş olsun, ekran kapanmasın, ışık yüze önden gelsin.

## Gelebilecek sorular

- **Hazır model kullandın, katkın ne?** Hazır model telefonda 7,47 BPM yanılıyor; bizim veriyle 1,64. Aynı ağı sıfırdan
  eğittiğimde de 1,96. Ayrıca etiket kaymalarını buldum ve modeli tarayıcıya taşıyıp uçtan uca ölçtüm.
- **Görüntü işleme nerede?** Yüz tespiti, kırpma ve ölçekleme, renk kanalları (POS), süzgeçleme, frekans analizi.
- **Daha yeni bir model denedin mi?** Evet, 2026 tarihli FacePhys'i bizim veriyle ince ayarladım. Telefon/USB'de 2,97 BPM verdi,
  benimki 1,64; bu yüzden modeli değiştirmedim.
- **Sonuçlar istatistiksel olarak anlamlı mı?** Telefon ve yan kamerada evet (kişi düzeyinde, düzeltilmiş p = 0,023). Ana testte
  hazır modele göre fark kişi düzeyinde anlamlı değil; kazanç MCD kayıtlarından geliyor, UBFC'de yok.
- **Uygulamadaki hata neden 4,28'den 1,78'e indi?** İki nedenle: ilk ölçümde bilgisayar meşguldü (4,28 → 2,89) ve sonuç yanlış
  zaman aralığıyla karşılaştırılıyordu (2,89 → 1,78). Model aynı model.
- **Gerçek telefonda test ettin mi?** Telefon kamerasıyla çekilmiş kayıtlarla test ettim; uygulamayı gerçek telefonlarda
  yeni kişilerle sistematik olarak ölçmedim. Sıradaki adım bu.
- **Tıbbi amaçla kullanılır mı?** Hayır, klinik doğrulaması yok.

## Yeniden üretme

```
python scripts/makale_karsilastirma.py && python scripts/makale_yontem_sekli.py   # makalenin tabloları ve Şekil 3
node scripts/makale_docx.js      # sonra Word'de PDF olarak kaydet
node scripts/sunum_pptx.js
python scripts/teslim_paketi.py --out rppg_kod.zip
```
