#!/usr/bin/env python
"""10. tur H (FacePhys ince ayarlı) ile tur5, hazır FacePhys ve 7. tur C: video ve kişi düzeyinde eşleştirilmiş Wilcoxon.

Karar kuralı koşudan önce yazıldı (docs/16_facephys_deneyi.md): son epoch + Viterbi. p değerleri çoklu karşılaştırma için
düzeltilmemiştir.

    python scripts/tur10h_karsilastir.py
"""
import os

import pandas as pd

from tur7c_karsilastir import SETS, person, pval

DIR = os.path.join(os.path.dirname(__file__), "..", "results", "derin_ogrenme", "kaggle_tur10_H")
H = "FacePhys ince ayarlı (10. tur H)+Viterbi"
OTHERS = {"tur5": "5. tur+Viterbi", "FacePhys hazır": "FacePhys hazır (RLAP)+Viterbi", "C son epoch": "7. tur C son epoch+Viterbi"}


def main():
    rows = []
    for name, sub in SETS.items():
        d = pd.read_csv(os.path.join(DIR, sub, "test_sonuclari.csv"))
        w = d.pivot_table(index="video", columns="yöntem", values="MAE")
        per = w.groupby(person).mean()
        for other, col in OTHERS.items():
            v, k = w[[H, col]].dropna(), per[[H, col]].dropna()
            diff = v[H] - v[col]
            rows.append({"test": name, "karşılaştırma": f"H / {other}", "video": len(v), "kişi": len(k),
                         "H": v[H].mean(), "diğer": v[col].mean(), "H kişi ort.": k[H].mean(), "diğer kişi ort.": k[col].mean(),
                         "H iyi (>0,5)": int((diff < -0.5).sum()), "H kötü (>0,5)": int((diff > 0.5).sum()),
                         "p video": pval(v[H], v[col]), "p kişi": pval(k[H], k[col])})
    t = pd.DataFrame(rows)
    t.to_csv(os.path.join(DIR, "wilcoxon.csv"), index=False)
    print(t.to_markdown(index=False, floatfmt=".4g"))


if __name__ == "__main__":
    main()
