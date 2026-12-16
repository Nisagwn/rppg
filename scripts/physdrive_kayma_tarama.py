#!/usr/bin/env python
"""PhysDrive: etiket–görüntü kaymasını ±5 s aralığında, iki bağımsız referansla tarar (eğitim yapmaz).

physdrive_hizala.py (±45 kare) 169 ölçülen eğitim/doğrulama oturumunun yalnız 17'sinde hizalı korelasyonu 0,4'ün
üstünde buldu. Bulunan kaymalar arama sınırına (+30..+45 kare) yığıldı. İki açıklama var:

  (a) tur5 bu görüntülerde nabzı yakalayamıyor (PhysDrive hatası ~11 BPM): model referans olamaz.
  (b) Etiket görüntüye göre 1,5 s'den fazla kayık: gerçek tepe arama aralığının dışında.

Bu betik her oturumda kayma eğrisini ±150 kare (±5 s) için iki referansla hesaplar:
  * model: tur5 dalgası (dl_sync_check ile aynı kural, r[k] = corr(model k kaydırılmış, etiket))
  * POS: kırpıntı ortasından klasik POS (dl_common.label_quality ile aynı -POS kuralı); modelden bağımsız.
Eğitim+doğrulama oturumlarının ortalama eğrisi (işaretli ve mutlak) ortak bir sabit kayma olup olmadığını gösterir.
Test oturumlarının eğrileri ayrı raporlanır, ortak kayma tahminine katılmaz.

Yüzü bulunan ve BVP'si geçerli oturumların kırpıntıları (ilk --max-sec s) etiketleri değiştirilmeden saklanır:
ortak kayma bulunursa düzeltme yeniden kırpma gerektirmez.

    python scripts/physdrive_kayma_tarama.py --input /kaggle/input --out /kaggle/working --hours 10
"""
import argparse
import csv
import json
import os
import time
from concurrent.futures import FIRST_COMPLETED, ProcessPoolExecutor, wait
from pathlib import Path

import numpy as np

import physdrive_hizala as ph
from dl_common import hr_from_bvp, reference_hr
from rppg.filtering import preprocess_bvp

CACHE = "physdrive_kayma_v1"
FS = 30.0
MAX_LAG = 150  # ±5 s
LAGS = np.arange(-MAX_LAG, MAX_LAG + 1)
R_MIN = 0.4
GROUPS = ("A", "B", "C", "S", "T")  # sahne adının harfleri (ör. "AS": A koşulu, S); ayrı ortalama eğri


def lag_curve(ref, label, fs=FS, lags=LAGS):
    """r[k] = corr(ref k kare kaydırılmış, etiket). Uçlar (en büyük kayma + 10 kare) dışarıda bırakılır."""
    p, b = preprocess_bvp(np.asarray(ref, float), fs), preprocess_bvp(np.asarray(label, float), fs)
    trim = int(np.max(np.abs(lags))) + 10
    if len(p) <= 2 * trim + 300:
        raise ValueError(f"Kayma taraması için kısa: {len(p)} kare")
    return np.array([np.corrcoef(np.roll(p, k)[trim:-trim], b[trim:-trim])[0, 1] for k in lags], dtype=np.float32)


def pos_signal(frames, fs=FS):
    """Kırpıntı ortasında POS; dl_common.label_quality kuralı: -POS etiketle aynı işarette."""
    from rppg.methods import pos
    rgb = np.concatenate([np.asarray(frames[i:i + 600, 15:57, 15:57], dtype=np.float32).mean((1, 2))
                          for i in range(0, len(frames), 600)])
    return -pos(rgb.astype(float), fs)


def peaks(curve):
    i, j = int(np.nanargmax(np.abs(curve))), int(np.nanargmax(curve))
    return {"lag_abs": int(LAGS[i]), "r_abs": float(curve[i]), "lag_pos": int(LAGS[j]), "r_pos": float(curve[j])}


def scan(frames, bvp, model, device=None):
    """Bir oturumun iki kayma eğrisi ve özetleri."""
    import torch
    from dl_common import predict_video
    pred = predict_video(model, np.asarray(frames), device or torch.device("cpu"))
    if pred is None or not np.isfinite(pred).all():
        raise FloatingPointError("Model tahmini üretilemedi")
    curves = {"model": lag_curve(pred, bvp), "pos": lag_curve(pos_signal(frames), bvp)}
    c, hr_model, _ = hr_from_bvp(pred, FS)
    row = {"hr_ok": float(np.mean(np.abs(hr_model - reference_hr(bvp, c, FS)) <= 5))}
    for name, curve in curves.items():
        row.update({f"{name}_{k}": v for k, v in peaks(curve).items()})
    return row, curves


def process(key, session, split, out, max_frames):
    from physdrive_full import UnusableSession
    person, scene = key.split("/")
    name = f"{person}_{scene}"
    row = {"session": key, "person": person, "scene": scene, "split": split}
    t0 = time.time()
    try:
        frames, bvp, hr, rate, total = ph.read_limited(session, max_frames)
        row.update(frames=len(frames), session_frames=total, face_rate=float(rate))
        agree, ref_mae, _ = ph.bvp_hr_agreement(bvp, hr)
        row.update(ref_agree=agree, ref_mae=ref_mae)
        info, curves = scan(frames, bvp, ph._MODEL)
        row.update(info)
        folder = Path(out, "test_physdrive" if split == "test" else "physdrive_ham")
        ph.write_video(folder, ("physdrive_" if split == "test" else "") + name, frames, bvp, rate, person, scene, hr=hr)
        np.savez(Path(out, "egriler", name + ".npz"), model=curves["model"], pos=curves["pos"], lags=LAGS)
        row["status"] = "olculdu"
    except UnusableSession as exc:
        row.update(status="elendi", excluded=str(exc))
    except Exception as exc:  # noqa: BLE001  tek bozuk oturum uzun koşuyu düşürmesin; raporda sayılır
        row.update(status="hata", excluded="hata: " + repr(exc))
    row["seconds"] = round(time.time() - t0, 1)
    return row


def mean_curves(cache, rows):
    """Eğitim+doğrulama oturumlarının ortalama eğrileri: hepsi ve sahne harfine göre gruplar."""
    out = {}
    measured = [r for r in rows if r["status"] == "olculdu" and r["split"] != "test"]
    for ref in ("model", "pos"):
        cur = {r["session"]: np.load(cache / "egriler" / (r["session"].replace("/", "_") + ".npz"))[ref]
               for r in measured}
        sets = {"hepsi": list(cur)}
        sets.update({f"sahne_{g}": [k for k in cur if g in k.split("/")[1]] for g in GROUPS})
        for gname, keys in sets.items():
            if not keys:
                continue
            m = np.stack([cur[k] for k in keys])
            out[(ref, gname)] = {"n": len(keys), "isaretli": np.nanmean(m, 0), "mutlak": np.nanmean(np.abs(m), 0)}
    return out


def global_shift_check(rows, cache, ref, lag, tol=5):
    """Ortak kayma lag ±tol kare kabul edilirse kaç eğitim/doğrulama oturumu R_MIN'i geçer (en iyi işaretle)."""
    n = 0
    for r in rows:
        if r["status"] != "olculdu" or r["split"] == "test":
            continue
        c = np.load(cache / "egriler" / (r["session"].replace("/", "_") + ".npz"))[ref]
        win = np.abs(LAGS - lag) <= tol
        n += int(np.nanmax(np.abs(c[win])) >= R_MIN)
    return n


def report(cache, rows, total):
    keys = ["session", "person", "scene", "split", "status", "excluded", "frames", "session_frames", "face_rate",
            "ref_agree", "ref_mae", "hr_ok", "model_lag_abs", "model_r_abs", "model_lag_pos", "model_r_pos",
            "pos_lag_abs", "pos_r_abs", "pos_lag_pos", "pos_r_pos", "seconds"]
    with open(cache / "oturumlar.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=keys, extrasaction="ignore")
        w.writeheader()
        for r in sorted(rows, key=lambda r: r["session"]):
            w.writerow({k: (round(v, 4) if isinstance(v, float) else v) for k, v in r.items()})
    measured = [r for r in rows if r["status"] == "olculdu" and r["split"] != "test"]
    summary = {"oturum": total, "olculen_egitim_dogrulama": len(measured),
               "olculen_test": sum(r["status"] == "olculdu" and r["split"] == "test" for r in rows),
               "elenen": sum(r["status"] == "elendi" for r in rows), "hata": sum(r["status"] == "hata" for r in rows),
               "ortalama_egri": {}, "oturum_tepeleri": {}}
    if not measured:
        return summary
    curves = mean_curves(cache, rows)
    table = {"lag": LAGS.tolist()}
    for (ref, gname), d in curves.items():
        table[f"{ref}_{gname}_isaretli"] = d["isaretli"].round(4).tolist()
        table[f"{ref}_{gname}_mutlak"] = d["mutlak"].round(4).tolist()
        i = int(np.nanargmax(np.abs(d["isaretli"])))
        summary["ortalama_egri"][f"{ref}/{gname}"] = {
            "n": d["n"], "tepe_kayma": int(LAGS[i]), "tepe_r": float(d["isaretli"][i]),
            "mutlak_tepe_kayma": int(LAGS[np.nanargmax(d["mutlak"])]), "mutlak_tepe_r": float(np.nanmax(d["mutlak"]))}
    with open(cache / "egriler_ortalama.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(list(table))
        w.writerows(zip(*table.values()))
    for ref in ("model", "pos"):
        lags = np.array([r[f"{ref}_lag_abs"] for r in measured])
        rs = np.array([abs(r[f"{ref}_r_abs"]) for r in measured])
        best = summary["ortalama_egri"][f"{ref}/hepsi"]["tepe_kayma"]
        summary["oturum_tepeleri"][ref] = {
            "r_medyan": float(np.median(rs)), "r_esik_ustu": int((rs >= R_MIN).sum()),
            "kayma_10_50_90": [float(x) for x in np.percentile(lags, [10, 50, 90])],
            "sinirda": int((np.abs(lags) >= MAX_LAG - 5).sum()),
            "ters_isaret": int(sum(r[f"{ref}_r_abs"] < 0 for r in measured)),
            "ortak_kaymada_esik_ustu": global_shift_check(rows, cache, ref, best)}
    plot(cache, curves)
    return summary


def plot(cache, curves):
    try:
        import matplotlib
        matplotlib.use("Agg")
        import matplotlib.pyplot as plt
    except ImportError:
        return
    fig, axes = plt.subplots(1, 2, figsize=(12, 4), sharey=True)
    for ax, ref in zip(axes, ("model", "pos")):
        for gname in ("hepsi",) + tuple(f"sahne_{g}" for g in GROUPS):
            d = curves.get((ref, gname))
            if d is not None:
                ax.plot(LAGS / FS, d["isaretli"], lw=2.5 if gname == "hepsi" else 1,
                        label=f"{gname} (n={d['n']})")
        ax.axvline(0, color="grey", lw=0.5)
        ax.axhline(0, color="grey", lw=0.5)
        ax.set_title(f"{ref}: ortalama korelasyon")
        ax.set_xlabel("kayma (s); pozitif = etiket referanstan geç")
        ax.legend(fontsize=7)
    fig.tight_layout()
    fig.savefig(cache / "egriler_ortalama.png", dpi=120)


def main():
    from physdrive_full import discover, splits
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--input", type=Path, required=True)
    ap.add_argument("--out", type=Path, required=True)
    ap.add_argument("--resume", type=Path, help=f"önceki Notebook Output içindeki {CACHE} klasörü")
    ap.add_argument("--model", default=ph.TUR5)
    ap.add_argument("--max-sec", type=float, default=60)
    ap.add_argument("--hours", type=float, default=10)
    ap.add_argument("--workers", type=int, default=max(1, (os.cpu_count() or 2) - 1))
    a = ap.parse_args()
    cache = a.out / CACHE
    for sub in ("oturumlar", "egriler"):
        (cache / sub).mkdir(parents=True, exist_ok=True)
    if a.resume:
        ph.copy_previous(a.resume, cache)
    sessions = discover(a.input)
    split = splits(sessions)
    done = {}
    for p in (cache / "oturumlar").glob("*.json"):
        row = json.loads(p.read_text(encoding="utf-8"))
        done[row["session"]] = row
    todo = [k for k in sorted(sessions) if k not in done]
    print(f"{len(sessions)} oturum, {len(done)} tamamlanmış, {len(todo)} kaldı; {a.workers} işçi", flush=True)
    end = time.monotonic() + a.hours * 3600
    with ProcessPoolExecutor(a.workers, initializer=ph._init_worker, initargs=(a.model, 1)) as pool:
        pending, it = set(), iter(todo)
        while True:
            while len(pending) < 2 * a.workers and time.monotonic() < end:
                key = next(it, None)
                if key is None:
                    break
                pending.add(pool.submit(process, key, sessions[key], split[key], cache, int(a.max_sec * FS)))
            if not pending:
                break
            finished, pending = wait(pending, return_when=FIRST_COMPLETED)
            for fut in finished:
                row = fut.result()
                done[row["session"]] = row
                path = cache / "oturumlar" / (row["session"].replace("/", "_") + ".json")
                path.with_suffix(".part").write_text(json.dumps(row, ensure_ascii=False, indent=1), encoding="utf-8")
                os.replace(path.with_suffix(".part"), path)
                msg = row.get("excluded", "")
                if row["status"] == "olculdu":
                    msg = (f"model kayma {row['model_lag_abs']:+d} r {row['model_r_abs']:+.2f} | "
                           f"POS kayma {row['pos_lag_abs']:+d} r {row['pos_r_abs']:+.2f} | HR.mat %{100 * row['ref_agree']:.0f}")
                print(f"[{len(done)}/{len(sessions)}] {row['session']} {row['split']}: {msg}", flush=True)
    summary = report(cache, list(done.values()), len(sessions))
    (cache / "ozet.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
    complete = len(done) == len(sessions)
    if complete:
        (cache / "ready.json").write_text(json.dumps({"oturum": len(sessions), "max_sec": a.max_sec,
                                                      "max_lag": MAX_LAG}, indent=2), encoding="utf-8")
    print(json.dumps(summary, ensure_ascii=False, indent=2))
    print("Tamamlandı." if complete else "Süre doldu: bu Notebook Output'u girdi olarak bağlayıp yeniden çalıştırın.")


if __name__ == "__main__":
    main()
