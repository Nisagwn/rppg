#!/usr/bin/env python
"""
Makalenin açıklayıcı ve bulgu şekilleri -> results/makale/sekil_*.png (gerçek basım boyutunda, 17 cm, 300 dpi)

Kayıtlı CSV'leri ve scripts/sunum_gorselleri.py ile scripts/uygulama_ekranlari.mjs çıktılarını okur; model çalıştırmaz.
Yüz görselleri yapay zekâyla üretilmiş bir fotoğraftandır (scripts/sunum_foto.py); gerçek bir kişi yoktur.

    python scripts/makale_gorselleri.py [akis veri ...]     # ad verilmezse hepsi
"""
import os
import sys

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from matplotlib.colors import LinearSegmentedColormap, LogNorm
from matplotlib.patches import Circle, FancyArrowPatch, FancyBboxPatch, Rectangle
from PIL import Image

from makale_karsilastirma import OURS, V, load, repeated_loa

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
MK = os.path.join(ROOT, "results", "makale")
SN = os.path.join(MK, "sunum")
KOYU, YESIL, TURUNCU, ALTIN, GRI, ACIK, METIN = "#0B3B3A", "#0F766E", "#E4572E", "#E9B44C", "#5B7370", "#EAF3F1", "#16302F"
SOLUK = "#9DB8B4"
HAZIR = "FactorizePhys PURE (hazır)" + V
W = 6.7                                                  # inç; Word'de aynı genişlikte yerleştirilir
plt.rcParams.update({"font.family": "Calibri", "font.size": 9, "axes.spines.top": False, "axes.spines.right": False,
                     "axes.edgecolor": GRI, "axes.linewidth": 0.7, "text.color": METIN, "axes.labelcolor": METIN,
                     "xtick.color": METIN, "ytick.color": METIN, "axes.titlesize": 10, "axes.titleweight": "bold",
                     "axes.titlelocation": "left", "xtick.major.width": 0.6, "ytick.major.width": 0.6})


def kaydet(fig, ad):
    fig.savefig(os.path.join(MK, f"sekil_{ad}.png"), dpi=300, facecolor="white")
    plt.close(fig)
    print("yazıldı:", ad)


def tuval(h):
    """Birimi inç olan boş çizim alanı."""
    fig = plt.figure(figsize=(W, h))
    ax = fig.add_axes([0, 0, 1, 1])
    ax.set(xlim=(0, W), ylim=(0, h))
    ax.axis("off")
    return fig, ax


def kutu(ax, x, y, w, h, renk=ACIK, kenar="none", **k):
    ax.add_patch(FancyBboxPatch((x + 0.06, y + 0.06), w - 0.12, h - 0.12, boxstyle="round,pad=0.06,rounding_size=0.08",
                                fc=renk, ec=kenar, lw=1, **k))


def ok(ax, a, b, renk=TURUNCU, **k):
    ax.add_patch(FancyArrowPatch(a, b, arrowstyle="-|>", mutation_scale=11, color=renk, lw=1.6, shrinkA=0, shrinkB=0, **k))


def ic_eksen(fig, x, y, w, h):
    H = fig.get_figheight()
    a = fig.add_axes([x / W, y / H, w / W, h / H])
    a.axis("off")
    return a


def resim(fig, dosya, x, y, w, h):
    ic_eksen(fig, x, y, w, h).imshow(Image.open(dosya).convert("RGB"), aspect="auto", interpolation="antialiased")


def yaz(ax, x, y, t, **k):
    ax.text(x, y, t, **{"ha": "center", "va": "center", **k})


def akis():
    """Dört adım ve her adımın aynı sentetik kayıttaki gerçek çıktısı."""
    d, q = pd.read_csv(os.path.join(SN, "boru_dalga.csv")), pd.read_csv(os.path.join(SN, "boru_spektrum.csv"))
    fig, ax = tuval(2.3)
    w, bosluk, y = 1.45, 0.3, 0.72
    X = [i * (w + bosluk) for i in range(4)]
    for x, b, t in zip(X, ("1. Yüz tespiti", "2. Dalga kestirimi", "3. Süzme", "4. Nabız"),
                       ("kutu ×1,5; 72 × 72 piksel", "ağ: 161 kare → 160 örnek", "0,7–3,5 Hz bant geçiren", "spektrumun tepesi")):
        kutu(ax, x, y, w, w)
        yaz(ax, x + w / 2, y - 0.2, b, weight="bold", fontsize=10.5, color=KOYU)
        yaz(ax, x + w / 2, y - 0.42, t, fontsize=9)
    for x in X[1:]:
        ok(ax, (x - bosluk + 0.03, y + w / 2), (x - 0.03, y + w / 2))
    resim(fig, os.path.join(SN, "foto_kutu.png"), X[0], y, w, w)
    ax2 = ic_eksen(fig, X[0] + 0.86, y + 0.04, 0.55, 0.55)
    ax2.imshow(Image.open(os.path.join(SN, "foto_72.png")).convert("RGB"))
    ax2.add_patch(Rectangle((0, 0), 1, 1, transform=ax2.transAxes, fill=False, ec="white", lw=2.5))
    for i, (k, c) in ((1, ("ham", GRI)), (2, ("temiz", YESIL))):
        a = ic_eksen(fig, X[i] + 0.08, y + 0.3, w - 0.16, w - 0.6)
        a.plot(d.t, d[k], color=c, lw=1.4)
    a = ic_eksen(fig, X[3] + 0.1, y + 0.12, w - 0.2, w - 0.45)
    a.fill_between(q.bpm, q.guc, color=TURUNCU, alpha=0.18, lw=0)
    a.plot(q.bpm, q.guc, color=TURUNCU, lw=1.4)
    a.set_ylim(0, 1.05)
    tepe = q.bpm[q.guc.idxmax()]
    yaz(ax, X[3] + 0.93, y + 1.13, f"{tepe:.1f}".replace(".", ","), fontsize=16, weight="bold", color=TURUNCU)
    yaz(ax, X[3] + 0.93, y + 0.94, "BPM", fontsize=8.5)
    kaydet(fig, "akis")


def kisi(ax, x, y, renk, s=1.0):
    ax.add_patch(Circle((x, y + 0.045 * s), 0.024 * s, color=renk, lw=0))
    ax.add_patch(FancyBboxPatch((x - 0.022 * s, y - 0.04 * s), 0.044 * s, 0.03 * s, color=renk, lw=0,
                                boxstyle=f"round,pad={0.012 * s},rounding_size={0.022 * s}"))


def veri():
    """Eğitim kişileri ve test kayıtlarının hangi kümede olduğu (pencereler.csv'deki videolardan)."""
    p = pd.read_csv(os.path.join(MK, "pencereler.csv"))
    var = {k: set(g.video) for k, g in p.groupby("küme")}
    fig, ax = tuval(3.0)
    ax.text(0, 2.87, "(a) Eğitim ve doğrulama: 634 kişi, 39,4 saat", weight="bold", fontsize=10, va="center")
    renk = [YESIL] * 590 + [TURUNCU] * 34 + [ALTIN] * 10
    n = 34
    for i, c in enumerate(renk):
        kisi(ax, 0.05 + (i % n) * 0.092, 2.58 - (i // n) * 0.118, c, 0.78)
    for i, (c, a, b) in enumerate(((YESIL, "MCD-rPPG", "590 kişi, 3.006 video"), (TURUNCU, "UBFC-rPPG", "34 kişi, 34 video"),
                                   (ALTIN, "PURE", "10 kişi, 58 oturum"))):
        x = 0.05 + [0, 1.3, 2.35][i]
        kisi(ax, x, 0.22, c, 1.5)
        ax.text(x + 0.1, 0.27, a, weight="bold", fontsize=8.5, va="center")
        ax.text(x + 0.1, 0.12, b, fontsize=8, va="center")
    # (b) kayıt ızgarası
    x0, dx, dy = 4.42, 0.36, 0.158
    ax.text(3.55, 2.87, "(b) Test: 18 kişi, eğitimde yok", weight="bold", fontsize=10, va="center")
    kam = [("FullHDwebcam", "Önden"), ("IriunWebcam", "Telefon"), ("USBVideo", "Yan USB")]
    for j, (_, ad) in enumerate(kam):
        yaz(ax, x0 + (2 * j + 0.5) * dx, 2.66, ad, fontsize=8.5, weight="bold")
        for s, t in enumerate(("din.", "egz.")):
            yaz(ax, x0 + (2 * j + s) * dx, 2.52, t, fontsize=7.5, color=GRI)
    kisiler = sorted({v.split("_")[0] for v in var["Uygulama v20 (60 kesit)"]})
    say = {"ana": 0, "tel": 0}
    for i, k in enumerate(kisiler):
        y = 2.36 - i * dy
        kisi(ax, 3.63, y, KOYU, 1.0)
        ax.text(3.75, y, f"MCD {i + 1}", fontsize=8, va="center")
        for j, (c, _) in enumerate(kam):
            for s, d in enumerate(("before", "after")):
                v = f"{k}_{c}_{d}"
                ana, tel = v in var["Ana test"], v in var["Telefon / yan USB"]
                say["ana"] += ana
                say["tel"] += tel
                ax.add_patch(FancyBboxPatch((x0 + (2 * j + s) * dx - 0.13, y - 0.045), 0.26, 0.09, lw=0.8,
                                            boxstyle="round,pad=0.01,rounding_size=0.03", ec=GRI if not (ana or tel) else "none",
                                            fc=YESIL if ana else TURUNCU if tel else "white"))
    y = 2.36 - 10 * dy - 0.02
    for i in range(8):
        kisi(ax, 3.63 + i * 0.1, y, GRI, 1.15)
    ax.text(4.5, y, "8 UBFC kişisi, önden", fontsize=8, va="center")
    ax.add_patch(FancyBboxPatch((x0 + 4 * dx - 0.13, y - 0.045), 0.26, 0.09, lw=0, boxstyle="round,pad=0.01,rounding_size=0.03", fc=YESIL))
    ax.text(x0 + 4 * dx + 0.2, y, "× 8", fontsize=8, va="center")
    assert (say["ana"], say["tel"]) == (20, 28), say
    for (x, yy), c, t in zip(((3.55, 0.32), (5.0, 0.32), (3.55, 0.12)), (YESIL, TURUNCU, "white"),
                             ("ana test (28 video)", "telefon / yan USB (28)", "yalnız uygulama testi (yüz yeterli karede bulunamadı)")):
        ax.add_patch(FancyBboxPatch((x + 0.02, yy - 0.04), 0.2, 0.08, boxstyle="round,pad=0.01,rounding_size=0.03", fc=c,
                                    ec=GRI if c == "white" else "none", lw=0.8))
        ax.text(x + 0.3, yy, t, fontsize=8, va="center")
    kaydet(fig, "veri")


def etiket():
    """Şematik: kamera başına ölçülen kaymanın dalga üzerindeki anlamı (80 BPM)."""
    def nabiz(t):
        f = 2 * np.pi * t / 0.75
        return np.sin(f) + 0.45 * np.sin(2 * f - 0.9)
    t = np.linspace(0, 2.4, 400)
    fig, axes = plt.subplots(1, 3, figsize=(W, 1.75), sharey=True)
    for a, (ad, k) in zip(axes, (("(a) Önden kamera", 0), ("(b) Telefon", 4), ("(c) Yan USB kamera", 8))):
        a.plot(t, nabiz(t), color=YESIL, lw=1.7, label="görüntüdeki nabız")
        a.plot(t, nabiz(t + k / 30), color=TURUNCU, lw=1.7, ls=(0, (4, 1.5)), label="etiket (parmak PPG)")
        a.set_title(ad)
        a.set(yticks=[], xlabel="zaman (s)", ylim=(-1.6, 2.35), xticks=[0, 1, 2])
        a.spines["left"].set_visible(False)
        t0 = t[np.argmax(nabiz(t[(t < 1.2)]))] + 0.0
        if k:
            a.annotate("", (t0 + 0.75, 1.5), (t0 + 0.75 - k / 30, 1.5), arrowprops=dict(arrowstyle="<->", color=METIN, lw=1, shrinkA=0, shrinkB=0))
            a.text(t0 + 0.75 - k / 60, 1.65, f"{k} kare ≈ {k / 30 * 1000:.0f} ms".replace("133", "130").replace("267", "270"), ha="center", va="bottom", fontsize=9)
        else:
            a.text(1.2, 1.65, "karşılaştırma ölçütü", ha="center", va="bottom", fontsize=9)
    h, l = axes[0].get_legend_handles_labels()
    fig.legend(h, l, ncol=2, loc="lower center", frameon=False, bbox_to_anchor=(0.5, -0.02))
    fig.subplots_adjust(0.02, 0.36, 0.98, 0.88, wspace=0.1)
    kaydet(fig, "etiket")


def ag():
    """FactorizePhys: katman boyutları external/MMRPhys FactorizePhys.py'dekiyle aynı."""
    d = pd.read_csv(os.path.join(SN, "boru_dalga.csv"))
    fig, ax = tuval(1.95)
    yuz = os.path.join(SN, "foto_72.png")
    for i in range(4, -1, -1):
        resim(fig, yuz, 0.02 + i * 0.07, 0.72 + i * 0.06, 0.78, 0.78)
    yaz(ax, 0.55, 0.42, "161 kare", weight="bold")
    yaz(ax, 0.55, 0.22, "3 × 72 × 72", fontsize=8, color=GRI)
    for x, w, c, b, t, alt in ((1.42, 0.8, SOLUK, "Fark", "ardışık kareler", "160 fark"),
                               (2.5, 1.05, YESIL, "Kodlayıcı", "9 katman\n3B evrişim", "16 × 160 × 7 × 7"),
                               (3.83, 1.05, KOYU, "Dikkat", "negatif olmayan\nmatris ayrıştırma", "16 × 160 × 7 × 7"),
                               (5.16, 0.52, YESIL, "Çıkış", "3 katman", "")):
        kutu(ax, x, 0.68, w, 1.0, c)
        yaz(ax, x + w / 2, 1.38, b, weight="bold", fontsize=10.5 if w > 0.6 else 9.5, color="white" if c != SOLUK else METIN)
        yaz(ax, x + w / 2, 1.02, t, fontsize=8.5 if w > 0.6 else 7.5, color="white" if c != SOLUK else METIN)
        yaz(ax, x + w / 2, 0.42, alt, fontsize=8, color=GRI)
    for a, b in ((1.16, 1.4), (2.24, 2.48), (3.57, 3.81), (4.9, 5.14), (5.7, 5.9)):
        ok(ax, (a, 1.18), (b, 1.18))
    a = ic_eksen(fig, 5.93, 0.85, 0.75, 0.66)
    a.plot(d.ham[:160], color=TURUNCU, lw=1.2)
    yaz(ax, 6.3, 0.42, "160 örnek", weight="bold")
    yaz(ax, 6.3, 0.22, "BVP dalgası", fontsize=8, color=GRI)
    kaydet(fig, "ag")


def mimari():
    """Tarayıcı uygulaması: iş parçacıkları, veri akışı ve örtüşen model pencereleri."""
    fig, ax = tuval(3.15)
    ax.add_patch(FancyBboxPatch((0.08, 0.1), W - 0.16, 2.72, boxstyle="round,pad=0.04,rounding_size=0.12", fc="white", ec=GRI, lw=1.2, ls=(0, (4, 2))))
    yaz(ax, W / 2, 2.98, "Telefon tarayıcısı: görüntü bu sınırın dışına çıkmaz", weight="bold", fontsize=9.5, color=KOYU)
    for y, h, ad, c in ((1.98, 0.76, "ANA İŞ PARÇACIĞI", ACIK), (1.05, 0.76, "ARKA PLAN", "#FBEFEA")):
        ax.add_patch(Rectangle((0.16, y), W - 0.32, h, fc=c, lw=0))
        ax.text(0.27, y + h / 2, ad, rotation=90, ha="center", va="center", fontsize=7, color=GRI, weight="bold")

    def kart(x, y, w, b, t, c="white", m=METIN):
        kutu(ax, x, y, w, 0.58, c, SOLUK if c == "white" else "none")
        yaz(ax, x + w / 2, y + 0.4, b, weight="bold", fontsize=9, color=m)
        yaz(ax, x + w / 2, y + 0.18, t, fontsize=7.8, color=m)
    kart(0.45, 2.07, 1.05, "Kamera", "video kareleri")
    kart(1.8, 2.07, 1.4, "Yüz kırpıntısı", "pico; 72 × 72 RGB")
    kart(3.5, 2.07, 1.4, "Birleşik dalga", "süzme, spektrum")
    kart(5.2, 2.07, 1.25, "Nabız, HRV", "Bayes süzgeci; atımlar", TURUNCU, "white")
    kart(1.8, 1.14, 1.4, "YuNet", "pico bulamazsa")
    kart(3.5, 1.14, 1.4, "FactorizePhys", "ONNX, 252 KB", YESIL, "white")
    kart(5.2, 1.14, 1.25, "Çalıştırma", "WebAssembly / WebGPU")
    for a, b in (((1.52, 2.36), (1.78, 2.36)), ((4.92, 2.36), (5.18, 2.36)), ((4.2, 1.74), (4.2, 2.05))):
        ok(ax, a, b)
    ok(ax, (2.35, 2.05), (2.35, 1.74), GRI)
    ok(ax, (2.65, 1.74), (2.65, 2.05), GRI)
    ok(ax, (3.1, 2.07), (3.56, 1.72))
    ok(ax, (5.18, 1.43), (4.92, 1.43), GRI)
    # örtüşen pencereler
    x0, sn = 1.8, 0.29                                   # inç / saniye
    ax.text(0.27, 0.62, "Örtüşen pencereler", fontsize=8.5, weight="bold", va="center")
    ax.text(0.27, 0.44, "161 kare (5,3 s)", fontsize=8, va="center")
    ax.text(0.27, 0.28, "80 karede bir", fontsize=8, va="center")
    for i in range(5):
        a = x0 + i * 80 / 30 * sn
        w = 160 / 30 * sn
        u = np.linspace(0, 1, 60)
        yy = 0.38 + 0.42 * np.sin(np.pi * u) ** 2
        ax.fill_between(a + u * w, 0.38, yy, color=YESIL if i % 2 else TURUNCU, alpha=0.3, lw=0)
        ax.plot(a + u * w, yy, color=YESIL if i % 2 else TURUNCU, lw=1.2)
    son = x0 + (4 * 80 + 160) / 30 * sn
    ok(ax, (x0, 0.36), (son + 0.12, 0.36), GRI)
    ax.text((x0 + son) / 2, 0.22, "zaman; ağırlık wᵢ pencerenin ortasını öne çıkarır", fontsize=8, ha="center", va="center", color=GRI)
    kaydet(fig, "mimari")


def ekranlar():
    """Uygulamanın dört durumu (sürüm 35), telefon çerçevesinde."""
    fig, ax = tuval(3.62)
    w = 1.5
    h = w * 2
    for i, (ad, t) in enumerate((("baslangic", "(a) Başlangıç"), ("kayit", "(b) Ölçüm sürerken"), ("sonuc", "(c) Sonuç"), ("canli", "(d) Canlı izleme"))):
        x = 0.05 + i * (W - 0.1 - w - 0.1) / 3
        ax.add_patch(FancyBboxPatch((x + 0.05, 0.35), w, h + 0.1, boxstyle="round,pad=0.05,rounding_size=0.14", fc="#0A0D0D", ec=GRI, lw=1))
        resim(fig, os.path.join(MK, f"ekran_{ad}.png"), x + 0.05, 0.4, w, h)
        yaz(ax, x + 0.05 + w / 2, 0.13, t, weight="bold", fontsize=9.5)
    kaydet(fig, "ekranlar")


def eslesmis():
    """Her test videosunda hazır ağırlıktan ince ayara değişim."""
    fig, axes = plt.subplots(1, 2, figsize=(W, 3.5), sharex=True)
    for ax, yol, bas, grup in ((axes[0], "kaggle_tur5", "(a) Ana test", (("MCD, önden", "webcam", "o"), ("UBFC", "subject", "s"))),
                               (axes[1], "test_kamera_tur5", "(b) Telefon / yan USB", (("Telefon", "Iriun", "o"), ("Yan USB", "USB", "s")))):
        d = load(yol)[[HAZIR, OURS + V]].dropna()
        d.columns = ["a", "b"]
        assert len(d) == 28
        d = d.sort_values("a").reset_index()
        d.round(3).to_csv(os.path.join(MK, f"tablo_eslesmis_{yol}.csv"), index=False)   # slayt 6
        for i, r in d.iterrows():
            iyi = r.b <= r.a
            ax.plot([r.a, r.b], [i, i], color=SOLUK if iyi else TURUNCU, lw=1.6, zorder=1, solid_capstyle="round")
        for ad, ara, m in grup:
            g = d[d.video.str.contains(ara)]
            assert len(g)
            ax.scatter(g.a, g.index, s=20, marker=m, facecolor="white", edgecolor=GRI, lw=1, zorder=2)
            ax.scatter(g.b, g.index, s=20, marker=m, color=YESIL, lw=0, zorder=3)
            ax.scatter([], [], s=20, marker=m, color=GRI, label=f"{ad} ({len(g)})")
        ax.set_title(bas)
        ax.set(xlabel="video başına MAE (BPM)", yticks=[], ylim=(-1, 28.5), xlim=(-0.4, 25))
        ax.spines["left"].set_visible(False)
        ax.grid(axis="x", color=ACIK, lw=1)
        ax.set_axisbelow(True)
        ax.legend(frameon=False, loc="lower right", handletextpad=0.2)
        print(bas, "iyileşen", int((d.b < d.a).sum()), "kötüleşen", int((d.b > d.a).sum()), "ort", d.a.mean().round(2), d.b.mean().round(2))
    axes[0].set_ylabel("28 video (hazır modelin hatasına göre sıralı)")
    k = [plt.Line2D([], [], marker="o", ls="", mfc="white", mec=GRI, ms=5), plt.Line2D([], [], marker="o", ls="", color=YESIL, ms=5),
         plt.Line2D([], [], color=SOLUK, lw=2), plt.Line2D([], [], color=TURUNCU, lw=2)]
    fig.legend(k, ["hazır ağırlık", "ince ayarlı", "hata azaldı", "hata arttı"], ncol=4, frameon=False, loc="lower center", bbox_to_anchor=(0.5, -0.01))
    fig.subplots_adjust(0.04, 0.19, 0.99, 0.93, wspace=0.06)
    kaydet(fig, "eslesmis")


KUME = (("Ana test", "Ana test"), ("Telefon / yan USB", "Telefon / yan USB"), ("Uygulama v20 (60 kesit)", "Uygulama"))


def uyum():
    """Üst: kestirim-referans dağılımı; alt: Bland-Altman (tekrarlı ölçüme göre uyum sınırları)."""
    p = pd.read_csv(os.path.join(MK, "pencereler.csv"))
    fig, axes = plt.subplots(2, 3, figsize=(W, 4.5), sharey="row")
    for j, (k, ad) in enumerate(KUME):
        g = p[p["küme"] == k]
        f = g.tahmin - g.referans
        dis = f.abs() > 5
        a, b = axes[:, j]
        u = np.array([55, 145])
        a.fill_between(u, u - 5, u + 5, color="#CFE3DF", lw=0)
        a.plot(u, u, color=METIN, lw=0.7)
        b.axhspan(-5, 5, color="#CFE3DF", lw=0)
        for m, c in ((~dis, YESIL), (dis, TURUNCU)):
            a.scatter(g.referans[m], g.tahmin[m], s=4, color=c, alpha=0.35, lw=0, rasterized=True)
            b.scatter(((g.referans + g.tahmin) / 2)[m], f[m], s=4, color=c, alpha=0.35, lw=0, rasterized=True)
        a.set(xlim=u, ylim=u, xticks=[60, 80, 100, 120, 140], yticks=[60, 80, 100, 120, 140], xlabel="referans nabız (BPM)")
        a.set_title(f"({'abc'[j]}) {ad}")
        a.text(0.04, 0.95, f"%{100 * (~dis).mean():.1f} ≤ 5 BPM".replace(".", ","), transform=a.transAxes, va="top", weight="bold", color=YESIL)
        q = repeated_loa(g)
        for y, ls in ((q["sapma"], "-"), (q["alt"], "--"), (q["üst"], "--")):
            b.axhline(y, color=METIN, lw=0.9, ls=ls)
        s = lambda v: f"{v:+.2f}".replace(".", ",").replace("-", "−")  # noqa: E731
        b.text(144, q["üst"] + 1, s(q["üst"]), ha="right", va="bottom", fontsize=8)
        b.text(144, q["alt"] - 1.3, s(q["alt"]), ha="right", va="top", fontsize=8)
        b.set(xlim=u, ylim=(-42, 42), xticks=[60, 80, 100, 120, 140], xlabel="iki değerin ortalaması (BPM)")
        dis_n = int((f.abs() > 42).sum())
        print(ad, len(g), "eksen dışı", dis_n)
    axes[0, 0].set_ylabel("kestirilen nabız (BPM)")
    axes[1, 0].set_ylabel("kestirim − referans (BPM)")
    fig.tight_layout(pad=0.4, h_pad=1.0)
    kaydet(fig, "uyum")


def zaman():
    """Üst: sonucun ait olduğu pencere; alt: varsayılan kaymaya göre hata, uygulama ile çevrimdışı model."""
    e = pd.read_csv(os.path.join(MK, "gecikme_egrisi.csv"))
    d = pd.read_csv(os.path.join(ROOT, "results", "mobil_dogrulama_v20_hop80", "fark_kesitler.csv"))
    fig = plt.figure(figsize=(W, 4.1))
    ax = fig.add_axes([0.03, 0.72, 0.94, 0.25])
    ax.set(xlim=(-13.3, 1.2), ylim=(-0.75, 1.75))
    ax.axis("off")
    for x0, x1, c, t in ((-12.2, -2.2, YESIL, "sonucun hesaplandığı 10 saniyelik dalga"), (-2.2, 0, TURUNCU, "2,2 s")):
        ax.add_patch(Rectangle((x0, 0.25), x1 - x0, 0.75, fc=c, ec="white", lw=1.5))
        yaz(ax, (x0 + x1) / 2, 0.62, t, color="white", weight="bold", fontsize=10)
    ax.annotate("", (0.9, 0), (-13.2, 0), arrowprops=dict(arrowstyle="-|>", color=GRI, lw=1.2))
    for t in range(-12, 1, 2):
        ax.plot([t, t], [-0.07, 0.07], color=GRI, lw=1)
        yaz(ax, t, -0.38, f"−{-t} s" if t else "0", fontsize=8.5)
    ax.plot([0, 0], [0, 1.25], color=TURUNCU, lw=1.2, ls="--")
    ax.text(0.1, 1.48, "ekranda gösterildiği an", ha="right", va="center", weight="bold", color=TURUNCU)
    ax.plot([-7.2] * 2, [1.0, 1.25], color=YESIL, lw=1.2)
    yaz(ax, -7.2, 1.48, "temsil ettiği an (yaklaşık 7 s önce)", weight="bold", color=YESIL)
    ax.text(-13.3, 1.48, "(a)", weight="bold", fontsize=10, va="center")

    ax = fig.add_axes([0.075, 0.12, 0.42, 0.47])
    ax.plot(e.L_s, e.MAE, color=YESIL, lw=2)
    ax.axvline(2.2, color=TURUNCU, lw=1.2, ls="--")
    ax.text(2.3, 3.32, "kaydedilen\ngecikme 2,2 s", color=TURUNCU, va="top", fontsize=8.5)
    b = e.loc[e.MAE.idxmin()]
    for x, y, dx, dy in ((0, e.MAE[0], 0.15, 0.08), (b.L_s, b.MAE, 0.0, -0.22)):
        ax.plot(x, y, "o", color=YESIL, ms=5)
        ax.text(x + dx, y + dy, f"{y:.2f}".replace(".", ","), weight="bold", ha="left" if dx else "center")
    ax.set(xlabel="sonuç kaç saniye önceye ait sayılıyor, L (s)", ylabel="MAE (BPM)", ylim=(1.4, 3.4), xlim=(-0.15, 6.1), yticks=[1.5, 2, 2.5, 3])
    ax.set_yticklabels(["1,5", "2,0", "2,5", "3,0"])
    ax.set_title("(b) Zaman eşleştirmesinin etkisi")
    ax.grid(axis="y", color=ACIK, lw=1)

    ax = fig.add_axes([0.595, 0.12, 0.385, 0.47])
    lim = [0.2, 40]
    ax.plot(lim, lim, color=GRI, lw=0.8)
    for k, ad, c, m in (("webcam (önden)", "önden", KOYU, "o"), ("telefon", "telefon", TURUNCU, "s"), ("USB (yan)", "yan USB", ALTIN, "^")):
        g = d[d.kamera == k]
        assert len(g) == 20
        ax.scatter(g.cevrimdisi_viterbi_MAE, g.uygulama_MAE, s=20, color=c, marker=m, alpha=0.85, lw=0, label=ad)
    n = [0.3, 1, 3, 10, 30]
    ax.set(xscale="log", yscale="log", xlim=lim, ylim=lim, xlabel="çevrimdışı model, MAE (BPM)", ylabel="uygulama, MAE (BPM)")
    for f in (ax.set_xticks, ax.set_yticks):
        f(n, [str(v).replace(".", ",") for v in n])
    ax.minorticks_off()
    ax.set_title("(c) Aynı 60 kesit, eşleştirmeden sonra")
    ax.legend(frameon=False, loc="lower right", handletextpad=0.1)
    kaydet(fig, "zaman")


def kisi_hata():
    """Uygulama testinde kişi başına hata ve kamera kırılımı."""
    p = pd.read_csv(os.path.join(MK, "pencereler.csv"))
    g = p[p["küme"] == KUME[2][0]]
    v = g.assign(e=(g.tahmin - g.referans).abs()).groupby(["kisi", "grup", "video"]).e.mean()
    t = v.groupby(["kisi", "grup"]).mean().unstack()[["FullHDwebcam", "IriunWebcam", "USBVideo"]]
    ort = v.groupby("kisi").mean().sort_values()
    t = t.loc[ort.index]
    fig = plt.figure(figsize=(W, 3.0))
    ax = fig.add_axes([0.12, 0.5, 0.78, 0.42])
    c = [YESIL if o < 1.3 else SOLUK if o < 5 else TURUNCU for o in ort]
    ax.bar(range(10), ort, color=c, width=0.62)
    for i, o in enumerate(ort):
        ax.text(i, o + 0.15, f"{o:.1f}".replace(".", ","), ha="center", va="bottom", fontsize=9)
    ax.set(xlim=(-0.5, 9.5), xticks=[], ylabel="MAE (BPM)", ylim=(0, 9))
    ax.set_title("(a) Kişi başına ortalama hata")
    ax = fig.add_axes([0.12, 0.13, 0.78, 0.25])
    cm = LinearSegmentedColormap.from_list("h", ["#EAF3F1", "#F6D9A0", TURUNCU])
    im = ax.imshow(t.T, cmap=cm, norm=LogNorm(0.4, 15), aspect="auto")
    for i in range(10):
        for j in range(3):
            x = t.iloc[i, j]
            ax.text(i, j, f"{x:.1f}".replace(".", ","), ha="center", va="center", fontsize=9, color="white" if x > 6 else METIN)
    ax.set(xticks=range(10), xticklabels=range(1, 11), yticks=range(3), yticklabels=["önden", "telefon", "yan USB"], xlabel="test kişileri (ortalama hataya göre sıralı)")
    ax.set_xticks(np.arange(9) + 0.5, minor=True)
    ax.set_yticks([0.5, 1.5], minor=True)
    ax.grid(which="minor", color="white", lw=2)
    ax.tick_params(which="both", length=0)
    ax.spines[:].set_visible(False)
    ax.set_title("(b) Kameraya göre")
    cb = fig.colorbar(im, cax=fig.add_axes([0.92, 0.13, 0.015, 0.25]), ticks=[0.5, 2, 10])
    cb.ax.set_yticklabels(["0,5", "2", "10"], fontsize=8)
    cb.ax.minorticks_off()
    cb.outline.set_visible(False)
    t.assign(ort=ort).round(3).to_csv(os.path.join(MK, "tablo_kisi_kamera.csv"))
    kaydet(fig, "kisi")


HEPSI = {f.__name__: f for f in (akis, veri, etiket, ag, mimari, ekranlar, eslesmis, uyum, zaman, kisi_hata)}
if __name__ == "__main__":
    for ad in sys.argv[1:] or HEPSI:
        HEPSI[ad]()
