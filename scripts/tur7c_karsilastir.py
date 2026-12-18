#!/usr/bin/env python
"""7. tur C (FactorizePhys sıfırdan) ile tur5, hazır PURE ve 7B: video ve kişi düzeyinde eşleştirilmiş Wilcoxon.

Son epoch ağırlıkları + Viterbi (tur5 ile aynı kural). p değerleri çoklu karşılaştırma için düzeltilmemiştir.

    python scripts/tur7c_karsilastir.py
"""
import os
import re

import pandas as pd
from scipy.stats import wilcoxon

DIR = os.path.join(os.path.dirname(__file__), "..", "results", "derin_ogrenme", "kaggle_tur7_C")
C = "FactorizePhys sıfırdan (7. tur)+Viterbi"
OTHERS = {"tur5": "5. tur+Viterbi", "PURE hazır": "FactorizePhys PURE (hazır)+Viterbi", "7B son epoch": "7. tur B son epoch+Viterbi"}
SETS = {"Ana test": "", "Telefon/USB": "test_kamera", "VIPL": "test_vipl", "MMPD": "test_mmpd",
        "DLCN": "test_dlcn", "COHFACE": "test_cohface"}


def person(video):
    """1020_FullHDwebcam_after -> 1020; subject1 -> subject1; p100_v1_source3 -> p100; P10_1 -> P10."""
    m = re.match(r"(subject\d+|[pP]?\d+)(?=_|$)", video)
    return m.group(1) if m else video


def pval(x, y):
    return wilcoxon(x, y).pvalue if len(x) >= 6 and (x != y).any() else float("nan")


def main():
    rows = []
    for name, sub in SETS.items():
        d = pd.read_csv(os.path.join(DIR, sub, "test_sonuclari.csv"))
        w = d.pivot_table(index="video", columns="yöntem", values="MAE")
        per = w.groupby(person).mean()
        for other, col in OTHERS.items():
            if col not in w:
                continue
            v, k = w[[C, col]].dropna(), per[[C, col]].dropna()
            diff = v[C] - v[col]
            rows.append({"test": name, "karşılaştırma": f"C / {other}", "video": len(v), "kişi": len(k),
                         "C": v[C].mean(), "diğer": v[col].mean(), "C iyi (>0,5)": int((diff < -0.5).sum()),
                         "C kötü (>0,5)": int((diff > 0.5).sum()), "p video": pval(v[C], v[col]),
                         "p kişi": pval(k[C], k[col])})
    t = pd.DataFrame(rows)
    t.to_csv(os.path.join(DIR, "wilcoxon.csv"), index=False)
    print(t.to_markdown(index=False, floatfmt=".4g"))


if __name__ == "__main__":
    main()
