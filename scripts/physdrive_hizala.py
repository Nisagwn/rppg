#!/usr/bin/env python
"""PhysDrive: oturum başına kırpma, etiket işareti/kayması ve referans tutarlılığı denetimi (eğitim yapmaz).

VIPL-HR'de işe yarayan model tabanlı hizalamanın (dl_sync_check.py, bulgu 3.3) PhysDrive'a uygulanması:

  1. Her oturumun ilk --max-sec saniyesi Haar ile 72x72 kırpılır (eğitim hattıyla aynı kırpıcı).
  2. tur5 modelinin dalgası ile BVP etiketi ±45 kare kaydırılarak karşılaştırılır. En güçlü tepe negatifse etiket
     ters işaretlidir ve çevrilir. Senkronu bilinen ana test videolarında tur5'in tepesi 0 karededir; bu yüzden
     etiket -lag kare kaydırılınca videoyla hizalanır (dl_common.label_shift, MODEL_SYNC).
  3. BVP'den bulunan pencere nabzı HR.mat ile karşılaştırılır. İki referans birbirini tutmuyorsa (CFW2/BT, CT gibi;
     docs/reports/physdrive_diagnostic_report.md) oturum eğitime alınmaz.
  4. Eğitim ve doğrulama kişileri <out>/physdrive/ altına yalnızca bütün ölçütleri geçerse yazılır (.npy kareler,
     .npz etiket, .snk hizalama, .kal etiket kalitesi). Test kişileri <out>/test_physdrive/ altına etiketleri
     değiştirilmeden yazılır; test etiketleri hizalanmaz ve elenmez.

Kişi ayrımı physdrive_full.splits ile aynıdır (8 test, 8 doğrulama, kalan eğitim kişisi; seed 42).
Her oturumun sonucu <out>/oturumlar/<kişi>_<sahne>.json dosyasına yazılır; yarıda kalan koşu bu dosyalardan devam eder.

    python scripts/physdrive_hizala.py --input /kaggle/input --out /kaggle/working/physdrive_hizali --hours 10
"""
import argparse
import csv
import json
import os
import shutil
import time
from collections import Counter
from concurrent.futures import FIRST_COMPLETED, ProcessPoolExecutor, wait
from pathlib import Path

import numpy as np

from dl_common import ROOT, SYNC_R_MIN, hr_from_bvp, reference_hr

CACHE = "physdrive_hizali_v1"
FS = 30.0
MAX_LAG = 45  # dl_sync_check.LAGS sınırı; tepe sınıra dayanırsa gerçek kayma aralığın dışında olabilir
REF_AGREE_MIN = 0.5  # BVP nabzı ile HR.mat'in 5 BPM içinde uyuştuğu pencerelerin en az oranı
LABEL_OK_MIN = 0.5  # dl_common.video_decision ile aynı
MIN_SYNC_FRAMES = 900  # 30 s: daha kısa kesitlerde gürültü videosu bile rastgele r > 0.4 verebiliyor (testlerde görüldü)
TUR5 = os.path.join(ROOT, "results/derin_ogrenme/kaggle_tur5/last.pth")


def bvp_hr_agreement(bvp, hr, fs=FS):
    """BVP'nin 10 s pencere nabzını (spektral tepe) aynı penceredeki HR.mat medyanıyla karşılaştırır.
    Döner: (5 BPM içinde uyuşan pencere oranı, ortalama mutlak fark, pencere sayısı)."""
    centers, hr_bvp, _ = hr_from_bvp(np.asarray(bvp, dtype=float), fs)
    diffs = []
    for c, h in zip(centers, hr_bvp):
        left = int(round(c * fs)) - int(5 * fs)
        ref = np.asarray(hr[max(left, 0):left + int(10 * fs)], dtype=float)
        ref = ref[np.isfinite(ref) & (ref > 0)]
        if len(ref) >= 5 * fs and np.isfinite(h):
            diffs.append(abs(float(h) - float(np.median(ref))))
    if not diffs:
        return 0.0, float("nan"), 0
    diffs = np.array(diffs)
    return float(np.mean(diffs <= 5)), float(diffs.mean()), len(diffs)


def sync_stats(pred, bvp, fs=FS):
    """Model dalgası ile etiket arasındaki kayma ve işaret. dl_sync_check.analyze ile aynı ölçüm; ek olarak
    tepe negatifse etiket çevrilir. Döner: (bilgi sözlüğü, çevrilmiş olabilecek etiket)."""
    from dl_sync_check import LAGS, lag_curve
    bvp = np.asarray(bvp, dtype=np.float32)
    r = lag_curve(pred, bvp, fs)
    i = int(np.nanargmax(np.abs(r)))
    flip = bool(r[i] < 0)
    if flip:
        bvp, r = -bvp, -r
    j = int(np.nanargmax(r))
    c, hr_model, _ = hr_from_bvp(pred, fs)
    err = np.abs(hr_model - reference_hr(bvp, c, fs))
    info = {"lag_peak": int(LAGS[i]), "r_peak": float(r[i]) * (-1 if flip else 1), "flip": flip,
            "lag_pos": int(LAGS[j]), "r_pos": float(r[j]), "hr_ok": float(np.mean(err <= 5)),
            "model_label_mae": float(err.mean())}
    return info, bvp


def excluded_code(text):
    """UnusableSession metninden kısa eleme kodu (özet tablosu için)."""
    for prefix, code in (("zamanlama", "zamanlama"), ("10 saniyeden", "kisa"), ("yüz", "yuz_orani"), ("BVP", "bvp_bozuk")):
        if text.startswith(prefix):
            return code
    return "diger"


def decide(row):
    """Eğitim/doğrulama oturumu eğitime alınsın mı. Döner: (karar, kod, açıklama). Ölçütler sırayla denetlenir."""
    if "excluded" in row:
        return False, excluded_code(row["excluded"]), row["excluded"]
    if row["frames"] < MIN_SYNC_FRAMES:
        return False, "kisa_hizalama", f"hizalama için kısa ({row['frames']} < {MIN_SYNC_FRAMES} kare)"
    if row["r_pos"] < SYNC_R_MIN:
        return False, "korelasyon", f"hizalı korelasyon {row['r_pos']:.2f} < {SYNC_R_MIN}"
    if abs(row["lag_pos"]) >= MAX_LAG:
        return False, "kayma_siniri", f"kayma ölçüm sınırında ({row['lag_pos']:+d} kare)"
    if row["ref_agree"] < REF_AGREE_MIN:
        return False, "bvp_hrmat", f"BVP ile HR.mat uyumu %{100 * row['ref_agree']:.0f} < %{100 * REF_AGREE_MIN:.0f}"
    if row["label_ok"] < LABEL_OK_MIN:
        return False, "etiket_kalitesi", f"etiket kalitesi (iyi kare oranı) {row['label_ok']:.2f} < {LABEL_OK_MIN}"
    return True, "alindi", "eğitime alındı"


def _save_npy(path, array):
    with open(str(path) + ".part", "wb") as f:
        np.save(f, array, allow_pickle=False)
    os.replace(str(path) + ".part", path)


def write_video(folder, name, frames, bvp, face_rate, person, scene, hr=None, snk=None):
    """dl_prepare biçimi: <ad>.npy (kareler), <ad>.npz (etiket; en son yazılır = tamamlandı), isteğe bağlı .snk."""
    folder.mkdir(parents=True, exist_ok=True)
    base = folder / name
    _save_npy(base.with_suffix(".npy"), np.ascontiguousarray(frames, dtype=np.uint8))
    if snk is not None:
        with open(str(base) + ".snk.part", "wb") as f:
            np.savez(f, **{k: snk[k] for k in ("lag_pos", "r_pos", "lag_peak", "r_peak", "hr_ok")})
        os.replace(str(base) + ".snk.part", base.with_suffix(".snk"))
    meta = {"hr": np.asarray(hr, dtype=np.float32)} if hr is not None else {}
    with open(str(base) + ".part.npz", "wb") as f:
        np.savez(f, bvp=np.asarray(bvp, dtype=np.float32), fs=FS, face_rate=face_rate, n=len(frames),
                 source="physdrive", camera="rgb", person=person, step=scene, **meta)
    os.replace(str(base) + ".part.npz", base.with_suffix(".npz"))
    return base.with_suffix(".npz")


def remove_video(folder, name):
    for ext in (".npz", ".npy", ".snk", ".kal"):
        (folder / name).with_suffix(ext).unlink(missing_ok=True)


def read_limited(session, max_frames):
    """physdrive_full.read_session ile aynı denetimler; yalnızca ilk max_frames kare çözülür (bellek ve disk)."""
    import cv2
    from scipy.io import loadmat
    from dl_prepare import crop_video
    from physdrive_full import UnusableSession, session_files
    with session_files(session) as (video, bvp_file, hr_file):
        bvp = np.asarray(loadmat(bvp_file)["BVP"], dtype=np.float32).ravel()
        hr = np.asarray(loadmat(hr_file)["HR"], dtype=np.float32).ravel()
        cap = cv2.VideoCapture(str(video))
        try:
            if not cap.isOpened():
                raise OSError(f"RGB video açılamadı: {video}")
            fps, n = cap.get(cv2.CAP_PROP_FPS), int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
        finally:
            cap.release()
        if not np.isfinite(fps) or abs(fps - 30) > 0.05 or max(n, len(bvp), len(hr)) - min(n, len(bvp), len(hr)) > 30:
            raise UnusableSession(f"zamanlama: fps={fps:.3f}, RGB={n}, BVP={len(bvp)}, HR={len(hr)}")
        total = min(n, len(bvp), len(hr))
        if total < 300:
            raise UnusableSession(f"10 saniyeden kısa: {total} kare")
        n = min(total, max_frames)
        frames, rate = crop_video(str(video), max_frames=n, det_scale=2)
        if len(frames) != n:
            raise OSError(f"Çözülen RGB kare sayısı {len(frames)}, beklenen {n}")
        if rate < 0.5:
            raise UnusableSession(f"yüz tespit oranı {rate:.3f} < 0.50")
    if not np.isfinite(bvp[:n]).all() or np.std(bvp[:n]) < 1e-6:
        raise UnusableSession("BVP sonlu değil ya da düz")
    return frames, bvp[:n], hr[:n], rate, total


_MODEL = None


def _init_worker(model_path, threads):
    import torch
    from dl_common import build_model
    global _MODEL
    torch.set_num_threads(threads)
    _MODEL = build_model(torch.device("cpu"), model_path)


def analyze_session(frames, bvp, hr, model, device=None):
    """Bir oturumun ölçümleri ve (gerekirse çevrilmiş) etiketi. Kırpılmış kareler üzerinde çalışır."""
    import torch
    from dl_common import label_quality, predict_video
    device = device or torch.device("cpu")
    pred = predict_video(model, np.asarray(frames), device)
    if pred is None or not np.isfinite(pred).all():
        raise FloatingPointError("Model tahmini üretilemedi")
    info, bvp_fixed = sync_stats(pred, bvp)
    agree, ref_mae, ref_windows = bvp_hr_agreement(bvp, hr)
    q = label_quality(frames, bvp_fixed, FS)
    info.update(ref_agree=agree, ref_mae=ref_mae, ref_windows=ref_windows,
                label_ok=float(q["ok_frac"]), label_snr=float(q["snr_med"]))
    return info, bvp_fixed


def process(key, session, split, out, max_frames):
    """Bir oturumu işler, gerekirse dosyalarını yazar ve rapor satırını döndürür (alt süreçte çalışır)."""
    from dl_quality import compute as quality
    from physdrive_full import UnusableSession
    person, scene = key.split("/")
    name = f"{person}_{scene}"
    row = {"session": key, "person": person, "scene": scene, "split": split}
    t0 = time.time()
    try:
        frames, bvp, hr, rate, total = read_limited(session, max_frames)
        row.update(frames=len(frames), session_frames=total, face_rate=float(rate))
        info, bvp_fixed = analyze_session(frames, bvp, hr, _MODEL)
        row.update(info)
    except UnusableSession as exc:
        row["excluded"] = str(exc)
    except Exception as exc:  # noqa: BLE001  tek bozuk oturum 10 saatlik koşuyu düşürmesin; raporda ayrıca sayılır
        row["error"] = repr(exc)
        row["excluded"] = "hata: " + repr(exc)
    if split == "test":
        # Test etiketi olduğu gibi kalır: hizalama ve eleme yalnızca eğitim verisine uygulanır.
        keep = "excluded" not in row
        code = "test" if keep else ("hata" if "error" in row else excluded_code(row["excluded"]))
        reason = "test kümesi (etiket değiştirilmedi)" if keep else row["excluded"]
        if keep:
            write_video(Path(out, "test_physdrive"), "physdrive_" + name, frames, bvp, rate, person, scene, hr=hr)
    else:
        keep, code, reason = decide(row)
        if "error" in row:
            code = "hata"
        folder = Path(out, "physdrive")
        if keep:
            npz = write_video(folder, name, frames, bvp_fixed, rate, person, scene, hr=hr, snk=row)
            q = quality(str(npz))  # .kal: dl_train salt okunur Kaggle girdisinde yazmak zorunda kalmasın
            if q["ok_frac"] < LABEL_OK_MIN:  # analyze_session ile aynı hesap; tutarsızlık olursa güvenli taraf
                remove_video(folder, name)
                keep, code, reason = False, "etiket_kalitesi", "etiket kalitesi .kal denetiminde düşük"
        else:
            remove_video(folder, name)
    row.update(keep=keep, code=code, reason=reason, seconds=round(time.time() - t0, 1))
    return row


def copy_previous(previous, cache):
    """Önceki Notebook Output'tan devam: önce veri dosyaları, en son oturum JSON'ları (tamamlandı işareti)."""
    if previous.name != cache.name or not previous.is_dir():
        raise ValueError(f"Önceki çıktıda {cache.name} klasörü bulunamadı: {previous}")
    for src in sorted((p for p in previous.rglob("*") if p.is_file()), key=lambda p: p.parent.name == "oturumlar"):
        if src.name.endswith(".part") or ".part." in src.name or src.name in ("ready.json",):
            continue
        dst = cache / src.relative_to(previous)
        if not dst.exists():
            dst.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(src, str(dst) + ".part")
            os.replace(str(dst) + ".part", dst)


def summarize(rows, total):
    by_split = Counter(r["split"] for r in rows)
    kept = Counter(r["split"] for r in rows if r["keep"])
    reasons = {split: dict(Counter(r["code"] for r in rows if r["split"] == split))
               for split in sorted(by_split)}
    measured = [r for r in rows if "r_pos" in r and r["split"] != "test"]
    lags = np.array([r["lag_pos"] for r in measured if r["r_pos"] >= SYNC_R_MIN])
    summary = {
        "oturum": {"toplam": total, "islenen": len(rows), "kume": dict(by_split), "kullanilan": dict(kept)},
        "karar_kodlari": reasons,
        "hata": sum("error" in r for r in rows),
        "egitim_dogrulama_olcum": {
            "olculen": len(measured),
            "ters_isaret": int(sum(r["flip"] for r in measured)),
            "r_pos_medyan": float(np.median([r["r_pos"] for r in measured])) if measured else None,
            "hizali_r_esik_ustu": int(sum(r["r_pos"] >= SYNC_R_MIN for r in measured)),
            "kayma_10_50_90": [float(x) for x in np.percentile(lags, [10, 50, 90])] if len(lags) else None,
            "bvp_hrmat_uyum_medyan": float(np.median([r["ref_agree"] for r in measured])) if measured else None,
        },
        "esikler": {"SYNC_R_MIN": SYNC_R_MIN, "MAX_LAG": MAX_LAG, "REF_AGREE_MIN": REF_AGREE_MIN,
                    "LABEL_OK_MIN": LABEL_OK_MIN,
                    "MIN_SYNC_FRAMES": MIN_SYNC_FRAMES},
    }
    return summary


def write_report(cache, rows, total):
    keys = ["session", "person", "scene", "split", "keep", "code", "reason", "frames", "session_frames", "face_rate",
            "flip", "lag_peak", "r_peak", "lag_pos", "r_pos", "hr_ok", "model_label_mae", "ref_agree", "ref_mae",
            "ref_windows", "label_ok", "label_snr", "seconds", "excluded", "error"]
    with open(cache / "oturumlar.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=keys, extrasaction="ignore")
        w.writeheader()
        for r in sorted(rows, key=lambda r: r["session"]):
            w.writerow({k: (round(v, 4) if isinstance(v, float) else v) for k, v in r.items()})
    summary = summarize(rows, total)
    (cache / "ozet.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
    return summary


def main():
    from physdrive_full import discover, splits
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--input", type=Path, required=True, help="15 PhysDrive paketinin bağlı olduğu klasör")
    ap.add_argument("--out", type=Path, required=True)
    ap.add_argument("--resume", type=Path, help=f"önceki Notebook Output içindeki {CACHE} klasörü")
    ap.add_argument("--model", default=TUR5, help="hizalama referansı (varsayılan: tur5)")
    ap.add_argument("--max-sec", type=float, default=60, help="oturum başına saklanan süre (disk: 60 s ≈ 28 MB)")
    ap.add_argument("--hours", type=float, default=10, help="bu süreden sonra yeni oturum başlatılmaz")
    ap.add_argument("--workers", type=int, default=max(1, (os.cpu_count() or 2) - 1))
    a = ap.parse_args()
    cache = a.out / CACHE
    (cache / "oturumlar").mkdir(parents=True, exist_ok=True)
    if a.resume:
        copy_previous(a.resume, cache)
    sessions = discover(a.input)
    split = splits(sessions)
    done = {}
    for p in (cache / "oturumlar").glob("*.json"):
        row = json.loads(p.read_text(encoding="utf-8"))
        done[row["session"]] = row
    todo = [k for k in sorted(sessions) if k not in done]
    print(f"{len(sessions)} oturum, {len(done)} tamamlanmış, {len(todo)} kaldı; {a.workers} işçi", flush=True)
    end = time.monotonic() + a.hours * 3600
    max_frames = int(a.max_sec * FS)
    with ProcessPoolExecutor(a.workers, initializer=_init_worker, initargs=(a.model, 1)) as pool:
        pending, it = set(), iter(todo)
        while True:
            while len(pending) < 2 * a.workers and time.monotonic() < end:
                key = next(it, None)
                if key is None:
                    break
                fut = pool.submit(process, key, sessions[key], split[key], a.out / CACHE, max_frames)
                pending.add(fut)
            if not pending:
                break
            finished, pending = wait(pending, return_when=FIRST_COMPLETED)
            for fut in finished:
                row = fut.result()  # beklenmeyen hata koşuyu durdurur: sessizce eksik veri üretilmesin
                done[row["session"]] = row
                path = cache / "oturumlar" / (row["session"].replace("/", "_") + ".json")
                path.with_suffix(".part").write_text(json.dumps(row, ensure_ascii=False, indent=1), encoding="utf-8")
                os.replace(path.with_suffix(".part"), path)
                print(f"[{len(done)}/{len(sessions)}] {row['session']} {row['split']}: {row['reason']}"
                      + (f" | işaret {'ters' if row.get('flip') else 'doğru'}, kayma {row['lag_pos']:+d},"
                         f" r {row['r_pos']:.2f}, HR.mat uyumu %{100 * row['ref_agree']:.0f}" if "r_pos" in row else ""),
                      flush=True)
    summary = write_report(cache, list(done.values()), len(sessions))
    complete = len(done) == len(sessions)
    if summary["hata"]:
        print(f"UYARI: {summary['hata']} oturumda beklenmeyen hata; oturumlar.csv 'error' sütununa bakın.", flush=True)
    if complete:
        (cache / "ready.json").write_text(json.dumps(
            {"oturum": len(sessions), "max_sec": a.max_sec, "model": os.path.relpath(a.model, ROOT)},
            ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(summary, ensure_ascii=False, indent=2))
    print("Tamamlandı." if complete else "Süre doldu: bu Notebook Output'u girdi olarak bağlayıp yeniden çalıştırın.")


if __name__ == "__main__":
    main()
