# PhysDrive: hizalama, temizlik ve kontrollü ince ayar

**Tarih:** 16 Aralık 2026  
**Durum:** 1. adım tamamlandı (16 Aralık): eğitime yalnız 11/238 oturum kaldı, 2. adım kurala göre çalıştırılmadı
([sonuç](../results/derin_ogrenme/physdrive_hizalama/SONUCLAR.md)). 1b adımı (±5 s tarama) da tamamlandı: ortak kayma yok, tur5 ve POS ikisi de etiketle tutarlı zaman ilişkisi
bulamıyor ([sonuç](../results/derin_ogrenme/physdrive_kayma_tarama/SONUCLAR.md)). **Karar:** PhysDrive eğitimde
kullanılmaz; yalnız zor koşul test kümesi olarak tutulur. 2. adım kapatıldı.

## Neden

PhysDrive ile yapılan üç ince ayar denemesi (26 Kasım, 10 ve 11 Aralık) başlangıç ağırlıklarını geçemedi. Tanı
çalışması üç sorunu kayda geçirdi ([kalite denetimi](10_physdrive_veri_kalite_deneti.md),
[tanı raporu](reports/physdrive_diagnostic_report.md)):

1. Görüntü ile BVP arasındaki zaman hizası hiç ölçülmedi; hazırlık yalnız 30 fps ve uzunluk varsayımına dayanıyordu.
2. Bazı oturumlarda görüntüden çıkan dalga ile BVP neredeyse ilişkisiz (CFW2'de r ≈ 0,05); bazılarında BVP'den
   bulunan nabız `HR.mat` ile 10–20 BPM çelişiyor.
3. Doğrulama kişileri eğitimden çok daha zor (yüz oranı medyanı 0,62 / 0,92); model seçimi hep epoch 0'da kaldı.

Ayrıca önceki koşular PURE ağırlıklarından başladı ve yalnız PhysDrive testinde ölçüldü; uygulamanın asıl
testlerinde (ana test, telefon/yan kamera) etkisi bilinmiyor.

## 1. adım — hizalama ve temizlik (CPU, eğitim yok)

Defter: [`kaggle/rppg_physdrive_hizalama.ipynb`](../kaggle/rppg_physdrive_hizalama.ipynb) ·
Betik: [`scripts/physdrive_hizala.py`](../scripts/physdrive_hizala.py)

VIPL-HR'de işe yarayan model tabanlı hizalama (araştırma günlüğü 3.3) uygulanır:

- Her oturumun ilk 60 s'si eğitim hattıyla aynı Haar kırpıcıyla 72×72 hazırlanır.
- tur5 modelinin dalgası ile BVP ±45 kare kaydırılarak karşılaştırılır. En güçlü tepe negatifse etiket çevrilir.
  Kayma `.snk` dosyasına yazılır; `dl_train.py` etiketi bu kadar kaydırır (`dl_common.MODEL_SYNC`).
- BVP'nin 10 s pencere nabzı `HR.mat` ile karşılaştırılır.
- Kişi ayrımı önceki PhysDrive koşularıyla aynıdır (`physdrive_full.splits`: 8 test, 8 doğrulama, kalan eğitim kişisi).

Eğitim ve doğrulama kişilerinin oturumları ancak şu ölçütlerin hepsini geçerse eğitime alınır:

| Ölçüt | Eşik | Kod |
|---|---|---|
| Yüz tespit oranı | ≥ 0,50 | `yuz_orani` |
| Hizalama için süre | ≥ 900 kare (30 s) | `kisa_hizalama` |
| Hizalı model–etiket korelasyonu | ≥ 0,40 (VIPL ile aynı) | `korelasyon` |
| Kayma ölçüm sınırında değil | \|kayma\| < 45 kare | `kayma_siniri` |
| BVP nabzı ile `HR.mat` uyumu (5 BPM içinde) | pencerelerin ≥ %50'si | `bvp_hrmat` |
| Etiket kalitesi (`label_quality` iyi kare oranı) | ≥ 0,50 | `etiket_kalitesi` |

30 s eşiği yerel denemede seçildi: 16 s'lik gürültü videosunda bile rastgele r > 0,4 görüldü, 60 s'de görülmedi.
Test kişilerinin oturumları **etiketleri değiştirilmeden** ve elenmeden yazılır; değerlendirme her zaman aynı ham
etiketle yapılır. Çıktılar: `oturumlar.csv` (her oturumun ölçümleri ve kararı), `ozet.json`.

Bu adımın kendisi bir bulgu üretir: PhysDrive'da işaret, kayma ve referans tutarlılığı ilk kez oturum düzeyinde
ölçülür. Eğitime alınan oturum sayısı çok düşük çıkarsa 2. adım çalıştırılmadan durulur.

## 1b adımı — ±5 s kayma taraması (CPU, eğitim yok)

Defter: [`kaggle/rppg_physdrive_kayma_tarama.ipynb`](../kaggle/rppg_physdrive_kayma_tarama.ipynb) ·
Betik: [`scripts/physdrive_kayma_tarama.py`](../scripts/physdrive_kayma_tarama.py)

1. adımda model–etiket korelasyonu medyanı 0,17 çıktı ve bulunan kaymalar +30..+45 kare sınırına yığıldı.
Tarama her oturumda kayma eğrisini ±150 kare için hem tur5 dalgasıyla hem modelden bağımsız POS ile hesaplar ve
eğitim+doğrulama oturumlarının ortalama eğrisini çıkarır. Okuma:

- **İki referansta da aynı yerde belirgin bir ortak tepe** (ör. +2 s) → etiketler sabit bir süre kayık. Sabit
  düzeltme (MCD yan kameralarındaki `CAMERA_SHIFT` gibi) ve ardından oturum başına ince hizalama denenir; eğitime
  kalan oturum sayısı yeterliyse 2. adım çalıştırılır. Saklanan kırpıntılar yeniden kırpma gerektirmez.
- **Ortak tepe yok, POS da düşük** → bu görüntülerde nabız sinyali zayıf ya da etiket görüntüyle ilişkisiz;
  PhysDrive eğitimde kullanılmaz, yalnız zor koşul test kümesi olarak kalır.
- **POS'ta tepe var, modelde yok** → model referans olamaz; POS tabanlı hizalama değerlendirilir.

## 2. adım — kontrollü ince ayar (GPU)

Defter: [`kaggle/rppg_physdrive_egitim.ipynb`](../kaggle/rppg_physdrive_egitim.ipynb)

Kurulum, 14 Aralık'ta tamamlanan telefon uyarlama A/42 kontrolüyle birebir aynıdır. Tek fark, eğitim
parçalarının %15'inin temizlenmiş PhysDrive'dan gelmesidir:

- Başlangıç tur5; MCD test dışı ilk 100 kişi, üç kamera, 30 s; 20 epoch × 300 adım; lr 5e-5; seed 42.
- `--val-sources mcd`: model seçimi A/42 ile aynı MCD doğrulama kişileriyle yapılır. PhysDrive doğrulama kişileri
  seçime katılmaz, eğitime girer. PhysDrive test kişileri hiçbir şekilde eğitime girmez.
- Defter, MCD eğitim/test dosya listesinin A/42 manifestiyle aynı olup olmadığını kaydeder (`mcd_same_as_A42`).

Değerlendirme kümeleri: ana test (8 UBFC + 20 MCD önden), MCD üç kamera (A/42 ile aynı 60 kesit; yüz filtresinden
48'i geçer), PhysDrive test (8 kişi; ilk 60 s, ham etiket). Her checkpoint (`best`, `last`) hem tur5 hem A/42'nin
aynı checkpoint'iyle eşleştirilmiş Wilcoxon testiyle karşılaştırılır.

## Önceden belirlenen karar kuralı

Ana ölçüm: hop 80 + Viterbi pencere MAE, video başına eşleştirilmiş Wilcoxon, p < 0,05. Birincil checkpoint
`best.pth` (A/42 raporuyla aynı); `last.pth` ek bilgi olarak raporlanır.

1. **"Temiz PhysDrive yardım etti"** ancak P, A/42'ye göre PhysDrive testinde anlamlı daha iyi **ve** ana test ile
   kamera testinde anlamlı daha kötü değilse yazılır.
2. **Uygulama modeli** ancak P, tur5'e göre kamera testinde anlamlı daha iyi ve ana testte anlamlı daha kötü
   değilse değiştirilir. Aksi hâlde tur5 kalır; P ayrı aday olarak saklanır.
3. Sonuç ne olursa olsun (olumsuz dahil) raporlanır. Tek tohum genelleme iddiasına yetmez; olumlu sonuçta
   seed 43/44 tekrarları yapılmadan makalede kesin iyileşme olarak yazılmaz.

## Çalıştırma sırası

1. Bu dalın değişiklikleri `main`'e alınmalı (defterler depoyu `main` dalından klonlar; başka dal için ilk
   hücredeki `BRANCH` değiştirilir).
2. `rppg_physdrive_hizalama` → CPU, 15 PhysDrive paketi bağlı. Süre dolarsa kendi çıktısıyla devam eder.
3. `oturumlar.csv` ve `ozet.json` incelenir; eğitime alınan oturum sayısı kayda geçirilir.
4. `rppg_physdrive_egitim` → GPU T4, 1. adımın Notebook Output'u bağlı, `HF_TOKEN`/`HF_WRITE_TOKEN` açık.
5. `cikti/` klasörü `results/derin_ogrenme/physdrive_temiz_p15_seed42/` altına arşivlenir; `ozet_hop80_viterbi.csv`
   karar kuralına göre yorumlanır ve araştırma günlüğüne işlenir.

## Veri hakları

PhysDrive yazarlardan akademik kullanım için alınmıştır ([erişim kaydı](basvurular/physdrive_erisim.md)).
Hazırlanan kırpıntılar yalnızca özel Kaggle Notebook Output'unda kalır; Hugging Face yedeğine yalnız ağırlıklar,
günlükler ve sonuç tabloları yüklenir.
