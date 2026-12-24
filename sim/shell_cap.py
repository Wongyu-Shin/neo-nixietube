"""Two isolated spherical metal patches on the outside of a dielectric vessel.
A cap basis includes the inverse square root edge singularity. Static self
and mutual integrals use higher angular orders than moving source terms."""

from dataclasses import dataclass
from functools import lru_cache
import numpy as np
from scipy.special import gammaln
from .shell_field import shell, rotation, radial, diffuse, zonal


@dataclass(frozen=True)
class Pair:
    arc: float = 1.0
    space: float = 0.40

    def angles(self, v):
        if (
            min(self.arc, self.space) <= 0
            or 2 * self.arc + self.space / 2 >= np.pi * v.radius
        ):
            raise ValueError("Electrodes overlap")
        return self.arc / v.radius, (self.arc + 0.5 * self.space) / v.radius


@lru_cache(maxsize=20)
def moments(angle, cut, az, deg):
    """(azimuth m, radial polynomial j, harmonic degree l).
    Edge coordinate u in [0,1] with cos(theta)=c+(1-c)*u², c=cos(angle).
    Area density is proportional to P_2j(u)/u, times
    (tan(theta/2)/tan(angle/2))^m sqrt(2) cos(m phi) for m>0.
    The Jacobian cancels 1/u. Integrating u^(2j) first gives a Jacobi
    polynomial. The net charge is exactly the m=0, j=0 coefficient."""
    if not 0 < angle < np.pi or cut < az or min(deg, az) < 0:
        raise ValueError("Bad cap basis")
    ell = np.arange(cut + 1)
    m = np.arange(az + 1)[:, None, None]
    j = np.arange(deg + 1)[:, None]
    k = np.maximum(ell - m, 0)
    alpha = m + j + 0.5
    beta = m - j - 0.5
    logscale = (
        0.5 * (gammaln(ell + m + 1) + gammaln(k + 1))
        + gammaln(j + 0.5)
        - gammaln(ell + j + 1.5)
    )
    amp = 0.5 * np.sqrt(2 * ell + 1) * np.exp(logscale) * (np.sin(angle) * 0.5) ** m
    z = np.cos(angle)
    poly = np.ones_like(amp)
    # Stable three-term recurrence for P_(l-m)^(alpha,beta)(z).
    for i in range(min(az + 1, cut)):
        poly[i, :, i + 1] = 0.5 * (alpha[i, :, 0] - beta[i, :, 0] + (2 * i + 2) * z)
    l0 = ell[2:]
    n = l0 - m
    denom = 2 * np.where(n > 1, n, 1) * (l0 + m) * (2 * l0 - 2)
    a = (2 * l0 - 1) * ((2 * l0) * (2 * l0 - 2) * z + alpha**2 - beta**2) / denom
    b = 2 * (n + alpha - 1) * (n + beta - 1) * 2 * l0 / denom
    for t in range(2, cut + 1):
        s = slice(None, min(t - 1, az + 1))
        poly[s, :, t] = (
            a[s, :, t - 2] * poly[s, :, t - 1] - b[s, :, t - 2] * poly[s, :, t - 2]
        )
    p = np.where(ell >= m, poly * amp, 0.0)
    # Shift to Legendre polynomials so higher axisymmetric modes are neutral.
    weights = np.zeros((deg + 1, deg + 1))
    for i in range(deg + 1):
        v = np.polynomial.legendre.leg2poly(np.eye(2 * i + 1)[-1])[::2]
        weights[i, : len(v)] = v
    data = weights @ p
    data[:, :, 0] = 0
    data[0, 0, 0] = 1.0
    return data


@dataclass(frozen=True)
class Basis:
    order: int = 34
    cut: int = 152
    ms: int = 17
    az: int = 4
    deg: int = 3
    high: int = 2048

    def __post_init__(self):
        if (
            not self.az <= self.ms <= self.order <= self.cut <= self.high
            or min(self.az, self.deg) < 0
        ):
            raise ValueError("Invalid mode cutoffs")


@lru_cache(maxsize=40)
def rigid(v, pair, opts):
    """Shell without a drop. Return the high-degree part already integrated."""
    psi, alpha = pair.angles(v)
    cut, az, deg = opts.high, opts.az, opts.deg
    _, _, d, _ = shell(v, cut)
    p = moments(psi, cut, az, deg)
    # Rows are target azimuth; columns are source azimuth.
    cross = rotation(-2 * alpha, cut, az, az).swapaxes(0, 1)
    n = (az + 1) * (deg + 1)
    strips = [slice(i * (deg + 1), (i + 1) * (deg + 1)) for i in range(az + 1)]
    static = np.zeros((2 * n, 2 * n))
    edges = np.polynomial.legendre.legvander(0, 2 * deg)[0, ::2]
    # Mean of the leading squared edge term for l>cut. The omitted self
    # contribution scales as 1/cut and is rank one for each azimuth.
    tail = (v.inside / v.radius) / (
        4 * (v.glass + v.outside) * np.sin(psi / 2) ** 2 * (cut + 1)
    )
    for m, s in enumerate(strips):
        static[s, s] = (p[m] / d) @ p[m].T + tail * np.outer(edges, edges)
        for k, t in enumerate(strips):
            static[:n, n:][s, t] = (p[m] * (cross[m, k] / d)) @ p[k].T
    static[n:, :n] = static[:n, n:].T
    static[n:, n:] = static[:n, :n]
    return static, p[:, :, : opts.cut + 1].copy()


def floating(v, opts):
    """Use prescribed outer charge. Includes the exterior air."""
    (y, b, _, _), blocks = radial(v, opts.order, opts.cut, opts.ms, True)
    return y, b, blocks


def condense(h, n):
    """Reduce to [right-cap charge, metal charge, patch charge].
    Opposite electrode charges, hence the common mode floats."""
    fixed = [0, n, -2, -1]
    free = np.delete(np.arange(2 * n), [0, n])
    mat = np.zeros((len(h), 3))
    mat[fixed] = np.array([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1]])
    if len(free):
        mat[free] = np.linalg.solve(h[np.ix_(free, free)], -h[free] @ mat)
    return mat.T @ h @ mat, mat


@dataclass
class Sample:
    matrix: np.ndarray
    pole: np.ndarray
    coefficients: np.ndarray
    common: np.ndarray
    sphere: np.ndarray | None = None

    @property
    def cap(self):
        return 1 / self.matrix[0, 0]

    @property
    def short(self):
        return -self.cap * self.matrix[0, 1:]

    @property
    def rest(self):
        return self.matrix[1:, 1:] - np.outer(self.short, self.short) / self.cap

    def clamp(self, source=(1.0, -1.0), volts=0.0):
        return np.r_[np.dot(self.short, source) + self.cap * volts, source]


def contact(v, pair, theta, patch=0.0, sd=0.4, opts=Basis(), shape=False):
    """Energy Hessian for the physically isolated pair in 1/pF.
    theta and patch are the signed angles from the gap between cap centres."""
    from .shell_field import EPS

    y, b, blocks = floating(v, opts)
    static, p = rigid(v, pair, opts)
    n = static.shape[0] // 2
    h = np.zeros((2 * n + 2, 2 * n + 2))
    h[:-2, :-2] = static
    pm = diffuse(v, sd, opts.cut)
    h[-1, -1] = np.dot(pm * y, pm)
    _, alpha = pair.angles(v)
    w = zonal(patch - theta, opts.cut, opts.ms) * pm * y
    orient = []
    for i, sign in enumerate((1, -1)):
        angle = sign * alpha
        direct = zonal(patch - angle, opts.cut, opts.az) * pm * b
        h[i * n : i * n + n, -1] = (p @ direct[:, :, None]).reshape(-1)
        orient.append(rotation(angle - theta, opts.cut, opts.ms, opts.az))
    h[-1, :-2] = h[:-2, -1]
    sphere = np.zeros((len(blocks), opts.order + 1, len(h))) if shape else None
    for m, block in enumerate(blocks):
        field = np.zeros((block.t.shape[0], len(h)))
        for i, r in enumerate(orient):
            table = (p[:, :, m:] * (r[:, m, m:] * b[m:])[:, None, :]).reshape((n, -1))
            field[:, i * n : i * n + n] = block.t @ table.T
        field[:, -1] = block.t @ w[m, m:]
        response = -block.inv @ field
        h += field.T @ response
        if sphere is not None:
            sphere[m, m:] = response
            sphere[m, m:, -2] += block.drive
        if not m:
            h[-2, -2] = block.drive @ block.a @ block.drive
            h[-2] += block.drive @ field
            h[:, -2] += block.drive @ field
            tip = response
            tip[:, -2] += block.drive
            apex = (
                np.sqrt(2 * np.arange(len(tip)) + 1)
                @ tip
                / (4 * np.pi * EPS * v.liquid * v.a**2)
            )
    reduced, mat = condense(h, n)
    common = (h[0] + h[n]) @ mat / (2 * v.unit)
    return Sample(
        reduced / v.unit,
        apex @ mat,
        mat,
        common,
        None if sphere is None else sphere @ mat,
    )
