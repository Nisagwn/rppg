"""Read only the EMPD face-video and contact-sensor members of the pinned Zenodo TARs."""
import csv
import io
import json
import time
from pathlib import Path

import requests

SPEC = Path(__file__).resolve().parents[1] / "research_notes/veri_arastirmasi_2026_11_11/empd_dogrulama.json"
HTTP = requests.Session()
HTTP.headers.update({"Accept-Encoding": "identity"})


def files():
    records = json.loads(SPEC.read_text(encoding="utf-8"))["records"]
    return [item for record in records for item in record["files"]]


def fetch_range(item, start, length, dest):
    end = start + length - 1
    if not 0 <= start <= end < item["bytes"]:
        raise ValueError(f"Geçersiz aralık: {item['name']} {start}-{end}")
    pos = start
    for attempt in range(6):
        try:
            with HTTP.get(item["url"], headers={"Range": f"bytes={pos}-{end}"},
                          stream=True, timeout=(15, 90)) as response:
                response.raise_for_status()
                expected = f"bytes {pos}-{end}/{item['bytes']}"
                if response.status_code != 206 or response.headers.get("Content-Range") != expected:
                    raise RuntimeError(f"Zenodo istenen aralığı döndürmedi: {item['name']} {start}-{end}")
                for chunk in response.iter_content(chunk_size=1024 * 1024):
                    if pos + len(chunk) > end + 1:
                        raise ValueError("Zenodo istenen aralığı aştı")
                    dest.write(chunk)
                    pos += len(chunk)
                if pos != end + 1:
                    raise requests.ConnectionError("Eksik veri aktarımı")
                return
        except requests.RequestException as exc:
            status = exc.response.status_code if exc.response is not None else None
            if attempt == 5 or (status is not None and status < 500 and status not in (408, 429)):
                raise
            delay = exc.response.headers.get("Retry-After", "") if exc.response is not None else ""
            time.sleep(int(delay) if delay.isdigit() else min(60, 2 ** (attempt + 1)))


def byte_range(item, start, length):
    dest = io.BytesIO()
    fetch_range(item, start, length, dest)
    return dest.getvalue()


def metadata():
    item = next(i for i in files() if i["name"].endswith(".csv"))
    rows = csv.DictReader(io.StringIO(byte_range(item, 0, item["bytes"]).decode("utf-8-sig")))
    result = {}
    for row in rows:
        key = row["Filename"].strip()
        condition = {"0": "rest", "1": "post_exercise"}[row["Label(rest:0,elevate:1)"].strip()]
        person = row["Participants"].strip()
        if key in result or not key.startswith("recording_") or not person:
            raise ValueError(f"Geçersiz EMPD satırı: {key}")
        result[key] = {"person": person, "condition": condition}
    if len(result) != 193 or len({r["person"] for r in result.values()}) != 83:
        raise ValueError("EMPD kişi veya oturum sayısı kaynak kaydıyla uyuşmuyor.")
    return result


def member_index():
    # Offsets and byte lengths from the checksummed 512-byte headers of all nine TARs.
    return json.loads(SPEC.with_name("empd_rgb_index.json").read_text(encoding="utf-8"))


def video_to_file(item, span, path):
    with path.open("wb") as dest:
        fetch_range(item, *span, dest)
