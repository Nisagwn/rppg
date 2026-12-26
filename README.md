# Kamerayla Temassız Nabız Ölçümü (rPPG)

**Sıradan bir kamera, yüze hiçbir şey takmadan, nabzı 1 BPM civarında hatayla ölçebilir mi?**

Bu proje, yüz derisindeki gözle görülmeyen renk değişimlerinden nabzı ölçen uçtan uca bir sistem. Klasik görüntü ve
sinyal işlemeyle başlayıp derin öğrenmeye uzanıyor; sonunda telefonun tarayıcısında, internetsiz, gerçek zamanlı
çalışıyor.

<img src="docs/mobil_qr.png" width="120" align="right" alt="Mobil uygulama QR kodu">

📱 **Telefonda dene:** **https://nisagwn.github.io/rppg/** (kurulum yok, görüntü telefondan çıkmaz)

![Güncel mobil uygulama mimarisi](docs/mimari_guncel.svg)

---

## Veri seti

Veri setleri bu pakette **yoktur**; hepsi internetten alınmıştır, kendi topladığımız veri yoktur. Uygulamadaki model (5. tur) şu üç
veri setiyle eğitildi: toplam 3098 video, 634 kişi, 39,4 saat.

| Veri seti | Eğitimde kullanılan | Bağlantı |
|---|---|---|
| **MCD-rPPG** (Egorov vd., 2025) | 3006 video; önden webcam, yan USB ve telefon kamerası, dinlenme ve egzersiz sonrası | https://huggingface.co/datasets/kyegorov/mcd_rppg (indirilen kopya: https://huggingface.co/datasets/akramic/mcd_rppg) |
| **UBFC-rPPG** (Bobbia vd., 2019) | 34 kişi, webcam | https://sites.google.com/view/ybenezeth/ubfcrppg (indirilen kopya: https://huggingface.co/datasets/thachha901/UBFC) |
| **PURE** (Stricker vd., 2014) | 58 oturum, 10 kişi, 6 hareket senaryosu | https://huggingface.co/datasets/Thinhnb29/PURE |

- **İçerik:** her kayıtta kişinin yüz videosu ve aynı anda parmaktan ölçülen nabız dalgası (PPG) var. Model videodan bu dalgayı öğrenir.
- **Ön işleme:** yüz bulunur, kutu 1,5 kat büyütülür, 72×72 RGB'ye küçültülür, 30 kare/s'ye örneklenir. MCD'nin PPG'si ters işaretli
  olduğu için çevrilir. Yüzün karelerin yarısından azında bulunduğu videolar çıkarılır.
- **Test:** 8 UBFC ve 10 MCD kişisi ayrıldı, eğitimde hiç kullanılmadı (28 ana test videosu, 28 telefon/USB videosu).
- **İndirme:** `python scripts/dl_prepare.py --mcd 60 --ubfc 10`; elle indirme: [`docs/03_veri_seti_indirme.md`](docs/03_veri_seti_indirme.md).

Diğer deneylerde kullanılan veri setleri [aşağıda](#proje-deneylerinde-kullanılan-eğitim-verileri).

---

## Güncel durum — 26 Aralık 2026

**Uygulama v40: "Sinyal zayıf" daha seyrek.** Kameranın otomatik pozlamasından gelen parlaklık oynaması arka plana bakılarak geri alınıyor;
20 saniyede sinyal zayıfsa ölçüm en çok 30 saniyeye uzuyor. Sonuç veren ölçüm oranı telefon/USB kliplerinde %80 → %89.
Bu, kayıtlı videolarda ölçüldü; gerçek telefonda henüz ölçülmedi. [Deney ve sınırlar](results/zayif_sinyal/SONUCLAR.md)

**2026 tarihli FacePhys de tur5'i geçmedi (10. tur H).** Bizim veriyle ince ayar hatasını yarıya indirdi (telefon/USB 5,93 → 2,97 BPM),
ama tur5 1,64'te (kişi düzeyinde p = 0,004). Ana testte 1,46'ya karşı 1,10. Uygulama modeli değişmedi.
[Deney, lisans ve logo](docs/16_facephys_deneyi.md) · [sonuç](results/derin_ogrenme/kaggle_tur10_H/SONUCLAR.md)

**Hazır ağırlık şart görünmüyor (7. tur C).** FactorizePhys bizim veriyle sıfırdan eğitildiğinde ana testte **1,19 BPM** verdi
(tur5: 1,10; fark saptanmadı, p = 0,55). Telefon/USB'de tur5 önde (1,64 / 1,96), uygulama modeli değişmedi.
[Sonuç](results/derin_ogrenme/kaggle_tur7_C/SONUCLAR.md) · [günlük 3.28](docs/07_arastirma_gunlugu.md)

**Uygulama v20: uygulamanın hatası çevrimdışı modele indi.** Aynı 60 MCD kesitinde uygulama 4,28, aynı model
çevrimdışı 1,74 BPM ölçülüyordu. Saniyelik kayıtlar, uygulamanın gösterdiği nabzın ~2,2 s önceki pencereye ait
olduğunu gösterdi (model 80 karede bir çalışıyor). Sonuç artık ait olduğu zamanla kaydediliyor; doğru eşleştirmeyle
uygulama **1,78**, çevrimdışı 1,72 BPM. 4,28'in bir kısmı ölçüm sırasındaki bilgisayar yüküydü (yük kalkınca 2,89; doğru zamanla 1,78). Model hızlıysa 40 karede bir çalışıyor (gecikme 2,2 → 1,8 s).
[Araştırma günlüğü 3.25](docs/07_arastirma_gunlugu.md) · [ölçüm](results/mobil_dogrulama_v20_hop80/SONUCLAR.md)


**PhysDrive ile eğitim kapatıldı.** Önceki PhysDrive denemeleri etiket hizası ölçülmeden yapılmıştı. 16 Aralık'ta
her oturumda etiket kayması tur5 ile ölçüldü: 238 eğitim/doğrulama oturumunun yalnız 11'i ölçütleri geçti, GPU
eğitimi kurala göre yapılmadı ([sonuç](results/derin_ogrenme/physdrive_hizalama/SONUCLAR.md)). Ardından modelden
bağımsız POS ile ±5 s tarama yapıldı: ortak bir kayma yok, iki referans da etiketle tutarlı zaman ilişkisi
bulamıyor. PhysDrive yalnız zor koşul test kümesi olarak kalacak
([tarama](results/derin_ogrenme/physdrive_kayma_tarama/SONUCLAR.md)) · [plan ve karar kuralı](docs/14_physdrive_hizalama_egitim.md)


**PhysDrive ince ayarı 26 Kasım'da tamamlandı.** Üç epoch boyunca en düşük doğrulama hatası
başlangıç ağırlıklarında kaldı (18,84 BPM). Bu ağırlıkların test hatası, değerlendirilebilen 38 oturumda
12,02 BPM oldu. [Eğitim geçmişi ve Kaggle defterleri](docs/07_arastirma_gunlugu.md#kasım-2026-eğitim-kayıtları)

**Uygulamanın varsayılanı hâlâ 5. tur FactorizePhys (tur5), sürüm v21.** v21'de klasik POS yedeği
kaldırıldı: model açılamazsa uygulama nabız göstermez. Son deneyler mevcut modelin yerine
geçecek bir iyileşme göstermedi. [Mevcut model](https://nisagwn.github.io/rppg/?model=tur5) ve
[PURE S1 adayı](https://nisagwn.github.io/rppg/?model=pure) ayrı bağlantılardan denenebilir. Yalnız işlemciyle
çalıştırmak için bağlantıya `&ep=wasm` ekleyin.

### Telefon uyarlama A/B: uygulama modelini geçmedi

14 Aralık'ta tamamlanan A kontrol koşusunda tur5'ten başlayan MCD ince ayarı, en iyi doğrulama MAE'sini epoch 5'te
1,77 BPM verdi. Aynı 48 MCD test videosunda hop=80 + Viterbi pencere MAE'si A için **1,3295**, tur5 için
**1,2704 BPM** oldu; model uygulamaya alınmadı. [A koşusu, ağırlıkları ve tam raporu](results/derin_ogrenme/telefon_uyarlama_A_seed42/SONUCLAR.md).

12 Kasım'da arşivlenen B/42 koşusu, tur5'ten başlayarak MCD'nin üç kamerasında `--phone-aug` ile
**20 epoch × 300 adım** ince ayar yaptı. Aynı 48 test kaydında (10 kişi), hop=80 ve Viterbi ile:

| Model | Pencere MAE (BPM, düşük daha iyi) |
|---|---:|
| Mevcut tur5 | **1.2704** |
| B `best.pth` — başlangıç / epoch 0 | **1.2704** |
| B `last.pth` — epoch 20 | 1.5030 |

Son modelin hatası yaklaşık %18.3 arttı. Hiçbir epoch başlangıç doğrulama hatasını geçemedi;
`best.pth` ağırlıklarının tur5 ile birebir aynı olduğu CPU'da doğrulandı. Eğitim çalıştı ve son ağırlıklar
değişti, fakat uygulama modeli değiştirilmedi. Hazırlanan 60 test kaydının 12'si yüz kalitesi filtresinde
elendi; bu küme aşağıdaki eski 28 kayıtlık testlerle aynı değildir.

**A koşusu da tamamlandı ve kişi ayrımı kontrol edildi.** Tek seed ve tek test kümesi genelleme iddiası için yeterli değil;
tur5 varsayılan model olarak kaldı. [Ayrıntılı B raporu, günlükler ve ağırlıklar](results/derin_ogrenme/telefon_uyarlama_B_seed42/SONUCLAR.md) ·
[A/B/C Kaggle defteri](kaggle/rppg_telefon_uyarlama.ipynb) (varsayılan B/42; A kontrolü için `DENEY="A"`).

### Diğer son çalışmalar

- **PURE S1/42 tamamlandı:** sıfırdan eğitilen MMRPhys, 42 UBFC videosunda pencere MAE **0.69 BPM**,
  video MAE **0.89 BPM** verdi. Ancak ortak yerel telefon/USB testinde tur5'ten daha yüksek hata verdiği
  için ayrı aday olarak tutuluyor. [Sonuçlar ve sonraki adımlar](docs/06_pure_sonraki_adimlar.md).
  [S1/S2 Kaggle defteri](kaggle/rppg_standart_protokoller.ipynb) varsayılan S2/42'ye ayarlı;
  S2 ve ek seed tekrarları henüz çalıştırılmadı.
- **Hazır iBVP-FactorizePhys sınandı:** resmî ağ profili ve dikkat modülü açık ek kontrol, mevcut test
  hattında tur5'i geçemedi. Yeni aday çıkarımları CPU'da yapıldı; eski tur5 sonuçları doğrulanmış
  önbellekten kullanıldı. [CPU karşılaştırması ve protokol sınırları](results/derin_ogrenme/ibvp_pretrained/SONUCLAR.md).
- **PhysDrive + EMPD A/B karşılaştırması tamamlandı.** 11 Aralık'taki düşük öğrenme oranlı koşuda iki kol da
  başlangıç checkpoint'ini seçti; ince ayar doğrulama hatasını düşürmedi. Seçilen ağırlıklar aynı olduğu için
  A/B test farkı sıfır çıktı (PhysDrive 10,95 BPM, 114 blok; EMPD 4,19 BPM, 96 blok). 26 Kasım'daki 12,02 BPM
  PhysDrive sonucu oturum düzeyinde özetlenmişti; farklı birimlerden gelen bu iki değer doğrudan karşılaştırılamaz.
  Bu sonuçlar EMPD eklemesinin iyileştirdiğini
  göstermiyor ve yeni ağırlık uygulamadaki modelin yerine alınmadı. [Kalite denetimi](docs/10_physdrive_veri_kalite_deneti.md) ·
  [A/B koşu notu](docs/09_empd_kaggle_devam.md) · [Kaggle defteri](kaggle/rppg_empd_karsilastirma.ipynb).

---

## Öne çıkanlar

|  | Klasik POS | Hazır derin model (PURE) | **Bu proje** (en iyi tur) |
|---|---:|---:|---:|
| Ana test (8 UBFC + 20 MCD webcam kaydı) | 3.54 BPM | 2.57 BPM | **1.10 BPM** (5. tur) |
| Telefon / yan USB kamera (28 video) | 15.63 BPM | 7.47 BPM | **1.64 BPM** (5. tur) |
| VIPL-HR (283 video, webcam + telefon) | 4.81 BPM | 4.53 BPM | **3.49 BPM** (7. tur B) |
| DLCN, gece ışığı (152 video) | – | – | **1.31 BPM** (7. tur D) |

Ortalama pencere hatası (10 s pencere, parmak PPG referansı, Viterbi takibiyle). Bu tablo önceki eğitim turlarının
sonuçlarını özetler; yukarıdaki B deneyinin 48 kayıtlık testiyle aynı küme değildir. Her satırın en iyisi farklı
bir eğitim turundan; tek bir modelin bütün testlerdeki sonucu ve
anlamlılık testleri için: [`docs/07_arastirma_gunlugu.md`](docs/07_arastirma_gunlugu.md).

- **Hazır ağırlık olmadan da aynı seviye.** 2025 tarihli MMRPhys mimarisi tamamen sıfırdan, yalnızca bizim
  verimizle eğitildi. Ana testte ince ayarlı modelle istatistiksel olarak eşit (1.13 / 1.10 BPM, Wilcoxon p = 0.07).
  Eğitimde hiç görmediği gece verisinde (DLCN) %40 daha iyi genelledi (1.69 / 2.83 BPM, p < 0.001).
- **Açık veri setlerinde sessizce bozuk etiketler bulundu ve düzeltildi.**
  - MCD-rPPG'nin yan kameralarında etiket ~270 ms kayık; bu, yarım nabız periyodu demek, yani etiket fiilen ters.
  - VIPL-HR'de kayma videodan videoya −34 ile +11 kare arasında değişiyor.
  - Eğitilmiş modeli referans alan **video başına hizalama yöntemi** geliştirildi. Hizalamadan sonra bütün
    videolarda tepe tam 0 karede.
- **Telefon/yan USB testinde daha düşük hata.** Klasik yöntemin çöktüğü yan açılı ve sıkıştırılmış telefon görüntüsünde
  15.6 → 1.6 BPM.
- **Klasik katkılar derin modelle birleşiyor.** Hareket farkında Viterbi nabız takibi, derin modelin çıktısında da
  hatayı yarıya indiriyor (telefon/USB testinde 3.80 → 1.96 BPM, p < 0.001).

---

## Nasıl çalışıyor

1. **Yüz:** Tarayıcı uygulamasında pico tespiti ve kaçırılan karelerde YuNet yedeği, kutu takibi ve 72×72 kırpıntı. Klasik Python değerlendirme hattı Haar kaskadı kullanır.
2. **Nabız dalgası:** iki yol var.
   - **Klasik:** cilt bölgelerinden RGB izleri → POS / CHROM / ICA / LGI → detrend + Butterworth.
   - **Derin öğrenme:** 160 karelik pencereden doğrudan dalga tahmini. Modeller: FactorizePhys (NeurIPS 2024),
     MMRPhys (2025). İkisi de küçük: MMRPhys ~37.5 bin, FactorizePhys ~52 bin parametre.
3. **Nabız:** spektrogram → çevrimdışı analizlerde hareket farkında **Viterbi**; canlı tarayıcı ölçümünde çevrimiçi ileri-Bayes takibi.
4. **Telefon:** model ONNX'e çevrilip tarayıcıda (onnxruntime-web, ayrı iş parçacığında) çalışıyor. Model 163–250 KB.

### Proje deneylerinde kullanılan eğitim verileri

Aşağıdaki tablo farklı deney turlarında kullanılan kaynakların envanteridir; tek bir modelin eğitim karışımını
göstermez. Örneğin uygulamadaki tur5, PURE'da ön-eğitimli FactorizePhys'in MCD-rPPG ve UBFC ile ince ayarıdır;
DLCN sonraki 7. tur deneylerinde kullanılmıştır ([tur5 sonuçları](results/derin_ogrenme/kaggle_tur5/SONUCLAR.md),
[tur geçmişi](docs/07_arastirma_gunlugu.md)).

| Veri seti | Kişi | Özellik |
|---|---:|---|
| MCD-rPPG | 600 | 3 kamera (önden, telefon, yan USB), dinlenme + egzersiz |
| VIPL-HR | 107 | webcam + Huawei P9 telefon, 9 senaryo (RealSense kaynağı etiket uyumsuz olduğu için çıkarıldı) |
| DLCN | 98 | gece, 10–100 lux değişen ışık |
| COHFACE | 40 | yoğun sıkıştırılmış video |
| UBFC-rPPG, PURE | 42 + 10 | laboratuvar, hareket senaryoları |

**DLCN erişim kaydı:** DLCN, tarihsel 7. tur D/E ve sonraki eğitim deneylerinde kullanılmıştır. Resmî DLCN deposu
özel erişim anlaşması ve ticari olmayan akademik kullanım şartı belirtiyor. İmzalı izin belgesinin tamamlanma
durumu Git deposunda kayıtlı değil; yeni kullanım veya yayından önce proje kayıtlarından doğrulanmalı. Bu not,
önceki erişimin izinli ya da izinsiz olduğuna dair bir hüküm değildir. [Resmî koşullar](https://github.com/dalaoplan/DLCN/blob/main/LICENSE).

Yeni veri için etiket kalitesi (SNR), işaret ve zaman hizası kontrolleri gerekir; bu kontrollerin tüm kaynaklarda
tamamlandığı varsayılmamalı. Örneğin PhysDrive denetiminde RGB–BVP zaman kayması doğrulanmadı; mevcut hazırlama
30 fps ve video/etiket uzunluğu varsayımına dayanıyor ([denetim raporu](docs/10_physdrive_veri_kalite_deneti.md)).

---

## Mobil uygulama

**https://nisagwn.github.io/rppg/** adresini telefonun tarayıcısında açın. Android ve iPhone'da çalışır;
"Ana ekrana ekle" ile uygulama gibi kullanılır ve sonra internetsiz açılır.

- **Yüz modu (ön ya da arka kamera):** eğitilmiş model (5. tur FactorizePhys) + canlı ileri-Bayes nabız takibi. Yüz bulma: pico, bulamazsa YuNet.
- **Nabzımı ölç:** ana düğme; model kayıt sürerken çalışır, ilk değer yaklaşık 12 saniyede görünür. Sinyal iyiyse 13–15 saniyede, değilse 20 saniyede tek sonuç verir; sinyal zayıfsa ölçüm en çok 30 saniyeye uzar ([süre karşılaştırması](results/olcum_suresi/SONUCLAR.md)). **Canlı izle:** nabzı durdurulana kadar sürekli gösterir.
- **Gelişmiş (geliştirici modu):** SNR, kare hızı, spektrum, CSV / ham veri / teşhis indirme ve araştırma kaydı.
  Normal ekranda gizlidir; adresin sonuna `?gelistirici=1` ekleyince görünür (`?gelistirici=0` kapatır).
- **Araştırma kaydı (60 s):** açık onaydan sonra modelin gördüğü 72×72 yüz kırpıntılarını geçici bellekte toplar; kullanıcı indirirse `.rppgrec` dosyası oluşturur (yaklaşık 25–30 MB). Kayıt sırasında eklenen oksimetre BPM örnekleri zaman damgalı CSV'ye aktarılır; bunlar PPG dalgası veya eğitim etiketi değildir. Tek bir son BPM değeri eski test akışıyla kullanılabilir. Ayrıntı: [`kayıt akışı planı`](docs/12_kayit_akisi_plani.md).
- **Arka uç seçimi:** ilk açılışta işlemci (wasm) ve ekran kartı (WebGPU) kısa bir denemeyle karşılaştırılır, en az 1.5 kat hızlıysa WebGPU kullanılır ve seçim hatırlanır (iki arka ucun çıktısı aynı: `mobile/test/webgpu_check.mjs`).
- **Duruma göre bilgi:** sonuçtan sonra isteğe bağlı durum seçimi (dinleniyordum / hareketliydim / spor yaptım) ve kısa açıklama; teşhis değildir.
- **Ölçüm geçmişi** (yalnızca bu tarayıcıda) ve ölçüm sırasında yönlendirme (yaklaşın / uzaklaşın / ortalayın / ışık).
  v38'den beri kamera saniyede 20 karenin altına düşünce "kamera yavaşladı (… kare/sn), ışığı artırın" uyarısı da çıkar.
  Loş ortamda kameralar pozlamayı uzatıp 30 yerine ~15 kare verir; görüntü yeterince aydınlık görünse de nabız sinyali zayıflar.
- **Parmak modu (arka kamera + flaş):** temaslı PPG; yüz ölçümünü oksimetresiz doğrulamak için.
- Oturum **CSV** olarak indirilebilir. Tüm hesaplama telefonda yapılır.

**Yerelde çalıştırma:** `mobile/` klasörünü herhangi bir statik sunucuyla açın, örneğin
`cd mobile && python -m http.server 8765`, sonra `http://localhost:8765/`. Kamera yalnızca `localhost` ya da HTTPS
üzerinde çalışır. Bazı sunucular (Windows'ta `python -m http.server`) `.mjs` dosyalarını `text/plain` gönderir;
v37'den beri service worker bunu düzeltir. İlk açılışta hata görürseniz sayfayı bir kez yenileyin.

Sinyal işleme kodu ([`mobile/dsp.js`](mobile/dsp.js)) Python paketinin birebir karşılığı; testler aynı girdide
1e-9 düzeyinde aynı sonucu doğrular.

**Gerçek veride doğrulama** ([`results/mobil_dogrulama_yuz/`](results/mobil_dogrulama_yuz/SONUCLAR.md)): MCD test
kişilerinin 60 kesiti Chrome'a sahte kamera olarak verildi, uygulama gerçek zamanlı ölçtü. Uygulama yüz bulamazsa
sonuç göstermez; hata, sonuç verdiği saniyelerde ölçülür.

| Kamera | Uygulama MAE | Sonuç verdiği süre (yalnız pico → pico + YuNet) | Klasik Python hattı |
|---|---:|---:|---:|
| Önden webcam | 3.6 BPM | %81 → %93 | 6.4 BPM |
| Telefon | 3.7 BPM | %48 → %95 | 10.3 BPM |
| Yan açı USB | 2.9 BPM | %23 → %94 | 17.5 BPM |

- İkinci yüz bulucu (YuNet) ile hiç sonuç vermeyen kesit 20'den 0'a indi; önceden de ölçülen kesitlerde hata
  değişmedi (p = 0.17). Telefonda ortalamanın artması yeni ölçülen zor kesitlerden.
- Bu ölçüm 3. tur modelle yapıldı. 3. tur, 5. tur ve 7E uygulamanın içinde karşılaştırıldı, fark bulunmadı
  ([`results/mobil_dogrulama_modeller/`](results/mobil_dogrulama_modeller/KARSILASTIRMA.md)). Uygulamaya çevrimdışı
  telefon/USB testinde en iyi olan 5. tur kondu.
- Eski POS tabanlı uygulamaya göre önden kamerada hata 9.0 → 2.5 BPM (p = 0.013). Gerçek telefonda hız henüz
  ölçülmedi.

---

## Sonuçlar ve belgeler

| Ne | Nerede |
|---|---|
| **Araştırma günlüğü:** bütün deneyler, bulgular, anlamlılık testleri, olumsuz sonuçlar | [`docs/07_arastirma_gunlugu.md`](docs/07_arastirma_gunlugu.md) |
| Deney sonuçları klasör haritası ve saklama ilkeleri | [`results/README.md`](results/README.md) |
| Eğitim turlarının ayrıntılı sonuçları | [`results/derin_ogrenme/`](results/derin_ogrenme/) (`kaggle_tur*/SONUCLAR.md`) |
| Telefon uyarlama B/42, başlangıç ve son model kontrolü | [`B deney raporu`](results/derin_ogrenme/telefon_uyarlama_B_seed42/SONUCLAR.md) |
| PURE S1, mobil aday ve S1/S2 tekrar planı | [`PURE sonrası adımlar`](docs/06_pure_sonraki_adimlar.md) |
| Hazır iBVP modeliyle CPU karşılaştırması | [`iBVP sonuçları`](results/derin_ogrenme/ibvp_pretrained/SONUCLAR.md) |
| Yeni veri kaynakları ve EMPD teknik incelemesi (11 Kasım) | [`Veri araştırması`](research_notes/veri_arastirmasi_2026_11_11/ARASTIRMA.md) |
| Etiket kalitesi ve zaman kayması analizi | [`results/derin_ogrenme/VERI_KALITESI.md`](results/derin_ogrenme/VERI_KALITESI.md), [`senkron_model.csv`](results/derin_ogrenme/senkron_model.csv) |
| Klasik yöntemler: sentetik, UBFC, MCD, maske deneyi | [`results/synthetic/`](results/synthetic/SONUCLAR.md), [`results/ubfc/`](results/ubfc/SONUCLAR.md), [`results/mcd/`](results/mcd/SONUCLAR.md), [`results/maske_deneyi/`](results/maske_deneyi/SONUCLAR.md) |
| Dönem raporu | [`docs/05_rapor.md`](docs/05_rapor.md) |
| İş planı | [`docs/04_is_plani.md`](docs/04_is_plani.md) |
| Proje önerisi, veri toplama protokolü, sunum | [`docs/01`](docs/01_proje_onerisi.md), [`02`](docs/02_veri_toplama_protokolu.md), [`sunum.pptx`](docs/sunum.pptx) |

---

## Klasik aşamanın katkıları

| # | Katkı | Kod | Sonuç |
|---|---|---|---|
| 1 | Hareket farkında, güvenle ölçeklenen **Viterbi** nabız takibi | `rppg/hr.py`, `fusion.py` | Gerçek veride %12–29, derin modelde ~%50 hata azalması |
| 2 | SNR ağırlıklı çoklu-bölge spektral füzyon | `rppg/fusion.py` | Sentetikte güçlü; gerçek veride genellikle zararlı (dürüstçe raporlandı) |
| 3 | Zamanda yumuşatılmış ağırlıklı cilt maskesi | `rppg/signals.py` | İkili maskenin ışık titremesine kilitlenmesini önler (%100 → ≤0.24 BPM hata) |
| 4 | Kontrollü zorluk senaryolu sentetik benchmark | `rppg/synthetic.py` | 9 zorluk tipi tek tek ayrılarak ölçülür |

Sentetik veride önerilen hat POS ile 0.70 BPM; "hepsi birden" senaryosunda klasik 11.6 → 1.2 BPM. UBFC-rPPG'de klasik
yöntemler 1.5–2.0 BPM.

---

## Hızlı başlangıç

**Windows:** `KURULUM_WINDOWS.bat` (sanal ortam, kütüphaneler, testler), ardından `CALISTIR.bat` menüsü: canlı demo,
video analizi, EVM, kayıt, benchmark, veri seti indirme. **Linux/macOS:** `bash kurulum.sh`.

```bash
python scripts/live_demo.py                          # canlı demo (webcam)
python scripts/run_video.py --video yuz.mp4           # bir videoyu analiz et
python scripts/make_evm_video.py --video yuz.mp4      # nabzı görünür kılan EVM videosu
python -m pytest -q                                   # testler
```

### Derin öğrenme hattı

```bash
python scripts/dl_prepare.py --mcd 60 --ubfc 10      # veri hazırlama (72x72 kırpıntı + etiket)
python scripts/dl_quality.py --data data/dl           # etiket kalitesi (SNR, işaret, kayma)
python scripts/dl_sync_check.py --write --data data/dl --subs vipl   # model tabanlı etiket hizalama
python scripts/dl_train.py --arch mmrphys --epochs 150 --lr 1e-3     # MMRPhys sıfırdan
python scripts/dl_evaluate.py --model results/.../best.pth --name "MMRPhys"
python scripts/dl_compare.py results/.../test_sonuclari.csv "A+Viterbi" "B+Viterbi"   # anlamlılık
python scripts/dl_export_onnx.py --model results/.../best.pth          # telefon için ONNX
```

Büyük eğitimler Kaggle GPU'sunda yapıldı: [`kaggle/rppg_hazirla.ipynb`](kaggle/rppg_hazirla.ipynb) veriyi hazırlayıp
Hugging Face'e koyar; [`kaggle/rppg_egitim_7.ipynb`](kaggle/rppg_egitim_7.ipynb) eğitir, saatte iki kez yedekler ve
oturum kesilirse kaldığı yerden devam eder (Colab'da da çalışır).

Son deney defterleri: [telefon uyarlama A/B/C](kaggle/rppg_telefon_uyarlama.ipynb) ve
[standart PURE ↔ UBFC protokolleri](kaggle/rppg_standart_protokoller.ipynb). Tamamlanan ve bekleyen koşular
yukarıdaki güncel durum bölümünde ayrılır. Yerel `scripts/compare_pure_candidate.py` karşılaştırma betiği
varsayılan olarak CPU kullanır. Diğer derin öğrenme betikleri CUDA'yı otomatik seçebildiğinden yalnız CPU
çalışması için komutlardan önce PowerShell'de `$env:CUDA_VISIBLE_DEVICES = '-1'`, Bash'te
`export CUDA_VISIBLE_DEVICES=-1` ayarlayın.

---

## Proje yapısı

```
rppg/          klasik çekirdek: yüz/ROI, cilt maskesi, POS/CHROM/ICA/LGI, filtreler, Viterbi, füzyon, EVM, sentetik
scripts/       çalıştırılabilir betikler; dl_*.py derin öğrenme hattı
mobile/        telefon uygulaması (PWA): dsp.js, dl_worker.js (ONNX), model/
kaggle/        Kaggle/Colab defterleri (veri hazırlama, eğitim turları)
results/       deney çıktıları; derin_ogrenme/ altında her eğitim turu
docs/          öneri, plan, rapor, araştırma günlüğü, sunum
tests/         pytest testleri (mobil node testleri: mobile/test/)
```

---

## Lisanslar ve kaynaklar

- **Modeller:** FactorizePhys ve rPPG-Toolbox (Liu vd. 2023; Joshi ve Cho, NeurIPS 2024), MMRPhys (Joshi ve Cho 2025;
  **yalnızca araştırma amaçlı RAIL lisansı**). Mimariler bu çalışmalardan. Uygulamadaki tur5, hazır PURE
  ağırlıklarından ince ayarlandı; PURE S1 adayı sıfırdan eğitildi. Hazır iBVP ağırlıkları ayrıca karşılaştırıldı,
  uygulamaya alınmadı; kaynakları ve kullanım koşulları ilgili deney raporlarında belirtilir.
- **Veri setleri:** UBFC-rPPG, PURE, MCD-rPPG, VIPL-HR, MMPD, COHFACE, DLCN ve UBFC-Phys. Her biri kendi
  kullanım koşuluna tabidir; DLCN'in resmî deposu özel lisans sözleşmesiyle yalnızca ticari olmayan akademik
  kullanıma izin verir ve yeniden dağıtımı yasaklar. Veri setleri depoda yok.
- **Temel yöntemler:** Verkruysse vd. 2008; Poh vd. 2010; de Haan ve Jeanne 2013 (CHROM); Wang vd. 2017 (POS);
  Pilz vd. 2018 (LGI); Wu vd. 2012 (EVM). Tam kaynakça: [`docs/05_rapor.md`](docs/05_rapor.md).

### Sorun giderme

| Sorun | Çözüm |
|---|---|
| "Kamera açılamadı" | Kamerayı kullanan başka uygulamayı (Teams, Zoom) kapatın ya da `--camera 1` deneyin. |
| "YÜZ BULUNAMADI" | Tarayıcı uygulamasında pico önden yüzlerde çalışır, kaçırılan karelerde YuNet devreye girer; yüzü kadraja alın ve ışığı artırın. Haar kaskadı yalnız klasik Python hattındadır. |
| Nabız saçma değerlerde | 10 s ısınmayı bekleyin, hareketsiz durun, arkadan gelen ışıktan kaçının. |
| Uygulamada sürekli "Sinyal zayıf" | Çoğunlukla ışık az ya da değişken: kamera pozlamayı sürekli ayarlar, parlaklık nabızdan çok oynar. v39 bunun bir kısmını telafi eder. Işık sabit olsun ve yüze önden gelsin (pencereye ya da lambaya dönün), yüz çerçevenin ortasında olsun, kıpırdamayın. Eşik bilerek düşürülmez: zayıf sinyalde gösterilen nabız güvenilmez. Kare hızı ve SNR için `?gelistirici=1` ile **Gelişmiş** bölümüne bakın. |
| "Model açılamadı" / "yüz dedektörü yüklenemedi" (yerelde) | Sayfayı yenileyin (yeni service worker `.mjs` türünü düzeltir). Sürmezse tarayıcı konsolunda `Failed to fetch dynamically imported module` hatasına bakın: sunucu `.mjs` dosyalarını JavaScript türüyle göndermiyordur. |
| `cv2 ... CascadeClassifier` hatası | OpenCV 5 kurulmuş: `pip install "opencv-python>=4.8,<5"`. |
| `pip install` hatası | Python 3.11 ya da 3.12 önerilir. |
