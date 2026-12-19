#!/usr/bin/env python
"""
Makale tabloları ve şekilleri: kişi düzeyinde belirsizlik, korelasyon ve Bland–Altman.

1. tur5 (uygulamadaki model, kaggle_tur5/last.pth) + Viterbi; ana test (data/dl/test, 28 video) ve telefon/yan USB testi
   (data/dl/test_kamera, 28 video). Pencere 10 s, adım 1 s (dl_evaluate.py ile aynı hat; 1,10 / 1,64 BPM'yi yeniden
   üretmeli).
2. Uygulama v20 (sahte kamera, 60 MCD kesiti, hop 80; results/mobil_dogrulama_v20_hop80): saniyelik kayıtlar, referans
   sonucun ait olduğu pencereye göre (t_dalga).

Belirsizlik: aynı kişinin videoları ve pencereleri bağımsız değildir. MAE kişi başına ortalanır; %95 güven aralığı
kişiler üzerinden yeniden örnekleme (küme bootstrap, 10 000 tekrar). Bland–Altman şeklindeki uyum sınırları tekrarlı
ölçüme göredir (makale_karsilastirma.repeated_loa); tablo_istatistik.csv pencereleri bağımsız sayan eski sınırları tutar.

    python scripts/makale_istatistik.py --out results/makale
"""
import argparse
import glob
import json
import os
import sys

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from dl_common import ROOT, build_model, hr_from_bvp, predict_video, reference_hr  # noqa: E402
from dl_evaluate import group_of, test_videos, video_name  # noqa: E402
from rppg.io_utils import gt_window_hr, load_mcd_item  # noqa: E402

RNG = np.random.default_rng(42)


def cluster_ci(df, value="hata", cluster="kisi", n=10000):
    """Kişi başına ortalama mutlak hata; kişiler üzerinden bootstrap %95 GA."""
    per = df.groupby(cluster)[value].mean().to_numpy()
    boots = RNG.choice(per, size=(n, len(per)), replace=True).mean(1)
    return float(per.mean()), float(np.percentile(boots, 2.5)), float(np.percentile(boots, 97.5)), len(per)


def summarize(w, name):
    err = w.tahmin - w.referans
    m, lo, hi, k = cluster_ci(w.assign(hata=err.abs()))
    d = err.to_numpy()
    return {"küme": name, "kişi": k, "video": w.video.nunique(), "pencere": len(w),
            "MAE_video": float(w.assign(h=err.abs()).groupby("video").h.mean().mean()),   # önceki raporlarla aynı tanım
            "MAE_pencere": float(np.abs(d).mean()), "MAE_kişi": m, "GA_alt": lo, "GA_üst": hi,
            "RMSE": float(np.sqrt((d ** 2).mean())), "r": float(np.corrcoef(w.tahmin, w.referans)[0, 1]),
            "≤5BPM%": float((np.abs(d) <= 5).mean() * 100),
            "BA_sapma": float(d.mean()), "BA_alt": float(d.mean() - 1.96 * d.std(ddof=1)),
            "BA_üst": float(d.mean() + 1.96 * d.std(ddof=1))}


def model_windows(model, test_dir):
    rows = []
    for p in test_videos(test_dir):
        meta = np.load(p)
        frames = np.load(p[:-4] + ".npy", mmap_mode="r")
        pred = predict_video(model, np.asarray(frames), "cpu")
        c, _, hr_v = hr_from_bvp(pred)
        ref = reference_hr(meta["bvp"], c)
        src = str(meta["source"])
        kisi = f"{src}_{meta['person']}"
        for ci, h, r in zip(c, hr_v, ref):
            rows.append({"video": video_name(p), "kisi": kisi, "grup": group_of(meta), "merkez": ci,
                         "tahmin": float(h), "referans": float(r)})
        print(f"  {video_name(p):28s} MAE {np.abs(hr_v - ref).mean():5.2f}", flush=True)
    return pd.DataFrame(rows)


def app_windows(run_dir, s0=30.0):
    db = pd.read_csv(os.path.join(ROOT, "data", "MCD", "db.csv"))
    db["ad"] = db.video.map(lambda v: os.path.splitext(os.path.basename(v))[0])
    db = db.set_index("ad")
    rows = []
    for f in sorted(glob.glob(os.path.join(run_dir, "teshis", "*_log.json"))):
        ad = os.path.basename(f)[:-9]
        log = json.load(open(f))
        t = np.array([r["t"] for r in log])
        td = np.array([r.get("t_dalga", r["t"]) for r in log])
        hr = np.array([r["hr"] for r in log])
        m = (t >= 10) & (t <= 39)
        d = db.loc[ad]
        gt = load_mcd_item(os.path.join(ROOT, "data", "MCD"), d.video, d.meta, d.ppg_sync)["gt"]
        ref = gt_window_hr(gt, s0 + td[m] - 5, 10.0)
        for h, r in zip(hr[m], ref):
            rows.append({"video": ad, "kisi": f"mcd_{d.patient_id}", "grup": d.camera, "tahmin": float(h),
                         "referans": float(r)})
    return pd.DataFrame(rows)


def bland_altman(ax, w, title):
    mean, diff = (w.tahmin + w.referans) / 2, w.tahmin - w.referans
    from makale_karsilastirma import repeated_loa
    q = repeated_loa(w)                                   # tekrarlı ölçüm: kişiler arası + kişi içi varyans
    b, lo, hi = q["sapma"], q["alt"], q["üst"]
    ax.scatter(mean, diff, s=4, alpha=0.35, color="#2563eb", linewidths=0)
    for y, ls in ((b, "-"), (hi, "--"), (lo, "--")):
        ax.axhline(y, color="#111827", lw=0.9, ls=ls)
    ax.text(0.99, 0.97, f"sapma {b:+.2f}\nuyum sınırları {lo:+.2f} / {hi:+.2f}".replace(".", ","),
            transform=ax.transAxes, ha="right", va="top", fontsize=8)
    ax.set_title(title, fontsize=10)
    ax.set_xlabel("(tahmin + referans) / 2 (BPM)", fontsize=9)
    ax.set_ylabel("tahmin − referans (BPM)", fontsize=9)
    ax.set_ylim(-40, 40)
    ax.grid(alpha=0.25)


def main():
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    import torch
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", default=os.path.join(ROOT, "results/derin_ogrenme/kaggle_tur5/last.pth"))
    ap.add_argument("--app", default=os.path.join(ROOT, "results/mobil_dogrulama_v20_hop80"))
    ap.add_argument("--out", default=os.path.join(ROOT, "results/makale"))
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)

    sets = {}
    cache = os.path.join(a.out, "pencereler.csv")
    if os.path.exists(cache):
        allw = pd.read_csv(cache)
        sets = {k: g.drop(columns="küme") for k, g in allw.groupby("küme", sort=False)}
    else:
        model = build_model("cpu", a.model)
        with torch.no_grad():
            sets["Ana test"] = model_windows(model, os.path.join(ROOT, "data/dl/test"))
            sets["Telefon / yan USB"] = model_windows(model, os.path.join(ROOT, "data/dl/test_kamera"))
        sets["Uygulama v20 (60 kesit)"] = app_windows(a.app)
        pd.concat([w.assign(küme=k) for k, w in sets.items()]).to_csv(cache, index=False)

    rows = [summarize(w, k) for k, w in sets.items()]
    # Ana testin alt grupları (UBFC / MCD önden)
    main_w = sets["Ana test"]
    for g, w in main_w.groupby(main_w.grup.str.startswith("UBFC").map({True: "UBFC", False: "MCD önden"})):
        rows.append(summarize(w, f"Ana test — {g}"))
    tab = pd.DataFrame(rows)
    tab.to_csv(os.path.join(a.out, "tablo_istatistik.csv"), index=False)

    fig, axes = plt.subplots(1, 3, figsize=(12, 3.6), dpi=200)
    for ax, k in zip(axes, sets):
        bland_altman(ax, sets[k], k)
    fig.tight_layout()
    fig.savefig(os.path.join(a.out, "sekil_bland_altman.png"))

    lines = ["# Makale istatistikleri", "",
             "tur5 (`kaggle_tur5/last.pth`) + Viterbi, 10 s pencere, 1 s adım. MAE_video: video başına MAE'lerin ortalaması "
             "(önceki raporlar ve Tablo 3 bu tanımı kullanır); MAE_pencere: bütün pencerelerin ortalaması. MAE_kişi: kişi başına ortalama mutlak "
             "hata; GA: kişiler üzerinden küme bootstrap %95 (10 000). Bland–Altman pencere düzeyinde (uyum sınırları "
             "pencereler bağımsız sayıldığından iyimser). Uygulama satırı: v20, sahte kamera, referans `t_dalga`'ya göre.",
             "", tab.round(2).to_markdown(index=False), "", "![Bland–Altman](sekil_bland_altman.png)", ""]
    open(os.path.join(a.out, "SONUCLAR.md"), "w", encoding="utf-8").write("\n".join(lines))
    print("\n".join(lines))


if __name__ == "__main__":
    main()
