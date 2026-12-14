# Deney sonuçları

Bu klasör, çalıştırılmış analizlerin raporlarını ve ham ölçüm çıktılarını saklar. Deney sonuçlarını özetleyen
belgeler önceliklidir; CSV/JSON dosyaları ve checkpoint'ler bu özetlerin izlenebilir kanıtlarıdır.

## Sonuçlara göre gezinme

- [Derin öğrenme turları ve eğitim geçmişi](derin_ogrenme/SONUCLAR.md) — eğitim turları, test kümeleri,
  aday modeller ve [etiket kalitesi analizi](derin_ogrenme/VERI_KALITESI.md).
- [Klasik MCD-rPPG değerlendirmesi](mcd/SONUCLAR.md) ve [UBFC-rPPG değerlendirmesi](ubfc/SONUCLAR.md).
- [Sentetik benchmark](synthetic/SONUCLAR.md) ve [standart protokol tekrarları](standart_tekrarlar/SONUCLAR.md).
- Mobil ölçümler: [uygulama doğrulaması](mobil_dogrulama/SONUCLAR.md),
  [yüz tespiti](mobil_dogrulama_yuz/SONUCLAR.md), [model karşılaştırması](mobil_dogrulama_modeller/).
- Diğer analizler: [yüz kırpma karşılaştırmaları](kirpma_farki/), [maske deneyi](maske_deneyi/),
  [solunum](solunum/) ve [PURE S1 telefon testi](mobil_pure_s1/SONUCLAR.md).
- PhysDrive ve EMPD'nin son değerlendirmesi: [kalite denetimi](../docs/10_physdrive_veri_kalite_deneti.md),
  [A/B koşu notu](../docs/09_empd_kaggle_devam.md).

## Dosyaları koruma ilkesi

- Her eğitim turunun `SONUCLAR.md`, `gecmis.json`, metrik tabloları ve checkpoint'leri ilgili tur klasöründe
  birlikte tutulur. Aynı içerikli checkpoint'ler farklı turlarda seçilen ağırlıkları belgeleyebilir.
- `test_ozet.csv` ile `test_ozet_temiz_referans.csv` bazı koşularda birebir aynı içeriktedir; bu, temiz referans
  filtresinin satır elemediği anlamına gelebilir. Dosyalar kaynak koşuyu ve rapor çıktısını korumak için yerinde bırakıldı.
- `run/`, `screenshots/`, `synthetic_quick/`, önbellek klasörleri ve video dosyaları yerel/yeniden üretilebilir
  çıktılardır; `.gitignore` ile Git dışında tutulurlar.
- Ham veri kümeleri bu depoda saklanmaz. Ağırlık, tablo veya rapor silmeden önce ilgili deney raporunda başka
  yerde saklanan kopya ve kaynak gösterimi olup olmadığını kontrol edin.
