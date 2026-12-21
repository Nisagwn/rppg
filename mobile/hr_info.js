// Sonuçtan sonra kullanıcının seçtiği duruma göre kısa bilgi. Teşhis değildir; eşikler dinlenen yetişkinler içindir.
export const CONTEXT_LABEL = Object.freeze({ dinlenme: "dinleniyor", hareket: "hareketli", spor: "spor sonrası" });

const REST_LOW = 60, REST_HIGH = 100, MARGIN = 3;   // MARGIN: ölçüm hatası kadar taşan değer "sınırda" sayılır
const CARE = "Hep böyle çıkıyorsa ya da göğüs ağrısı, bayılma veya nefes darlığı varsa sağlık kuruluşuna başvurun.";

export function hrInfo(hr, context) {
  const v = Math.round(hr);                       // ekranda görünen sayı
  if (!Number.isFinite(v) || !Object.hasOwn(CONTEXT_LABEL, context)) return "";
  if (context === "spor") return "Spordan sonra nabzın yükselmesi beklenir. Dinlenme nabzınız için bir süre dinlenip tekrar ölçün.";
  if (context === "hareket") return "Hareket nabzı yükseltir. Dinlenme nabzınız için 5 dakika oturup tekrar ölçün.";
  if (v >= REST_LOW && v <= REST_HIGH) return `Dinlenen yetişkinler için olağan aralıkta (${REST_LOW}–${REST_HIGH}).`;
  if (v >= REST_LOW - MARGIN && v <= REST_HIGH + MARGIN) return `Olağan aralığın (${REST_LOW}–${REST_HIGH}) sınırında. Birkaç dakika sonra tekrar ölçün.`;
  if (v > REST_HIGH) return `Olağan dinlenme aralığının (${REST_LOW}–${REST_HIGH}) üstünde. Kahve, stres veya ateş yükseltebilir; 5 dakika oturup tekrar ölçün. ${CARE}`;
  return `Olağan dinlenme aralığının (${REST_LOW}–${REST_HIGH}) altında. Düzenli spor yapanlarda sık görülür; tekrar ölçerek doğrulayın. ${CARE}`;
}
