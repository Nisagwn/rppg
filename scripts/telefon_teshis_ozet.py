#!/usr/bin/env python
"""
Gerçek telefonlardan toplanan teşhis dosyalarının özeti: model ne kadar sürüyor, kaç kare geliyor, ölçüm nerede
duruyor, oksimetreye göre fark ne.

Toplama (her telefonda bir kez, ~1 dakika):
  1. https://nisagwn.github.io/rppg/ açılır, ön kamerayla en az 60 s canlı ölçüm yapılır
     (oksimetre varsa değerleri "Kaydet" ile eklenir).
  2. "Teşhis" düğmesiyle rppg_teshis_<zaman>.json indirilir ve bir klasöre konur.
Teşhis dosyası yüz görüntüsü içermez: cihaz/tarayıcı bilgisi, saniyelik sayaçlar ve ölçülen nabızlar.

    python scripts/telefon_teshis_ozet.py KLASOR [--out results/telefon_teshis]

Okuma (17 Aralık 2026 bulgusu, günlük 3.25): masaüstünde model ~0,34 s; 2-3 s'ye çıkınca sahte kamera
doğrulamasında hata 10-20 BPM'ye fırladı. model_ms > 600 ms olan cihazlarda uygulama 80 kare adımına döner.
"""
import argparse
import glob
import json
import os
import re

import numpy as np
import pandas as pd

SLOW_MS = 600   # mobile/app.js DL_SLOW_MS


def device_name(ua):
    m = re.search(r"\(([^)]*)\)", ua or "")
    parts = [p.strip() for p in (m.group(1).split(";") if m else []) if p.strip() not in ("Linux", "K", "wv")]
    android = next((p for p in parts if p.startswith("Android")), "")
    model = next((p for p in parts if p not in (android,) and not p.startswith("U")), "")
    if "iPhone" in (ua or ""):
        return "iPhone"
    return " ".join(x for x in (model, android) if x) or (ua or "?")[:40]


def summarize(path):
    d = json.load(open(path, encoding="utf-8"))
    info, diag, log, refs = d.get("info", {}), d.get("diag", []), d.get("log", []), d.get("refs", [])
    ms = [r["model_ms"] for r in diag if r.get("model_ms")]
    run = [r for r in diag if r.get("gate") and r["t"] > 0]
    gates = pd.Series([r["gate"] for r in run]).value_counts(normalize=True) * 100 if run else pd.Series(dtype=float)
    last = diag[-1] if diag else {}
    ref_err = [abs(r["app"] - r["ref"]) for r in refs if r.get("ref") is not None and r.get("app") is not None]
    return {
        "dosya": os.path.basename(path), "cihaz": device_name(info.get("ua")), "surum": info.get("version"),
        "cekirdek": info.get("cores"), "bellek_gb": info.get("memory_gb"), "arka_uc": info.get("ep"),
        "is_parcacigi": info.get("threads"), "model": info.get("model"),
        "sure_s": round(max((r["t"] for r in diag), default=0), 1),
        "kare_sn_medyan": float(np.median([r["frames"] for r in run])) if run else np.nan,
        "model_ms_medyan": float(np.median(ms)) if ms else np.nan,
        "model_ms_p90": float(np.percentile(ms, 90)) if ms else np.nan,
        "yavas": bool(ms and np.median(ms) > SLOW_MS),
        "hop": last.get("hop"), "pencere_calisti": last.get("run"), "pencere_atlandi_geride": last.get("jump"),
        "pencere_atlandi_bosluk": last.get("gap"),
        **{f"%{g}": round(gates.get(g, 0.0), 1) for g in ("olcum", "yuz_yok", "isinma", "model_isinma")},
        "olcum_sayisi": len(log), "oksimetre_karsilastirma": len(ref_err),
        "oksimetre_MAE": float(np.mean(ref_err)) if ref_err else np.nan,
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("klasor")
    ap.add_argument("--out", default="results/telefon_teshis")
    a = ap.parse_args()
    files = sorted(glob.glob(os.path.join(a.klasor, "rppg_teshis_*.json")))
    if not files:
        raise SystemExit(f"{a.klasor} içinde rppg_teshis_*.json yok")
    df = pd.DataFrame([summarize(f) for f in files])
    os.makedirs(a.out, exist_ok=True)
    df.to_csv(os.path.join(a.out, "cihazlar.csv"), index=False)
    n_slow = int(df.yavas.sum())
    lines = ["# Telefon teşhis özeti", "",
             f"{len(df)} dosya, {df.cihaz.nunique()} cihaz. Model süresi medyanı {df.model_ms_medyan.median():.0f} ms; "
             f"{n_slow} dosyada > {SLOW_MS} ms (uygulama 80 kare adımına döner). "
             + (f"Oksimetre karşılaştırması {int(df.oksimetre_karsilastirma.sum())} ölçüm, MAE "
                f"{np.nanmean(np.concatenate([[r] * int(n) for r, n in zip(df.oksimetre_MAE, df.oksimetre_karsilastirma) if n])):.1f} BPM."
                if df.oksimetre_karsilastirma.sum() else "Oksimetre karşılaştırması yok."), "",
             df.round(1).to_markdown(index=False), ""]
    open(os.path.join(a.out, "SONUCLAR.md"), "w", encoding="utf-8").write("\n".join(lines))
    print("\n".join(lines))


if __name__ == "__main__":
    main()
