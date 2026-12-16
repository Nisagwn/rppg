"""PhysDrive hizalama/temizlik kuralları ve dl_train'in PhysDrive verisini okuması."""
import os
import sys

import numpy as np
import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "scripts"))
import dl_common as c  # noqa: E402
import dl_train as t  # noqa: E402
import physdrive_hizala as h  # noqa: E402
from dl_sync_check import lag_curve, LAGS  # noqa: E402

FS = 30.0


def pulse(n, seed=0):
    """Nabzı 66-84 BPM arasında yavaşça değişen gürültülü dalga (tek tepeli çapraz korelasyon için)."""
    rng = np.random.default_rng(seed)
    t_ = np.arange(n) / FS
    bpm = 75 + 9 * np.sin(2 * np.pi * t_ / 40)
    phase = 2 * np.pi * np.cumsum(bpm / 60) / FS
    return (np.sin(phase) + 0.2 * rng.standard_normal(n)).astype(np.float32), bpm


def test_sync_stats_flips_inverted_and_finds_lag():
    pred, _ = pulse(1800)
    label = -c.shift_label(pred, 10)  # ters işaretli ve 10 kare geç kaydedilmiş etiket
    info, fixed = h.sync_stats(pred, label)
    assert info["flip"] and info["lag_pos"] == 10 and info["r_pos"] > 0.8
    assert info["hr_ok"] > 0.9
    aligned = c.shift_label(fixed, c.label_shift(None, "physdrive", "rgb", info))
    assert LAGS[np.argmax(lag_curve(pred, aligned))] == 0


def test_sync_stats_keeps_correct_sign():
    pred, _ = pulse(1800, seed=1)
    info, fixed = h.sync_stats(pred, c.shift_label(pred, -4))
    assert not info["flip"] and info["lag_pos"] == -4
    assert np.array_equal(fixed, c.shift_label(pred, -4))


def test_bvp_hr_agreement():
    bvp, bpm = pulse(1800, seed=2)
    agree, mae, n = h.bvp_hr_agreement(bvp, bpm)
    assert agree > 0.9 and mae < 3 and n > 40
    agree, mae, _ = h.bvp_hr_agreement(bvp, bpm + 25)  # HR.mat başka bir şey ölçüyor
    assert agree == 0.0 and mae > 15
    assert h.bvp_hr_agreement(bvp, np.zeros_like(bvp))[2] == 0  # geçersiz referans: pencere yok


def test_decide_order_and_codes():
    good = {"frames": 1800, "r_pos": 0.7, "lag_pos": -12, "ref_agree": 0.9, "label_ok": 0.9}
    assert h.decide(good)[:2] == (True, "alindi")
    assert h.decide({**good, "frames": 600})[1] == "kisa_hizalama"
    assert h.decide({**good, "r_pos": 0.3})[1] == "korelasyon"
    assert h.decide({**good, "lag_pos": 45})[1] == "kayma_siniri"
    assert h.decide({**good, "ref_agree": 0.4})[1] == "bvp_hrmat"
    assert h.decide({**good, "label_ok": 0.2})[1] == "etiket_kalitesi"
    assert h.decide({"excluded": "yüz tespit oranı 0.300 < 0.50"})[1] == "yuz_orani"
    assert h.decide({"excluded": "zamanlama: fps=25"})[1] == "zamanlama"


def test_written_session_is_read_by_dl_train(tmp_path):
    """Hizalanan oturum dl_train'de MODEL_SYNC kuralıyla okunur: etiket -lag kaydırılır, işaret çarpanı 1."""
    bvp, _ = pulse(900, seed=3)
    frames = np.random.default_rng(0).integers(0, 255, (900, 72, 72, 3), dtype=np.uint8)
    snk = {"lag_pos": 7, "r_pos": 0.75, "lag_peak": 7, "r_peak": 0.75, "hr_ok": 0.9}
    npz = h.write_video(tmp_path / "physdrive", "AFH1_AS", frames, bvp, 0.95, "AFH1", "AS", hr=np.full(900, 75), snk=snk)
    with np.load(npz) as m:
        assert str(m["source"]) == "physdrive" and int(m["n"]) == 900 and m["hr"].shape == (900,)
    vids = t.list_videos(str(tmp_path))
    assert len(vids) == 1 and vids[0]["shift"] == -7 and vids[0]["mult"] == 1.0
    assert os.path.exists(str(npz)[:-4] + ".kal")
    h.remove_video(tmp_path / "physdrive", "AFH1_AS")
    assert not list((tmp_path / "physdrive").iterdir())


def test_val_sources_keep_other_datasets_in_training():
    vids = [{"person": f"p{i}", "source": s, "camera": "x", "npz": f"{s}{i}"}
            for i in range(200) for s in ("mcd", "physdrive")]
    try:
        t.VAL_SOURCES = {"mcd"}
        val = t.pick_val(vids, 40)
        assert val and {v["source"] for v in val} == {"mcd"}
        train = [v for v in vids if not t.held_out(v)]
        assert sum(v["source"] == "physdrive" for v in train) == 200
        assert not any(v["npz"] in {x["npz"] for x in val} for v in train)
    finally:
        t.VAL_SOURCES = set()
    assert any(v["source"] == "physdrive" for v in t.pick_val(vids, 40))  # varsayılan davranış değişmedi


def test_analyze_session_with_real_model():
    torch = pytest.importorskip("torch")
    if not os.path.exists(c.PRETRAINED):
        pytest.skip("rPPG-Toolbox ağırlıkları yok")
    model = c.build_model(torch.device("cpu"))
    bvp, bpm = pulse(1800, seed=4)
    frames = np.random.default_rng(1).integers(0, 255, (1800, 72, 72, 3), dtype=np.uint8)
    info, fixed = h.analyze_session(frames, bvp, bpm, model)
    info["frames"] = len(frames)
    for key in ("lag_pos", "r_pos", "flip", "ref_agree", "label_ok", "hr_ok"):
        assert key in info
    assert info["ref_agree"] > 0.9  # etiket ve HR.mat uyumlu; gürültü videosunda model korelasyonu düşük
    assert h.decide(info)[1] == "korelasyon"


def test_wide_lag_scan_finds_shift_beyond_old_window():
    import physdrive_kayma_tarama as k
    pred, _ = pulse(1800, seed=5)
    curve = k.lag_curve(pred, c.shift_label(pred, 70))  # eski ±45 aralığının dışında
    assert k.peaks(curve)["lag_pos"] == 70 and curve.max() > 0.9
    assert k.LAGS[0] == -150 and len(curve) == len(k.LAGS)
    with pytest.raises(ValueError):
        k.lag_curve(pred[:500], pred[:500])
