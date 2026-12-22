"""Direct ionisation and projected emission from a frozen gallium wake.

The fresh glass carries negative charge; the drop and any electrically
connected patch carry the positive countercharge. Secondary electron
emission is parameterised AFTER tracking each primary avalanche.
"""

from functools import lru_cache
import ctypes as ct
import json

import numpy as np
from scipy.ndimage import binary_fill_holes
from .contact3d import volume
from .electron import NS, ROOT
from .panel_gain import EFFICIENCY


WEB = ROOT / "web/app/gallium"
PUBLIC = ROOT / "web/public/lab"


@lru_cache(maxsize=2)
def source(folder):
    f = ct.CDLL(str(folder.resolve() / "avalanche.so")).neon_avalanche_v2
    i, d, a = ct.c_int, ct.c_double, ct.c_void_p
    f.argtypes = [
        i,
        ct.c_uint64,
        i,
        i,
        d,
        d,
        d,
        a,
        a,
        a,
        a,
        a,
        a,
        i,
        i,
        i,
        i,
        d,
        d,
        d,
        a,
        i,
        d,
        a,
        a,
        a,
        a,
        a,
        a,
        d,
        i,
    ]
    f.restype = i
    sigma = np.fromfile(folder / "wide.bin").reshape(70001, 50)
    loss = np.fromfile(folder / "loss.bin").reshape(48)
    return f, sigma, loss


def execute(
    folder,
    n,
    seed,
    p,
    gap,
    volts,
    mode=0,
    share=0,
    kt=0.5,
    stop=150,
    field=None,
    cutoff=1.0,
    sigma=None,
    cube=None,
    normals=None,
    spacing=0.4,
    exact=False,
    double_wall=False,
):
    """Per-seed columns:
    anode, wall, side, ions, 3s, 3p, higher, elastic, timeout, failure,
    energy residual, max lifetime, inert, 1+, 2+, 3+, 10 direct 3p counts,
    largest available energy among timeouts.
    """
    f, default, loss = source(folder)
    if sigma is None:
        sigma = default
    assert (
        sigma.dtype == np.float64
        and sigma.shape == default.shape
        and sigma.flags.c_contiguous
    )
    out = np.zeros((n, 28))
    if field is None:
        nx = ny = nz = 2
        h = 1.0
        groups = 0
        phi = metal = gradient = wall = starts = None
        size = 0
    else:
        phi, metal, gradient, wall, starts, h, groups = field
        nz, ny, nx = phi.shape
        assert metal.shape == phi.shape and gradient.shape == phi.shape + (3,)
        if double_wall:
            assert normals is None and wall.shape == (2, ny, nx)
            assert np.all((starts[:, 2] == 0) | (starts[:, 2] == gap))
            assert phi.max() <= 1.0e-7 and phi.min() > -695
        else:
            assert wall.shape == ((ny, nx) if normals is None else (nz, ny, nx))
        assert starts.shape[1] == 3 and 0.01 < spacing < 1
        if normals is not None:
            assert normals.dtype == np.float64 and normals.flags.c_contiguous
            assert normals.shape == starts.shape and np.allclose(
                np.linalg.norm(normals, axis=1), 1.0
            )
        size = len(starts)
        for arr, dtype in zip(
            field[:5], [np.float64, np.uint8, np.float64, np.int32, np.float64]
        ):
            assert arr.dtype == dtype and arr.flags.c_contiguous
    if cube is not None:
        assert (
            cube.shape == (nz, ny, nx, 10)
            and cube.dtype == np.uint32
            and cube.flags.c_contiguous
        )
    back = np.zeros((n, groups))
    images = np.zeros((2, nz, nx))

    def ptr(a):
        return a.ctypes.data if a is not None else None

    error = f(
        n,
        seed,
        mode,
        share,
        p,
        kt,
        stop,
        ptr(sigma),
        ptr(loss),
        ptr(phi),
        ptr(metal),
        ptr(gradient),
        ptr(wall),
        groups,
        nx,
        ny,
        nz,
        h,
        gap,
        volts,
        ptr(starts),
        size,
        cutoff,
        ptr(out),
        ptr(back),
        ptr(images[0]),
        ptr(images[1]),
        ptr(cube),
        ptr(normals),
        spacing,
        int(exact) + 2 * int(double_wall),
    )
    if error:
        raise ArithmeticError(f"avalanche code {error}")
    assert np.isfinite(out).all()
    assert np.array_equal(out[:, 3], out[:, 13] + 2 * out[:, 14] + 3 * out[:, 15])
    assert np.array_equal(out[:, 5], out[:, 16:26].sum(1))
    assert np.array_equal(
        out[:, :3].sum(1) + out[:, 8] + out[:, 9] + out[:, 12], out[:, 3] + 1.0
    )
    assert np.all(back.sum(1) <= out[:, 3])
    out[:, 11] *= NS
    if cube is not None:
        assert np.array_equal(cube.sum((0, 1, 2)), out[:, 16:26].sum(0))
    return out[:, :27], back, images


def planar(folder, n=1000, seed=123, v=200, ep=50, p=40, mode=0, share=0, **kwargs):
    p0 = p * 273.15 / 293.15
    gap = 10 * v / (ep * p0)
    data = execute(folder, n, seed, p, gap, v, mode, share, **kwargs)[0]
    return dict(
        gap=gap,
        v=v,
        seed=seed,
        ep=ep,
        n=n,
        mode=mode,
        share=share,
        collected=data[:, 0].mean(),
        sem=data[:, 0].std(ddof=1) / np.sqrt(n),
        ions=data[:, 3].mean(),
        light=data[:, 5].mean(),
        timeout=data[:, 8].sum(),
        failure=data[:, 9].sum(),
        error=data[:, 10].max(),
        lifetime=data[:, 11].max(),
        elastic=data[:, 7].mean(),
    )


def benchmark(folder, workers=4, n=6000):
    from concurrent.futures import ThreadPoolExecutor

    def test(settings):
        ep, mode, share = settings
        a, b = [
            planar(
                folder,
                n=n,
                seed=721382 + ep * 701 + v * 63 + mode * 11 + share,
                v=v,
                ep=ep,
                mode=mode,
                share=share,
            )
            for v in (150, 300)
        ]
        ref = 0.01 * np.interp(ep, *EFFICIENCY["ne"])
        eta = np.log(b["collected"] / a["collected"]) / 150
        sem = np.sqrt(sum((t["sem"] / t["collected"]) ** 2 for t in (a, b))) / 150
        emax = max(t["error"] for t in (a, b))
        errs = sum(t["failure"] + t["timeout"] for t in (a, b))
        print(
            ep,
            mode,
            share,
            round(eta / ref, 3),
            round(sem / ref, 3),
            errs,
            emax,
            flush=True,
        )
        return dict(
            ep=ep, mode=mode, share=share, ref=ref, eta=eta, sem=sem, short=a, long=b
        )

    cases = [
        (ep, mode, share)
        for mode, share in [(0, 0), (1, 0), (0, 1), (0, 2)]
        for ep in (10, 15, 20, 30, 40, 60, 80, 100, 150, 200)
    ]
    with ThreadPoolExecutor(max_workers=workers) as pool:
        rows = list(pool.map(test, cases))
    (folder / "townsend.json").write_text(json.dumps(rows) + "\n")


def prepare(folder, key="clear"):
    under = key.startswith("under-")
    if key.startswith(("under-", "top-")):
        from .backing import settings

        cfg = settings()[key.split("-", 1)[1]]
    else:
        cfg = json.loads((WEB / "tracks.json").read_text())[key]["params"]
    sim = volume(**cfg)
    m = sim["model"]
    gas = np.ascontiguousarray(sim["phi"][m.wall :].transpose(0, 2, 1))
    assert np.ptp(np.diff(m.z[m.wall :])) < 1e-10
    metal = np.zeros_like(gas, dtype=np.uint8)
    i, j, k = sim["boundary"].T
    metal[k - m.wall, j, i] = metal[k - m.wall, m.ny - j, i] = 1
    metal[:] = binary_fill_holes(metal.astype(bool))
    free = sim["free"].T.copy()
    free |= free[::-1].copy()
    assert not np.any(free & metal[0])
    assert abs(free.sum() * m.step**2 - sim["area"]) < 1.0e-7
    z = m.z[m.wall :]
    if under:
        k = np.argmin(abs(m.z + cfg["glass"] + cfg["backing"][0]))
        z = m.z[m.pad] - m.z[k : m.pad + 1][::-1]
        assert z.size >= 2 and np.ptp(np.diff(z)) < 1.0e-9
        # Seed the same projected patch on the clean back of the thin sheet.
        # Stop at either dielectric. There is no conductor in the lower gas.
        gas = np.ascontiguousarray(sim["phi"][k : m.pad + 1][::-1].transpose(0, 2, 1))
        gas -= gas.max()
        metal = np.zeros_like(gas, dtype=np.uint8)
    np.savez(
        folder / f"drop-{key}.npz", gas=gas, metal=metal, free=free, x=m.x, y=m.y, z=z
    )


@lru_cache(maxsize=3)
def loaded(folder, key):
    if not (folder / f"drop-{key}.npz").exists():
        prepare(folder, key)
    with np.load(folder / f"drop-{key}.npz") as f:
        return dict(f)


def buckets(free, rows=3, cols=5):
    """Symmetric footprints. Each transverse band has the same x span."""
    positions = np.argwhere(free)
    half = np.unique(positions[positions[:, 0] < free.shape[0] // 2, 0])
    result = np.full(free.shape, -1, dtype=np.int32)
    for j, i in enumerate(half[::-1]):
        cells = np.flatnonzero(free[i])
        group = j * rows // len(half)
        ids = group * cols + np.arange(len(cells)) * cols // len(cells)
        result[i, cells] = result[-1 - i, cells] = ids
    assert np.all((result >= 0) == free)
    assert np.unique(result[free]).size == rows * cols
    return result


def go(
    folder,
    key="clear",
    density=5.0,
    p=40,
    repeat=8,
    seed=91283,
    rows=3,
    cols=5,
    flip=False,
    field_data=None,
    **options,
):
    d = loaded(folder, key) if field_data is None else field_data
    h = d["x"][1] - d["x"][0]
    dz = d["z"][1]
    volts = d["gas"] * density
    assert np.ptp(volts) < 695 and np.max(volts) < 1.0e-7
    metal = d["metal"]
    free = d["free"]
    if flip:
        volts, metal, free = [
            np.ascontiguousarray(x[..., ::-1]) for x in (volts, metal, free)
        ]
    group = rows * cols
    codes = buckets(free, rows, cols)
    # Reverse x bins after a left/right reflection. Both orientations
    # represent exactly the same physical surface categories.
    if flip:
        codes = np.ascontiguousarray(buckets(d["free"], rows, cols)[:, ::-1])
    gz, gy, gx = np.gradient(volts, dz, h, h)
    grad = np.stack([gx, gy, gz], axis=-1)
    j, i = np.where(free)
    pts = np.c_[h * i, h * j, np.zeros(len(i))]
    assert (
        (not metal.any() and key.startswith("under-"))
        or np.max(abs(volts[metal > 0])) < 1.0e-5
        or key in ["island", "fineIsland"]
    )
    out, returns, hist = execute(
        folder,
        len(i) * repeat,
        seed,
        p,
        d["z"][-1],
        0.0,
        field=(volts, metal, grad, codes, pts, h, group),
        **options,
    )
    if flip:
        # Histograms are indexed by intervals, not endpoints.
        hist = hist[:, :, :-1][:, :, ::-1]
    else:
        hist = hist[:, :, :-1]
    assert hist[0].sum() == out[:, 5].sum() and hist[1].sum() == out[:, 3].sum()
    counts = out.reshape(repeat, len(i), -1)
    shape = returns.reshape(repeat, len(i), group)
    sites = codes[j, i]
    return counts, shape, hist, sites


def operator(sites, events):
    matrix = np.stack(
        [events[:, sites == j, :].mean((0, 1)) for j in range(events.shape[2])]
    )
    rho = abs(np.linalg.eigvals(matrix)).max()
    return matrix, float(rho)
