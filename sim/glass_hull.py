"""Bound a metal contact of unknown local gap and oxide thickness.

At a single reflection both Fresnel coefficients are bilinear rational
functions of x=exp(-2 |kz_air| gap) and u=tan(kz_oxide thickness). Clearing
a common divisor before squaring yields a biquartic homogeneous form for
the Stokes vector. Positive Bernstein weights enclose the *continuous*
rectangle for each ray even when two adjacent rays see different layers.
"""

from math import comb

import numpy as np

from .glass_edge import N, WAVELENGTH, alloy
from .glass_phase import family

T = np.arange(5) / 4
INVERSE = np.linalg.inv(
    np.array([[comb(4, i) * (1 - x) ** (4 - i) * x**i for i in range(5)] for x in T])
)


def factors(angle, index, wave=WAVELENGTH, glass=N):
    k0 = 2 * np.pi / wave
    side2 = (glass * np.sin(np.deg2rad(angle))) ** 2
    indices = (glass, 1.0, index, alloy(wave))
    kz = [np.sqrt(np.asarray(n, dtype=complex) ** 2 - side2) for n in indices]
    if np.any(kz[1].imag <= 0) or np.any(kz[2].real <= 0) or index.imag != 0:
        raise ValueError("evanescent air and transparent propagating oxide needed")
    parts = []
    for mode in ("s", "p"):
        y = kz if mode == "s" else [k / (n * n) for k, n in zip(kz, indices)]
        parts.append([(a - b) / (a + b) for a, b in zip(y, y[1:])])
    return k0 * kz[1].imag, k0 * kz[2].real, parts


def sp(parts, x, u):
    """Fresnel numerators and denominators (s,p); x,u may vary by ray."""
    out = []
    for a, b, c in parts:
        j, k = 1 - 1j * u, c * (1 + 1j * u)
        top = x * (b * j + k)
        bottom = j + b * k
        out.append((a * bottom + top, bottom + a * top))
    return out


def hull(spot, gap=(0.0, 3.0), oxide=(3.0, 3.0), index=1.82):
    """Return vertices of an outer convex hull, shape (3, vertices, rays)."""
    g0, g1 = gap
    h0, h1 = oxide
    k, m, parts = factors(
        spot.pair.ray.angle, index, spot.pair.ray.wave, spot.pair.ray.index
    )
    if not (0 <= g0 <= g1 and 0 <= h0 <= h1 and max(m) * h1 < np.pi / 2):
        raise ValueError("thickness")
    x0, x1 = np.exp(-2 * k * g0), np.exp(-2 * k * g1)
    u0, u1 = np.tan(m * h0), np.tan(m * h1)

    def samples(lo, hi, fixed):
        return [lo] if fixed else [(1 - v) * lo + v * hi for v in T]

    grid = []
    for x in samples(x0, x1, g0 == g1):
        row = []
        for u in samples(u0, u1, h0 == h1):
            (s, d), (p, e) = sp(parts, x, u)
            # Multiply both polarizations by d*e before taking Stokes.
            f = [a * v / b for a, b, v in zip(spot.path, spot.factor, (s * e, p * d))]
            S = spot.pair.stokes(*f, spot.polarizer, spot.phase)
            row.append(np.vstack((S[:3], abs(d * e) ** 2)))
        grid.append(row)
    z = np.array(grid)
    if g1 > g0:
        z = np.einsum("ij,jkln->ikln", INVERSE, z)
    if h1 > h0:
        z = np.einsum("ij,kjln->kiln", INVERSE, z)
    weights = z[:, :, 3]
    if weights.min() <= 1e-14:
        raise ArithmeticError("subdivide the rectangle")
    h = z[:, :, :3] / weights[:, :, None, :]
    return np.moveaxis(h, 2, 0).reshape(3, -1, len(k)) - spot.dry[:3, None, :]


def continuous(spot, radii, edges=(0.0, 3.0), oxide=(3.0, 3.0)):
    if len(edges) < 2 or np.any(np.diff(edges) <= 0):
        raise ValueError("increasing gap bounds")
    c = np.concatenate(
        [hull(spot, g, oxide) for g in zip(edges[:-1], edges[1:])], axis=1
    )
    return family(spot, c, radii)


def bearings():
    # Integer normals keep the map small and exactly reproducible in JS.
    i = np.array(
        [
            0,
            15,
            30,
            45,
            55,
            60,
            65,
            70,
            75,
            80,
            85,
            88,
            90,
            93,
            96,
            99,
            102,
            106,
            110,
            115,
            120,
            130,
            140,
            150,
            160,
            170,
        ]
    )
    t = np.unique(np.r_[i, np.arange(20, 65, 0.75)])
    w = np.c_[np.cos(np.deg2rad(t)), np.sin(np.deg2rad(t))]
    return np.rint(w * 10000 / np.sum(abs(w), axis=1)[:, None]).astype(int)


def bracket(y, values):
    """Upper roots from convex chords. Supports must strictly decrease."""
    if (
        (np.diff(values, axis=0) >= 0).any()
        or values[0].min() < 0
        or values[-1].max() > 0
    ):
        raise ArithmeticError("polarization bound or nonpositive intensity")
    i = (values >= 0).sum(axis=0).clip(1, len(y) - 1)
    j = np.arange(len(i))
    a, b = values[i - 1, j], values[i, j]
    return y[i - 1] + (y[i] - y[i - 1]) * a / (a - b)


def limits(p, w, y=None):
    """Outer bounds on w.(Q,U)/S0 in each radius cell.

    All rays reaching the inner radius are wet. Use every intervening prefix up to the
    outer radius. Taking a maximum over
    vertices is exact on the hull for linear functionals. Its sum is a
    convex function of the trial ratio z. A secant between two z values
    overestimates it and hence also upper bounds the zero crossing.
    """
    if y is None:
        y = np.r_[-2.0, -0.8, np.arange(-12, 13) * 0.05, 0.8, 2.0]
    count = p.count
    hi = count[1:]
    d, q, u = p.changes
    t = q * w[0] + u * w[1]
    dry = w[0] * p.dry[1] + w[1] * p.dry[2]
    values = []

    def pref(h):
        # Include both endpoints. Duplicate counts give a one-point range.
        a = np.r_[0.0, np.cumsum(h)]
        return np.maximum(np.maximum.reduceat(a, count)[:-1], a[hi])

    for z in y:
        a = dry - z * p.dry[0]
        f = t - z * d
        values.append([pref(f.max(axis=0)) + a, pref(-f.min(axis=0)) - a])
    H = np.array(values)
    upper = bracket(y, H[:, 0])
    lower = -bracket(-y[::-1], H[::-1, 1])
    if np.any(upper < lower - 1e-11):
        raise ArithmeticError("inverted interval")
    return np.array([lower, upper])


def atlas(p, axes=None, scale=1000000, knots=None):
    if axes is None:
        axes = bearings()
    if not np.all(np.abs(axes).sum(axis=1) == 10000):
        raise ValueError("normals")
    # Each Stokes denominator must be positive regardless of wetness choice.
    if p.dry[0] + np.minimum(0.0, p.changes[0].min(axis=0)).sum() <= 1e-8:
        raise ArithmeticError("vanishing power")
    boxes = np.array([limits(p, w / 10000, knots) for w in axes])
    boxes[:, 0] = np.floor(boxes[:, 0] * scale - 1e-4)
    boxes[:, 1] = np.ceil(boxes[:, 1] * scale + 1e-4)
    return boxes.astype(int)


def match(boxes, axes, obs, error=0.001, scale=1000000):
    center = axes @ obs / 10000
    return np.all(
        (boxes[:, 0] / scale - error <= center[:, None])
        & (center[:, None] <= boxes[:, 1] / scale + error),
        axis=0,
    )


def interval(radii, mask):
    indices = np.flatnonzero(mask)
    if not indices.size:
        return None
    return (float(radii[indices[0]]), float(radii[indices[-1] + 1]), len(indices))
