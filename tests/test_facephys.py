"""FacePhys uyarlaması (scripts/facephys_torch.py) ve uzun eğitim kesiti. Resmî ağırlık gerekmez (rastgele ağırlık)."""
import os
import sys

import numpy as np
import pytest

torch = pytest.importorskip("torch")
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "scripts"))

import dl_train  # noqa: E402
from dl_common import predict_video  # noqa: E402
from facephys_torch import FacePhys  # noqa: E402


@pytest.fixture(scope="module")
def model():
    torch.manual_seed(0)
    m = FacePhys()
    with torch.no_grad():
        for n, p in m.named_parameters():
            if p.abs().sum() == 0:
                p.copy_(torch.randn_like(p) * 0.1)
    return m.eval()


def test_stream_equals_full(model):
    x = torch.rand(1, 40, 3, 36, 36)
    with torch.no_grad():
        full = model.run(x)[0]
        a, s = model.run(x[:, :17])
        b, _ = model.run(x[:, 17:], s)
    assert torch.allclose(full, torch.cat([a, b], 1), atol=1e-4)


def test_causal(model):
    x = torch.rand(1, 24, 3, 36, 36)
    y = x.clone()
    y[:, 15:] = 0
    with torch.no_grad():
        assert torch.allclose(model.run(x)[0][:, :15], model.run(y)[0][:, :15], atol=1e-4)


def test_predict_video_any_length(model):
    f = np.random.default_rng(0).integers(0, 255, (170, 72, 72, 3), dtype=np.uint8)
    assert predict_video(model, f, "cpu").shape == (170,)


def test_long_clip_gradients(model, monkeypatch):
    monkeypatch.setattr(dl_train, "CLIP", 48)
    prm = np.array([[1.25, 61, 1, 1.1]], dtype=np.float32)
    x = dl_train.gpu_augment(np.random.default_rng(0).integers(0, 255, (1, 61, 72, 72, 3), dtype=np.uint8), prm, "cpu")
    assert x.shape == (1, 3, 49, 72, 72)
    loss = dl_train.neg_pearson(model(x)[0], torch.sin(torch.arange(48) * 0.3)[None])
    loss.backward()
    assert all(p.grad is not None and torch.isfinite(p.grad).all() for p in model.parameters())
