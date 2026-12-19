#!/usr/bin/env python
"""
Makalenin yöntem karşılaştırma tabloları (Tablo 4-7): kişi düzeyinde GA, Holm düzeltmeli Wilcoxon ve tekrarlı ölçüme
uygun Bland–Altman uyum sınırları. Yeni model koşusu yapmaz; kayıtlı CSV'leri okur.

* MAE: video başına pencere MAE'lerinin ortalaması (bütün raporlarla aynı tanım).
* GA: kişi başına MAE'lerin ortalaması için kişiler üzerinden bootstrap (10 000, tohum 42).
* p: video ve kişi düzeyinde eşleştirilmiş Wilcoxon; Holm düzeltmesi kişi düzeyindeki p'lere, bütün tabloda tek aile.
* Uyum sınırları: Bland ve Altman (2007), gerçek değerin değiştiği tekrarlı ölçüm; farkın varyansı kişiler arası ve
  kişi içi bileşenlere ayrılır (tek yönlü ANOVA, dengesiz küme).

    python scripts/makale_karsilastirma.py
"""
import os

import numpy as np
import pandas as pd

from tur7c_karsilastir import person, pval

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
DL = os.path.join(ROOT, "results", "derin_ogrenme")
OUT = os.path.join(ROOT, "results", "makale")
V = "+Viterbi"
OURS = "FactorizePhys ince ayarlı (son epoch)"


def load(path):
    d = pd.read_csv(os.path.join(DL, path, "test_sonuclari.csv"))
    return d.pivot_table(index="video", columns="yöntem", values="MAE")


def ci(per, n=10000):
    rng = np.random.default_rng(42)
    b = rng.choice(per, size=(n, len(per)), replace=True).mean(1)
    return np.percentile(b, [2.5, 97.5])


def holm(p):
    p = np.asarray(p, float)
    order, m, out, run = np.argsort(p), len(p), np.empty(len(p)), 0.0
    for rank, i in enumerate(order):
        run = max(run, min(1.0, (m - rank) * p[i]))
        out[i] = run
    return out


def compare(rows, test, label, x, ref):
    both = pd.concat([x.rename("x"), ref.rename("ref")], axis=1).dropna()
    per = both.groupby(person).mean()
    lo, hi = ci(per.x.to_numpy())
    d = both.x - both.ref
    rows.append({"test": test, "yöntem": label, "video": len(both), "kişi": len(per), "MAE": both.x.mean(),
                 "MAE_kişi": per.x.mean(), "GA_alt": lo, "GA_üst": hi, "bizim": both.ref.mean(),
                 "bizimki iyi (>0,5)": int((d > 0.5).sum()), "bizimki kötü (>0,5)": int((d < -0.5).sum()),
                 "p_video": pval(both.x, both.ref), "p_kişi": pval(per.x, per.ref)})


def repeated_loa(w):
    d = (w.tahmin - w.referans).to_numpy()
    g = w.kisi.to_numpy()
    n = pd.Series(d).groupby(g).size().to_numpy()
    mean = pd.Series(d).groupby(g).mean().to_numpy()
    N, k = len(d), len(n)
    ssw = float(((d - pd.Series(d).groupby(g).transform("mean").to_numpy()) ** 2).sum())
    ssb = float((n * (mean - d.mean()) ** 2).sum())
    msw, msb = ssw / (N - k), ssb / (k - 1)
    n0 = (N - (n ** 2).sum() / N) / (k - 1)
    between = max(0.0, (msb - msw) / n0)
    sd = np.sqrt(between + msw)
    lo, hi = ci(mean)
    return {"kişi": k, "pencere": N, "sapma": d.mean(), "sapma_kişi_ort": mean.mean(), "sapma_GA_alt": lo, "sapma_GA_üst": hi,
            "SS_kişi_içi": np.sqrt(msw), "SS_kişiler_arası": np.sqrt(between), "alt": d.mean() - 1.96 * sd, "üst": d.mean() + 1.96 * sd}


def main():
    main_t, cam_t = load("kaggle_tur5"), load("test_kamera_tur5")
    rows = []
    for test, w in (("Ana test", main_t), ("Telefon / yan USB", cam_t)):
        ref = w[OURS + V]
        for label, col in (("POS (tüm yüz)", "POS tüm yüz" + V), ("POS (yüz kırpıntısı)", "POS (yüz kırpıntısı)" + V),
                           ("FactorizePhys, PURE hazır ağırlık", "FactorizePhys PURE (hazır)" + V),
                           ("Bu çalışma, Viterbi'siz", OURS), ("Bu çalışma", OURS + V)):
            if col in w:
                compare(rows, test, label, w[col], ref)
    for test, sub, ref in (("Ana test", "", main_t), ("Telefon / yan USB", "test_kamera", cam_t)):
        c, h = load(os.path.join("kaggle_tur7_C", sub)), load(os.path.join("kaggle_tur10_H", sub))
        for label, x in (("FactorizePhys, sıfırdan", c["FactorizePhys sıfırdan (7. tur)" + V]),
                         ("FacePhys, hazır ağırlık", h["FacePhys hazır (RLAP)" + V]),
                         ("FacePhys, ince ayarlı", h["FacePhys ince ayarlı (10. tur H)" + V])):
            compare(rows, test, label, x, ref[OURS + V])
    t = pd.DataFrame(rows)
    m = t.p_kişi.notna()
    t.loc[m, "p_kişi_Holm"] = holm(t.p_kişi[m])
    t.loc[m, "p_video_Holm"] = holm(t.p_video[m])
    t.to_csv(os.path.join(OUT, "tablo_karsilastirma.csv"), index=False)
    print(t.to_markdown(index=False, floatfmt=".4g"))

    # Etiket kayması düzeltmesi: 2. ve 3. tur aynı başlangıçtan; 3. turda etiket kayması düzeltildi ve bozuk etiketler atıldı
    p = pd.DataFrame([])
    r = []
    cam3 = load("test_kamera")
    for suf, ad in ((V, "Viterbi"), ("", "Viterbi'siz")):
        compare(r, "Telefon / yan USB", f"2. tur, {ad}", cam3["2. tur (son epoch)" + suf], cam_t["3. tur (son epoch)" + suf])
        t3 = load("kaggle_tur3")
        compare(r, "Ana test", f"2. tur, {ad}", t3["2. tur (son epoch)" + suf], t3[OURS + suf])
    p = pd.DataFrame(r).rename(columns={"bizim": "3. tur"})
    p.to_csv(os.path.join(OUT, "tablo_etiket_duzeltme.csv"), index=False)
    print(p.to_markdown(index=False, floatfmt=".4g"))

    w = pd.read_csv(os.path.join(OUT, "pencereler.csv"))
    b = pd.DataFrame([{"küme": k, **repeated_loa(g)} for k, g in w.groupby("küme", sort=False)])
    b.to_csv(os.path.join(OUT, "tablo_uyum_sinirlari.csv"), index=False)
    print(b.to_markdown(index=False, floatfmt=".3f"))

    s = []
    for k, g in w.groupby("küme", sort=False):      # referansın medyanını bilen sabit tahmin: yöntemler için alt ölçüt
        c = (g.referans - g.referans.median()).abs()
        s.append({"küme": k, "sabit": g.referans.median(), "MAE": c.groupby(g.video).mean().mean(),
                  "ref_min": g.referans.min(), "ref_max": g.referans.max()})
    g = w[w["küme"] != "Uygulama v20 (60 kesit)"].copy()
    g["hata"] = (g.tahmin - g.referans).abs()
    s = pd.DataFrame(s)
    s.to_csv(os.path.join(OUT, "tablo_sabit_tahmin.csv"), index=False)
    print(s.to_markdown(index=False, floatfmt=".2f"))
    q = g.groupby(["küme", "grup", "video"]).hata.mean().groupby(["küme", "grup"]).agg(["size", "mean", "median", "max"])
    q.to_csv(os.path.join(OUT, "tablo_kamera_durum.csv"))
    print(q.to_markdown(floatfmt=".2f"))

    # Uygulama (v20) ve aynı saniyelerde çevrimdışı model (scripts/mobil_fark_analizi.py çıktısı)
    d = pd.read_csv(os.path.join(ROOT, "results", "mobil_dogrulama_v20_hop80", "fark_kesitler.csv"))
    u, o = "uygulama_MAE", "cevrimdisi_viterbi_MAE"
    r = []
    for k, g in [("Hepsi", d), *d.groupby("kamera")]:
        per = g.groupby(g.ad.map(person))[[u, o]].mean()
        r.append({"kamera": k, "kesit": len(g), "uygulama": g[u].mean(), "cevrimdisi": g[o].mean(),
                  "p_kesit": pval(g[u], g[o]), "p_kişi": pval(per[u], per[o])})
    r = pd.DataFrame(r)
    r.to_csv(os.path.join(OUT, "tablo_uygulama.csv"), index=False)
    print(r.to_markdown(index=False, floatfmt=".4g"))


if __name__ == "__main__":
    main()
