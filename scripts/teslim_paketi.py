#!/usr/bin/env python
"""
Ders teslimi için kod paketi: kaynak kod, testler, uygulama, eğitim defterleri ve uygulamadaki modelin ağırlığı.
Veri setleri, yüz görüntüleri, araştırma notları ve ara sonuçlar pakete girmez. Yalnız git'in izlediği ya da
.gitignore dışında kalan dosyalar alınır.

    python scripts/teslim_paketi.py --out rppg_kod.zip
"""
import argparse
import os
import re
import subprocess
import zipfile

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
DAHIL = ("rppg/", "scripts/", "mobile/", "tests/", "configs/", "kaggle/rppg_", "results/makale/",
         "results/derin_ogrenme/kaggle_tur5/last.pth", "results/derin_ogrenme/kaggle_tur5/SONUCLAR.md",
         "README.md", "requirements.txt", "pytest.ini", "CALISTIR.bat", "KURULUM_WINDOWS.bat", "kurulum.sh",
         "docs/mimari_guncel.svg", "docs/mobil_qr.png", "docs/03_veri_seti_indirme.md", "docs/07_arastirma_gunlugu.md",
         "results/zayif_sinyal/", "results/olcum_suresi/SONUCLAR.md")
GIZLI = re.compile(rb"hf_[A-Za-z0-9]{20,}|\"key\": *\"[0-9a-f]{32}\"|gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}"
                   rb"|KGAT_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="rppg_kod.zip")
    a = ap.parse_args()
    ls = subprocess.run(["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard"], cwd=ROOT,
                        capture_output=True, check=True).stdout.decode("utf-8").split("\0")
    files = sorted({f for f in ls if f.startswith(DAHIL) and os.path.isfile(os.path.join(ROOT, f))})
    for f in files:
        with open(os.path.join(ROOT, f), "rb") as h:
            if GIZLI.search(h.read()):
                raise SystemExit(f"Olası erişim anahtarı: {f}; paket oluşturulmadı")
    with zipfile.ZipFile(a.out, "w", zipfile.ZIP_DEFLATED) as z:
        for f in files:
            z.write(os.path.join(ROOT, f), "rppg_kod/" + f)
    print(f"{a.out}: {len(files)} dosya, {os.path.getsize(a.out) / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
