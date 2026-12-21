"""İndirme betiklerinin ortak güvenlik denetimleri."""
import os
from urllib.parse import urlsplit


def safe_join(root, rel):
    """root/rel; uzaktaki listeden gelen yol (ör. "../../x") root dışına çıkıyorsa hata."""
    base, full = os.path.realpath(root), os.path.realpath(os.path.join(root, rel))
    if full == base or os.path.commonprefix([full, os.path.join(base, "")]) != os.path.join(base, ""):
        raise ValueError(f"Güvensiz dosya yolu: {rel!r}")
    return os.path.join(root, rel)


def is_hf_url(url):
    """HF_TOKEN yalnızca https ile huggingface.co'ya gönderilir (adresin içinde geçmesi yetmez)."""
    u = urlsplit(url)
    return u.scheme == "https" and u.hostname == "huggingface.co"
