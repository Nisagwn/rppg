#!/usr/bin/env python
"""
Uygulama içi hata ile çevrimdışı hata arasındaki farkı kesit kesit ayırır.

validate_mobile.py'nin ölçtüğü her MCD kesitinde (s0 = 30 s, 40 s) aynı model aynı saniyelerde çevrimdışı
çalıştırılır. Kırpıntı olarak uygulamanın yüz kutusuyla hazırlanmış data/dl/test_app kullanılır (3.18), böylece
kalan fark yalnız canlı hattan gelir: kare düşmesi/zamanlama, tarayıcıdaki yeniden örnekleme ve çevrimiçi takipçi.
Referans validate_mobile.py ile aynıdır (parmak PPG, 10 s pencere, aynı merkezler).

    python scripts/mobil_fark_analizi.py --app results/mobil_dogrulama_v19
"""
import argparse
import os
import sys

import numpy as np
import pandas as pd
from scipy.stats import wilcoxon

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from dl_common import ROOT, build_model, hr_from_bvp, predict_video  # noqa: E402
from rppg.io_utils import gt_window_hr, load_mcd_item  # noqa: E402

FS = 30


def main():
    import torch
    ap = argparse.ArgumentParser()
    ap.add_argument("--app", required=True, help="validate_mobile.py çıktı klasörü (kesitler.csv)")
    ap.add_argument("--model", default=os.path.join(ROOT, "results/derin_ogrenme/kaggle_tur5/last.pth"))
    ap.add_argument("--crops", default=os.path.join(ROOT, "data/dl/test_app"))
    ap.add_argument("--s0", type=float, default=30.0)
    ap.add_argument("--duration", type=float, default=40.0)
    ap.add_argument("--hop", type=int, default=80)
    a = ap.parse_args()

    app = pd.read_csv(os.path.join(a.app, "kesitler.csv"))
    app = app[app.kaynak == "MCD"]
    db = pd.read_csv(os.path.join(ROOT, "data", "MCD", "db.csv"))
    db["ad"] = db.video.map(lambda v: os.path.splitext(os.path.basename(v))[0])
    db = db.set_index("ad")

    model = build_model("cpu", a.model)
    rows = []
    for r in app.itertuples():
        p = os.path.join(a.crops, f"mcd_{r.ad}.npz")
        if not os.path.exists(p):
            print(f"  ! {r.ad}: kırpıntı yok")
            continue
        frames = np.load(p[:-4] + ".npy", mmap_mode="r")
        k0, k1 = int(a.s0 * FS), int((a.s0 + a.duration) * FS)
        x = np.asarray(frames[k0:k1])
        with torch.no_grad():
            pred = predict_video(model, x, "cpu", hop=a.hop)
        c, hr_a, hr_v = hr_from_bvp(pred)
        m = (c >= 5) & (c <= a.duration - 6)       # uygulamanın değerlendirilen aralığı: t = 10..dur-1, merkez t-5
        d = db.loc[r.ad]
        gt = load_mcd_item(os.path.join(ROOT, "data", "MCD"), d.video, d.meta, d.ppg_sync)["gt"]
        ref = gt_window_hr(gt, a.s0 + c[m], 10.0)
        row = {"ad": r.ad, "kamera": r.kamera, "durum": r.durum, "uygulama_MAE": r.uygulama_MAE,
               "cevrimdisi_MAE": float(np.abs(hr_a[m] - ref).mean()),
               "cevrimdisi_viterbi_MAE": float(np.abs(hr_v[m] - ref).mean())}
        for k in ("kare_sn", "model_ms", "pencere_run", "pencere_jump", "pencere_nomem", "pencere_gap", "yuz_kare%"):
            if k in app.columns:
                row[k] = app.loc[r.Index, k]
        rows.append(row)
        print(f"  {r.ad:28s} uygulama {row['uygulama_MAE']:5.2f}  çevrimdışı {row['cevrimdisi_MAE']:5.2f} / "
              f"Viterbi {row['cevrimdisi_viterbi_MAE']:5.2f}", flush=True)

    df = pd.DataFrame(rows)
    df["fark"] = df.uygulama_MAE - df.cevrimdisi_viterbi_MAE
    df.to_csv(os.path.join(a.app, "fark_kesitler.csv"), index=False)

    out = ["# Uygulama içi ve çevrimdışı hata farkı", "",
           f"Aynı {len(df)} MCD kesiti, aynı saniyeler ({a.s0:.0f}–{a.s0 + a.duration:.0f} s), aynı referans. "
           "Çevrimdışı: aynı model, uygulama kutusuyla hazırlanmış kırpıntılar (`data/dl/test_app`), "
           f"hop {a.hop}. Uygulama: tarayıcıda gerçek zamanlı, çevrimiçi takipçi. Eşleştirilmiş Wilcoxon.", "",
           "| Kamera | n | Uygulama | Çevrimdışı (argmax) | Çevrimdışı (Viterbi) | p (uyg. / Viterbi) | Kare/sn medyan |",
           "|---|---:|---:|---:|---:|---:|---:|"]
    for name, g in [("Hepsi", df)] + list(df.groupby("kamera")):
        g = g.dropna(subset=["uygulama_MAE"])
        p = wilcoxon(g.uygulama_MAE, g.cevrimdisi_viterbi_MAE).pvalue if len(g) >= 6 else float("nan")
        out.append(f"| {name} | {len(g)} | {g.uygulama_MAE.mean():.2f} | {g.cevrimdisi_MAE.mean():.2f} | "
                   f"{g.cevrimdisi_viterbi_MAE.mean():.2f} | {p:.3g} | {g.kare_sn.median():.1f} |")
    if "kare_sn" in df:
        rho = df[["fark", "kare_sn", "model_ms"]].corr(method="spearman")["fark"]
        out += ["", f"Farkın Spearman korelasyonu: kare/sn {rho['kare_sn']:.2f}, model süresi {rho['model_ms']:.2f}.",
                f"Model pencereleri (toplam): çalıştı {df.pencere_run.sum():.0f}, geride kalıp atlandı "
                f"{df.pencere_jump.sum():.0f}, bellekte yok {df.pencere_nomem.sum():.0f}, boşluk {df.pencere_gap.sum():.0f}."]
    out += ["", "## En büyük farklar", "", df.sort_values("fark", ascending=False).head(10).round(2).to_markdown(index=False), ""]
    open(os.path.join(a.app, "FARK.md"), "w", encoding="utf-8").write("\n".join(out))
    print("\n".join(out[:12]))


if __name__ == "__main__":
    main()
