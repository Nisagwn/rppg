#!/usr/bin/env python
"""
"Sinyal zayıf" sonucunun nedeni ve iki çözümü.

    python scripts/zayif_sinyal.py bozulma   # kamera bozulmalarının etkisi, pozlama telafisi (GPU önerilir)
    python scripts/zayif_sinyal.py uzatma    # 20 s'de sinyal zayıfsa ölçümü en çok 40 s'ye uzatma (önce olcum_suresi.py çalışmalı)

Bozulmalar gerçek test kayıtlarına (20 MCD önden + 20 MCD telefon, 30-50. saniyeler) yapay olarak eklenir. Telafi
mobile/dl_pack.js compensateExposure ile aynı hesaptır. Uygulama SNR <= -1 dB'de sonuç göstermez ("zayıf").
"""
import argparse
import glob
import os
import sys
from concurrent.futures import ProcessPoolExecutor

import numpy as np
import pandas as pd
from scipy.stats import wilcoxon

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, ROOT)
sys.path.insert(0, os.path.dirname(__file__))
from dl_common import build_model, reference_hr  # noqa: E402
from dl_evaluate import test_videos  # noqa: E402
from olcum_suresi import T, estimate  # noqa: E402

OUT = os.path.join(ROOT, "results", "zayif_sinyal")
MIN_STD, MIN_CORR = 0.01, 0.8


# ---------------------------------------------------------------- bozulmalar (x: [N, 72, 72, 3] tensör)
def interp(x, ts, n):
    import torch
    t = np.arange(n) / 30
    j = np.clip(np.searchsorted(ts, t, side="right") - 1, 0, len(ts) - 2)
    w = torch.tensor(np.clip((t - ts[j]) / (ts[j + 1] - ts[j]), 0, 1), device=x.device, dtype=x.dtype)[:, None, None, None]
    j = torch.tensor(j, device=x.device)
    return x[j] * (1 - w) + x[j + 1] * w


def slow(x, k):                       # k kare boyunca uzun pozlama -> 30/k kare/s
    y = x[:len(x) // k * k].reshape(-1, k, *x.shape[1:]).mean(1).round()
    return interp(y, np.arange(len(y)) * k / 30 + (k - 1) / 60, len(x))


def noise(x, gain, sd):
    import torch
    return (x * gain + sd * torch.randn_like(x)).round().clamp(0, 255)


def pump(x, a):                       # otomatik pozlama: yarım saniyede bir değişen kazanç (std a)
    import torch
    k = np.arange(0, len(x) + 30, 15)
    g = 1 + a * np.interp(np.arange(len(x)), k, torch.randn(len(k)).numpy())
    return (x * torch.tensor(g, device=x.device, dtype=x.dtype)[:, None, None, None]).round().clamp(0, 255)


CASES = {"bozulmasız": lambda x: x, "15 kare/s": lambda x: slow(x, 2), "10 kare/s": lambda x: slow(x, 3),
         "gürültü (std 5)": lambda x: noise(x, 1, 5), "karanlık x0,4 + gürültü": lambda x: noise(x, .4, 2),
         "pozlama %1": lambda x: pump(x, .01), "pozlama %2": lambda x: pump(x, .02), "pozlama %3": lambda x: pump(x, .03)}


def compensate(x):                    # tek model penceresi; mobile/dl_pack.js compensateExposure
    import torch
    b = torch.cat([x[:, :16, :9].flatten(1, 2), x[:, :16, -9:].flatten(1, 2)], 1).mean((1, 2))
    f = x[:, 16:64, 18:54].mean((1, 2, 3))

    def rel(v):
        v = v.cpu().numpy()
        return v / np.convolve(np.pad(v, 30, mode="edge"), np.ones(61) / 61, "valid") - 1
    rb, rf = rel(b), rel(f)
    if rb.std() <= MIN_STD or not np.corrcoef(rb, rf)[0, 1] > MIN_CORR:
        return x, False
    return x * (b.median() / b)[:, None, None, None], True


def bozulma():
    import torch
    torch.manual_seed(0)
    dev = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    model = build_model(dev, os.path.join(ROOT, "results/derin_ogrenme/kaggle_tur5/last.pth")).eval()
    files = sorted(glob.glob(os.path.join(ROOT, "data/dl/test/mcd*.npy"))) + \
        sorted(glob.glob(os.path.join(ROOT, "data/dl/test_kamera/*Iriun*.npy")))
    rows = []
    for f in files:
        raw = torch.tensor(np.load(f, mmap_mode="r")[900:1501].astype(np.float32), device=dev)
        meta = np.load(f[:-4] + ".npz")
        ref = reference_hr(meta["bvp"], np.arange(35.0, 45.1, 1.0)).mean()
        for case, fn in CASES.items():
            x = fn(raw)
            for fix in (False, True):
                W, on = [], 0
                for i in range(0, 600 - T + 1, 80):
                    w = x[i:i + T + 1]
                    if fix:
                        w, used = compensate(w)
                        on += used
                    with torch.no_grad():
                        y = model(w[None].permute(0, 4, 1, 2, 3))[0].float().cpu().numpy().ravel()
                    W.append((y - y.mean()) / y.std())
                hr, snr = estimate(W, 0, 600, 80)
                rows.append({"video": os.path.basename(f)[:-4], "kamera": "telefon" if "Iriun" in f else "webcam", "durum": case,
                             "telafi": fix, "snr": snr, "hata": abs(hr - ref), "devrede": on / len(W)})
    d = pd.DataFrame(rows)
    d.round(3).to_csv(os.path.join(OUT, "bozulma.csv"), index=False)
    d["zayif"] = 100 * (d.snr <= -1)
    print(d.groupby(["durum", "kamera", "telafi"], sort=False).agg(snr_medyan=("snr", "median"), zayif_yuzde=("zayif", "mean"),
          MAE=("hata", "mean"), medyan=("hata", "median"), devrede=("devrede", "mean")).round(2).to_string())
    d["kisi"] = d.video.str.split("_").str[1]
    for case in CASES:
        g = d[d.durum == case].groupby(["kisi", "telafi"])[["hata", "snr"]].mean().unstack()
        p = [wilcoxon(g[c][False], g[c][True]).pvalue if (g[c][False] != g[c][True]).any() else 1 for c in ("hata", "snr")]
        print(f"{case}: kişi düzeyinde (n={len(g)}) p hata {p[0]:.3f}, SNR {p[1]:.3f}")


# ---------------------------------------------------------------- uzatma
def extend_job(a):
    path, group, hop = a
    v = os.path.basename(path)[:-4]
    bvp, W = np.load(path)["bvp"], np.load(os.path.join(ROOT, "results/olcum_suresi/cache", v + ".npy"))
    n = min(40 * (len(W) - 1) + T, len(bvp))
    W = W[::hop // 40]
    ce = np.arange(5.0, len(bvp) / 30 - 5, 1.0)
    ref_all, out = reference_hr(bvp, ce), []

    def ref(s, e):
        return ref_all[(ce >= s / 30 + 5 - 1e-6) & (ce <= e / 30 - 5 + 1e-6)].mean()
    for s0 in range(0, n - 1200 + 1, 1200):
        prev = first = None
        for e in range(T + hop, 601, hop):       # v38: erken bitirme ya da 20 s
            r = estimate(W, s0, s0 + e, hop)
            if not r:
                continue
            first = (*r, s0, s0 + e)
            if prev is not None and e >= 360 and r[1] > 3 and abs(r[0] - prev) <= 2:
                break
            prev = r[0]
        longer, shown = first, first[1] > -1
        if not shown:                            # v39: son 20 s, eşik aynı, art arda iki tahmin uyumlu
            prev = None
            for e in range(600 + hop, 1201, hop):
                s = s0 + (e - 600) // hop * hop
                r = estimate(W, s, s0 + e, hop)
                longer = (*r, s, s0 + e)
                shown = r[1] > -1 and prev is not None and abs(r[0] - prev) <= 2
                prev = r[0]
                if shown:
                    break
        for name, (hr, snr, s, e), ok in (("en çok 20 s", first, first[1] > -1), ("en çok 40 s", longer, shown)):
            out.append({"kume": group, "video": v, "adim": hop, "s0": s0 / 30, "yontem": name, "hr": hr, "snr": snr,
                        "gosterildi": bool(ok), "hata": abs(hr - ref(s, e)), "sure": (e - s0) / 30})
    return out


def uzatma():
    jobs = [(p, g, h) for g, d in (("ana", "test"), ("telefon/USB", "test_kamera"))
            for p in test_videos(os.path.join(ROOT, "data", "dl", d)) if g == "ana" or "FullHD" not in p for h in (40, 80)]
    with ProcessPoolExecutor(6) as ex:
        d = pd.DataFrame([r for rs in ex.map(extend_job, jobs) for r in rs])
    d.round(3).to_csv(os.path.join(OUT, "uzatma.csv"), index=False)
    for k, g in d.groupby(["adim", "kume", "yontem"], sort=False):
        s = g[g.gosterildi]
        print(*k, f"| {len(g)} klip | sonuç %{100 * g.gosterildi.mean():.1f} | gösterilenin MAE'si {s.hata.mean():.2f} | "
              f">10 BPM %{100 * (s.hata > 10).mean():.1f} | süre {g.sure.mean():.1f} s")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("deney", choices=("bozulma", "uzatma"))
    a = ap.parse_args()
    os.makedirs(OUT, exist_ok=True)
    {"bozulma": bozulma, "uzatma": uzatma}[a.deney]()
