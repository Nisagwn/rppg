#!/usr/bin/env python
"""Sunumun 3. slaytındaki 1. adım ("Yüzü bul") için gerçek bir fotoğraftan yüz kutusu ve 72 × 72 kırpıntı.

    python scripts/sunum_foto.py foto.png

Çıktı (depoya eklenmez, .gitignore): results/makale/sunum/foto_kutu.png, foto_72.png. Bu dosyalar varsa
scripts/sunum_pptx.js sentetik yüz yerine onları kullanır. Yüz Haar kaskadıyla bulunur; kırpıntı uygulamadaki gibi
kutunun 1,5 katıdır. Fotoğraf durağandır: nabız ölçümü yapılmaz, yalnız ilk adım gösterilir.
"""
import os
import sys

import cv2
import numpy as np
from PIL import Image

OUT = os.path.join(os.path.dirname(__file__), "..", "results", "makale", "sunum")

if __name__ == "__main__":
    b = cv2.imread(sys.argv[1])
    if b is None:
        sys.exit(f"okunamadı: {sys.argv[1]}")
    H, W = b.shape[:2]
    det = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_frontalface_default.xml")
    k = 480 / max(H, W)
    yuzler = det.detectMultiScale(cv2.resize(b, None, fx=k, fy=k), 1.1, 5)
    if not len(yuzler):
        sys.exit("yüz bulunamadı")
    x, y, w, h = (np.array(max(yuzler, key=lambda r: r[2])) / k).astype(int)
    cx, cy = x + w // 2, y + h // 2

    s = int(w * 1.5) // 2                                    # uygulama: yüz kutusu × 1,5 -> 72 × 72
    kirp = b[max(cy - s, 0):cy + s, max(cx - s, 0):cx + s]
    k72 = cv2.resize(kirp, (72, 72), interpolation=cv2.INTER_AREA)

    kutulu = b.copy()
    cv2.rectangle(kutulu, (x, y), (x + w, y + h), (255, 255, 255), max(4, W // 150), cv2.LINE_AA)
    t = min(W, H, int(w * 2.2)) // 2                         # kare görünüm, yüz ortada
    ox, oy = min(max(cx - t, 0), W - 2 * t), min(max(cy - t, 0), H - 2 * t)
    rgb = lambda a: Image.fromarray(a[..., ::-1])  # noqa: E731
    rgb(kutulu[oy:oy + 2 * t, ox:ox + 2 * t]).resize((600, 600), Image.LANCZOS).save(os.path.join(OUT, "foto_kutu.png"))
    rgb(k72).resize((576, 576), Image.NEAREST).save(os.path.join(OUT, "foto_72.png"))
    print(f"yüz kutusu: {x},{y} {w}x{h} (görüntü {W}x{H})")
