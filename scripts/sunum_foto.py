#!/usr/bin/env python
"""Makale ve sunumdaki yüz görselleri, yapay zekâyla üretilmiş bir yüz fotoğrafından (gerçek bir kişi değildir).

    python scripts/sunum_foto.py                     # görseller (results/makale/sunum/foto_*)
    python scripts/sunum_foto.py --y4m yuz.y4m       # ayrıca uygulama ekranları için 40 s'lik video
    node scripts/uygulama_ekranlari.mjs yuz.y4m      # results/makale/ekran_*.png

Kaynak: results/makale/sunum/kaynak_yuz.png. Fotoğraf durağan olduğu için nabzı yoktur; videoda cilde, sentetik test
videosundaki gibi (rppg/synthetic.py) sabit 84 BPM'lik yapay bir nabız dalgası eklenir. Uygulama bu videoyu gerçekten
işler; ekrandaki değer bu yapay nabzın ölçümüdür.

Çıktılar: foto_kutu.png (Haar yüz kutusu), foto_72.png (uygulamadaki gibi kutu × 1,5 -> 72 × 72),
foto_normal.gif ve foto_buyutulmus.gif (renk büyütme, EVM; iki atım).
"""
import argparse
import os
import sys

import cv2
import numpy as np
from PIL import Image

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from rppg.evm import magnify_color  # noqa: E402
from rppg.synthetic import PULSE_VEC, _ppg_wave  # noqa: E402

FS, W, H = 30, 480, 640                                      # dikey, telefonun ön kamerası gibi (3:4)
SN = os.path.join(os.path.dirname(__file__), "..", "results", "makale", "sunum")
KAYNAK = os.path.join(SN, "kaynak_yuz.png")
rgb = lambda a: Image.fromarray(a[..., ::-1])  # noqa: E731


def yuz_bul(b):
    det = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_frontalface_default.xml")
    k = 480 / max(b.shape[:2])
    yuzler = det.detectMultiScale(cv2.resize(b, None, fx=k, fy=k), 1.1, 5)
    if not len(yuzler):
        sys.exit("yüz bulunamadı")
    return (np.array(max(yuzler, key=lambda r: r[2])) / k).astype(int)


def gorseller(b):
    Hb, Wb = b.shape[:2]
    x, y, w, h = yuz_bul(b)
    cx, cy = x + w // 2, y + h // 2
    s = int(w * 1.5) // 2                                    # uygulama: yüz kutusu × 1,5 -> 72 × 72
    k72 = cv2.resize(b[max(cy - s, 0):cy + s, max(cx - s, 0):cx + s], (72, 72), interpolation=cv2.INTER_AREA)
    kutulu = b.copy()
    cv2.rectangle(kutulu, (x, y), (x + w, y + h), (255, 255, 255), max(4, Wb // 150), cv2.LINE_AA)
    t = min(Wb, Hb, int(w * 2.2)) // 2                       # kare görünüm, yüz ortada
    ox, oy = min(max(cx - t, 0), Wb - 2 * t), min(max(cy - t, 0), Hb - 2 * t)
    rgb(kutulu[oy:oy + 2 * t, ox:ox + 2 * t]).resize((600, 600), Image.LANCZOS).save(os.path.join(SN, "foto_kutu.png"))
    rgb(k72).resize((576, 576), Image.NEAREST).save(os.path.join(SN, "foto_72.png"))
    print(f"yüz kutusu: {x},{y} {w}x{h} (fotoğraf {Wb}x{Hb})")


class FotoVideo:
    """Fotoğraftan 480 × 640, 30 fps kareler: cilde yapay nabız, hafif nefes hareketi ve sensör gürültüsü."""

    def __init__(self, b, hr=84.0, amp=0.003, gurultu=1.0, seed=0):
        Hb, Wb = b.shape[:2]
        x, y, w, h = yuz_bul(b)
        ch = min(Hb, int(Wb * H / W))                        # 3:4 kesit; model kutusu (yüz × 1,5) karede kalmalı
        y0 = min(max(y + h // 2 - ch // 2, 0), Hb - ch)
        self.base = cv2.resize(b[y0:y0 + ch], (W, H), interpolation=cv2.INTER_AREA).astype(np.float32)
        self.yuz_y = int((y + h // 2 - y0) * W / Wb)
        # Cilt maskesi: yüz kutusu içinde YCrCb eşiği, kenarları yumuşatılmış
        k = W / Wb
        fx, fy, fw, fh = int(x * k), int((y - y0) * k), int(w * k), int(h * k)
        ycc = cv2.cvtColor(self.base.astype(np.uint8), cv2.COLOR_BGR2YCrCb)
        m = cv2.inRange(ycc, (0, 135, 85), (255, 175, 130)).astype(np.float32) / 255
        kutu = np.zeros_like(m)
        kutu[max(fy - fh // 5, 0):fy + fh, fx:fx + fw] = 1
        self.g = cv2.GaussianBlur(m * kutu, (0, 0), 6)[..., None]
        self.pv = PULSE_VEC[::-1].astype(np.float32)          # BGR
        self.hr, self.amp, self.gurultu = hr, amp, gurultu
        self.rng = np.random.default_rng(seed)

    def frames(self, sure):
        n = int(sure * FS)
        t = np.arange(n) / FS
        nabiz = _ppg_wave(2 * np.pi * self.hr / 60 * t)
        nefes = 0.6 * np.sin(2 * np.pi * 0.25 * t)
        for i in range(n):
            img = self.base * (1 + self.amp * self.g * self.pv * nabiz[i])
            img = cv2.warpAffine(img, np.float32([[1, 0, 0], [0, 1, nefes[i]]]), (W, H), borderMode=cv2.BORDER_REFLECT)
            img += self.rng.normal(0, self.gurultu, img.shape).astype(np.float32)
            yield np.clip(img + 0.5, 0, 255).astype(np.uint8)


def gifler(v):
    """Renk büyütme (EVM): tam iki atımlık, başa sarınca atlamayan GIF'ler (sunum, slayt 2)."""
    kare = list(v.frames(10))
    buyuk = magnify_color(kare, FS, 0.8, 4.0, 130, 4)
    s = W                                                     # kare kesit, yüz ortada
    x0, y0 = 0, min(max(v.yuz_y - s // 2, 0), H - s)
    adim = 2                                                  # 84 atım/dk'da iki atım = 43 kare
    n = int(round(2 * 60 / v.hr * FS))
    for ad, f in (("foto_normal", kare), ("foto_buyutulmus", buyuk)):
        k = [rgb(i[y0:y0 + s, x0:x0 + s]).resize((360, 360), Image.LANCZOS).quantize(128, dither=Image.Dither.NONE)
             for i in f[100:100 + n:adim]]
        k[0].save(os.path.join(SN, ad + ".gif"), save_all=True, append_images=k[1:], duration=int(1000 * adim / FS), loop=0)


def write_y4m(path, kareler):
    with open(path, "wb") as f:
        f.write(f"YUV4MPEG2 W{W} H{H} F{FS}:1 Ip A1:1 C420jpeg\n".encode())
        for fr in kareler:
            f.write(b"FRAME\n" + cv2.cvtColor(fr, cv2.COLOR_BGR2YUV_I420).tobytes())


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--foto", default=KAYNAK)
    ap.add_argument("--y4m", help="uygulama ekranları için video (~550 MB, depoya eklenmez)")
    a = ap.parse_args()
    b = cv2.imread(a.foto)
    if b is None:
        sys.exit(f"okunamadı: {a.foto}")
    gorseller(b)
    v = FotoVideo(b)
    gifler(v)
    if a.y4m:
        write_y4m(a.y4m, v.frames(40))
        print("yazıldı:", a.y4m)
