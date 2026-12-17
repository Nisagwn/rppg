#!/usr/bin/env python
"""
Modelin zorlandığı kesitlerde hatanın kaynağı: etiket mi, görüntü mü, model mi?

Uygulama doğrulamasıyla aynı MCD kesitleri ve saniyeler (s0 = 30 s, 40 s), uygulama kutusuyla hazırlanmış
kırpıntılar. Pencere başına (10 s, 1 s adım) üç bağımsız nabız:
  * etiket: parmak PPG'si (validate_mobile ile aynı referans) ve SNR'ı (dl_common.label_quality ile aynı tanım)
  * model: tur5 + Viterbi (uygulamadaki model)
  * POS: yüz kırpıntısının ortasında, modelden ve etiketten bağımsız
Hata sınıfı (pencere, |model - etiket| > 5 BPM olanlar):
  * etiket_supheli: model ile POS birbirine yakın (<= 5) ama etiketten uzak, ya da etiket SNR'ı düşük (< 0 dB)
  * harmonik: model ~2x ya da ~0.5x etiket (±%8)
  * model: kalanlar (POS etikete yakın ama model değil, ya da üçü de dağınık)

    python scripts/zor_kesit_teshis.py --out results/zor_kesitler
"""
import argparse
import os
import sys

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from dl_common import BPM_GRID, ROOT, build_model, hr_from_bvp, predict_video, preprocess_bvp  # noqa: E402
from rppg.hr import SNR_GRID, spectrum_bpm, window_snr_from_spectrum  # noqa: E402
from rppg.io_utils import gt_window_hr, load_mcd_item  # noqa: E402
from rppg.methods import pos  # noqa: E402

FS = 30


def window_label_snr(bvp_t, bvp, centers, win=10.0):
    """Etiketin pencere SNR'ı (dB): temel ±6 + 1. harmonik ±12 BPM / geri kalan (label_quality ile aynı)."""
    t = np.arange(bvp_t[0], bvp_t[-1], 1 / FS)
    x = preprocess_bvp(np.interp(t, bvp_t, bvp), FS)
    band = (SNR_GRID >= BPM_GRID[0]) & (SNR_GRID <= BPM_GRID[-1])
    out = []
    for c in centers:
        m = (t >= c - win / 2) & (t < c + win / 2)
        p = spectrum_bpm(x[m], FS, SNR_GRID)
        h = float(SNR_GRID[band][np.argmax(p[band])])
        out.append(window_snr_from_spectrum(SNR_GRID, p, h))
    return np.array(out)


def pos_hr(frames, centers, win=10.0):
    rgb = np.asarray(frames[:, 15:57, 15:57], dtype=np.float32).mean((1, 2)).astype(float)
    x = -preprocess_bvp(pos(rgb, FS), FS)
    band = (SNR_GRID >= BPM_GRID[0]) & (SNR_GRID <= BPM_GRID[-1])
    t = np.arange(len(x)) / FS
    out = []
    for c in centers:
        m = (t >= c - win / 2) & (t < c + win / 2)
        p = spectrum_bpm(x[m], FS, SNR_GRID)
        out.append(float(SNR_GRID[band][np.argmax(p[band])]))
    return np.array(out)


def classify(model, ref, posh, snr):
    if abs(model - ref) <= 5:
        return "dogru"
    if snr < 0 or (abs(model - posh) <= 5 and abs(posh - ref) > 5):
        return "etiket_supheli"
    if abs(model / ref - 2) <= 0.16 or abs(model / ref - 0.5) <= 0.04:
        return "harmonik"
    return "model"


def main():
    import torch
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", default=os.path.join(ROOT, "results/derin_ogrenme/kaggle_tur5/last.pth"))
    ap.add_argument("--crops", default=os.path.join(ROOT, "data/dl/test_app"))
    ap.add_argument("--s0", type=float, default=30.0)
    ap.add_argument("--duration", type=float, default=40.0)
    ap.add_argument("--out", default=os.path.join(ROOT, "results/zor_kesitler"))
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)

    db = pd.read_csv(os.path.join(ROOT, "data", "MCD", "db.csv"))
    db["ad"] = db.video.map(lambda v: os.path.splitext(os.path.basename(v))[0])
    model = build_model("cpu", a.model)
    rows, wins = [], []
    for d in db.itertuples():
        p = os.path.join(a.crops, f"mcd_{d.ad}.npz")
        if not os.path.exists(p):
            continue
        frames = np.load(p[:-4] + ".npy", mmap_mode="r")
        k0, k1 = int(a.s0 * FS), int((a.s0 + a.duration) * FS)
        x = np.asarray(frames[k0:k1])
        with torch.no_grad():
            pred = predict_video(model, x, "cpu", hop=80)
        c, _, hr_v = hr_from_bvp(pred)
        m = (c >= 5) & (c <= a.duration - 6)
        c, hr_v = c[m], hr_v[m]
        gt = load_mcd_item(os.path.join(ROOT, "data", "MCD"), d.video, d.meta, d.ppg_sync)["gt"]
        ref = gt_window_hr(gt, a.s0 + c, 10.0)
        snr = window_label_snr(np.asarray(gt["t"]), np.asarray(gt["bvp"]), a.s0 + c)
        ph = pos_hr(x, c)
        for i in range(len(c)):
            wins.append({"ad": d.ad, "merkez_s": a.s0 + c[i], "etiket": ref[i], "model": hr_v[i], "pos": ph[i],
                         "etiket_snr": snr[i], "sinif": classify(hr_v[i], ref[i], ph[i], snr[i])})
        w = pd.DataFrame([r for r in wins if r["ad"] == d.ad])
        cam = {"FullHDwebcam": "webcam (önden)", "IriunWebcam": "telefon", "USBVideo": "USB (yan)"}[d.camera]
        row = {"ad": d.ad, "kisi": d.patient_id, "kamera": cam, "durum": d.step,
               "model_MAE": float(np.abs(w.model - w.etiket).mean()), "pos_MAE": float(np.abs(w.pos - w.etiket).mean()),
               "model_pos_fark": float(np.abs(w.model - w.pos).mean()), "etiket_snr_med": float(w.etiket_snr.median()),
               "etiket_ort": float(w.etiket.mean()), "etiket_aralik": float(np.ptp(w.etiket)),
               **{f"n_{k}": int((w.sinif == k).sum()) for k in ("dogru", "etiket_supheli", "harmonik", "model")}}
        rows.append(row)
        print(f"  {d.ad:28s} model {row['model_MAE']:5.2f}  POS {row['pos_MAE']:5.2f}  etiket SNR {row['etiket_snr_med']:5.1f} dB  "
              f"hatalı pencere: etiket {row['n_etiket_supheli']}, harmonik {row['n_harmonik']}, model {row['n_model']}",
              flush=True)

    df, wf = pd.DataFrame(rows), pd.DataFrame(wins)
    df.to_csv(os.path.join(a.out, "kesitler.csv"), index=False)
    wf.to_csv(os.path.join(a.out, "pencereler.csv"), index=False)
    bad = wf[wf.sinif != "dogru"]
    share = bad.sinif.value_counts()
    err = (wf.model - wf.etiket).abs()
    contrib = err[wf.sinif != "dogru"].groupby(wf.sinif).sum() / err.sum() * 100
    lines = ["# Zor kesitler: hatanın kaynağı", "",
             f"{len(df)} MCD kesiti, {a.s0:.0f}–{a.s0 + a.duration:.0f} s, uygulama kutusu kırpıntıları, tur5 + Viterbi. "
             "Pencere 10 s, adım 1 s. Hatalı pencere: |model − etiket| > 5 BPM.", "",
             f"Toplam pencere {len(wf)}, hatalı {len(bad)} (%{100 * len(bad) / len(wf):.1f}). Hatalı pencerelerin sınıfı:", "",
             "| Sınıf | Pencere | Toplam mutlak hatadaki payı |", "|---|---:|---:|"]
    for k in ("etiket_supheli", "harmonik", "model"):
        lines.append(f"| {k} | {share.get(k, 0)} | %{contrib.get(k, 0):.0f} |")
    lines += ["", "Sınıflar: *etiket_supheli* = etiket SNR'ı < 0 dB ya da model ile POS birbirine yakın (≤ 5) ama "
              "etiketten uzak; *harmonik* = model ≈ 2× ya da 0.5× etiket; *model* = kalanlar.", "",
              "## Kesitler (model hatasına göre)", "",
              df.sort_values("model_MAE", ascending=False).round(2).to_markdown(index=False), ""]
    open(os.path.join(a.out, "SONUCLAR.md"), "w", encoding="utf-8").write("\n".join(lines))
    print("\n".join(lines[:12]))


if __name__ == "__main__":
    main()
