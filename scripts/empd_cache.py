"""Prepare matched PhysDrive and EMPD blocks in Kaggle, with one decoded session in memory."""
import argparse
import io
import json
import os
import random
import shutil
import tempfile
import time
from pathlib import Path

import cv2
import numpy as np
import pandas as pd
import requests

from dl_common import CHUNK, label_quality
from dl_prepare import crop_video
from empd_source import byte_range, files, member_index, metadata, video_to_file
from physdrive_full import UnusableSession, atomic_save, discover, read_session, splits, write_json
from rppg.hr import hr_fft

CACHE = "empd_physdrive_blocks_v1"
BLOCK = 2 * CHUNK
N_BLOCKS = 3


def save(value, path):
    atomic_save(value, path, write_json)


def empd_split(rows):
    people = sorted({r["person"] for r in rows.values()})
    random.Random(42).shuffle(people)
    return {p: "test" if i < 16 else "val" if i < 32 else "train" for i, p in enumerate(people)}


def read_empd(item, members):
    sample = pd.read_csv(io.BytesIO(byte_range(item, *members["sensor"])))
    count, ppg = (sample[k].to_numpy(dtype=float) for k in ("Count", "PPG"))
    if (len(count) < 600 or not np.isfinite(count).all() or not np.all(np.diff(count) == 1)
            or not np.isfinite(ppg).all() or ppg.std() < 1e-6):
        raise UnusableSession("PPG eksik, düz veya örnek sayacı kesintili")
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / "face.avi"
        video_to_file(item, members["video"], path)
        cap = cv2.VideoCapture(str(path))
        try:
            if not cap.isOpened():
                raise OSError("EMPD AVI çözücüsü açılamadı")
            fps = cap.get(cv2.CAP_PROP_FPS)
            n = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
        finally:
            cap.release()
        if not np.isfinite(fps) or abs(fps - 30) > 0.05 or n <= 0:
            raise UnusableSession(f"RGB zaman tabanı beklenenden farklı: fps={fps}, n={n}")
        duration_diff = n / fps - len(ppg) / 60
        if abs(duration_diff) > 1:
            raise UnusableSession(f"Video ve sensör süre farkı {duration_diff:.3f} saniye")
        frames, rate = crop_video(str(path), det_scale=2)
    if len(frames) != n:
        raise OSError(f"Beklenen {n} kare, çözülen {len(frames)}")
    if rate < 0.50:
        raise UnusableSession(f"Yüz tespit oranı {rate:.3f} < 0.50")
    t_video = np.arange(n) / fps
    t_ppg = (count - count[0]) / 60
    t = t_video[t_video <= t_ppg[-1]]
    bvp = np.interp(t, t_ppg, ppg).astype(np.float32)
    frames = frames[:len(t)]
    if len(t) < BLOCK:
        raise UnusableSession("Ortak video ve sensör kaydı çok kısa")
    q = label_quality(frames, bvp, fs=fps)
    diagnostics = {"frames": n, "fps": fps, "sensor_samples": len(ppg), "duration_diff_s": duration_diff}
    for k in ("agree_frac", "lag_best", "r_best"):
        diagnostics[k] = q[k] if np.isfinite(q[k]) else None
    return frames, bvp, None, rate, diagnostics


def write_blocks(base, row, frames, bvp, hr, rate, diagnostics):
    row.update(face_rate=rate, timing=diagnostics)
    if len(frames) < BLOCK:
        raise UnusableSession(f"{BLOCK} kareden kısa")
    starts = np.unique(np.linspace(0, len(frames) - BLOCK, N_BLOCKS, dtype=int))
    starts_ok, bpm = [], []
    fps = diagnostics.get("fps", 30.0)
    # Reference and prediction use the same first 10 s of each 320-frame block.
    for i in starts:
        trace = bvp[i:i + BLOCK]
        if not np.isfinite(trace).all() or min(trace[:CHUNK].std(), trace[CHUNK:].std()) < 1e-6:
            continue
        if hr is None:
            reference = hr_fft(trace[:300], fps)
        else:
            values = hr[i:i + 300]
            values = values[np.isfinite(values) & (values > 0)]
            if len(values) < 150:
                continue
            reference = np.median(values)
        if np.isfinite(reference):
            starts_ok.append(int(i))
            bpm.append(float(reference))
    if not starts_ok:
        raise UnusableSession("Geçerli BVP ve referans HR kesiti bulunamadı")
    row.update(starts=starts_ok, bpm=bpm)
    for key, array in (("rgb", frames), ("bvp", bvp)):
        path = base.with_suffix("." + key + ".npy")
        with path.with_suffix(".part").open("wb") as f:
            np.save(f, np.stack([array[i:i + BLOCK] for i in starts_ok]), allow_pickle=False)
        os.replace(f.name, path)


def prepare_one(cache, row, read):
    base = cache / row["source"] / row["session"].replace("/", "_")
    base.parent.mkdir(exist_ok=True)
    if base.with_suffix(".json").is_file():
        return
    try:
        write_blocks(base, row, *read())
    except UnusableSession as exc:
        row["excluded"] = str(exc)
    save(row, base.with_suffix(".json"))
    print(row["source"], row["session"], row.get("excluded", "hazır"), flush=True)
    if row.get("timing"):
        print("Zamanlama ve POS kontrolü:", row["timing"], flush=True)


def prepare(inputs, out, hours, resume_cache=None):
    cache = out / CACHE
    cache.mkdir(parents=True, exist_ok=True)
    if resume_cache is not None:
        if resume_cache.name != CACHE or not resume_cache.is_dir():
            raise ValueError("Önceki çıktıda uyumlu önbellek bulunamadı")
        # Copy payloads before completion markers. A resumed output is self-contained.
        for src in sorted(resume_cache.rglob("*"), key=lambda p: p.suffix == ".json"):
            if src.is_file() and src.suffix in (".json", ".npy") and src.name != "ready.json":
                dst = cache / src.relative_to(resume_cache)
                if not dst.exists():
                    dst.parent.mkdir(parents=True, exist_ok=True)
                    partial = dst.with_suffix(dst.suffix + ".part")
                    shutil.copyfile(src, partial)
                    partial.replace(dst)
    if (cache / "ready.json").is_file():
        return True
    end = time.monotonic() + hours * 3600
    phys = discover(inputs)
    phys_split = splits(phys)
    meta_path = cache / "metadata.json"
    if not meta_path.exists():
        save(metadata(), meta_path)
    meta = json.loads(meta_path.read_text(encoding="utf-8"))
    people = empd_split(meta)
    seen = set()
    index = member_index()
    for item in (i for i in files() if i["name"].endswith(".tar")):
        if time.monotonic() >= end:
            return False
        for key, members in index[item["name"]].items():
            if key not in meta or key in seen or set(members) != {"video", "sensor"}:
                raise ValueError(f"Eşleşmeyen veya yinelenen EMPD kaydı: {key}")
            seen.add(key)
            if time.monotonic() >= end:
                return False
            row = dict(meta[key], source="empd", session=key, split=people[meta[key]["person"]])
            prepare_one(cache, row, lambda: read_empd(item, members))
    if seen != set(meta):
        raise ValueError(f"Arşivlerde eksik EMPD kayıtları: {sorted(set(meta) - seen)}")
    for key in sorted(phys):
        if time.monotonic() >= end:
            return False
        row = dict(source="physdrive", session=key, person=key.split("/")[0], split=phys_split[key])
        prepare_one(cache, row, lambda: (*read_session(phys[key]), {}))
    save({"sessions": {"empd": len(seen), "physdrive": len(phys)}, "blocks_per_session": N_BLOCKS},
         cache / "ready.json")
    return True


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", required=True, type=Path)
    parser.add_argument("--out", required=True, type=Path)
    parser.add_argument("--hours", required=True, type=float)
    parser.add_argument("--resume-cache", type=Path)
    args = parser.parse_args()
    try:
        ready = prepare(args.input, args.out, args.hours, args.resume_cache)
    except requests.RequestException as exc:
        status = exc.response.status_code if exc.response is not None else None
        if status is not None and status < 500 and status not in (408, 429):
            raise
        print(f"Zenodo aktarımı kesildi ({exc}). Tamamlanan kayıtlar saklandı.", flush=True)
        ready = False
    print("Veriler hazır." if ready else "Hazırlığı sürdürmek için bu özel Notebook Output ile devam edin.")
