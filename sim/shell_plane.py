"""A planar cross-check. Infinite film between half spaces, two finite
circular pickup disks, a Gaussian glass charge and one floating conductor.
No spherical-shell translation or artificial outer box is used here.
The Fourier integrals include fringing into both half spaces.
"""

from dataclasses import dataclass
from functools import lru_cache
import numpy as np
from scipy.special import jv, spherical_jn, roots_legendre, gammaln
from scipy.linalg import solve
from .shell_field import EPS, zonal
from .shell_surface import Cell


@dataclass(frozen=True)
class Quad:
    tail: float = 37.0
    cross: float = 72.0
    panel: int = 24
    refinement: float = 1.0


@lru_cache(maxsize=12)
def mesh_k(end, span, quad):
    # Piecewise Gauss integration. At least one panel every 2*n radians.
    n = quad.panel
    x, w = roots_legendre(n)
    count = max(4, int(np.ceil(end * span * quad.refinement / (1.97 * n))))
    dx = end / count
    k = dx * (np.arange(count)[:, None] + 0.5 + 0.5 * x)
    return k.ravel(), np.tile(w * dx / (4 * np.pi * EPS), count)


def transfer(v, k):
    """Surface single-layer coefficients (inner, through, outer).
    Written with decaying exponentials so both k=0 and k=inf are regular."""
    z = np.exp(-k * v.wall)
    a = v.glass
    b = v.liquid
    c = v.outside
    det = (a + b) * (a + c) - (a - b) * (a - c) * z * z
    return (
        (a + c + (a - c) * z * z) / det,
        2 * a * z / det,
        (a + b + (a - b) * z * z) / det,
    )


def disk(ka, options):
    """Legendre modes on the two faces of a unit hemisphere projected onto
    a disk. Inverse square root edge weight. Only m=0,j=0 carries charge."""
    az = options.az
    size = 2 * options.deg + az
    y = zonal(0.5 * np.pi, size, az)
    m = np.arange(az + 1)[:, None]
    j = np.arange(options.deg + 1)
    ell = m + 2 * j
    scales = np.sqrt(2 * ell + 1) * y[m, ell] * (-1.0) ** j
    radial = spherical_jn(np.arange(size + 1)[:, None], ka)
    return radial[ell] * scales[:, :, None], ell, scales


@lru_cache(maxsize=25)
def plates(v, pair, opts, quad):
    a = pair.arc
    sep = 2 * a + pair.space
    if min(a, pair.space) <= 0:
        raise ValueError("Electrodes must not touch")
    # Homogeneous medium: same-parity spherical Bessel products integrate
    # exactly on [0,infinity). For the other disk use a smooth taper
    # beyond k=K/2 where all optical paths exceed the separation of edges.
    edge = quad.cross / pair.space
    end = max(edge, quad.tail / (2 * v.wall))
    k, w = mesh_k(end, sep + 2 * a, quad)
    d = transfer(v, k)[2]
    base = 1 / (v.glass + v.outside)
    mu = np.clip(2 * k / edge - 1, 0.0, 1.0)
    keep = 1 - ((126 - 420 * mu + 540 * mu**2 - 315 * mu**3 + 70 * mu**4) * mu**5)
    delta = d - base
    amp, ell, scale = disk(k * a, opts)
    n = amp.shape[0] * amp.shape[1]
    static = np.zeros((2 * n, 2 * n))
    wgt = (delta + keep * base) * w
    js = jv(np.arange(2 * opts.az + 1)[:, None], -k * sep)
    for m in range(opts.az + 1):
        r = slice(m * (opts.deg + 1), (m + 1) * (opts.deg + 1))
        avg = 0.5 if m else 1.0
        diag = base * scale[m] ** 2 / (4 * EPS * a * (2 * ell[m] + 1))
        static[r, r] = avg * ((amp[m] * (delta * w)) @ amp[m].T + np.diag(diag))
        for i in range(opts.az + 1):
            c = slice(i * (opts.deg + 1), (i + 1) * (opts.deg + 1))
            first = js[abs(m - i)] * (1 if m >= i else (-1) ** (i - m))
            t = 0.5 * (first + (-1) ** i * js[m + i])
            static[:n, n:][r, c] = (amp[m] * (wgt * t)) @ amp[i].T
    static[n:, n:] = static[:n, :n]
    static[n:, :n] = static[:n, n:].T
    f = np.delete(np.eye(2 * n), n, axis=1)
    f[n, 0] = -1
    project = f @ solve(f.T @ static @ f, f.T, assume_a="pos")
    return static, project


def radiation(k, v, ell, m):
    """Fourier projection of cosine multipoles of unit total measure
    at the bottom of the metal drop. Factor (-i)^m cos(m phi) removed."""
    weight = 0.5 * (gammaln(ell - m + 1) + gammaln(ell + m + 1) + np.log(2 * ell + 1))
    return np.exp(
        ell[:, None] * np.log(k * v.a) - (v.a + v.gap) * k - weight[:, None]
    ) * (1 if m == 0 else np.sqrt(2))


def gaussian(k, sd):
    return np.exp(-0.5 * (k * sd) ** 2)


@lru_cache(maxsize=10)
def radial_plane(v, pair, mesh, sd, quad):
    opts = mesh.modes
    limit = (opts.order + quad.tail + np.sqrt(opts.order) * 6) / (v.a + v.gap)
    end = max(limit, 10 / sd)
    k, w = mesh_k(
        end, max(4 * v.a, 2 * pair.arc + pair.space + v.a + v.gap + sd * 2), quad
    )
    a, b, d = transfer(v, k)
    data = disk(k * pair.arc, opts)[0]
    pm = gaussian(k, sd)
    tab = []
    for m in range(0, opts.ms + 1, 1 + mesh.even):
        ell = np.arange(m, opts.order + 1)
        f = radiation(k, v, ell, m)
        reg = (f * (w * (a - 0.5 / v.liquid) * (0.5 if m else 1))) @ f.T
        tab.append((m, f, reg))
    return k, w, a, b, pm, data, tab


def angular_table(k, max_m, dx):
    if dx == 0:
        js = np.zeros((max_m + 1, len(k)))
        js[0] = 1
        return js
    return jv(np.arange(max_m + 1)[:, None], k * dx)


def plane_map(v, pair, mesh, theta, patch, sd, quad):
    opts = mesh.modes
    k, w, y, b, pm, p, waves = radial_plane(v, pair, mesh, sd, quad)
    static, project = plates(v, pair, opts, quad)
    n = len(static) // 2
    size = sum(len(t[1]) for t in waves)
    h = np.zeros((size + 1, size + 1))
    e = np.zeros((size + 1, 2 * n))
    h[-1, -1] = np.dot(pm * y * w, pm)
    centre = pair.arc + 0.5 * pair.space
    x = theta * v.orbit
    xp = patch * v.orbit
    patch_j = angular_table(k, opts.ms, xp - x)
    for j0, xd in enumerate([centre, -centre]):
        js = angular_table(k, opts.ms + opts.az, xd - x)
        pj = angular_table(k, opts.az, xp - xd)
        base = j0 * n
        e[-1, base : base + n] = (p @ (pj * pm * b * w)[:, :, None]).reshape(-1)
        start = 0
        for m, f, reg in waves:
            stop = start + len(f)
            if not j0:
                h[start:stop, start:stop] = reg
                h[-1, start:stop] = h[start:stop, -1] = f @ (w * pm * y * patch_j[m])
            for j in range(opts.az + 1):
                first = js[abs(m - j)] * (1 if m >= j else (-1) ** (j - m))
                weight = 0.5 * (first + (-1) ** j * js[m + j])
                c = base + j * (opts.deg + 1)
                e[start:stop, c : c + opts.deg + 1] = f @ (p[j] * (weight * b * w)).T
            start = stop
    to_cap = -project @ e.T
    return (h + e @ to_cap) * v.unit, to_cap[0], project[0, 0]


class Plane(Cell):
    def __init__(self, *args, quad=Quad(), **options):
        self.quad = quad
        super().__init__(*args, **options)

    def model(self, v, pair, mesh, theta, patch, sd):
        return plane_map(v, pair, mesh, theta, patch, sd, self.quad)

    def reflection(self, angle):
        from dataclasses import replace

        full = replace(self.mesh, even=False, phi=2 * self.mesh.phi)
        return Plane(
            self.v,
            self.pair,
            self.sd,
            self.wall,
            full,
            self.gamma,
            angle,
            quad=self.quad,
        )
