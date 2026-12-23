#!/usr/bin/env python
"""Makale şekli: yöntemlerin kişi düzeyinde MAE'si ve %95 güven aralığı (results/makale/tablo_karsilastirma.csv).

    python scripts/makale_yontem_sekli.py
"""
import os

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import pandas as pd  # noqa: E402

OUT = os.path.join(os.path.dirname(__file__), "..", "results", "makale")
ORDER = ["POS (yüz kırpıntısı)", "FactorizePhys, PURE hazır ağırlık", "FacePhys, hazır ağırlık", "FacePhys, ince ayarlı",
         "FactorizePhys, sıfırdan", "Bu çalışma"]
NAMES = ["POS", "FactorizePhys, hazır", "FacePhys, hazır", "FacePhys, ince ayarlı", "FactorizePhys, sıfırdan", "FactorizePhys, ince ayarlı"]
RENK = {"Bu çalışma": "#E4572E", "FactorizePhys, sıfırdan": "#0F766E"}


def main():
    plt.rcParams.update({"font.family": "Calibri", "axes.titleweight": "bold", "axes.titlelocation": "left", "text.color": "#16302F"})
    t = pd.read_csv(os.path.join(OUT, "tablo_karsilastirma.csv"))
    fig, axes = plt.subplots(1, 2, figsize=(6.7, 2.4), dpi=300, sharey=True, sharex=True)
    for ax, (test, title) in zip(axes, (("Ana test", "(a) Ana test, 18 kişi"), ("Telefon / yan USB", "(b) Telefon / yan USB, 10 kişi"))):
        g = t[t.test == test].set_index("yöntem").loc[ORDER]
        for i, (name, r) in enumerate(g.iterrows()):
            c = RENK.get(name, "#5B7370")
            ax.plot([r.GA_alt, r.GA_üst], [-i, -i], color=c, lw=2, solid_capstyle="round")
            ax.plot(r.MAE_kişi, -i, "o", color=c, ms=6)
            ax.text(r.GA_üst + 0.5, -i, f"{r.MAE_kişi:.2f}".replace(".", ","), va="center", fontsize=9, color="#16302F", weight="bold" if name in RENK else "normal")
        ax.set_title(title, fontsize=10)
        ax.set_xlabel("kişi başına MAE (BPM)", fontsize=9)
        ax.set_xlim(0, 25)
        ax.set_ylim(-5.6, 0.6)
        ax.grid(axis="x", alpha=0.25)
        ax.tick_params(labelsize=9, left=False)
        ax.spines[["top", "right", "left"]].set_visible(False)
    axes[0].set_yticks([-i for i in range(len(NAMES))], NAMES)
    for lab, key in zip(axes[0].get_yticklabels(), ORDER):   # bu çalışmada eğitilen iki model kalın ve renkli
        if key in RENK:
            lab.set_fontweight("bold"); lab.set_color(RENK[key])
    fig.tight_layout()
    fig.savefig(os.path.join(OUT, "sekil_yontemler.png"))


if __name__ == "__main__":
    main()
