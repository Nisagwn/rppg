# Teslim Planı

İstenenler: makale biçiminde PDF rapor, 5 dakikayı geçmeyen canlı sunum, kod dosyaları.

## Durum

| Teslim | Dosya | Durum |
|---|---|---|
| Makale (PDF) | `docs/makale.pdf` (kaynağı `docs/makale.docx`) | Hazır: 17 sayfa, 12 şekil, 6 tablo, İngilizce özet; uygulama sürüm 35, sıfırdan eğitilen model Tablo 3'te. Yazar bilgisi ve kaynakça kontrol edilecek |
| Sunum | `docs/sunum.pptx` | Hazır: kırmızı-siyah (uygulamanın renkleri), kapakta QR; 11 ana slayt (4 dk 40 sn) + sorular için 6 ek slayt (her birinin başında cevapladığı soru yazar), konuşma metni notlarda. Prova yapılacak |
| Demo videosu | `docs/demo_video.mp4` (`scripts/demo_video.py`) | Gerçek kayıt bekleniyor |
| Kod | `rppg_kod.zip` (`python scripts/teslim_paketi.py`) | Hazır |

## Görseller

| Görsel | Nerede | Kaynak |
|---|---|---|
| Yöntemin adımları, veri ve test ayrımı, etiket kayması, ağ | Makale Şekil 1–4 | `scripts/makale_gorselleri.py` |
| Uygulamanın mimarisi | Makale Şekil 5 | `scripts/makale_gorselleri.py` |
| Parmak sensörü (PPG) ile yüzün bağlantısı | Slayt 5 | `scripts/sunum_pptx.js` |
| Uygulamanın çalışma adımları | Slayt 8 | `scripts/sunum_pptx.js` |
| QR kodu (https://nisagwn.github.io/rppg/) | Slayt 1 ve 11 | `results/makale/sunum/qr.png` (npm `qrcode`) |
| Uygulamanın ekranları (sürüm 35; yapay zekâ fotoğrafına 84 BPM yapay nabız eklenmiş video) | Makale Şekil 6; canlı ekran: slayt 1 ve 9, sonuç ekranı: slayt 11 | `scripts/sunum_foto.py --y4m`, `scripts/uygulama_ekranlari.mjs` |
| Yöntemlerin hatası ve güven aralıkları (iki modelimiz renkli) | Makale Şekil 7 | `scripts/makale_yontem_sekli.py` |
| Her videoda önceki ve sonraki hata | Makale Şekil 8, slayt 7 |
| 20'ye yakın eğitimden en iyi ince ayar ve en iyi sıfırdan eğitim | Makale Tablo 3, slayt 6 | `scripts/sunum_pptx.js` | `scripts/makale_gorselleri.py` |
| Nabız dalgası, spektrum, nabzın değişimi | Makale Şekil 9 (dalga: slayt 12) | `scripts/makale_ornek_dalga.py` |
| Referansla uyum, gecikme, kişi ve kamera başına hata | Makale Şekil 10–12 (slayt 16, 10) | `scripts/makale_gorselleri.py` |
| Grafikler (PowerPoint'te düzenlenebilir) | Slayt 3, 5–7, 10, 12, 14–17 | `scripts/sunum_pptx.js` |
| Yüz görselleri ve renk büyütmeli GIF'ler (yapay zekâ fotoğrafı) | Makale Şekil 1, 4; slayt 2, 3, 17 | `scripts/sunum_foto.py` |
| 100 ölçümde kaç doğru: POS, hazır model, ince ayarlı (kare tablosu) | Slayt 13 | `scripts/sunum_pptx.js` (`test_kamera_tur5/test_ozet.csv`) |
| Etiket kayması: önce/sonra ve görüntü–etiket uyumu | Slayt 15 | `scripts/sunum_pptx.js` (`VERI_KALITESI.md`) |
| Adım grafikleri, kişi simgeleri (kırmızı-siyah) | Slayt 3, 4 | `scripts/sunum_gorselleri.py` |

İsteğe bağlı: uygulamayı gerçek telefonda kullanırken çekilmiş bir fotoğraf (yüzü görünen kişinin izniyle).
Veri setlerindeki kişilerin yüzleri lisans ve gizlilik nedeniyle kullanılmaz. `docs/canli_demo_arayuz.png` gerçek bir
ekran görüntüsü olarak sunulmaz.

## Yapılacaklar

1. [ ] Makaleyi baştan sona oku; ad, e-posta ve bölüm bilgisini kontrol et.
2. [ ] 33 kaynağın her birini yayıncı sayfasından doğrula (yazar, yıl, cilt, sayfa).
3. [ ] Hocanın sitesindeki teslim şartlarına bak: tarih, dosya adı, sayfa sınırı.
4. [ ] Sunumu süre tutarak en az üç kez prova et; hedef 4 dakika 30 saniye.
5. [ ] Canlı denemeyi sunumda kullanılacak telefonla ve mümkünse aynı sınıfta dene.
6. [ ] Yedek demo videosu: gerçek ölçümü kesmeden kaydet, oksimetre fotoğrafıyla birleştir:
   `python scripts/demo_video.py --video kayit.mp4 --oksimetre oks.jpg --uygulama 72 --oks 73` → `docs/demo_video.mp4`
7. [ ] Düzeltmelerden sonra PDF'i ve kod paketini yeniden üret, sonra teslim et.

## Sunum akışı

| Süre | Slayt | Mesaj |
|---|---|---|
| 0:00–0:10 | 1 | Temas olmadan, telefon kamerasıyla nabız; QR ile herkes açabilir |
| 0:10–0:35 | 2 | Yüzün rengi her atışta çok az değişir |
| 0:35–1:05 | 3 | Dört adım: yüz, dalga, süzgeç, spektrum |
| 1:10–1:25 | 4 | 634 kişiyle eğitim, 18 kişi ayrı tutuldu |
| 1:25–1:50 | 5 | Doğru cevap parmak sensöründen: ışıkla PPG; aynı atım yüzün rengini de değiştirir |
| 1:50–2:15 | 6 | 20'ye yakın eğitim; en iyi ince ayar 1,64, en iyi sıfırdan 1,96; hazır model 7,47 |
| 2:15–2:35 | 7 | İnce ayarda hata 28 kaydın hepsinde azaldı |
| 2:35–3:10 | 8 | Uygulama nasıl çalışıyor: kamera → yüz → kırpma → model → birleştirme → süzgeç → nabız (BPM); yan çıktı HRV |
| 3:10–3:30 | 9 | Ekranda nabız (BPM), kayan dalga, HRV, stres, sinyal |
| 3:30–3:45 | 10 | Kalan hata birkaç kişide toplanıyor |
| 3:45–4:40 | 11 | Canlı deneme, kapanış |

Ek slaytlar sunulmaz, ilgili soru gelirse numarası yazılıp Enter'a basılarak açılır: 12 dalga benzerliği, 13 doğruluk,
14 başka modeller, 15 etiket kayması, 16 uygulama hatası ve gecikme, 17 ağ ve eğitim. Süre uzarsa önce 7. slayt gizlenir.

Sunumdan önce: uygulama telefonda açık ve kamera izni verilmiş olsun, ekran kapanmasın, ışık yüze önden gelsin.

## Gelebilecek sorular

- **Hazır model kullandın, katkın ne?** Hazır model telefonda 7,47 BPM yanılıyor; bizim veriyle 1,64. Aynı ağı hiçbir hazır
  ağırlık kullanmadan sıfırdan da eğittim: 1,96 (slayt 6). Ayrıca etiket kaymalarını buldum ve modeli tarayıcıya taşıyıp uçtan uca ölçtüm.
- **Görüntü işleme nerede?** Yüz tespiti, kırpma ve ölçekleme, renk kanalları (POS), süzgeçleme, frekans analizi.
- **Daha yeni bir model denedin mi?** Evet, 2026 tarihli FacePhys'i bizim veriyle ince ayarladım. Telefon/USB'de 2,97 BPM verdi,
  benimki 1,64; bu yüzden modeli değiştirmedim.
- **Sonuçlar istatistiksel olarak anlamlı mı?** Telefon ve yan kamerada evet (kişi düzeyinde, düzeltilmiş p = 0,023). Ana testte
  hazır modele göre fark kişi düzeyinde anlamlı değil; kazanç MCD kayıtlarından geliyor, UBFC'de yok.
- **Uygulamadaki hata neden 4,28'den 1,78'e indi?** İki nedenle: ilk ölçümde bilgisayar meşguldü (4,28 → 2,89) ve sonuç yanlış
  zaman aralığıyla karşılaştırılıyordu (2,89 → 1,78). Model aynı model.
- **Gerçek telefonda test ettin mi?** Telefon kamerasıyla çekilmiş kayıtlarla test ettim; uygulamayı gerçek telefonlarda
  yeni kişilerle sistematik olarak ölçmedim. Sıradaki adım bu.
- **HRV ve stres ne kadar doğru?** Doğrulanmadı, bu yüzden "deneysel". Tamamen düzenli yapay nabızda HRV sıfır olmalıyken
  uygulama 20–40 ms gösteriyor; bu kameranın gürültü tabanı.
- **Tıbbi amaçla kullanılır mı?** Hayır, klinik doğrulaması yok.

## Yeniden üretme

```
python scripts/makale_karsilastirma.py && python scripts/makale_yontem_sekli.py   # makalenin tabloları ve Şekil 7
python scripts/uygulama_ekranlari.py yuz.y4m   # uygulama ekranları için sentetik video (~140 MB, sonra silinebilir)
node scripts/uygulama_ekranlari.mjs yuz.y4m   # uygulama ekranları
python scripts/makale_ornek_dalga.py     # Şekil 9
python scripts/makale_gorselleri.py      # diğer şekiller; önce aşağıdaki sunum_gorselleri.py çalışmış olmalı
node scripts/makale_docx.js      # sonra Word'de PDF olarak kaydet
python scripts/sunum_gorselleri.py   # sunumun görselleri; test videoları (data/dl/test_kamera) gerekir
                                     # yalnız kişi simgeleri ve dağılım: python scripts/sunum_gorselleri.py kisiler dagilim
node scripts/sunum_pptx.js
python scripts/teslim_paketi.py --out rppg_kod.zip
```
