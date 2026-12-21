import os
import sys

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "scripts"))
from guvenli_indirme import is_hf_url, safe_join  # noqa: E402


def test_safe_join(tmp_path):
    root = str(tmp_path / "veri")
    assert safe_join(root, "video/a.avi") == os.path.join(root, "video/a.avi")
    for rel in ("../x", "a/../../x", "../veri2/x", str(tmp_path / "x"), "", "."):
        with pytest.raises(ValueError):
            safe_join(root, rel)


def test_token_only_to_huggingface():
    assert is_hf_url("https://huggingface.co/datasets/a/b/resolve/main/c.zip")
    for url in ("https://ornek.com/huggingface.co/x", "https://huggingface.co.ornek.com/x", "http://huggingface.co/x",
                "https://huggingface.co@ornek.com/x"):
        assert not is_hf_url(url)
