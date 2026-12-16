# PhysDrive hizalama ve temizlik — 1. adım sonucu

**Koşu:** Kaggle CPU, `kaggle/rppg_physdrive_hizalama.ipynb`, `scripts/physdrive_hizala.py` (16 Aralık 2026).
283 oturumun hepsi işlendi, beklenmeyen hata yok. Kaynak: [`hizalama.log`](hizalama.log) (oturum başına satır ve
`ozet.json` içeriği). Kırpıntılar özel Kaggle çıktısında kaldı; depoya eklenmedi.

## Karar kodları

| Küme | Oturum | Eğitime alındı / test | Model–etiket korelasyonu < 0,4 | Yüz oranı < 0,5 | BVP bozuk | BVP–HR.mat çelişkisi | Zamanlama |
|---|---:|---:|---:|---:|---:|---:|---:|
| Eğitim | 190 | 11 | 129 | 34 | 10 | 5 | 1 |
| Doğrulama | 48 | 0 | 24 | 23 | 1 | – | – |
| Test | 45 | 37 (etiket değiştirilmeden) | – | 8 | – | – | – |

Eğitime alınan 11 oturum 7 kişiden geliyor (AFH2, AFZ2, AMY3, AMZ3, BMY1, CFZ1, CMH2); 60 s'lik kesitlerle toplam
yaklaşık 11 dakika.

## Ölçümler (eğitim + doğrulama, ölçülen 169 oturum)

- Hizalı model–etiket korelasyonu medyanı **0,17** (90. yüzdelik 0,38); senkronu bilinen ana test videolarında
  tur5 için 0,82–0,84, VIPL'de hizalamadan sonra 0,65–0,96 idi. Yalnız 17 oturum 0,4'ü geçti.
- En güçlü tepe 70 oturumda negatif (%41): işaret tutarlı biçimde belirlenemiyor.
- Kaymalar düzgün dağılmıyor: −45..−30: 33, −30..−15: 23, −15..0: 17, 0..+15: 27, +15..+30: 35, +30..+45: 71 oturum
  (testler dahil 206 ölçüm). 34 eğitim/doğrulama oturumunun tepesi arama sınırında (|kayma| ≥ 40).
  Eşiği geçen 17 oturumun kaymaları çoğunlukla +28..+40 kare.
- BVP'nin pencere nabzı `HR.mat` ile 129/169 oturumda pencerelerin en az yarısında uyuşuyor (medyan uyum %71):
  etiketlerin çoğu kendi içinde tutarlı.

## Yorum ve karar

Önceden yazılan kurala göre ([plan](../../../docs/14_physdrive_hizalama_egitim.md)) eğitime alınan oturum sayısı çok
düşük olduğu için **2. adım (GPU ince ayarı) çalıştırılmadı**. 11 oturumla %15 pay aynı kesitlerin yüzlerce kez
tekrarı olurdu; ayrıca yalnız modelin zaten iyi çalıştığı oturumlar seçilmiş olurdu.

Düşük korelasyonun iki olası açıklaması var: (a) tur5 araç içi görüntüde nabzı yakalayamıyor (PhysDrive hatası
~11 BPM), (b) etiket görüntüye göre ±1,5 s'lik arama aralığının dışında kayık (tepelerin pozitif sınıra yığılması
ve önceki POS tanısında da sınıra dayanan gecikme bunu düşündürüyor). Bu ikisi, modelden bağımsız POS referansıyla
±5 s'lik taramada ayrılacak: [`kaggle/rppg_physdrive_kayma_tarama.ipynb`](../../../kaggle/rppg_physdrive_kayma_tarama.ipynb).
