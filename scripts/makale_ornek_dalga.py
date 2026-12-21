#!/usr/bin/env python
"""
Örnek ölçüm şekli: modelin kestirdiği nabız dalgası ile parmak PPG'si, spektrum ve zaman içindeki nabız.

En iyi değil, TİPİK video seçilir: telefon/yan USB testindeki videolardan MAE'si medyana en yakın telefon kaydı.
Yüz görüntüsü içermez.

    python scripts/makale_ornek_dalga.py --out results/makale/sekil_ornek_dalga.png
"""
import argparse
import os
import sys

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from dl_common import ROOT, build_model, hr_from_bvp, predict_video, preprocess_bvp, reference_hr  # noqa: E402
from dl_evaluate import test_videos, video_name  # noqa: E402
from rppg.hr import SNR_GRID, spectrum_bpm  # noqa: E402

FS = 30
TAHMIN, REF = "#0F766E", "#E4572E"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", default=os.path.join(ROOT, "results/derin_ogrenme/kaggle_tur5/last.pth"))
    ap.add_argument("--test", default=os.path.join(ROOT, "data/dl/test_kamera"))
    ap.add_argument("--out", default=os.path.join(ROOT, "results/makale/sekil_ornek_dalga.png"))
    a = ap.parse_args()
    model = build_model("cpu", a.model)
    hepsi = []
    for p in test_videos(a.test):
        meta = np.load(p)
        pred = predict_video(model, np.asarray(np.load(p[:-4] + ".npy", mmap_mode="r")), "cpu")
        c, _, hr = hr_from_bvp(pred)
        ref = reference_hr(meta["bvp"], c)
        hepsi.append((video_name(p), float(np.abs(hr - ref).mean()), pred, meta["bvp"], c, hr, ref))
        print(hepsi[-1][0], round(hepsi[-1][1], 2), flush=True)
    med = float(np.median([h[1] for h in hepsi]))
    ad, mae, pred, ref_bvp, c, hr, ref = min((h for h in hepsi if "iriun" in h[0].lower()), key=lambda h: abs(h[1] - med))
    print(f"seçilen: {ad}  MAE {mae:.2f}  (28 video medyanı {med:.2f})")

    k = len(c) // 2                                   # videonun ortasındaki pencere
    i0, i1 = int((c[k] - 5) * FS), int((c[k] + 5) * FS)
    x, y = (preprocess_bvp(np.asarray(v, float), FS)[i0:i1] for v in (pred, ref_bvp))
    x, y = (v / v.std() for v in (x, y))
    # Görsel karşılaştırma için sabit kayma (en çok ±0,5 s) ve işaret giderilir; nabız hesabını etkilemez
    lags = range(-15, 16)
    r = [np.corrcoef(x[15:-15], np.roll(y, L)[15:-15])[0, 1] for L in lags]
    b = int(np.argmax(r))
    print(f"kayma {lags[b] / FS * 1000:.0f} ms, r = {r[b]:.2f}")
    y = np.roll(y, lags[b])
    t = np.arange(len(x)) / FS

    plt.rcParams.update({"font.family": "Calibri", "font.size": 9, "axes.titlesize": 10, "axes.titleweight": "bold", "axes.titlelocation": "left",
                         "axes.spines.top": False, "axes.spines.right": False})
    fig = plt.figure(figsize=(6.7, 3.9), dpi=300)
    g = fig.add_gridspec(2, 2, hspace=0.62, wspace=0.22)
    ax = fig.add_subplot(g[0, :])
    s = slice(15, -15)
    ax.plot(t[s], y[s], color=REF, lw=1.6, label="parmak PPG (referans)")
    ax.plot(t[s], x[s], color=TAHMIN, lw=2, label="yüz videosundan kestirilen")
    ax.set(xlabel="zaman (s)", ylabel="normalize genlik", title="(a) Nabız dalgası")
    ax.set_ylim(-3, 4.2)
    ax.legend(ncol=2, frameon=False, loc="upper right", fontsize=9)
    ax = fig.add_subplot(g[1, 0])
    m = (SNR_GRID >= 42) & (SNR_GRID <= 180)
    for v, renk in ((y, REF), (x, TAHMIN)):
        q = spectrum_bpm(v, FS, SNR_GRID)[m]
        ax.plot(SNR_GRID[m], q / q.max(), color=renk, lw=2)
    ax.set(xlabel="nabız (BPM)", ylabel="normalize güç", title="(b) Güç spektrumu",
           yticks=[0, 0.5, 1], yticklabels=["0", "0,5", "1"])
    ax = fig.add_subplot(g[1, 1])
    ax.plot(c, ref, color=REF, lw=2)
    ax.plot(c, hr, color=TAHMIN, lw=2)
    o = float(np.mean(ref))
    ax.set(xlabel="zaman (s)", ylabel="nabız (BPM)", title="(c) Nabzın zamanla değişimi", ylim=(o - 20, o + 20))
    fig.subplots_adjust(0.07, 0.11, 0.99, 0.94)
    fig.savefig(a.out)

    # Sunum için yalnız dalga, büyük yazıyla (docs/sunum.pptx, slayt 2)
    plt.rcParams.update({"font.size": 18})
    fig, ax = plt.subplots(figsize=(11.9, 3.4), dpi=200)
    ax.plot(t[s] - t[15], y[s], color=REF, lw=3, label="parmaktaki sensör")
    ax.plot(t[s] - t[15], x[s], color=TAHMIN, lw=3.5, label="yüz videosu")
    ax.set(xlabel="zaman (saniye)", ylim=(-2.2, 3.6), yticks=[], xlim=(0, 9))
    ax.spines["left"].set_visible(False)
    ax.legend(ncol=2, frameon=False, loc="upper center")
    fig.tight_layout()
    fig.savefig(os.path.join(os.path.dirname(a.out), "sunum_dalga.png"))


if __name__ == "__main__":
    main()
