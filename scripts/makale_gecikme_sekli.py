#!/usr/bin/env python
"""Makale şekli: uygulamanın sonucu ile referans arasındaki zaman kayması (v20, hop 80, 60 MCD kesiti).

Her kesitte uygulamanın saniyelik sonucu, gösterildiği andan L saniye önce biten pencerenin referansıyla
karşılaştırılır (L = 0 eski değerlendirme). Ortalama MAE'nin L'ye göre eğrisi ve uygulamanın kaydettiği
gerçek kayma (t - t_dalga) medyanı çizilir.

    python scripts/makale_gecikme_sekli.py --app results/mobil_dogrulama_v20_hop80 --out results/makale
"""
import argparse
import glob
import json
import os
import sys

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from rppg.io_utils import gt_window_hr, load_mcd_item  # noqa: E402

ROOT = os.path.join(os.path.dirname(__file__), "..")


def main():
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    ap = argparse.ArgumentParser()
    ap.add_argument("--app", default=os.path.join(ROOT, "results/mobil_dogrulama_v20_hop80"))
    ap.add_argument("--out", default=os.path.join(ROOT, "results/makale"))
    a = ap.parse_args()
    db = pd.read_csv(os.path.join(ROOT, "data/MCD/db.csv"))
    db["ad"] = db.video.map(lambda v: os.path.splitext(os.path.basename(v))[0])
    db = db.set_index("ad")
    lags = np.arange(0, 6.01, 0.25)
    curves, delays = [], []
    for f in sorted(glob.glob(os.path.join(a.app, "teshis", "*_log.json"))):
        ad = os.path.basename(f)[:-9]
        log = json.load(open(f))
        t = np.array([r["t"] for r in log]); hr = np.array([r["hr"] for r in log])
        td = np.array([r.get("t_dalga", r["t"]) for r in log])
        m = (t >= 10) & (t <= 39)
        d = db.loc[ad]
        gt = load_mcd_item(os.path.join(ROOT, "data/MCD"), d.video, d.meta, d.ppg_sync)["gt"]
        curves.append([np.abs(hr[m] - gt_window_hr(gt, 30 + t[m] - 5 - L, 10.0)).mean() for L in lags])
        delays.append(np.median(t[m] - td[m]))
    c = np.array(curves)
    med_delay = float(np.median(delays))
    fig, ax = plt.subplots(figsize=(6, 3.2), dpi=200)
    ax.plot(lags, c.mean(0), color="#2563eb", lw=2, label="ortalama MAE (60 kesit)")
    ax.axvline(med_delay, color="#dc2626", ls="--", lw=1.2, label=f"kaydedilen gecikme medyanı {med_delay:.1f} s".replace(".", ","))
    ax.set_xlabel("sonucun ait olduğu varsayılan geçmiş zaman, L (s)")
    ax.set_ylabel("pencere MAE (BPM)")
    ax.grid(alpha=0.25); ax.legend(fontsize=8)
    fig.tight_layout(); fig.savefig(os.path.join(a.out, "sekil_gecikme.png"))
    pd.DataFrame({"L_s": lags, "MAE": c.mean(0)}).to_csv(os.path.join(a.out, "gecikme_egrisi.csv"), index=False)
    best = lags[c.mean(0).argmin()]
    print(f"L=0: {c.mean(0)[0]:.2f}  en iyi L={best:.2f}: {c.mean(0).min():.2f}  kaydedilen medyan {med_delay:.2f} s")


if __name__ == "__main__":
    main()
