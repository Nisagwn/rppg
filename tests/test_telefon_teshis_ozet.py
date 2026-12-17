import json
import os
import subprocess
import sys

ROOT = os.path.join(os.path.dirname(__file__), "..")
sys.path.insert(0, os.path.join(ROOT, "scripts"))
from telefon_teshis_ozet import device_name, summarize  # noqa: E402


def _diag(ms, n=70):
    return [{"t": float(i), "frames": 28, "face": 28, "gate": "olcum" if i >= 10 else "isinma", "model_ms": ms,
             "hop": 80 if ms > 600 else 40, "run": i // 2, "jump": 0, "gap": 0} for i in range(n)]


def _write(path, ms, refs=()):
    info = {"version": "v20", "ua": "Mozilla/5.0 (Linux; Android 13; SM-A525F) AppleWebKit/537.36 Chrome/120 Mobile",
            "cores": 8, "memory_gb": 4, "ep": "wasm", "threads": 4, "model": "tur5"}
    json.dump({"info": info, "diag": _diag(ms), "log": [{"t": 12.0, "hr": 70.0}], "refs": list(refs)},
              open(path, "w", encoding="utf-8"))


def test_device_name():
    assert device_name("Mozilla/5.0 (Linux; Android 13; SM-A525F) AppleWebKit") == "SM-A525F Android 13"
    assert device_name("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)") == "iPhone"


def test_summarize_slow_and_oximeter(tmp_path):
    p = tmp_path / "rppg_teshis_2026-12-17-10-00-00.json"
    _write(p, 2100, refs=[{"app": 72.0, "ref": 70}, {"app": 80.0, "ref": 76}])
    s = summarize(str(p))
    assert s["yavas"] and s["model_ms_medyan"] == 2100 and s["hop"] == 80
    assert s["oksimetre_karsilastirma"] == 2 and s["oksimetre_MAE"] == 3.0
    assert s["%olcum"] > 80


def test_cli(tmp_path):
    _write(tmp_path / "rppg_teshis_a.json", 340)
    _write(tmp_path / "rppg_teshis_b.json", 2100)
    out = tmp_path / "ozet"
    r = subprocess.run([sys.executable, os.path.join(ROOT, "scripts", "telefon_teshis_ozet.py"), str(tmp_path),
                        "--out", str(out)], capture_output=True, text=True, encoding="utf-8",
                       env={**os.environ, "PYTHONIOENCODING": "utf-8"})
    assert r.returncode == 0, r.stderr
    assert "1 dosyada > 600 ms" in (out / "SONUCLAR.md").read_text(encoding="utf-8")
