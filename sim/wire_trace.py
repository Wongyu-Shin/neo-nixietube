"""First-event emission from four faces of a fine hot wire."""

import ctypes as ct
from functools import lru_cache
from pathlib import Path
import numpy as np
from scipy.integrate import cumulative_trapezoid
import shapely

from .filament import Wire, emission
from .electron import data, NS, image_quality
from .wire_grid import outlines


@lru_cache(maxsize=2)
def sampler(folder):
    f = ct.CDLL(str(Path(folder).resolve() / "trace-filament.so")).wire_paths
    i, d, p = ct.c_int, ct.c_double, ct.c_void_p
    f.argtypes = [
        i,
        ct.c_uint64,
        d,
        d,
        p,
        p,
        i,
        i,
        i,
        d,
        p,
        p,
        p,
        i,
        p,
        i,
        p,
        p,
        p,
        i,
        i,
    ]
    f.restype = i
    return f


def sample(
    folder, s, phi, group, torr, n, seed, stop=180.0, wire=None, temp=None, barrier=0.9
):
    x, y, z = s.x, s.y, s.z[s.planes[1] :]
    ks = s.planes[2] - s.planes[1]
    if wire is None:
        wire = Wire(length_mm=s.a.span[1] * 2, cells=s.a.span[1] * 20, torr=torr)
    if temp is None:
        temp, _ = wire.steady()
    if (
        abs(1e3 * wire.diameter - s.a.width) > 1.0e-6
        or abs(wire.length_mm - 2 * s.a.span[1]) > 1.0e-6
    ):
        raise ValueError("wire does not match field")
    T = np.interp(y, wire.x * 1000, temp)
    cdf = cumulative_trapezoid(emission(T, barrier), x=y, initial=0)
    length = cdf[-1]
    cdf /= length
    starts = (
        np.flatnonzero(s.filaments).astype(np.int32).reshape(s.a.centers.shape)[group]
    )
    out = np.empty((n, 14))
    gas = data(folder)[0]
    assert (
        phi.shape == (len(z), len(y), len(x))
        and phi.dtype == np.float64
        and phi.flags.c_contiguous
    )
    assert gas.shape == (32001, 15) and len(starts) > 0 and 0 <= torr <= 100 and n > 0
    rv = sampler(folder)(
        n,
        seed,
        torr,
        stop,
        gas.ctypes.data,
        phi.ctypes.data,
        len(x),
        len(y),
        len(z),
        s.h,
        x.ctypes.data,
        z.ctypes.data,
        s.filaments.ctypes.data,
        ks,
        starts.ctypes.data,
        len(starts),
        cdf.ctypes.data,
        T.ctypes.data,
        out.ctypes.data,
        s.side,
        s.roof - s.planes[1],
    )
    if rv or not np.all(np.isfinite(out)) or np.any(out[:, 6] == 4):
        raise ArithmeticError(
            f"tracker status {rv}, failed paths {np.sum(out[:, 6] == 4)}"
        )
    out[:, [4, 13]] *= NS
    out[:, [1, 8]] += y[0]
    if not s.a.vertical:
        out[:, [0, 1, 7, 8]] = out[:, [1, 0, 8, 7]]
    return out, length


@lru_cache(maxsize=1)
def glyphs():
    return outlines()


def local(d):
    return ((d % 5 - 2) * 12, 8.6 if d < 5 else -8.6)


def image_stats(digit, xs, ys, weights):
    g = glyphs()[digit]
    a, b = local(digit)
    wc = shapely.intersects_xy(g, xs, ys)
    m = np.histogram2d(
        ys - b, xs - a, bins=(144, 120), range=[(-7.2, 7.2), (-6, 6)], weights=weights
    )[0]
    return wc, m


def measure(folder, s, out, digit, length):
    n = len(out)
    codes = out[:, 6].astype(int)
    take = (codes >= 6) & (codes < 16)
    x, y, z = out[take, :3].T
    along = x if s.a.vertical else y
    visible = abs(along[:, None] - s.a.centers.ravel()).min(axis=1) > s.a.width * 0.5
    visible |= z > s.a.gap + s.a.width
    if s.a.lip:
        visible &= (z > s.a.floor + s.a.gauge) | (abs(y) < s.lip)
    w = data(folder)[1][codes[take]] * visible
    wc, m = image_stats(digit, x, y, w)
    quality = image_quality(digit, m / n, w.sum() / n)
    counts = np.bincount(codes, minlength=18)
    g = glyphs()[digit]
    near = shapely.intersects_xy(g.buffer(0.25), x, y)
    others = []
    windows = []
    for j in range(10):
        a, b = local(j)
        windows.append(w[(abs(x - a) < 6) & (abs(y - b) < 7.2)].sum())
        others.append(w[shapely.intersects_xy(glyphs()[j], x, y)].sum())
    core = others[digit] / n
    sem = np.sqrt(max(0, (w[wc] @ w[wc] / n - core**2) / (n - 1)))
    return dict(
        digit=digit,
        n=n,
        events=int(take.sum()),
        ion=int(counts[17]),
        error=out[:, 11].max(),
        retainer=float(np.mean(codes == 18)),
        returned=counts[1] / n,
        base=counts[0] / n,
        escape=counts[2] / n,
        late=counts[3] / n,
        ns=out[:, 4].mean(),
        mid=out[:, 13].mean(),
        length=length,
        area=g.area,
        core=core,
        sem=sem,
        visible=w.sum() / n,
        **quality,
        others=np.array(others) / n,
        windows=np.array(windows) / n,
        near=w[near].sum() / max(1.0e-14, w.sum()),
    ), m / n
