#!/usr/bin/env python
"""
Sunumun (docs/sunum.pptx) görselleri ve grafik verileri -> results/makale/sunum/

Yüz görüntülerinin tamamı rppg/synthetic.py ile üretilmiş sentetik yüzdür; veri setlerindeki kişiler gösterilmez.

    python scripts/sunum_gorselleri.py            # sonra: node scripts/sunum_pptx.js
    python scripts/sunum_gorselleri.py kisiler dagilim   # yalnız model ve test videosu gerektirmeyenler

Renkler uygulamanın arayüzüyle aynı: siyah zemin, kırmızı vurgu.
"""
import os
import sys

import cv2
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from PIL import Image

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from dl_common import ROOT, build_model, hr_from_bvp, predict_video, preprocess_bvp  # noqa: E402
from dl_prepare import crop_frames  # noqa: E402
from rppg.evm import magnify_color  # noqa: E402
from rppg.hr import SNR_GRID, spectrum_bpm  # noqa: E402
from rppg.synthetic import SynthConfig, SyntheticVideo  # noqa: E402

FS = 30
OUT = os.path.join(ROOT, "results", "makale", "sunum")
MODEL = os.path.join(ROOT, "results/derin_ogrenme/kaggle_tur5/last.pth")
KIRMIZI, ACIK, ALTIN, METIN, SOLUK = "#EF4444", "#E5E7EB", "#FBBF24", "#EEF1F6", "#8A93A6"


def rgb(bgr):
    return Image.fromarray(cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB))


def yuzler():
    """Renk büyütme (EVM): tam iki atımlık, başa sarınca atlamayan GIF ve bir yüz karesi."""
    v = SyntheticVideo(SynthConfig(duration=10, width=640, height=480, hr_start=72, hr_end=72, hr_wiggle=0,
                                   breath_head=0, noise_std=0.6))
    kare = list(v.frames())
    buyuk = magnify_color(kare, FS, 0.8, 4.0, 130, 4)
    x0, x1, y0, y1 = 140, 500, 40, 400                        # yüzü ortalayan kare kesit
    yanak = np.array([i[220:260, 260:380].mean((0, 1)) for i in buyuk[100:125]])
    i0 = 100 + int(np.argmax(np.abs(yanak - yanak.mean(0)).sum(1)))   # hareketsiz görünümde de fark belli olsun
    s = slice(i0, i0 + 50, 2)                                 # 50 kare = 72 atım/dk'da 2 atım
    for ad, f in (("yuz_normal", kare), ("yuz_buyutulmus", buyuk)):
        k = [rgb(i[y0:y1, x0:x1]).quantize(128, dither=Image.Dither.NONE) for i in f[s]]
        k[0].save(os.path.join(OUT, ad + ".gif"), save_all=True, append_images=k[1:], duration=70, loop=0)
    # Yüzün ortalama yeşil değeri (büyütülmemiş kareler)
    g = np.array([i[y0:y1, x0:x1, 1][v.face_m[40:-40, 40:-40][y0:y1, x0:x1] > 0.9].mean() for i in kare])
    print(f"yeşil kanalda tepe-tepe değişim: {np.ptp(g):.2f} gri seviye (255 üzerinden, sentetik)")


def boru_hatti(model):
    """Dört adımın tek bir kayıttaki gerçek çıktıları: kutu, 72x72 kırpıntı, model dalgası, süzgeç, spektrum."""
    v = SyntheticVideo(SynthConfig(duration=30, hr_start=78, hr_end=78, hr_wiggle=1.5, seed=3))
    kare = list(v.frames())
    kirpik, oran = crop_frames(kare)
    ham = predict_video(model, kirpik, "cpu")
    _, _, hr = hr_from_bvp(ham)
    temiz = preprocess_bvp(np.asarray(ham, float), FS)
    print(f"boru hattı: yüz oranı {oran:.2f}, model {hr.mean():.1f}, gerçek {v.hr.mean():.1f} BPM")
    i0, n = 300, 180
    pd.DataFrame({"t": np.arange(n) / FS, "ham": ham[i0:i0 + n], "temiz": temiz[i0:i0 + n]}).to_csv(
        os.path.join(OUT, "boru_dalga.csv"), index=False, float_format="%.4f")
    q = spectrum_bpm(temiz[i0 - 60:i0 + 240], FS, SNR_GRID)
    m = (SNR_GRID >= 42) & (SNR_GRID <= 180)
    pd.DataFrame({"bpm": SNR_GRID[m], "guc": q[m] / q[m].max()}).to_csv(
        os.path.join(OUT, "boru_spektrum.csv"), index=False, float_format="%.4f")
    # Kutulu kare, yüksek çözünürlükte; kutu Haar kaskadıyla bulunur
    b = next(SyntheticVideo(SynthConfig(duration=1, width=960, height=720, noise_std=1)).frames())
    det = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_frontalface_default.xml")
    x, y, w, h = max(det.detectMultiScale(cv2.resize(b, (320, 240)), 1.1, 5), key=lambda r: r[2]) * 3
    cv2.rectangle(b, (x, y), (x + w, y + h), (255, 255, 255), 6, cv2.LINE_AA)
    rgb(b[0:720, 120:840]).resize((600, 600), Image.LANCZOS).save(os.path.join(OUT, "yuz_kutu.png"))
    rgb(kirpik[i0][..., ::-1]).resize((576, 576), Image.NEAREST).save(os.path.join(OUT, "yuz_72.png"))


def tipik_dalga(model):
    """Makale Şekil 4a'daki aynı kayıt ve pencere (tipik telefon kaydı, MAE 0,96 BPM)."""
    p = os.path.join(ROOT, "data/dl/test_kamera/mcd_1020_IriunWebcam_after")
    ref = np.load(p + ".npz")["bvp"]
    pred = predict_video(model, np.asarray(np.load(p + ".npy", mmap_mode="r")), "cpu")
    c, _, _ = hr_from_bvp(pred)
    k = len(c) // 2
    i0, i1 = int((c[k] - 5) * FS), int((c[k] + 5) * FS)
    x, y = (preprocess_bvp(np.asarray(v, float), FS)[i0:i1] for v in (pred, ref))
    x, y = x / x.std(), y / y.std()
    r = [np.corrcoef(x[15:-15], np.roll(y, L)[15:-15])[0, 1] for L in range(-15, 16)]
    L = int(np.argmax(r)) - 15
    print(f"tipik dalga: kayma {L / FS * 1000:.0f} ms, r = {max(r):.2f}")
    y = np.roll(y, L)
    pd.DataFrame({"t": np.arange(270) / FS, "yuz": x[15:285], "parmak": y[15:285]}).to_csv(
        os.path.join(OUT, "tipik_dalga.csv"), index=False, float_format="%.4f")


def kisiler(ad, n, sutun):
    """Kişi başına bir simge; n: (kişi sayısı, renk) listesi."""
    renk = [r for k, r in n for _ in range(k)]
    satir = -(-len(renk) // sutun)
    fig, ax = plt.subplots(figsize=(sutun * 0.2, satir * 1.35 * 0.2), dpi=300)
    for i, r in enumerate(renk):
        x, y = i % sutun, -(i // sutun) * 1.35
        ax.add_patch(plt.Circle((x, y + 0.32), 0.21, color=r, lw=0))
        ax.add_patch(matplotlib.patches.FancyBboxPatch((x - 0.22, y - 0.4), 0.44, 0.32, color=r, lw=0,
                                                       boxstyle="round,pad=0.08,rounding_size=0.2"))
    ax.set(xlim=(-0.5, sutun - 0.5), ylim=(-(satir - 1) * 1.35 - 0.675, 0.675))
    ax.axis("off")
    fig.subplots_adjust(0, 0, 1, 1)
    fig.savefig(os.path.join(OUT, ad), transparent=True)


def dagilim():
    """Telefon / yan USB testi: her pencerede kestirilen ve referans nabız."""
    d = pd.read_csv(os.path.join(ROOT, "results/makale/pencereler.csv"))
    d = d[d["küme"] == "Telefon / yan USB"]
    ic = (d.tahmin - d.referans).abs() <= 5
    print(f"dağılım: {len(d)} pencere, ≤5 BPM %{100 * ic.mean():.1f}")
    plt.rcParams.update({"font.family": "Calibri", "font.size": 17, "axes.spines.top": False, "axes.spines.right": False,
                         "axes.edgecolor": SOLUK, "text.color": METIN, "axes.labelcolor": METIN,
                         "xtick.color": METIN, "ytick.color": METIN})
    fig, ax = plt.subplots(figsize=(7.2, 5.1), dpi=220)
    u = np.array([50, 145])
    ax.fill_between(u, u - 5, u + 5, color="#2A1215", lw=0)
    ax.plot(u, u, color=SOLUK, lw=1.5)
    ax.scatter(d.referans[ic], d.tahmin[ic], s=9, color=ACIK, alpha=0.35, lw=0)
    ax.scatter(d.referans[~ic], d.tahmin[~ic], s=14, color=KIRMIZI, alpha=0.75, lw=0)
    ax.set(xlim=u, ylim=u, xlabel="parmaktaki sensör (atım/dakika)", ylabel="yüz videosu (atım/dakika)", aspect="equal",
           xticks=range(60, 141, 20), yticks=range(60, 141, 20))
    fig.tight_layout()
    ax.set_facecolor("none")
    fig.savefig(os.path.join(OUT, "dagilim.png"), bbox_inches="tight", transparent=True)


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    sec = set(sys.argv[1:]) or {"yuzler", "kisiler", "dagilim", "model"}
    if "yuzler" in sec:
        yuzler()
    if "kisiler" in sec:
        kisiler("kisiler.png", [(590, KIRMIZI), (34, ACIK), (10, ALTIN)], 38)      # eğitim + doğrulama: MCD, UBFC, PURE
        kisiler("test_kisileri.png", [(18, ACIK)], 18)
    if "dagilim" in sec:
        dagilim()
    if "model" in sec:
        m = build_model("cpu", MODEL)
        boru_hatti(m)
        tipik_dalga(m)
