# Kamerayla Temassız Nabız Tahmini: Klasik Sinyal İşleme, Derin Öğrenme ve Tarayıcıda Çalışan Bir Uygulamanın Geliştirilmesi

**Nisa Güven**  
Fırat Üniversitesi, Yazılım Mühendisliği Bölümü  
E-posta: 230541066@firat.edu.tr

> **Bu taslağın yerini 17 Aralık 2026'da [`makale.docx`](makale.docx) aldı** (örnek dönem makalesinin biçiminde; üreteç
> `scripts/makale_docx.js`, sayılar `results/makale/`). Yeni sürümde: kişi düzeyinde %95 GA ve Bland–Altman, v20 uygulama
> doğrulaması ve zaman kayması bulgusu (günlük 3.25), kalan hata analizi (3.26); 5. tur eğitim verisine PURE eklendi (eski metin
> yalnız MCD + UBFC diyordu); bant geçiren süzgeç 0,7–3,5 Hz olarak düzeltildi. Aşağıdaki metin arşiv içindir.
>
> **Çalışma taslağı v0.1 — 14 Aralık 2026.** Bu belge makalenin ilk bilimsel taslağıdır; dergi/konferans şablonu değildir. Örnek dönem makalesinin bölüm sırası izlenmiştir. Metinde yalnızca proje kayıtlarında doğrulanabilen iddialar kullanılmıştır. Köşeli parantezli `[TAMAMLANACAK]` notları, sonuç veya kaynak eklenmeden önce kapatılmalıdır. Sağlık tanısı iddiası yoktur.

## Öz

Uzaktan fotopletismografi (remote photoplethysmography, rPPG), yüz videosundaki küçük renk değişimlerinden nabız dalgası ve kalp atım hızı (HR) kestirmeyi amaçlar. Bu çalışmada klasik görüntü ve sinyal işleme yöntemlerinden başlayan, FactorizePhys tabanlı derin öğrenme modeliyle devam eden ve son olarak telefon tarayıcısında çevrimdışı çalışabilen bir HR ölçüm prototipi geliştirilmiştir. Sistem; yüz bölgesinden 72 × 72 RGB kareleri çıkarır, derin modelle kan hacmi nabız (BVP) dalga biçimini kestirir, dalgayı süzer ve HR'ı kısa pencerelerde hesaplar. Çevrimdışı değerlendirmede tepe frekansı takibi için Viterbi yöntemi kullanılmıştır. Model geliştirme aşamasında kişi bazında ayrılmış eğitim, doğrulama ve test verileri kullanılmış; MCD-rPPG'nin üç kamera görünümü ile UBFC-rPPG ve PURE kaynakları farklı deney turlarında değerlendirilmiştir. Ana testteki 28 videoda FactorizePhys'in 5. tur son ağırlıkları, 10 saniyelik pencerelerde Viterbi ile 1,10 atım/dakika (BPM) ortalama mutlak hata (MAE) vermiştir. Ayrı telefon/yan USB kamera testindeki 28 videoda MAE 1,64 BPM'dir. Sonraki MCD telefon uyarlama deneyi, aynı 48 kayıtta mevcut modele karşı iyileşme sağlamamıştır (1,3295'e karşı 1,2704 BPM); bu nedenle uygulamanın modeli değiştirilmemiştir. Tarayıcı prototipi, MCD'den 60 kayıt kesitinin sahte kamera girişiyle yapılan uçtan uca testinde 3,38 BPM toplam MAE üretmiştir; bu deney gerçek kullanıcılarla telefon saha çalışması değildir. Bulgular, kontrollü veri kümelerinde düşük HR hatasının mümkün olduğunu, ancak kamera koşullarına aktarımın ve canlı ölçümün ayrıca doğrulanması gerektiğini göstermektedir.

**Anahtar kelimeler:** uzaktan fotopletismografi, nabız kestirimi, FactorizePhys, Viterbi, yüz videosu, çevrimdışı tarayıcı uygulaması

## 1. Giriş

Fotopletismografi (PPG), deri altındaki kan hacmi değişimlerini optik olarak izler. Geleneksel PPG sensörü ışık kaynağı ve fotodedektörü cilde temas ettirirken, rPPG sıradan bir RGB kamerayla yüz derisinden yansıyan ışığı gözlemler. Nabızla ilişkili renk değişimleri küçük olduğundan ölçüm; baş hareketi, yüz ifadesi, aydınlatma, kamera pozlaması, sıkıştırma ve cilt görünürlüğünden etkilenir. Ortam ışığı ve tüketici kamerasıyla uzaktan PPG sinyalinin ölçülebileceği daha önce gösterilmiştir [1].

Klasik rPPG yöntemleri yüz veya cilt bölgelerinin renk izlerini işler. GREEN, CHROM ve POS gibi yöntemler farklı renk kanalı birleşimleriyle nabız dışı değişimleri bastırmayı hedefler [2, 3]. Derin öğrenme yöntemleri ise yüz videosundan BVP dalgasını uçtan uca kestirebilir. Ancak farklı veri kümeleri ve çekim koşulları arasında ölçülen performansın değişmesi, model başarısını tek bir benchmark sayısına indirgemeyi güçleştirir. Bu nedenle veri ayrımı, PPG referansının kalitesi ve görüntü-sensör zaman eşleşmesi değerlendirme sonucunun ayrılmaz parçalarıdır.

Bu dönem projesi başlangıçta klasik görüntü işleme yöntemlerini uygulamayı hedeflemiş, geliştirme sırasında derin model eğitimi ve mobil tarayıcıda çıkarım da eklenmiştir. Proje belgelerindeki deney kayıtları, yeni eğitim turlarının her zaman iyileşme getirmediğini gösteriyor. Bu çalışma bu nedenle “en iyi rPPG modeli” iddiası kurmak yerine, proje içinde kullanılan model ve işlem hattını tanımlamayı; mevcut verideki HR başarımını ve tarayıcıya aktarım sınırlarını raporlamayı amaçlamaktadır.

Bu taslağın ele aldığı sorular şunlardır:

1. Kişi ayrımı gözetilerek geliştirilen FactorizePhys modeli, projede tanımlanan ana ve telefon/yan kamera testlerinde hangi HR hatasını vermektedir?
2. Aynı MCD test kayıtlarında yapılan telefon verisine uyarlama mevcut modeli iyileştirmiş midir?
3. Eğitilmiş model, önceden kaydedilmiş test videosu tarayıcı kamerasına verildiğinde uçtan uca çalışabilmekte midir ve bu testin yorumu hangi sınırlar içindedir?

## 2. Materyal ve Metot

### 2.1 Sistem genel görünümü

Sistem iki nabız dalgası çıkarım hattı içerir. Klasik hatta yüz bölgesinin renk izleri GREEN, ICA, CHROM, POS veya LGI yöntemiyle işlenir. Derin hatta yüz kareleri FactorizePhys ağına verilir ve BVP dalgası kestirilir. Her iki hatta da sinyal işleme ve HR kestirimi uygulanır. Bu makalenin birincil nicel sonuçları derin öğrenme hattına ve proje sonuçlarında belirtilen değerlendirme protokolüne aittir.

Uygulama, yüz tespiti için pico tabanlı algılayıcıyı ve gerektiğinde YuNet yedeğini kullanır. Yüz görüntüsü 72 × 72 boyutuna getirilerek ONNX biçimindeki ağa aktarılır. Tarayıcıda çıkarım onnxruntime-web ile yerel olarak yapılır; canlı HR izi çevrimiçi ileri Bayes takibiyle yumuşatılır. Çevrimdışı araştırma analizlerinde ise Viterbi izleme kullanılabilir. Bu iki takip kipi aynı algoritma gibi sunulmamalıdır.

### 2.2 Veri kümeleri ve deney ayrımı

Eğitim turları boyunca MCD-rPPG, UBFC-rPPG ve PURE kullanılmıştır. Bu kaynakların hepsi her deneyde birlikte kullanılmamıştır. Örneğin uygulamadaki FactorizePhys 5. tur modeli, PURE üzerinde önceden eğitilmiş ağırlıklardan başlatılmış ve MCD-rPPG ile UBFC-rPPG eğitim verileri kullanılarak ince ayarlanmıştır. MCD-rPPG; önden webcam, telefon ve yan kamera görünümlerini, dinlenme ve egzersiz sonrası koşullarını içerir. MCD'nin yayınlanmış tanımı 600 kişiden ve üç kamera görünümünden oluşan veri kümesini bildirir [4]. Bu projedeki 5. tur eğitiminde kalite denetiminden sonra 3.006 MCD videosu ve ayrıca diğer belirtilen kaynaklar kullanılmıştır; bu sayı, MCD'nin tüm ham kayıtlarının eğitimde kullanıldığı anlamına gelmez.

Birincil ana test 8 UBFC deneğine ait videolar ve testte tutulan 10 kişinin MCD önden webcam kayıtlarından oluşan toplam 28 videodur. Telefon/yan USB testinde aynı MCD test kişilerine ait 28 kamera kaydı raporlanmıştır. Proje araştırma günlüğüne göre test kişileri eğitim ve doğrulamada kullanılmamıştır. Video düzeyi kayıtların aynı kişilere ait tekrarlı koşullar içerebileceği için video sayısı bağımsız kişi sayısı olarak yorumlanmamalıdır.

Sonraki telefon uyarlama A kontrolü, tur5 `last.pth` ağırlığından başlatılmış ve MCD'nin üç kamera görünümünde çalıştırılmıştır. Deney manifestindeki seed 42 kişi listeleri 90 eğitim, 10 doğrulama ve 10 test kişisi olarak ayrıdır. Kalite filtrelerinden sonra eğitim günlüğü 442 eğitim videosu (89 kişi), 39 doğrulama videosu ve testte değerlendirmeye alınan 48 videoyu bildirir [5].

### 2.3 Derin model ve eğitim

FactorizePhys, uzamsal-zamansal yüz video girdisinden BVP dalgası üretmek için tasarlanmış 3B evrişimli bir ağdır; mimarinin dikkat bileşeni uzamsal, zamansal ve kanal bilgilerini faktörize eder [6]. Projede kullanılan eğitim ön işlemesi yüz kutusunu Haar kaskadıyla belirleme, 72 × 72 RGB kırpıntı ve görüntüyü 30 Hz'e yeniden örneklemedir. Model girdisi 160 karelik, yaklaşık 5,3 saniyelik parçalardan oluşur.

5. turda model PURE üzerinde önceden eğitilmiş ağırlıklardan başlatılmıştır. Eğitimde MCD ile UBFC kayıtları kullanılmış; negatif Pearson kaybı, AdamW ve cosine öğrenme oranı uygulanmıştır. Kayıtlar kişiye göre eğitim, doğrulama ve test kümelerine ayrılmış; en iyi epoch doğrulama kümesindeki pencere MAE'siyle seçilmiştir. Eğitim 100 epoch ve epoch başına 500 adım olarak raporlanmıştır. `[TAMAMLANACAK: 5. tur eğitim konfigürasyon dosyasından batch/clip ayarları, tüm veri kaynaklarının kesin sürümleri ve MCD işaret/zaman düzeltme adımları yöntem tablosuna aktarılacak.]`

Telefon uyarlama A koşusu 20 epoch × 300 adım sürmüş, öğrenme oranı `5e-5` olarak kaydedilmiştir. Bu deney ana modelin eğitim tanımıyla karıştırılmamalı; sonuçları yalnız aynı 48 MCD test videosundaki eşleştirilmiş karşılaştırmaya eklenmiştir.

### 2.4 Sinyal işleme ve nabız kestirimi

Modelin ürettiği BVP dalgası detrend ve bant geçiren süzgeçten geçirilir. Kalp hızı, 10 saniyelik pencerelerde bir saniyelik adımlarla spektrum tepesinden hesaplanır. Viterbi takibi, ardışık pencereler arasında fizyolojik olarak ani olmayan frekans yolunu seçmek için çevrimdışı karşılaştırmalarda kullanılır. Canlı uygulama ileri Bayes takibi kullandığından, uygulama deneyi Viterbi kullanılan çevrimdışı testlerle birebir aynı işlem hattı değildir.

### 2.5 Karşılaştırma ve ölçütler

Birincil ölçüt, pencere bazındaki tahmini HR ile PPG referansından elde edilen HR arasındaki ortalama mutlak hatadır:

\[
\mathrm{MAE}=\frac{1}{N}\sum_{i=1}^{N}|\widehat{HR}_i-HR_i|.
\]

Birim BPM'dir. Proje sonuçlarında ayrıca tahminlerin ±5 BPM içinde kalan yüzdesi raporlanır. Ana 28 video ve telefon/yan USB 28 videosu için 5. tur sonuçları; telefon uyarlama A için 48 ortak test videosundaki sonuçlarla ayrı tutulmuştur. Bu testlerin pencere sayısı, pencerelerin videolar/kişiler arasında nasıl ağırlıklandırıldığı ve dışlanan kayıtların raporlaması sonuç tablolarında açıkça belirtilmelidir. `[TAMAMLANACAK: sonuç CSV'lerinden kişi düzeyinde MAE/CI ve Bland–Altman analizi üretilecek; eşleştirilmiş karşılaştırmanın kişi düzeyi istatistiği eklenecek.]`

## 3. Deneysel Bulgular

### 3.1 Ana test ve kamera koşulları

Projenin 5. tur raporunda 28 videoluk ana testte modelin son epoch ağırlıkları Viterbi ile 1,10 BPM pencere MAE ve %95,84 ±5 BPM oranı vermiştir. Aynı rapordaki klasik POS + Viterbi sonucu 3,54 BPM, PURE üzerinde hazır FactorizePhys + Viterbi sonucu 2,57 BPM'dir. Bunlar aynı proje protokolü içinde yapılan karşılaştırmalardır; başka yayınlardaki benchmark sayılarıyla doğrudan kıyas değildir.

Telefon ve yan USB kameralardan oluşan ayrı 28 videoluk testte tur5 için raporlanan MAE 1,64 BPM'dir. Bu sonuç, bu kamera kayıtlarında modelin klasik POS'a (15,63 BPM) ve PURE hazır FactorizePhys'e (7,47 BPM) göre daha düşük hata verdiğini gösterir. Test, gerçek zamanlı telefon tarayıcısı veya yeni katılımcılar üzerinde yapılan saha testi değildir.

**Tablo 1. Proje içi 5. tur karşılaştırması (pencere MAE, BPM)**

| Test kümesi | POS + Viterbi | PURE hazır FactorizePhys + Viterbi | FactorizePhys tur5 + Viterbi |
|---|---:|---:|---:|
| Ana test: 8 UBFC + 20 MCD webcam videosu | 3,54 | 2,57 | **1,10** |
| Telefon / yan USB: 28 MCD videosu | 15,63 | 7,47 | **1,64** |

Kaynak: `results/derin_ogrenme/kaggle_tur5/SONUCLAR.md` ve `docs/07_arastirma_gunlugu.md`. Ana test ve telefon/yan USB satırları ayrı test gruplarıdır.

### 3.2 Telefon verisine uyarlama kontrolü

Telefon uyarlama A koşusunda doğrulama MAE'si epoch 5'te en düşük 1,7725 BPM olmuş, epoch 20'de 1,8756 BPM'ye yükselmiştir. Aynı 48 MCD test videosunda, 160 karelik pencereler, hop=80 ve Viterbi kullanıldığında tur5 1,2704 BPM; A koşusunun en iyi checkpoint'i 1,3295 BPM MAE vermiştir. A modelinin hatası 0,0591 BPM daha yüksektir. Hop=160 duyarlılık kontrolünde A ile tur5 arasındaki fark çok küçüktür (1,3035 ve 1,3148 BPM). Dolayısıyla bu deney, telefon artırması olmayan MCD ince ayarının tur5'i iyileştirdiğine kanıt sağlamamıştır [5].

Bu karşılaştırma tek seed, tek test kümesi ve 10 test kişisiyle sınırlıdır. Sonuç, tüm telefon kameralarında başarısızlık veya genelleme hakkında kesin hüküm değildir. Aynı test kümesinde birden çok pencere bulunması örnekleri bağımsız katılımcılar haline getirmez.

### 3.3 Tarayıcı prototipinin uçtan uca sınaması

MCD'den seçilen 60 kayıt kesiti tarayıcıda sahte kamera girişi olarak çalıştırılmıştır. Kayıtlarda uygulama toplam 3,38 BPM MAE ve pencerelerin %84'ünde ±5 BPM içinde tahmin raporlamıştır. Kamera grupları için proje özetindeki MAE değerleri önden webcam'de 3,6 BPM, telefonda 3,7 BPM ve yan USB kamerada 2,9 BPM'dir. Bu deney, uygulamanın video yakalama, yüz bulma, model çalıştırma ve HR gösterme bileşenlerini bir arada sınar; kesitler önceden kaydedilmiş ve sentetik kamera kaynağıyla verilmiştir. Bu nedenle gerçek kullanıcılarla çekilmiş bağımsız mobil saha doğrulaması olarak değerlendirilmemelidir.

### 3.4 Olumsuz ve sınırlayıcı deneyler

MCD ile telefon uyarlama A, aynı 48 test videosunda tur5'i geçmemiştir. Telefon artırması kullanılan B koşusunda da epoch 20 modeli başlangıç/tur5 sonucunu iyileştirmemiştir. PURE ile sıfırdan eğitilen MMRPhys, UBFC testinde düşük hata üretse de projedeki telefon/USB testinde tur5'ten daha yüksek hata vermiştir. PhysDrive ve EMPD içeren daha sonraki ince ayar karşılaştırmasında doğrulama başlangıç ağırlıklarından daha iyi hale gelmemiştir. Bu olumsuz sonuçlar, veri eklemenin veya daha fazla eğitim yapmanın tek başına performansı artırdığını varsaymamak gerektiğini göstermektedir. Bu farklı koşular ayrı veri ayrımı ve metriklere sahiptir; tek bir ortak sıralama tablosunda birleştirilmemiştir.

## 4. Tartışma ve Sonuçlar

Bu proje kapsamında klasik renk tabanlı sinyal işleme, FactorizePhys ile BVP kestirimi ve tarayıcı içinde yerel HR çıkarımı bir araya getirilmiştir. Proje içi ana testte tur5 için 1,10 BPM, telefon/yan USB testinde 1,64 BPM pencere MAE raporlanmış; daha yeni 48 videoluk telefon uyarlama A kontrolü ana modelin üzerine çıkamamıştır. Tarayıcı prototipi önceden kaydedilmiş 60 MCD kesitinde uçtan uca çalışmış, ancak test düzeni canlı mobil kullanıcı çalışması değildir.

Sonuçlar, ölçüm başarımını yalnız mimariye bağlamanın doğru olmadığını gösteriyor. Kamera görünümü, yüz kırpıntısının kalitesi, PPG referansının sinyal kalitesi ve görüntü ile sensör arasındaki senkronizasyon ölçümü etkileyebilir. Değişik deney turlarında kullanılan test kümeleri ve pencerelerin hesaplanma protokolleri farklı olduğundan sonuçlar doğrudan kıyaslanmamalıdır. Ayrıca mevcut raporlardaki bazı ortalamalar pencere düzeyindedir; pencere kümelenmesini dikkate alan kişi düzeyinde belirsizlik aralıkları henüz makaleye eklenmemiştir.

Bu çalışmanın sınırları şunlardır: bağımsız olarak toplanmış yeni katılımcı verisi yoktur; gerçek telefonlarda canlı saha ölçümü tamamlanmamıştır; makale için Bland–Altman ve kişi düzeyinde güven aralıkları henüz hesaplanmamıştır; tüm deneyler farklı tohumlarla tekrar edilmemiştir. Solunum hızı çıktısı doğrulanmadığı için uygulamaya eklenmemiştir. Sistem araştırma prototipidir ve klinik karar veya tanı için tasarlanmamıştır.

Bir sonraki makale revizyonunda öncelik, tüm ana karşılaştırmaları tek bir önceden tanımlanmış protokol altında yeniden üretmek, kişi düzeyinde istatistikleri ve belirsizlikleri vermek, model ağırlıkları ile veri sürümlerini izlenebilir biçimde tanımlamak ve gerçek telefonlarda gecikme/başarı oranı ölçmektir. Yüz videosu ve veri lisansları için her veri kümesinin kullanım ve yayın koşulları ayrıca doğrulanmalıdır.

## Kaynaklar

1. W. Verkruysse, L. O. Svaasand ve J. S. Nelson, “Remote plethysmographic imaging using ambient light,” *Optics Express*, 16(26), 21434–21445, 2008. [doi:10.1364/OE.16.021434](https://doi.org/10.1364/OE.16.021434).
2. G. de Haan ve V. Jeanne, “Robust Pulse Rate From Chrominance-Based rPPG,” *IEEE Transactions on Biomedical Engineering*, 60(10), 2878–2886, 2013. [doi:10.1109/TBME.2013.2266196](https://doi.org/10.1109/TBME.2013.2266196).
3. W. Wang, A. C. den Brinker, S. Stuijk ve G. de Haan, “Algorithmic principles of remote PPG,” *IEEE Transactions on Biomedical Engineering*, 64(7), 1479–1491, 2017. [doi:10.1109/TBME.2016.2609282](https://doi.org/10.1109/TBME.2016.2609282).
4. K. Egorov, S. Botman, P. Blinov, G. Zubkova, A. Ivaschenko, A. Kolsanov ve A. Savchenko, “Gaze into the Heart: A Multi-View Video Dataset for rPPG and Health Biomarkers Estimation,” *Proceedings of the 33rd ACM International Conference on Multimedia*, 2025. [doi:10.1145/3746027.3758255](https://doi.org/10.1145/3746027.3758255).
5. N. Güven, “Telefon uyarlama A — seed 42: deney sonuçları ve veri denetimi,” proje içi deney raporu, 14 Aralık 2026. [Rapor](../results/derin_ogrenme/telefon_uyarlama_A_seed42/SONUCLAR.md).
6. J. Joshi, S. S. Agaian ve Y. Cho, “FactorizePhys: Matrix Factorization for Multidimensional Attention in Remote Physiological Sensing,” *Advances in Neural Information Processing Systems 37*, 2024. [NeurIPS makale sayfası](https://proceedings.neurips.cc/paper_files/paper/2024/hash/af1c61e4dd59596f033d826419870602-Abstract-Conference.html).
7. X. Liu et al., “rPPG-Toolbox: Deep Remote PPG Toolbox,” *NeurIPS 2023 Datasets and Benchmarks Track*, 2023. [Makale](https://papers.neurips.cc/paper_files/paper/2023/file/d7d0d548a6317407e02230f15ce75817-Paper-Datasets_and_Benchmarks.pdf).

## Makale öncesi açık işler

- [ ] 5. tur eğitim ayarlarını, tüm veri kaynaklarının sürüm ve kişi sayılarını eğitim konfigürasyonundan kesinleştir.
- [ ] Sonuç CSV'lerinden kişi bazında MAE, güven aralığı, RMSE, korelasyon ve Bland–Altman üret.
- [ ] 1,10 ve 1,64 BPM sonuçlarının tam video listesi, pencere ağırlıklandırması ve kalite filtrelerini raporla.
- [ ] Uygulama testindeki model sürümü ve ileri Bayes ayarlarını raporla; 60 kesitin seçim ölçütünü ve yüz bulunamayan süreleri ver.
- [ ] MCD, UBFC-rPPG, PURE ve kullanılan model ağırlıklarının yayın/lisans şartlarını yeniden doğrula.
- [ ] Yazar künyesi, ders/kurum yazım kuralları ve örnek makalenin biçim şablonunu danışman/hoca olmadan da bölüm koşullarına göre tamamla.
