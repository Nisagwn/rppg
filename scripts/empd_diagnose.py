"""Diagnose PhysDrive validation errors and cached RGB/BVP quality without training."""
import argparse
import csv
import json
from collections import defaultdict
from pathlib import Path

import numpy as np
import torch

from dl_common import build_model, hr_from_bvp, label_quality, predict_video
from empd_compare import CACHE, SEED, load_records


def write_json(value, path):
    path.write_text(json.dumps(value, indent=2, ensure_ascii=False, allow_nan=False), encoding="utf-8")


def write_csv(rows, path):
    if not rows:
        path.write_text("", encoding="utf-8")
        return
    fields = list(dict.fromkeys(k for row in rows for k in row))
    with path.open("w", newline="", encoding="utf-8-sig") as stream:
        writer = csv.DictWriter(stream, fieldnames=fields, extrasaction="ignore")
        writer.writeheader()
        writer.writerows(rows)


def mean_or_none(values):
    finite = [float(x) for x in values if x is not None and np.isfinite(x)]
    return float(np.mean(finite)) if finite else None


def grouped_errors(rows, field):
    groups = defaultdict(list)
    for row in rows:
        groups[row[field]].append(row)
    result = []
    for name, items in sorted(groups.items()):
        result.append({
            field: name,
            "person": items[0]["person"] if field == "session" else name,
            "sessions": len({x["session"] for x in items}),
            "blocks": len(items),
            "mae_bpm": mean_or_none([x["ae"] for x in items]),
            "bias_bpm": mean_or_none([x["signed_error_bpm"] for x in items]),
            "mean_face_rate": mean_or_none([x.get("face_rate") for x in items]),
        })
    return result


def participant_balanced_mae(rows):
    sessions = defaultdict(list)
    for row in rows:
        sessions[(row["person"], row["session"])].append(row["ae"])
    people = defaultdict(list)
    for (person, _), errors in sessions.items():
        people[person].append(float(np.mean(errors)))
    return mean_or_none([np.mean(errors) for errors in people.values()])


def measure_validation(model, records, device):
    results = []
    model.eval()
    torch.manual_seed(SEED)
    for session_index, row in enumerate(records, 1):
        fps = float(row.get("timing", {}).get("fps", 30.0))
        for i, reference in enumerate(row["bpm"]):
            prediction = predict_video(model, row["rgb"][i], device, batch=2)
            if prediction is None or not np.isfinite(prediction).all():
                raise FloatingPointError(f"Geçersiz tahmin: {row['session']}")
            _, estimates, _ = hr_from_bvp(prediction, fs=fps)
            if not len(estimates) or not np.isfinite(estimates[0]):
                raise FloatingPointError(f"Geçersiz nabız tahmini: {row['session']}")
            predicted = float(estimates[0])
            results.append({
                "source": row["source"], "person": row["person"], "session": row["session"],
                "condition": row.get("condition"), "block": i, "frame": int(row["starts"][i]),
                "ref_bpm": float(reference), "pred_bpm": predicted,
                "signed_error_bpm": predicted - float(reference),
                "ae": abs(predicted - float(reference)), "face_rate": float(row["face_rate"]),
            })
        print(f"Doğrulama tahmini {session_index}/{len(records)}: {row['session']}", flush=True)
    return results


def signal_quality(records):
    results = []
    todo = [(row, i) for row in records for i in range(len(row["starts"]))]
    for index, (row, i) in enumerate(todo, 1):
        item = {
            "source": row["source"], "person": row["person"], "session": row["session"],
            "split": row["split"], "block": i, "frame": int(row["starts"][i]),
            "face_rate": float(row["face_rate"]),
        }
        try:
            quality = label_quality(np.asarray(row["rgb"][i]), np.asarray(row["bvp"][i]), fs=30.0)
            for key in ("agree_frac", "agree_ok_frac", "r0", "lag_best", "r_best", "lag_pos", "r_pos",
                        "snr_med", "ok_frac"):
                value = quality[key]
                item[key] = float(value) if np.isfinite(value) else None
        except Exception as exc:  # Preserve the rest of the audit if one block is malformed.
            item["diagnostic_error"] = f"{type(exc).__name__}: {exc}"
        results.append(item)
        if index % 15 == 0 or index == len(todo):
            print(f"RGB/BVP kalite kontrolü {index}/{len(todo)}", flush=True)
    return results


def session_quality(rows):
    grouped = defaultdict(list)
    for row in rows:
        grouped[(row["source"], row["split"], row["person"], row["session"])].append(row)
    result = []
    fields = ("face_rate", "agree_frac", "agree_ok_frac", "r0", "lag_best", "r_best", "lag_pos", "r_pos",
              "snr_med", "ok_frac")
    for (source, split, person, session), items in sorted(grouped.items()):
        entry = {"source": source, "split": split, "person": person, "session": session,
                 "blocks": len(items), "diagnostic_failures": sum("diagnostic_error" in x for x in items)}
        for field in fields:
            vals = [x.get(field) for x in items if x.get(field) is not None]
            if vals:
                entry[field] = float(np.median(vals)) if field in ("lag_best", "lag_pos") else mean_or_none(vals)
            else:
                entry[field] = None
        result.append(entry)
    return result


def pearson(x, y):
    pairs = [(a, b) for a, b in zip(x, y) if a is not None and b is not None
             and np.isfinite(a) and np.isfinite(b)]
    if len(pairs) < 3:
        return None
    a, b = np.asarray(pairs, dtype=float).T
    if np.std(a) == 0 or np.std(b) == 0:
        return None
    return float(np.corrcoef(a, b)[0, 1])


def coverage_summary(coverage):
    output = {}
    for source in ("physdrive", "empd"):
        source_rows = [row for row in coverage if row.get("source") == source]
        summary = {"total": len(source_rows), "excluded": sum(bool(row.get("excluded")) for row in source_rows),
                   "empty_timing": sum(not row.get("timing") for row in source_rows), "splits": {}}
        for split in ("train", "val", "test"):
            rows = [row for row in source_rows if row.get("split") == split and not row.get("excluded")]
            rates = [float(row["face_rate"]) for row in rows if row.get("face_rate") is not None]
            summary["splits"][split] = {
                "usable_sessions": len(rows), "face_below_075": sum(rate < 0.75 for rate in rates),
                "face_rate_median": float(np.median(rates)) if rates else None,
            }
        reasons = defaultdict(int)
        for row in source_rows:
            if row.get("excluded"):
                reason = str(row["excluded"])
                category = "face_rate" if "tespit oran" in reason.lower() else "timebase" if "zamanlama" in reason.lower() else "BVP_or_reference"
                reasons[category] += 1
        summary["exclusion_categories"] = dict(reasons)
        output[source] = summary
    return output


def correlate_test_errors(test_rows, quality_sessions):
    errors = defaultdict(list)
    for row in test_rows:
        if row.get("source") == "physdrive":
            errors[(row["person"], row["session"])].append(row["ae"])
    quality = {(row["person"], row["session"]): row for row in quality_sessions
               if row.get("source") == "physdrive" and row.get("split") == "test"}
    joined = []
    for key, values in sorted(errors.items()):
        q = quality.get(key, {})
        joined.append({"person": key[0], "session": key[1], "blocks": len(values),
                       "test_mae_bpm": float(np.mean(values)),
                       **{field: q.get(field) for field in ("face_rate", "agree_frac", "r_best", "lag_best", "snr_med", "ok_frac")}})
    correlations = {field: pearson([row.get(field) for row in joined], [row["test_mae_bpm"] for row in joined])
                    for field in ("face_rate", "agree_frac", "r_best", "lag_best", "snr_med", "ok_frac")}
    return joined, correlations


def diagnose(output_root, out_dir):
    output_root, out_dir = Path(output_root), Path(out_dir)
    comparison_path = output_root / "comparison.json"
    coverage_path = output_root / "coverage.json"
    checkpoint = output_root / "A_best.pth"
    test_path = output_root / "A_test_blocks.json"
    cache = output_root / CACHE
    required = (comparison_path, coverage_path, checkpoint, test_path, cache / "ready.json")
    missing = [str(path) for path in required if not path.exists()]
    if missing:
        raise FileNotFoundError("Eksik Kaggle çıktısı: " + ", ".join(missing))
    comparison = json.loads(comparison_path.read_text(encoding="utf-8"))
    if int(comparison.get("epochs", 0)) < 5:
        raise ValueError("Bu defter 5 epoch'luk en son koşu çıktısını bekliyor; daha eski ZIP'i bağlamış olabilirsin.")

    records, coverage = load_records(cache)
    phys_val = [row for row in records if row["source"] == "physdrive" and row["split"] == "val"]
    phys_diag = [row for row in records if row["source"] == "physdrive" and row["split"] in ("val", "test")]
    if not phys_val:
        raise RuntimeError("PhysDrive doğrulama oturumu bulunamadı")

    device = torch.device("cpu")
    torch.set_num_threads(min(4, torch.get_num_threads()))
    arm = comparison["arms"]["A"]
    selected_epoch = int(arm["selected_epoch"])
    model = build_model(device, weights=str(checkpoint))
    validation_blocks = measure_validation(model, phys_val, device)
    validation_session = grouped_errors(validation_blocks, "session")
    validation_person = grouped_errors(validation_blocks, "person")
    val_expected = arm["validation"][selected_epoch]["val"]["physdrive"]["mae_bpm"]
    val_observed = participant_balanced_mae(validation_blocks)

    quality_blocks = signal_quality(phys_diag)
    quality_sessions = session_quality(quality_blocks)
    test_blocks = json.loads(test_path.read_text(encoding="utf-8"))
    test_joined, test_correlations = correlate_test_errors(test_blocks, quality_sessions)
    summary = {
        "training_performed": False, "device": "CPU", "checkpoint": "A_best.pth",
        "selected_epoch": selected_epoch, "comparison_epochs": comparison["epochs"],
        "coverage": coverage_summary(coverage),
        "physdrive_validation": {"persons": len(validation_person), "sessions": len(validation_session),
                                 "blocks": len(validation_blocks), "reported_mae_bpm": val_expected,
                                 "recomputed_participant_balanced_mae_bpm": val_observed},
        "physdrive_test_quality_correlations": test_correlations,
        "quality_blocks_with_errors": sum("diagnostic_error" in row for row in quality_blocks),
        "interpretation": "Correlation and lag diagnostics are descriptive; they do not prove causation or clock synchronization.",
    }
    out_dir.mkdir(parents=True, exist_ok=True)
    write_json(summary, out_dir / "diagnostic_summary.json")
    write_json(validation_blocks, out_dir / "physdrive_validation_blocks.json")
    write_csv(validation_session, out_dir / "physdrive_validation_by_session.csv")
    write_csv(validation_person, out_dir / "physdrive_validation_by_person.csv")
    write_csv(quality_blocks, out_dir / "physdrive_rgb_bvp_quality_blocks.csv")
    write_csv(test_joined, out_dir / "physdrive_test_error_quality.csv")
    print(json.dumps(summary, indent=2, ensure_ascii=False))
    print("Tanı tamamlandı. Eğitim çalıştırılmadı; dosyalar:", out_dir, flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output-root", required=True, type=Path,
                        help="comparison.json, A_best.pth ve empd_physdrive_blocks_v1 içeren dizin")
    parser.add_argument("--out", required=True, type=Path)
    args = parser.parse_args()
    diagnose(args.output_root, args.out)
