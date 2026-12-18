"""
FacePhys (Wang vd., "FacePhys: State of the Heart Learning", NeurIPS 2026) modelinin PyTorch uyarlaması.

Kaynak: https://github.com/FacePhys/FacePhys-Release (FACEPHYS_COMMIT), Keras/JAX. Copyright (c) 2025-2026 FacePhys Team.
Bu dosya ve bundan türeyen ağırlıklar "FacePhys Academic Community License" altındadır (scripts/FACEPHYS_LICENSE.txt):
yalnızca ticari olmayan akademik makale araştırması; kaynak gösterme ve logo zorunlu; UYGULAMADA YAYINLAMAK İÇİN
YAZILI İZİN GEREKİR. Bu yüzden mobile/ içine konmaz ve ağırlıklar bu depoya eklenmez.

Neden uyarlama: resmî eğitim kodu yayınlanmadı; PyTorch sürümü bu projenin eğitim/değerlendirme hattını (aynı veri, aynı
etiket düzeltmeleri, aynı testler) olduğu gibi kullanır. Yinelemeli hesaplar (üstel ortalama, durum uzayı) T x T
çekirdeklerle paralel yazıldı; resmî akış modeliyle eşitliği `python scripts/facephys_torch.py --check` sınar.
"""
import hashlib
import os
import urllib.request

import torch
import torch.nn as nn
import torch.nn.functional as F

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
FACEPHYS_COMMIT = "6c37619cebced8dd9292984393b5e648ccc8245b"
FACEPHYS_DIR = os.path.join(ROOT, "external", "FacePhys-Release")
WEIGHTS = os.path.join(FACEPHYS_DIR, "FacePhys.weights.h5")
WEIGHTS_SHA256 = "6cd99510bcc5771f9cebcdb0f47a5cb3692d19f1e3d6e2444af5e8fac0ee3c07"
DT = 1 / 30


def download(files=("LICENSE", "weights/FacePhys.weights.h5")):
    """Resmî ağırlığı (3 MB) ve lisansı external/ altına indirir (git'e girmez)."""
    os.makedirs(FACEPHYS_DIR, exist_ok=True)
    for f in files:
        p = os.path.join(FACEPHYS_DIR, os.path.basename(f))
        if not os.path.exists(p):
            urllib.request.urlretrieve(
                f"https://raw.githubusercontent.com/FacePhys/FacePhys-Release/{FACEPHYS_COMMIT}/{f}", p)
    got = hashlib.sha256(open(WEIGHTS, "rb").read()).hexdigest()
    if got != WEIGHTS_SHA256:
        raise SystemExit(f"FacePhys ağırlığı beklenen dosya değil ({got})")
    return WEIGHTS


def relu6(x):
    return torch.clamp(x, 0, 6)


class SSM(nn.Module):
    """Karmaşık durumlu seçici durum uzayı katmanı (SSMrPPG). Girdi/çıktı [B,T,d]."""
    K = 4

    def __init__(self, d, d_state, headdim, expand=2):
        super().__init__()
        self.di, self.n, self.p = expand * d, d_state, headdim
        self.h = self.di // headdim
        ch = self.di + 2 * d_state
        self.in_proj = nn.Linear(d, 3 * self.di + 2 * d_state + self.h, bias=False)
        self.conv = nn.Conv1d(ch, ch, self.K, groups=ch)
        self.A_log = nn.Parameter(torch.zeros(self.h, 2))
        self.dt_bias = nn.Parameter(torch.zeros(self.h))
        self.D = nn.Parameter(torch.zeros(self.h * 2, 1))
        self.conv0 = nn.Parameter(torch.zeros(1, self.K, ch))
        self.ssm0 = nn.Parameter(torch.zeros(1, self.h, headdim, d_state, 2))
        self.norm_w = nn.Parameter(torch.ones(2 * self.di))
        self.out_proj = nn.Linear(2 * self.di, d, bias=False)

    def forward(self, x, state=None):
        B, T, _ = x.shape
        s0, c0 = state if state is not None else (self.ssm0.expand(B, -1, -1, -1, -1), self.conv0.expand(B, -1, -1))
        z, xbc, dt = torch.split(self.in_proj(x), [2 * self.di, self.di + 2 * self.n, self.h], -1)
        dt = torch.clamp(torch.exp(dt + self.dt_bias), 0, 6)                     # [B,T,h]
        cs = torch.cat([c0, xbc], 1)
        xbc = relu6(self.conv(cs[:, 1:].transpose(1, 2))).transpose(1, 2)        # nedensel, T çıktı
        u, b, c = torch.split(xbc, [self.di, self.n, self.n], -1)
        u = u.reshape(B, T, self.h, self.p)
        ud = u * dt[..., None]
        cum = torch.cumsum(dt, 1).transpose(1, 2)                                # [B,h,T]
        lag = cum[:, :, :, None] - cum[:, :, None, :]                            # t - s
        mask = torch.ones(T, T, device=x.device, dtype=torch.bool).tril()
        lag = lag.masked_fill(~mask, 0)
        re, im = -torch.exp(self.A_log[:, 0]), self.A_log[:, 1]
        g = torch.einsum("btn,bsn->bts", c, b)[:, None] * mask                   # C_t . B_s
        mag = torch.exp(lag * re[:, None, None]) * g                             # [B,h,T,T]
        ph = lag * im[:, None, None]
        v = ud.permute(0, 2, 1, 3)                                               # [B,h,T,p]
        yr, yi = (mag * torch.cos(ph)) @ v, (mag * torch.sin(ph)) @ v
        # önceki durumun payı: exp(A * cum_t) * S0
        m0, p0 = torch.exp(cum * re[:, None]), cum * im[:, None]
        er, ei = m0 * torch.cos(p0), m0 * torch.sin(p0)                          # [B,h,T]
        s0c = torch.einsum("bhpnk,btn->bhtpk", s0, c)
        yr = yr + er[..., None] * s0c[..., 0] - ei[..., None] * s0c[..., 1]
        yi = yi + er[..., None] * s0c[..., 1] + ei[..., None] * s0c[..., 0]
        y = torch.stack([yr, yi], 3).permute(0, 2, 1, 3, 4)                      # [B,T,h,2,p]
        skip = torch.stack([u, torch.zeros_like(u)], 3)
        y = (y + skip * self.D.view(self.h, 2, 1)).reshape(B, T, -1)
        y = y * relu6(z)
        y = y * torch.rsqrt(y.square().mean(-1, keepdim=True) + 1e-5) * self.norm_w
        # yeni durum
        last = cum[:, :, -1:] - cum
        w = torch.exp(last * re[:, None])
        wr, wi = w * torch.cos(last * im[:, None]), w * torch.sin(last * im[:, None])
        sr = torch.einsum("bhs,bhsp,bsn->bhpn", wr, v, b)
        si = torch.einsum("bhs,bhsp,bsn->bhpn", wi, v, b)
        lr, li = er[:, :, -1, None, None], ei[:, :, -1, None, None]
        sr = sr + lr * s0[..., 0] - li * s0[..., 1]
        si = si + lr * s0[..., 1] + li * s0[..., 0]
        return self.out_proj(y), (torch.stack([sr, si], -1), cs[:, -self.K:])


class TNM(nn.Module):
    """Zamansal normalleştirme: piksel başına üstel ortalama ve varyans. [B,T,C,H,W]."""

    def __init__(self, c, hw):
        super().__init__()
        self.lbd, self.gamma, self.beta = (nn.Parameter(torch.zeros(c)) for _ in range(3))
        self.m0, self.v0 = (nn.Parameter(torch.zeros(1, c, hw, hw)) for _ in range(2))

    def forward(self, x, state=None):
        B, T, C, H, W = x.shape
        m0, v0 = state if state is not None else (self.m0.expand(B, -1, -1, -1), torch.exp(self.v0).expand(B, -1, -1, -1))
        d = 1 - 0.6931 * DT * torch.exp(-self.lbd)
        t = torch.arange(T, device=x.device)
        e = (t[:, None] - t[None]).clamp(min=0)
        k = (1 - d)[:, None, None] * d[:, None, None] ** e * (t[:, None] >= t[None])   # [C,T,T]
        p = d[:, None] ** (t + 1)                                                       # [C,T]

        def ema(u, s):                                                                  # u [C,T,BHW], s [B,C,H,W]
            return k @ u + p[..., None] * s.transpose(0, 1).reshape(C, 1, -1)

        u = x.permute(2, 1, 0, 3, 4).reshape(C, T, -1)
        m = ema(u, m0)
        v = ema((u - m).square(), v0)
        y = (u - m) * torch.rsqrt(v + 1e-5) * self.gamma[:, None, None] + self.beta[:, None, None]

        def back(q):
            return q.reshape(C, B, H, W).transpose(0, 1)
        return y.reshape(C, T, B, H, W).permute(2, 1, 0, 3, 4), (back(m[:, -1]), back(v[:, -1]))


class SSConv(nn.Module):
    def __init__(self, k, hw):
        super().__init__()
        self.tn = TNM(k, hw)
        self.conv1 = nn.Conv2d(k, k, 3, padding=1)
        self.dense = nn.Conv2d(k, 2 * k, 1)
        self.ssm = SSM(2 * k, 128, k // 8)
        self.proj = nn.Linear(2 * k, k, bias=False)
        self.conv2 = nn.Conv2d(k, k, 3, padding=1)

    def forward(self, x, state=None):
        B, T = x.shape[:2]
        st, ss = state if state is not None else (None, None)
        with torch.autocast(x.device.type, enabled=False):
            x, st = self.tn(x.float(), st)
        x = x.flatten(0, 1)
        z = relu6(self.dense(self.conv1(x))).mean((2, 3)).view(B, T, -1)
        with torch.autocast(x.device.type, enabled=False):
            z, ss = self.ssm(z.float(), ss)
            z = self.proj(z)
        x = x + z.flatten(0, 1)[:, :, None, None]
        return relu6(self.conv2(x)).view(B, T, *x.shape[1:]), (st, ss)


class Block(nn.Module):
    def __init__(self, cin, k, hw):
        super().__init__()
        self.in_proj = nn.Conv2d(cin, k, 1, bias=False)
        self.ssc = nn.ModuleList([SSConv(k, hw) for _ in range(2)])
        self.ds = nn.Conv2d(k, k, 2, 2)

    def forward(self, x, state=None):
        B, T = x.shape[:2]
        x = x1 = self.in_proj(x.flatten(0, 1)).unflatten(0, (B, T))
        out = []
        for i, m in enumerate(self.ssc):
            x, s = m(x, None if state is None else state[i])
            out.append(s)
        x = (x + x1).flatten(0, 1)
        if x.shape[-1] % 2:                      # Keras "same": tek boyutta yalnızca sona dolgu
            x = F.pad(x, (0, 1, 0, 1))
        return self.ds(x).unflatten(0, (B, T)), out


class FacePhys(nn.Module):
    """forward: projenin to_input çıktısı [B,3,T+1,72,72] (0-255) -> (bvp [B,T],). Akış: run(x, state)."""
    stream = True  # dl_common.predict_video: durum video boyunca taşınır

    def __init__(self, k=32):
        super().__init__()
        self.blocks = nn.ModuleList([Block(3 if i == 0 else k, k, hw) for i, hw in enumerate((36, 18, 9, 5))])
        self.out_proj = nn.Linear(k, 32, bias=False)
        self.head = nn.ModuleList([SSM(32, 16, 8), SSM(32, 16, 8)])
        self.dense = nn.Linear(32, 1)

    def run(self, x, state=None):
        """x [B,T,3,36,36], 0-1 RGB -> bvp [B,T], yeni durum."""
        new = []
        for i, b in enumerate(self.blocks):
            x, s = b(x, None if state is None else state[i])
            new.append(s)
        x = x.float().mean((3, 4))
        with torch.autocast(x.device.type, enabled=False):
            x = self.out_proj(x)
            for i, m in enumerate(self.head):
                x, s = m(x, None if state is None else state[4 + i])
                new.append(s)
            return self.dense(x)[..., 0], new

    @staticmethod
    def prepare(x):
        """[B,3,T+1,72,72] 0-255 -> [B,T,3,36,36] 0-1 (son, tekrarlanan kare atılır; 2x2 alan ortalaması)."""
        x = x[:, :, :-1].transpose(1, 2) / 255.0
        B, T = x.shape[:2]
        return F.avg_pool2d(x.flatten(0, 1), 2).unflatten(0, (B, T))

    def forward(self, x):
        return (self.run(self.prepare(x))[0],)


def load_keras(model, path=None):
    """Resmî .weights.h5 -> PyTorch ağırlıkları. Kullanılmayan ya da boyutu uymayan değişken hata verir."""
    import h5py
    import numpy as np
    sd, used = {}, set()
    with h5py.File(path or download(), "r") as f:
        def g(name):
            used.add(name)
            return torch.from_numpy(np.asarray(f[name], dtype=np.float32))

        def conv(dst, src, bias=True):
            sd[dst + ".weight"] = g(src + "/vars/0").permute(3, 2, 0, 1)
            if bias:
                sd[dst + ".bias"] = g(src + "/vars/1")

        def ssm(dst, src):
            sd[dst + ".in_proj.weight"] = g(src + "/in_proj/vars/0").T
            sd[dst + ".out_proj.weight"] = g(src + "/out_proj/vars/0").T
            sd[dst + ".conv.weight"] = g(src + "/conv1d/vars/0")[0, :, :, 0].T[:, None]
            sd[dst + ".conv.bias"] = g(src + "/conv1d/vars/1")
            sd[dst + ".norm_w"] = g(src + "/norm/vars/0")
            for i, n in enumerate(("A_log", "dt_bias", "D", "conv0")):
                sd[f"{dst}.{n}"] = g(f"{src}/vars/{i}")
            sd[dst + ".ssm0"] = g(src + "/vars/4")[:, 0]

        sfx = ("", "_1", "_2", "_3")
        root = next(k for k in f["layers"] if "ssc_block" in f[f"layers/{k}/layers"])
        for i in range(4):
            s, d = f"layers/{root}/layers/ssc_block{sfx[i]}", f"blocks.{i}"
            sd[d + ".in_proj.weight"] = g(s + "/in_proj/vars/0").T[..., None, None]
            conv(d + ".ds", s + "/ds")
            for j in range(2):
                c, e = f"{s}/ssc/layers/ss_conv{sfx[j]}", f"{d}.ssc.{j}"
                conv(e + ".conv1", c + "/conv1/layers/conv2d")
                sd[e + ".dense.weight"] = g(c + "/conv1/layers/dense/vars/0").T[..., None, None]
                sd[e + ".dense.bias"] = g(c + "/conv1/layers/dense/vars/1")
                conv(e + ".conv2", c + "/conv2")
                sd[e + ".proj.weight"] = g(c + "/proj/vars/0").T
                ssm(e + ".ssm", c + "/ssm")
                for q, n in enumerate(("lbd", "gamma", "beta")):
                    sd[f"{e}.tn.{n}"] = g(f"{c}/tn/vars/{q}")
                for q, n in ((3, "m0"), (4, "v0")):
                    sd[f"{e}.tn.{n}"] = g(f"{c}/tn/vars/{q}")[0].permute(0, 3, 1, 2)
        ssm("head.0", "head/layers/ss_mr_ppg")
        ssm("head.1", "head/layers/ss_mr_ppg_1")
        sd["dense.weight"], sd["dense.bias"] = g("head/layers/dense/vars/0").T, g("head/layers/dense/vars/1")
        names = []
        f.visititems(lambda k, o: names.append(k) if isinstance(o, h5py.Dataset) else None)
        out = [k for k in names if k not in used]
        if len(out) != 1 or f[out[0]].shape != (32, 32):
            raise ValueError(f"eşlenmeyen ağırlıklar: {out}")
        sd["out_proj.weight"] = g(out[0]).T
    model.load_state_dict(sd, strict=True)
    return model


def check(ref_dir):
    """Resmî ONNX akış modeliyle eşitlik (weights/model.onnx, input.npy ref_dir içinde)."""
    import numpy as np
    import onnxruntime as ort
    x = np.load(os.path.join(ref_dir, "input.npy"))[0].astype(np.float32)[:450]
    m = load_keras(FacePhys()).eval()
    s = ort.InferenceSession(os.path.join(ref_dir, "model.onnx"))
    names = [i.name for i in s.get_inputs()][2:]
    st = []
    for mod in [c for b in m.blocks for c in b.ssc] + list(m.head):   # ONNX'e öğrenilmiş başlangıç durumları verilir
        q = mod.ssm if isinstance(mod, SSConv) else mod
        st += [q.ssm0[..., 0], q.ssm0[..., 1], q.conv0]
        if isinstance(mod, SSConv):
            st += [torch.exp(mod.tn.v0).permute(0, 2, 3, 1)[:, None], mod.tn.m0.permute(0, 2, 3, 1)[:, None]]  # x2mean önce
    shapes = [tuple(i.shape) for i in s.get_inputs()][2:]
    assert [tuple(a.shape) for a in st] == shapes, "durum düzeni farklı"
    feed, ref = {n: a.detach().numpy() for n, a in zip(names, st)}, []
    for fr in x:
        r = s.run(None, {"input": fr[None, None], "dt": np.array([DT], np.float32), **feed})
        ref.append(float(r[0].ravel()[0]))
        feed = dict(zip(names, r[1:]))
    t = torch.from_numpy(x).permute(0, 3, 1, 2)[None]
    with torch.no_grad():
        full = m.run(t)[0][0].numpy()
        a, state = m.run(t[:, :160])
        b, state = m.run(t[:, 160:333], state)
        parts = torch.cat([a, b, m.run(t[:, 333:], state)[0]], 1)[0].numpy()
    ref = np.array(ref)
    print(f"parametre {sum(p.numel() for p in m.parameters())} | ONNX std {ref.std():.4f}")
    print(f"ONNX - PyTorch: en büyük fark {np.abs(ref - full).max():.5f}, r = {np.corrcoef(ref, full)[0, 1]:.6f}")
    print(f"tek seferde - parça parça: en büyük fark {np.abs(full - parts).max():.6f}")


def probe(clip, sizes):
    """Bu GPU'ya sığan en büyük küme boyutu ve adım süresi: 'bs saniye' yazar (Kaggle defteri okur)."""
    import gc
    import time
    for bs in sizes:
        m = opt = scaler = x = y = None      # önceki denemenin belleği ve tepe sayacı bu ölçüme karışmasın
        gc.collect()
        torch.cuda.empty_cache()
        torch.cuda.reset_peak_memory_stats()
        try:
            m = load_keras(FacePhys()).cuda().train()
            opt = torch.optim.AdamW(m.parameters(), 1e-6)
            scaler = torch.amp.GradScaler("cuda")
            x = torch.rand(bs, 3, clip + 1, 72, 72, device="cuda") * 255
            for i in range(6):
                if i == 2:
                    torch.cuda.synchronize()
                    t0 = time.time()
                with torch.autocast("cuda", dtype=torch.float16):
                    y = m(x)[0]
                opt.zero_grad()
                scaler.scale(y.float().square().mean()).backward()
                scaler.step(opt)
                scaler.update()
            torch.cuda.synchronize()
            gb, tot = torch.cuda.max_memory_allocated() / 1e9, torch.cuda.get_device_properties(0).total_memory / 1e9
            print(f"bs {bs}: tepe {gb:.1f}/{tot:.1f} GB", flush=True)
            if gb < 0.88 * tot:
                print("SECIM", bs, round((time.time() - t0) / 4, 3), flush=True)
                return
        except torch.cuda.OutOfMemoryError:
            print(f"bs {bs}: bellek yetmedi", flush=True)
    raise SystemExit("hiçbir küme boyutu sığmadı")


if __name__ == "__main__":
    import argparse
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", metavar="KLASÖR", help="resmî model.onnx ve input.npy'nin klasörü")
    ap.add_argument("--probe", type=int, metavar="KARE", help="GPU belleğine sığan küme boyutunu bul")
    a = ap.parse_args()
    download()
    if a.probe:
        probe(a.probe, (6, 4, 3, 2))
    if a.check:
        check(a.check)
