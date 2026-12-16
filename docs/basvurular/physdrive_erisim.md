# PhysDrive erişim kaydı

PhysDrive: araç içinde sürüş sırasında kaydedilmiş RGB (ve NIR) yüz videoları, BVP ve nabız (`HR.mat`) etiketleri.
Kaynak: [resmî depo](https://github.com/WJULYW/PhysDrive-Dataset). Tam RGB verisi yazarlara e-postayla başvurularak
alınıyor; kullanım akademik, ticari kullanım yasak.

## Süreç

| Tarih | Olay |
|---|---|
| 18 Kasım 2026 | Proje sahibi, kurumsal (Fırat Üniversitesi) e-posta adresinden ders projesi için akademik erişim başvurusunu yanıtladı. Konu: *Academic access request for full PhysDrive RGB data — Firat University course project*. |
| 23 Kasım 2026 | Veri setinin yazarlarından indirme bağlantısı geldi. Bağlantı bir hafta geçerliydi; süresi dolarsa yeniden başvurulması istendi. |
| 23–26 Kasım 2026 | `PhysDrive(Pub).zip` (~70 GB, 15 paket) indirildi; ilk eğitim 26 Kasım'da yapıldı. |

Yazışmanın aslı proje sahibinin e-posta kutusundadır; kişisel adresler bu depoya yazılmaz.

## Kullanım koşulları ve projedeki uygulama

- Veri ve ondan üretilen yüz kırpıntıları herkese açık bir yere konmaz, yeniden dağıtılmaz.
- Ham paketler yalnızca özel Kaggle veri girdisi olarak; hazırlanan kırpıntılar yalnızca özel Kaggle Notebook
  Output'unda tutulur.
- Hugging Face'teki özel `rppg-cikti` yedeğine yalnız model ağırlıkları, günlükler ve sonuç tabloları gider.
- Git deposunda PhysDrive videosu, kırpıntısı veya etiket dosyası bulunmaz; yalnız oturum adları ve hata/kalite
  özetleri raporlanır.
- Makalede veri seti yayınına atıf yapılır ve erişimin yazarlardan alındığı belirtilir. Yayın öncesinde yazarların
  güncel kullanım şartları ve beklenen atıf metni yeniden kontrol edilmelidir.
