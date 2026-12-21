#!/usr/bin/env python
"""
Uygulamanın tek ölçümü ("Nabzımı ölç") kaç saniye sürmeli? Sabit 12–20 s ile sinyal iyiyse erken biten ölçümün
karşılaştırması. Uygulamadaki 5. tur ağırlığı (toplu çıkarım için PyTorch) ve mobile/app.js quickFinish hesabı izlenir: 160 örneklik pencereler,
Hann ağırlıklı birleştirme, 10 s pencere / 1 s adım, çevrimiçi takip, ilk 3 sonuç hariç medyan.

Her test videosu art arda 20 s'lik kliplere bölünür. Hata, ölçülen sürenin kendi referansına göre hesaplanır (kullanıcı
o anda oksimetreye bakar). Erken bitirme kuralı koşudan önce, uygulamanın var olan eşikleriyle sabitlendi:
süre >= 12 s, SNR > 3 dB ("Sinyal iyi") ve bir önceki tahminle fark <= 2 BPM; olmazsa 20 s.

    python scripts/olcum_suresi.py            # model dalgaları results/olcum_suresi/cache altında önbelleklenir
"""
import argparse
import os
import sys
from concurrent.futures import ProcessPoolExecutor

import numpy as np
import pandas as pd
from scipy.stats import wilcoxon

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, os.path.dirname(__file__))
from rppg.filtering import preprocess_bvp  # noqa: E402
from rppg.hr import BPM_GRID, OnlineHRTracker, spectrum_bpm, window_snr_from_spectrum  # noqa: E402
from dl_common import reference_hr  # noqa: E402
from dl_evaluate import test_videos  # noqa: E402

ROOT = os.path.join(os.path.dirname(__file__), "..")
FS, T, WIN, CLIP = 30, 160, 300, 600
HANN = np.sin(np.pi * (np.arange(T) + 0.5) / T) ** 2
MIN_SEC, MIN_SNR, MAX_DIFF = 12, 3.0, 2.0          # erken bitirme kuralı
FIXED = (12, 14, 16, 18, 20)


def windows(model, device, path, cache, batch=4):
    """Videonun 40 kare adımlı bütün model pencereleri (pencere başına normalize). dl_export_onnx.py: ONNX ile aynı çıktı."""
    import torch
    f = os.path.join(cache, f"{os.path.basename(path)[:-4]}.npy")
    if os.path.exists(f):
        return
    fr, out = np.load(path[:-4] + ".npy"), []
    starts = range(0, len(fr) - T, 40)
    with torch.no_grad():
        for i in range(0, len(starts), batch):
            x = torch.as_tensor(np.stack([fr[k:k + T + 1] for k in starts[i:i + batch]]), device=device)
            out.append(model(x.float().permute(0, 4, 1, 2, 3))[0].float().cpu().numpy())
    y = np.concatenate(out)
    np.save(f, ((y - y.mean(1, keepdims=True)) / y.std(1, keepdims=True)).astype(np.float32))


def estimate(W, start, end, hop):
    """[start, end) karelerinin tek nabız sonucu ve SNR'si (quickFinish); dalga 10 s'den kısaysa None."""
    n = end - start
    v, w = np.zeros(n), np.zeros(n)
    for k0 in range(start, end - T + 1, hop):
        s = slice(k0 - start, k0 - start + T)
        v[s] += HANN * W[k0 // hop]
        w[s] += HANN
    ok = w >= 0.1
    x = v[ok] / w[ok]
    if len(x) < WIN:
        return None
    x = preprocess_bvp(x, FS)
    trk = OnlineHRTracker()
    hrs = [trk.update(spectrum_bpm(x[s:s + WIN], FS), 1.0, 1.0) for s in range(0, len(x) - WIN + 1, FS)]
    tail = sorted(hrs[min(3, len(hrs) - 1):])
    hr = tail[len(tail) // 2]
    return hr, window_snr_from_spectrum(BPM_GRID, spectrum_bpm(x, FS), hr)


def video_rows(job):
    name, p, cache, hop = job
    v = os.path.basename(p)[:-4]
    meta = np.load(p)
    bvp, W, rows = meta["bvp"], np.load(os.path.join(cache, v + ".npy")), []
    covered = 40 * (len(W) - 1) + T
    W = W[:: hop // 40]
    centers = np.arange(5.0, len(bvp) / FS - 5 + 1e-6, 1.0)
    ref_all = reference_hr(bvp, centers)
    # klip başları hop'un katı olmalı (600 = 15 x 40; hop 80'de 640)
    for s0 in range(0, min(len(bvp), covered) - CLIP + 1, int(np.ceil(CLIP / hop) * hop)):
        def ref(sec):
            m = (centers >= s0 / FS + 5 - 1e-6) & (centers <= s0 / FS + sec - 5 + 1e-6)
            return float(ref_all[m].mean())
        base = {"kume": name, "video": v, "kisi": str(meta["person"]), "kamera": str(meta["camera"]), "s0": round(s0 / FS, 2)}
        est = {}
        for end in range(T + hop, CLIP + 1, hop):
            r = estimate(W, s0, s0 + end, hop)
            if r:
                est[end] = r
        early = prev = None
        for end, (hr, snr) in est.items():
            if prev is not None and end >= MIN_SEC * FS and snr > MIN_SNR and abs(hr - prev) <= MAX_DIFF:
                early = end
                break
            prev = hr
        for sec in FIXED:
            fit = [e for e in est if e <= sec * FS]    # o süreye sığan son model penceresi
            if fit:
                hr, snr = est[fit[-1]]
                rows.append({**base, "yontem": f"sabit {sec} s", "sure": sec, "hr": hr, "snr": snr, "ref": ref(sec)})
        hr, snr = est[early or max(est)]
        sec = early / FS if early else CLIP / FS
        rows.append({**base, "yontem": "erken bitirme", "sure": sec, "hr": hr, "snr": snr, "ref": ref(sec)})
    return rows


def main():
    import torch
    from dl_common import build_model
    ap = argparse.ArgumentParser()
    ap.add_argument("--hop", type=int, default=40, choices=(40, 80), help="model adımı (kare); uygulamada hızlı / yavaş telefon")
    ap.add_argument("--out", default=os.path.join(ROOT, "results", "olcum_suresi"))
    ap.add_argument("--jobs", type=int, default=6)
    a = ap.parse_args()
    cache = os.path.join(a.out, "cache")
    os.makedirs(cache, exist_ok=True)
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    model = build_model(device, os.path.join(ROOT, "results/derin_ogrenme/kaggle_tur5/last.pth")).eval()
    jobs = []
    for name, d in (("ana", "test"), ("telefon/USB", "test_kamera")):
        for p in test_videos(os.path.join(ROOT, "data", "dl", d)):
            if name == "ana" or "FullHD" not in p:
                windows(model, device, p, cache)
                jobs.append((name, p, cache, a.hop))
    print(f"{len(jobs)} video", flush=True)
    with ProcessPoolExecutor(a.jobs) as ex:
        rows = [r for rs in ex.map(video_rows, jobs) for r in rs]
    df = pd.DataFrame(rows)
    df["hata"] = (df.hr - df.ref).abs()
    df["guvenilir"] = df.snr > -1                  # uygulama bu eşiğin altında sonuç göstermez
    df.round(3).to_csv(os.path.join(a.out, f"klipler_hop{a.hop}.csv"), index=False)
    out, base_m = [], "sabit 20 s"
    for (k, m), g in df.groupby(["kume", "yontem"], sort=False):
        b = df[(df.kume == k) & (df.yontem == base_m)]
        x, y = g.groupby("kisi").hata.mean(), b.groupby("kisi").hata.mean()
        d = x - y
        shown = g[g.guvenilir]
        out.append({"küme": k, "yöntem": m, "klip": len(g), "kişi": len(x), "ort. süre (s)": g.sure.mean(),
                    "MAE": g.hata.mean(), "medyan": g.hata.median(), "≤5 BPM %": 100 * (g.hata <= 5).mean(),
                    ">10 BPM %": 100 * (g.hata > 10).mean(), "gösterilen %": 100 * g.guvenilir.mean(),
                    "gösterilenin MAE'si": shown.hata.mean(), "kişi farkı (20 s'ye göre)": d.mean(),
                    "p (kişi)": wilcoxon(x, y).pvalue if d.abs().sum() else np.nan})
    t = pd.DataFrame(out).round(3)
    t.to_csv(os.path.join(a.out, f"ozet_hop{a.hop}.csv"), index=False)
    print(t.to_string())
    e = df[df.yontem == "erken bitirme"]
    print("erken biten %:", (100 * (e.sure < 20).groupby(e.kume).mean()).round(1).to_dict())
    print(e.sure.value_counts().sort_index().round(1).to_dict())


if __name__ == "__main__":
    main()
