#!/usr/bin/env python
"""Teslim için canlı deneme videosu: başlık kartı + gerçek kayıt + sonda uygulama sonucu ile oksimetre fotoğrafı.

    python scripts/demo_video.py --video kayit.mp4 --oksimetre oks.jpg --uygulama 72 --oks 73
    python scripts/demo_video.py --video kayit.mp4 --oksimetre oks.jpg --uygulama 72 --oks 73 --son 41.5

--video      telefonun ekran kaydı ya da telefonu ve parmaktaki oksimetreyi birlikte gösteren çekim (kesilmemiş)
--oksimetre  ölçümle aynı anda çekilmiş oksimetre fotoğrafı
--son        son kartta gösterilecek kare, saniye (varsayılan: videonun son karesi; sonuç ekranda olmalı)
Ses kaldırılır. Çıktı: docs/demo_video.mp4 (1920x1080, 30 fps, H.264). ffmpeg PATH'te olmalı.
"""
import argparse
import os
import shutil
import subprocess
import sys
import tempfile

W, H, FPS = 1920, 1080, 30
FONT = "C\\:/Windows/Fonts/arial.ttf" if os.name == "nt" else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
BOLD = "C\\:/Windows/Fonts/arialbd.ttf" if os.name == "nt" else "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
BG, ACCENT = "0x14213D", "0xFCA311"
ENC = ["-c:v", "libx264", "-pix_fmt", "yuv420p", "-r", str(FPS), "-preset", "medium", "-crf", "20", "-an"]


def ffmpeg(*args):
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *args], check=True)


def sure(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path],
                         capture_output=True, text=True, check=True).stdout
    return float(out.strip())


def yazi(tmp, metin, x, y, boyut, renk="white", kalin=False):
    """drawtext; metin dosyadan okunur, Türkçe karakter ve noktalama kaçışı gerekmez."""
    f = tempfile.NamedTemporaryFile("w", encoding="utf-8", suffix=".txt", dir=tmp, delete=False)
    f.write(metin)
    f.close()
    yol = f.name.replace("\\", "/").replace(":", "\\:")
    return f"drawtext=fontfile='{BOLD if kalin else FONT}':textfile='{yol}':x={x}:y={y}:fontsize={boyut}:fontcolor={renk}"


def kart(tmp, cikti, sn, cizimler):
    ffmpeg("-f", "lavfi", "-i", f"color=c={BG}:s={W}x{H}:r={FPS}:d={sn}", "-vf", ",".join(cizimler), *ENC, cikti)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--video", required=True)
    ap.add_argument("--oksimetre", required=True)
    ap.add_argument("--uygulama", required=True, help="uygulamanın gösterdiği nabız (BPM)")
    ap.add_argument("--oks", required=True, help="oksimetrenin gösterdiği nabız (BPM)")
    ap.add_argument("--son", type=float, help="sonuç karesinin zamanı (s)")
    ap.add_argument("--out", default=os.path.join(os.path.dirname(__file__), "..", "docs", "demo_video.mp4"))
    a = ap.parse_args()
    if not shutil.which("ffmpeg"):
        sys.exit("ffmpeg bulunamadı")

    with tempfile.TemporaryDirectory() as tmp:
        p = lambda ad: os.path.join(tmp, ad)  # noqa: E731
        orta = "(w-text_w)/2"

        kart(tmp, p("1.mp4"), 4, [
            yazi(tmp, "Telefon kamerasıyla temassız nabız ölçümü", orta, 380, 72, kalin=True),
            yazi(tmp, "Canlı deneme · uygulama telefonun tarayıcısında çalışıyor", orta, 500, 44, ACCENT),
            yazi(tmp, "Gerçek ölçüm, kesilmemiş kayıt · referans: parmak oksimetresi", orta, 600, 38, "0xE5E5E5"),
        ])

        ffmpeg("-i", a.video, "-vf",
               f"scale={W}:{H - 120}:force_original_aspect_ratio=decrease,pad={W}:{H}:(ow-iw)/2:20:color={BG},"
               + yazi(tmp, "Gerçek kayıt · hızlandırma ve kesme yok", orta, H - 80, 40, ACCENT), *ENC, p("2.mp4"))

        an = a.son if a.son is not None else max(sure(a.video) - 0.2, 0)
        ffmpeg("-ss", f"{an:.2f}", "-i", a.video, "-frames:v", "1", p("sonuc.png"))
        kutu = f"scale=820:800:force_original_aspect_ratio=decrease,pad=820:800:(ow-iw)/2:(oh-ih)/2:color={BG}"
        fark = float(a.uygulama) - float(a.oks)
        ffmpeg("-f", "lavfi", "-i", f"color=c={BG}:s={W}x{H}:r={FPS}:d=7", "-loop", "1", "-i", p("sonuc.png"),
               "-loop", "1", "-i", a.oksimetre, "-filter_complex",
               f"[1]{kutu}[a];[2]{kutu}[b];[0][a]overlay=110:150:shortest=1[x];[x][b]overlay=990:150:shortest=1,"
               + ",".join([
                   yazi(tmp, f"Uygulama: {a.uygulama} BPM", "110+(820-text_w)/2", 60, 56, "white", True),
                   yazi(tmp, f"Oksimetre: {a.oks} BPM", "990+(820-text_w)/2", 60, 56, ACCENT, True),
                   yazi(tmp, f"Fark: {fark:+.0f} BPM · tek ölçüm; doğruluk makalede 18 kişiyle raporlanmıştır · tıbbi cihaz değildir",
                        orta, H - 90, 34, "0xE5E5E5"),
               ]), "-t", "7", *ENC, p("3.mp4"))

        with open(p("liste.txt"), "w", encoding="utf-8") as f:
            f.writelines(f"file '{p(n)}'\n".replace("\\", "/") for n in ("1.mp4", "2.mp4", "3.mp4"))
        ffmpeg("-f", "concat", "-safe", "0", "-i", p("liste.txt"), "-c", "copy", "-movflags", "+faststart", a.out)
    print("yazıldı:", os.path.abspath(a.out), f"({sure(a.out):.1f} s)")


if __name__ == "__main__":
    main()
