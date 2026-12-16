#!/usr/bin/env python
"""PhysDrive RGB/BVP hazırlama: bir seferde bir video, CPU; yerel veya özel HF ZIP.

python scripts/dl_prepare_physdrive.py --zip INPUT.zip --out data/dl --max-sec 60
HF kaynağı: --hf-repo kullanici/depo --hf-file PhysDrive.zip (HF_TOKEN ortamda).
Etiketler yazarların kare-indeksli BVP.mat düzeniyle okunur; zaman esnetilmez.
"""
import argparse
from contextlib import contextmanager
import hashlib
import io
import json
import os
from pathlib import Path, PurePosixPath
import random
import shutil
import tempfile
from zipfile import ZipFile
import zlib

import cv2
import numpy as np
from scipy.io import loadmat

from dl_prepare import crop_video, label_polarity, save
from inspect_physdrive_zip import is_payload


class DirectoryInfo:
    """Kaggle ZIP'i açıp klasör olarak bağladığında aynı küçük arşiv arayüzü."""
    def __init__(self, root, path):
        self.filename = path.relative_to(root).as_posix()
        stat = path.stat()
        self.file_size = stat.st_size
        # İçeriği 74 GB boyunca yeniden okumadan kararlı bir envanter izi.
        self.CRC = (stat.st_size ^ stat.st_mtime_ns) & 0xFFFFFFFF


class DirectoryArchive:
    def __init__(self, root):
        self.root = Path(root)

    def infolist(self):
        return [DirectoryInfo(self.root, p) for p in self.root.rglob("*") if p.is_file()]

    def getinfo(self, name):
        path = self.root.joinpath(*PurePosixPath(name).parts)
        if not path.is_file():
            raise FileNotFoundError(name)
        return DirectoryInfo(self.root, path)

    def open(self, name):
        return self.root.joinpath(*PurePosixPath(name).parts).open("rb")

    def read(self, name):
        return self.root.joinpath(*PurePosixPath(name).parts).read_bytes()


@contextmanager
def open_source(local=None, repo=None, filename=None):
    if bool(local) == bool(repo):
        raise ValueError("Yerel ZIP veya HF deposundan birini seçin")
    if local:
        local = Path(local)
        if local.is_dir():
            yield DirectoryArchive(local)
        else:
            with ZipFile(local, allowZip64=True) as archive:
                yield archive
    else:
        from huggingface_hub import HfFileSystem
        fs = HfFileSystem(token=os.environ.get("HF_TOKEN"))
        with fs.open(f"datasets/{repo}/{filename}", "rb", block_size=1024 * 1024,
                     cache_type="blockcache") as stream, ZipFile(stream, allowZip64=True) as archive:
            yield archive


def sessions(archive):
    found = []
    for info in archive.infolist():
        if not is_payload(info.filename) or not info.filename.endswith("/Video/RGB.mp4"):
            continue
        stem = info.filename[:-len("/Video/RGB.mp4")]
        person, scene = PurePosixPath(stem).parts[-2:]
        found.append({"stem": stem, "person": person, "scene": scene, "video": info.filename})
    keys = [(s["person"], s["scene"]) for s in found]
    if len(keys) != len(set(keys)):
        raise ValueError("Tekrarlanan katılımcı/oturum; veri sürümü incelenmeli")
    return sorted(found, key=lambda s: (s["person"], s["scene"]))


def person_splits(people):
    people = sorted(set(people))
    if len(people) < 12:
        raise ValueError("Tam PhysDrive katılımcı listesi bekleniyor; en az 12 kişi gerekli")
    shuffled = list(people)
    random.Random(42).shuffle(shuffled)  # Eğitim tohumundan bağımsız sabit kişi ayrımı.
    test = set(shuffled[:8])
    result = {p: ("test" if p in test else
                  "validation" if zlib.crc32(("physdrive_" + p).encode()) % 10 == 0 else "train") for p in people}
    if set(result.values()) != {"train", "validation", "test"}:
        raise ValueError("Eğitim/doğrulama/test kişi grupları boş kalmamalı")
    return result


def read_bvp(archive, stem):
    path = stem + "/Label/BVP.mat"
    if archive.getinfo(path).file_size > 10_000_000:
        raise ValueError("Beklenmeyen etiket boyutu")
    signal = np.asarray(loadmat(io.BytesIO(archive.read(path)))["BVP"], dtype=np.float32).ravel()
    if len(signal) < 600 or not np.isfinite(signal).all() or np.std(signal) < 1e-6:
        raise ValueError("Eksik, NaN veya düz BVP")
    return signal


def aligned_prefix(n_frames, fps, bvp, seconds):
    if not np.isfinite(fps) or abs(fps - 30) > 0.05:
        raise ValueError("Kare-indeksli etiket için doğrulanmış 30 fps bekleniyor")
    if abs(n_frames - len(bvp)) > 30:
        raise ValueError("Video/BVP uzunluk farkı 30 kareyi aşıyor; zamanlama ayrıca incelenmeli")
    n = min(n_frames, len(bvp), int(seconds * 30))
    clip = bvp[:n]
    if n < 600 or not np.isfinite(clip).all() or np.std(clip) < 1e-6:
        raise ValueError("İlk kesit kısa veya BVP düz")
    return n, clip


def prepare(archive, out, seconds=60, limit=0):
    if seconds < 20 or limit < 0:
        raise ValueError("En az 20 saniye ve negatif olmayan limit gerekli")
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    items = sessions(archive)
    if not items:
        raise ValueError("Video/RGB.mp4 düzeninde PhysDrive oturumu bulunamadı")
    split = person_splits(s["person"] for s in items)
    payload = [(s["video"], archive.getinfo(s["video"]).CRC,
                archive.getinfo(s["stem"] + "/Label/BVP.mat").CRC) for s in items]
    fingerprint = hashlib.sha256(json.dumps(payload).encode()).hexdigest()
    config = {"source_fingerprint": fingerprint, "max_sec": seconds, "person_splits": split,
              "label_timebase": "released per-frame BVP, 30 Hz; trim tail, no duration stretching"}
    manifest_path = out / "physdrive_manifest.json"
    if manifest_path.exists():
        previous = json.loads(manifest_path.read_text(encoding="utf-8"))
        if previous["config"] != config:
            raise ValueError("Önceki veri hazırlama ayarları farklı; ayrı bir çıktı klasörü kullanın")
    rows = []
    with tempfile.TemporaryDirectory(prefix="physdrive_") as temp:
        video_path = Path(temp, "RGB.mp4")
        for index, item in enumerate(items[:limit] if limit else items, 1):
            person, scene = item["person"], item["scene"]
            partition = split[person]
            folder = "test_physdrive" if partition == "test" else "physdrive"
            dst = out / folder / f"physdrive_{person}_{scene}.npz"
            record = {"person": person, "scene": scene, "split": partition}
            if dst.exists() and dst.with_suffix(".npy").exists():
                with np.load(dst) as meta:
                    record.update(status="ready", frames=int(meta["n"]), face_rate=float(meta["face_rate"]))
            else:
                try:
                    bvp = read_bvp(archive, item["stem"])
                    required = archive.getinfo(item["video"]).file_size
                    if shutil.disk_usage(temp).free < required + 2_000_000_000:
                        raise OSError("Video geçici dosyası için yeterli boş alan yok")
                    with archive.open(item["video"]) as src, video_path.open("wb") as target:
                        shutil.copyfileobj(src, target, length=1024 * 1024)
                    cap = cv2.VideoCapture(str(video_path))
                    n_frames, fps = int(cap.get(cv2.CAP_PROP_FRAME_COUNT)), cap.get(cv2.CAP_PROP_FPS)
                    cap.release()
                    n, bvp = aligned_prefix(n_frames, fps, bvp, seconds)
                    frames, face_rate = crop_video(str(video_path), max_frames=n, det_scale=2)
                    if len(frames) != n:
                        raise ValueError("Video çözücü beklenenden az kare döndürdü")
                    if face_rate < 0.5:
                        raise ValueError("Kesitte yüz bulunma oranı %50 altında")
                    polarity, correlation = label_polarity(frames, bvp)
                    if not np.isfinite(correlation):
                        raise ValueError("Etiket işaret kontrolü sonlu değil")
                    # Kaynak düzeyindeki işaret oylamasına yalnız eğitim kişileri katılır.
                    save(str(dst), frames, bvp, face_rate, source="physdrive", camera="RGB", step=scene,
                         person="physdrive_" + person, split=partition, polarity=polarity,
                         polarity_corr=correlation if partition == "train" else 0.0,
                         diagnostic_polarity_corr=correlation, original_frames=n_frames,
                         original_label_samples=len(read_bvp(archive, item["stem"])))
                    record.update(status="prepared", frames=n, face_rate=face_rate)
                except ValueError as exc:
                    record.update(status="excluded", reason=str(exc))
                finally:
                    if video_path.exists():
                        video_path.unlink()
            rows.append(record)
            manifest = {"config": config, "complete": len(rows) == len(items),
                        "total_sessions": len(items), "records": rows}
            manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
            print(f"[{index}/{len(items)}] {person}/{scene}: {record['status']}", flush=True)
    return manifest


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--zip")
    source.add_argument("--hf-repo")
    parser.add_argument("--hf-file", default="PhysDrive(Pub).zip")
    parser.add_argument("--out", required=True)
    parser.add_argument("--max-sec", type=int, default=60)
    parser.add_argument("--limit", type=int, default=0, help="Yalnız CPU duman testi; tam eğitim girdisi sayılmaz")
    args = parser.parse_args()
    with open_source(args.zip, args.hf_repo, args.hf_file) as archive:
        prepare(archive, args.out, args.max_sec, args.limit)


if __name__ == "__main__":
    main()
