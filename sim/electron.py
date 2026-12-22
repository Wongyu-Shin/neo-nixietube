"""Sample the first inelastic event of electrons in pure Ne at 293.15 K."""

from functools import lru_cache
from pathlib import Path
import ctypes as ct
import json

import numpy as np

from .emission import field_file

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "web/app/planar"
LAB = ROOT / "web/public/lab"
NS = 1e6 / (2 * 1.602176634e-19 / 9.1093837139e-31) ** 0.5
DENSITY = 133.32236842105263 * 1.0e-23 / (1.380649e-23 * 293.15)


@lru_cache(maxsize=2)
def sampler(folder):
    f = ct.CDLL(str(Path(folder).resolve() / "trace.so")).sample
    i, d, p = ct.c_int, ct.c_double, ct.c_void_p
    f.argtypes = [i, ct.c_uint64, i, d, d, d, p, p, i, i, i, d, d, d, p, i, p]
    f.restype = i
    return f


@lru_cache(maxsize=2)
def data(folder):
    sigma = np.fromfile(Path(folder) / "neon.bin", dtype=np.float64).reshape(32001, 15)
    spectrum = json.loads((WEB / "spectrum.json").read_text())
    weights = np.zeros(18)
    weights[6:16] = [l["lm_A"] for l in spectrum["levels"]]
    return sigma, weights


@lru_cache(maxsize=2)
def load_field(folder, digit, rows, guard, h, gap):
    with np.load(field_file(folder, digit, rows, guard, h, gap)) as f:
        return dict(f)


def run(
    folder,
    n=50000,
    v=24,
    p=4,
    seed=718327,
    mode=0,
    kt=0.09,
    stop=40.0,
    digit=-1,
    rows=0,
    guard=0.0,
    h=0.2,
    gap=1.5,
    bias=0.0,
    region="local",
    sigma=None,
    flipped=False,
):
    """Output x,y,z,K,time,elastic,event,x0,y0,K0,recoil,error,steps,midpoint integral.
    Event codes 0 base, 1 return, 2 edge, 3 timeout, 4 numeric error,
    5 3s, 6 to 15 direct 3p, 16 higher excited states, 17 ionisation.
    """
    if sigma is None:
        sigma = data(folder)[0]
    assert (
        sigma.shape == (32001, 15)
        and sigma.dtype == np.float64
        and sigma.flags.c_contiguous
    )
    assert 0 < v <= 30 and 0 <= bias <= v and 0 <= p <= 100
    potential = None
    points = None
    nx = ny = nz = 2
    size = 0
    if digit >= 0:
        f = load_field(folder, digit, rows, guard, h, gap)
        phi = (v - bias) * f["unit"] + bias * f["base"]
        select = f["emit"].copy()
        local = (abs(f["x"][None, :] - 12 * (digit % 5 - 2)) < 6) & (
            abs(f["y"][:, None] - (8.6 if digit < 5 else -8.6)) < 7.2
        )
        if region == "local":
            select &= local
        elif region == "row":
            select &= (f["y"][:, None] > 0) == (digit < 5)
        else:
            assert region == "array"
        if flipped:
            select = select[:, ::-1]
            phi = phi[:, :, ::-1].copy()
        points = np.ascontiguousarray(np.argwhere(select)[:, ::-1] * h)
        assert len(points) > 0 and phi.dtype == np.float64 and phi.flags.c_contiguous
        size = len(points)
        potential = phi.ctypes.data
        nz, ny, nx = phi.shape
    out = np.empty((n, 14))
    res = sampler(folder)(
        n,
        seed,
        mode,
        p,
        kt,
        stop,
        sigma.ctypes.data,
        potential,
        nx,
        ny,
        nz,
        h,
        gap,
        v,
        None if points is None else points.ctypes.data,
        size,
        out.ctypes.data,
    )
    assert not res and np.isfinite(out).all()
    out[:, 4] *= NS
    out[:, 13] *= NS
    if digit >= 0:
        if flipped:
            out[:, [0, 7]] = (nx - 1) * h - out[:, [0, 7]]
        out[:, [0, 7]] += f["x"][0]
        out[:, [1, 8]] += f["y"][0]
    return out


@lru_cache(maxsize=1)
def geometry():
    from cad.folio import grid, plates

    spec = json.loads((WEB / "p10.json").read_text())["choice"]
    return [face for face, _, _ in plates()], grid(
        spec["pitch"], spec["angle"], spec["shift"]
    )


def normal_projection(codes, x, y, digit, rows, weights):
    import shapely

    shapes, screen = geometry()
    face = shapes[digit]
    if rows == 0:
        blocked = shapely.intersects_xy(screen, x, y)
    else:
        centers = 8.6 + 14.4 * ((np.arange(rows) + 0.5) / rows - 0.5)
        blocked = (abs(abs(y[:, None]) - centers).min(axis=1) < 0.1) & (abs(x) < 30)
    core = shapely.intersects_xy(face, x, y)
    near = shapely.intersects_xy(face.buffer(0.25), x, y)
    return weights[codes] * (~blocked), core, near, face.area


def measure(folder, out, digit=-1, rows=0):
    n = len(out)
    code = out[:, 6].astype(int)
    counts = np.bincount(code, minlength=18)
    w = data(folder)[1]
    photons = (code >= 6) & (code < 16)
    identified = code[photons]
    y = w[identified]

    def stats(values):
        mean = values.sum() / n
        se = np.sqrt(max((values @ values / n - mean**2) / (n - 1), 0.0))
        return float(mean), float(se)

    flux, se = stats(y)
    result = dict(
        samples=n,
        counts=counts.tolist(),
        first3p=int(photons.sum()),
        flux=flux,
        sem=se,
        maxError=out[:, 11].max(),
        elastic=out[:, 5].mean(),
        recoil=out[:, 10].mean(),
    )
    assert not counts[4] and result["maxError"] < 1.0e-6
    if digit < 0:
        return result, None
    x, y, z = out[photons, :3].T
    visible, core, near, area = normal_projection(identified, x, y, digit, rows, w)
    front, dfront = stats(visible)
    target, dt = stats(visible * core)
    edge, de = stats(visible * near)
    cx, cy = 12 * (digit % 5 - 2), 8.6 if digit < 5 else -8.6
    m = np.histogram2d(
        y - cy, x - cx, bins=(144, 120), range=[(-7.2, 7.2), (-6, 6)], weights=visible
    )[0]
    # Flux per ampere per 0.10 x 0.10 mm bin. Blur is applied for the
    # small image only. No blur enters the count or the shape overlap.
    result.update(
        front=front,
        frontSem=dfront,
        core=target,
        coreSem=dt,
        near=edge,
        nearSem=de,
        area=area,
        medianZ=float(np.median(z)) if len(z) else None,
        inFrame=m.sum() / n,
        inCore=int(np.count_nonzero((visible > 0) & core)),
    )
    return result, m / n


def analytic_plane(folder, p, v, gap=1.5):
    """No elastic events, zero initial velocity. Integrate the hazards."""
    sigma = data(folder)[0][: round(1000 * v), 2:]
    tau = sigma * (p * DENSITY * gap / (1000 * v))
    total = tau.sum(axis=1)
    survival = np.exp(-np.cumsum(np.r_[0.0, total]))
    weight = -np.expm1(-total) * survival[:-1] / np.where(total == 0, 1.0, total)
    return np.r_[survival[-1], np.zeros(4), weight @ tau]


@lru_cache(maxsize=10)
def raster(digit):
    import shapely

    face = geometry()[0][digit]
    x, y = 12 * (digit % 5 - 2), 8.6 if digit < 5 else -8.6
    return shapely.intersects_xy(
        face,
        x + 0.1 * (np.arange(120)[None, :] - 59.5),
        y + 0.1 * (np.arange(144)[:, None] - 71.5),
    )


def image_quality(digit, raw, front, width=0.25):
    """Projected overlap with a uniformly illuminated ideal glyph."""
    from scipy.ndimage import gaussian_filter

    mask = raster(digit)
    ideal = gaussian_filter(mask.astype(float), width / 0.1, mode="constant")
    ideal /= mask.sum()
    obs = gaussian_filter(raw, width / 0.1, mode="constant")
    overlap = np.sum(np.sqrt(ideal * obs)) ** 2
    return dict(
        match=overlap / front if front else 0.0,
        weighted=overlap,
        covered=float(np.mean(obs[mask] > front / mask.sum() * 0.20)),
        p10=np.quantile(obs[mask], 0.10) * mask.sum() / front if front else 0.0,
        p90=np.quantile(obs[mask], 0.90) * mask.sum() / front if front else 0.0,
    )


def snapshots(folder, group):
    for file in sorted(Path(folder).glob(group + "-*.json")):
        entry = json.loads(file.read_text())
        c = entry["config"]
        r = entry["result"]
        if c["digit"] >= 0:
            r.update(
                image_quality(c["digit"], np.load(file.with_suffix(".npy")), r["front"])
            )
        yield c, r
