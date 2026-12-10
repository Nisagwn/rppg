"""Run a fixed-budget PhysDrive vs. PhysDrive+EMPD comparison on Kaggle CUDA."""
import argparse
import json
import os
import random
from collections import defaultdict
from pathlib import Path

import numpy as np
import torch

from dl_common import CHUNK, build_model, hr_from_bvp, predict_video, to_input
from dl_train import spectral_kl
from empd_cache import CACHE, save
from physdrive_full import atomic_save

SEED = 42
EPOCHS = 5
STEPS = 160
BATCH = 2
LR = 1e-5


def load_records(cache):
    manifest = json.loads((cache / "ready.json").read_text(encoding="utf-8"))
    records, coverage = [], []
    for source, expected in manifest["sessions"].items():
        files = sorted((cache / source).glob("*.json"))
        if len(files) != expected:
            raise ValueError(f"Eksik önbellek: {source} {len(files)}/{expected}")
        for path in files:
            row = json.loads(path.read_text(encoding="utf-8"))
            coverage.append(row)
            if "excluded" in row:
                continue
            rgb = np.load(path.with_suffix(".rgb.npy"), mmap_mode="r", allow_pickle=False)
            bvp = np.load(path.with_suffix(".bvp.npy"), allow_pickle=False)
            n = len(row["starts"])
            if rgb.shape != (n, 2 * CHUNK, 72, 72, 3) or bvp.shape != rgb.shape[:2] or len(row["bpm"]) != n:
                raise ValueError(f"Eksik veya uyumsuz kesit: {path}")
            records.append(dict(row, rgb=rgb, bvp=bvp))
    for source in manifest["sessions"]:
        for part in ("train", "val", "test"):
            if not any(r["source"] == source and r["split"] == part for r in records):
                raise RuntimeError(f"Kullanılabilir kayıt yok: {source} {part}")
    return records, coverage


def sample(pool, rng):
    row = rng.choice(pool)
    i = rng.randrange(len(row["starts"]))
    s = rng.choice((0, CHUNK))
    return row["rgb"][i, s:s + CHUNK], row["bvp"][i, s:s + CHUNK]


def train_epoch(model, opt, train, arm, epoch, device):
    p, e = random.Random(SEED + epoch), random.Random(1000 + SEED + epoch)
    losses = []
    model.train()
    for step in range(STEPS):
        samples = [sample(train["physdrive"], p) for _ in range(BATCH)]
        if arm == "B" and step % 2 == 1:
            samples[-1] = sample(train["empd"], e)
        x, y = zip(*samples)
        opt.zero_grad(set_to_none=True)
        pred = model(to_input(np.stack(x), device))[0]
        loss = spectral_kl(pred, torch.as_tensor(np.stack(y), device=device, dtype=torch.float32))
        if not torch.isfinite(loss):
            raise FloatingPointError("Eğitim kaybı sonlu değil")
        loss.backward()
        torch.nn.utils.clip_grad_norm_(model.parameters(), 5.0, error_if_nonfinite=True)
        opt.step()
        losses.append(loss.item())
    return float(np.mean(losses))


def measure(model, records, device):
    results = []
    # FSAM draws random bases even during inference. Use the same draws for both arms.
    with torch.random.fork_rng(devices=[device]):
        torch.manual_seed(SEED)
        for row in records:
            fps = row["timing"].get("fps", 30.0)
            for i, reference in enumerate(row["bpm"]):
                pred = predict_video(model, row["rgb"][i], device, batch=BATCH)
                if not np.isfinite(pred).all():
                    raise FloatingPointError(f"Geçersiz BVP tahmini: {row['session']}")
                bpm = float(hr_from_bvp(pred, fs=fps)[1][0])
                if not np.isfinite(bpm):
                    raise FloatingPointError(f"Geçersiz HR tahmini: {row['session']}")
                results.append({"source": row["source"], "person": row["person"], "session": row["session"],
                                "condition": row.get("condition"), "frame": row["starts"][i],
                                "ref_bpm": reference, "pred_bpm": bpm, "ae": abs(bpm - reference)})
    return results


def metric(rows):
    sessions = defaultdict(list)
    for row in rows:
        sessions[(row["person"], row["session"])].append(row["ae"])
    people = defaultdict(list)
    for (person, _), values in sessions.items():
        people[person].append(float(np.mean(values)))
    return {"mae_bpm": float(np.mean([np.mean(v) for v in people.values()])) if rows else None,
            "participants": len(people), "sessions": len(sessions), "blocks": len(rows)}


def summarize(rows):
    empd = [r for r in rows if r["source"] == "empd"]
    return {"physdrive": metric([r for r in rows if r["source"] == "physdrive"]),
            "empd": metric(empd),
            "empd_rest": metric([r for r in empd if r["condition"] == "rest"]),
            "empd_post_exercise": metric([r for r in empd if r["condition"] == "post_exercise"]),
            "empd_ref_ge_90": metric([r for r in empd if r["ref_bpm"] >= 90])}


def run_arm(arm, records, out, device):
    torch.manual_seed(SEED)
    # Construct on CPU first so FactorizePhys registers bias1 as a parameter.
    model = build_model(torch.device("cpu")).to(device)
    for module in model.modules():
        if isinstance(getattr(module, "device", None), torch.device):
            module.device = device
    opt = torch.optim.AdamW(model.parameters(), lr=LR, weight_decay=1e-4)
    train = {s: [r for r in records if r["split"] == "train" and r["source"] == s]
             for s in ("physdrive", "empd")}
    val = [r for r in records if r["split"] == "val"]
    best = float("inf")
    best_epoch, history = None, []
    checkpoint = out / f"{arm}_best.pth"
    for epoch in range(EPOCHS + 1):
        loss = train_epoch(model, opt, train, arm, epoch, device) if epoch else None
        scores = summarize(measure(model, val, device))
        selection = (scores["empd"]["mae_bpm"] + scores["physdrive"]["mae_bpm"]) / 2
        history.append(dict(epoch=epoch, train_loss=loss, balanced_val_mae=selection, val=scores))
        if selection < best:
            best_epoch, best = epoch, selection
            atomic_save({"model": model.state_dict(), "arch": "factorizephys", "epoch": epoch},
                        checkpoint, torch.save)
        physdrive_mae = scores["physdrive"]["mae_bpm"]
        empd_mae = scores["empd"]["mae_bpm"]
        print(f"{arm} epoch {epoch}: PhysDrive val {physdrive_mae:.2f} BPM, "
              f"EMPD val {empd_mae:.2f} BPM, dengeli val {selection:.2f} BPM, "
              f"seçilen epoch {best_epoch}", flush=True)
        save(history, out / f"{arm}_validation.json")
    model.load_state_dict(torch.load(checkpoint, map_location=device, weights_only=True)["model"])
    rows = measure(model, [r for r in records if r["split"] == "test"], device)
    save(rows, out / f"{arm}_test_blocks.json")
    return {"selected_epoch": best_epoch, "validation": history, "test": summarize(rows)}


def run(out):
    if not Path("/kaggle/working").is_dir() or not torch.cuda.is_available():
        raise RuntimeError("Bu eğitim için Kaggle Settings → Accelerator → GPU seçin.")
    device = torch.device("cuda", 0)
    torch.set_num_threads(min(4, os.cpu_count() or 1))
    torch.backends.cudnn.benchmark = False
    torch.backends.cudnn.deterministic = True
    records, coverage = load_records(out / CACHE)
    save(coverage, out / "coverage.json")
    report = {"seed": SEED, "epochs": EPOCHS, "steps_per_epoch": STEPS, "batch": BATCH,
              "lr": LR, "gpu": torch.cuda.get_device_name(device), "arms": {}}
    for arm in ("A", "B"):
        report["arms"][arm] = run_arm(arm, records, out, device)
        save(report, out / "comparison.json")
    a, b = (report["arms"][k]["test"] for k in ("A", "B"))
    report["delta_B_minus_A_bpm"] = {k: b[k]["mae_bpm"] - a[k]["mae_bpm"]
                                      if a[k]["blocks"] else None for k in a}
    save(report, out / "comparison.json")
    print("Test MAE farkı (B - A, BPM):", report["delta_B_minus_A_bpm"])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", required=True, type=Path)
    run(parser.parse_args().out)
