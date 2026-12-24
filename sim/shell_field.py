"""Concentric dielectric vessel with an off-axis floating metal sphere.

Surface functions are expanded in real spherical harmonics, orthonormal for
dOmega/(4 pi), so the constant coefficient of charge is the net charge.
Millimetres, picofarads, picocoulombs, volts and picojoules throughout.
Azimuth m denotes the cosine term. Reflection in the motion plane eliminates
sine terms for the electrode pair and the on-track patch.
"""

from dataclasses import dataclass
from functools import lru_cache
import numpy as np
from scipy.constants import epsilon_0
from scipy.special import gammaln
from scipy.linalg import cho_factor, cho_solve

EPS = epsilon_0 * 1e9  # pF/mm
LENGTH = 2.362578732
VOLUME = 5.217871972


@dataclass(frozen=True)
class Vessel:
    a: float = (3 * VOLUME / (4 * np.pi)) ** (1 / 3)
    orbit: float = LENGTH
    gap: float = 0.05
    wall: float = 0.3
    glass: float = 4.6
    liquid: float = 1.0
    outside: float = 1.0

    @property
    def inside(self):
        return self.orbit + self.a + self.gap

    @property
    def radius(self):
        return self.inside + self.wall

    @property
    def unit(self):
        return 4 * np.pi * EPS * self.inside

    def __post_init__(self):
        if (
            min(self.a, self.gap, self.wall, self.glass, self.liquid, self.outside) <= 0
            or self.orbit < 0
        ):
            raise ValueError("Positive clearances and permittivities required")


def shell(v, n):
    """Condense the glass and exterior into the inside single-layer operator Y,
    outer-to-inner regular field B*Y, exterior capacitance D-B²Y, and the
    image kernel Z. Includes the field from the outer surface to infinity."""
    ell = np.arange(n + 1)
    h = 2 * ell + 1
    rho = v.inside / v.radius
    r = rho**h
    scale = v.glass / (1 - r)
    a = scale * (ell + 1 + ell * r)
    b = scale * h * rho**ell
    d = (scale * (ell + (ell + 1) * r) + v.outside * (ell + 1)) / rho
    y = 1 / (a + v.liquid * ell)
    return y, b * y, d - b * b * y, 1 / (v.liquid * h) - y


def shift(v, m, n, lmax):
    """Translate incident waves normalized on the inner wall onto drop radius a.
    Rows n=m..n, columns l=m..lmax. The transpose maps source moments back."""
    i = np.arange(m, n + 1)[:, None]
    ell = np.arange(m, lmax + 1)[None, :]
    if v.orbit == 0:
        return (i == ell) * (v.a / v.inside) ** i
    delta = np.maximum(ell - i, 0)
    logs = 0.5 * (
        np.log((2 * ell + 1) / (2 * i + 1))
        + gammaln(ell + m + 1)
        - gammaln(i + m + 1)
        + gammaln(ell - m + 1)
        - gammaln(i - m + 1)
    )
    logs -= gammaln(delta + 1)
    logs += i * np.log(v.a / v.inside) + delta * np.log(v.orbit / v.inside)
    return np.exp(np.where(ell >= i, logs, -np.inf))


@dataclass
class Block:
    m: int
    t: np.ndarray
    a: np.ndarray
    inv: np.ndarray
    drive: np.ndarray
    weight: np.ndarray

    def induced(self, field, q=1.0):
        """Return sphere moments in pC divided by unit capacitance.
        field is the regular field at R from the wall and outer electrodes.
        q is prescribed in the same normalized units."""
        src = self.drive[:, None] * q if field.ndim == 2 else self.drive * q
        return src - self.inv @ (self.t @ field)


@lru_cache(maxsize=80)
def radial(v, order=34, cut=155, max_m=20, open_surface=False):
    if order > cut or min(order, max_m) < 0:
        raise ValueError("Invalid angular cutoff")
    y, b, d, z = shell(v, cut)
    if open_surface:
        y = y + b * b / d
        z = z - b * b / d
        b = b / d
    blocks = []
    for m in range(min(max_m, order) + 1):
        t = shift(v, m, order, cut)
        n = np.arange(m, order + 1)
        a = np.diag(v.inside / (v.a * v.liquid * (2 * n + 1))) - (t * z[m:]) @ t.T
        inv = np.zeros_like(a)
        free = int(m == 0)
        if len(a) > free:
            inv[free:, free:] = cho_solve(
                cho_factor(a[free:, free:]), np.eye(len(a) - free)
            )
        drive = np.zeros(len(a))
        if m == 0:
            drive[0] = 1
            drive -= inv @ a[:, 0]
        blocks.append(Block(m, t, a, inv, drive, drive @ t))
    return (y, b, d, z), blocks


def zonal(angle, lmax, mm):
    """Expansion of P_l(n dot e) in the frame tilted by signed angle.
    z[m,l] = Y_lm(e) / sqrt(2l+1), Y_11 positive on the x axis."""
    x = np.cos(angle)
    s = np.sin(angle)
    z = np.zeros((mm + 1, lmax + 1))
    z[0, 0] = 1.0
    for m in range(mm + 1):
        if m:
            z[m, m] = (
                z[m - 1, m - 1] * s * (1 if m == 1 else np.sqrt((2 * m - 1) / (2 * m)))
            )
        if m < lmax:
            z[m, m + 1] = np.sqrt(2 * m + 1) * x * z[m, m]
    for ell in range(2, lmax + 1):
        stop = min(ell - 1, mm + 1)
        j = np.arange(stop)
        z[:stop, ell] = (
            (2 * ell - 1) * x * z[:stop, ell - 1]
            - np.sqrt((ell - 1) ** 2 - j * j) * z[:stop, ell - 2]
        ) / np.sqrt(ell * ell - j * j)
    return z


def rotation(angle, lmax, mm, cols):
    """Real cosine part of rotation about y for m<=mm, source order<=cols.
    Columns after the zonal one follow by commuting with the generator."""
    if mm > lmax or cols > lmax:
        raise ValueError("Azimuth exceeds degree")
    a = np.zeros((cols + 1, mm + 1, lmax + 1))
    stop = min(mm + cols, lmax)
    prev = zonal(angle, lmax, stop)
    a[0] = prev[: mm + 1]
    if not cols:
        return a
    ell = np.arange(lmax + 1)
    j = np.arange(stop + 1)[:, None]
    g = np.sqrt(np.maximum((ell - j) * (ell + j + 1), 0)) * 0.5
    g[0] *= np.sqrt(2)
    before = np.zeros_like(prev)
    for k in range(cols):
        t = g[k - 1] * before if k else np.zeros_like(prev)
        t[1:] += g[:-1] * prev[:-1]
        t[:-1] -= g[:-1] * prev[1:]
        t[:, k + 1 :] /= g[k, k + 1 :]
        t[:, : k + 1] = 0
        a[k + 1] = t[: mm + 1]
        before, prev = prev, t
    return a


def grad(series):
    """Derivative of a real harmonic coefficient vector under a y rotation."""
    m = np.arange(series.shape[0])[:, None]
    ell = np.arange(series.shape[1])[None, :]
    g = np.sqrt(np.maximum((ell - m) * (ell + m + 1), 0)) * 0.5
    g[0] *= np.sqrt(2)
    out = np.zeros_like(series)
    out[1:] = g[:-1] * series[:-1]
    out[:-1] -= g[:-1] * series[1:]
    return out


def diffuse(v, sd, cut):
    """Unit positive patch on r=inside, proportional to exp(kappa*(cos(t)-1)).
    sd sets the area 2*pi*sd^2 on the sphere up to an exponential correction."""
    from scipy.special import ive

    if sd <= 0:
        raise ValueError("Invalid patch width")
    k = (v.inside / sd) ** 2
    ell = np.arange(cut + 1)
    c = np.sqrt(2 * ell + 1) * ive(ell + 0.5, k) / ive(0.5, k)
    return c


@dataclass
class Ideal:
    stiffness: float
    slope_norm: float
    force: float
    potential: float
    tip: float
    near: float
    weights: np.ndarray
    voltage: np.ndarray
    energy: float


def optimum(v, patch=-1.0, angle=0.0, sd=0.4, order=42, cut=198, ms=22):
    """Full grounded boundary. Exact variational optimum in the retained basis.
    Sources are 1 pC on the sphere and patch pC fixed at angle minus the sphere
    angle. Return short-port tangential force in nN, local stiffness per pC²
    in micro-N/m, potentials in V and field at the apex in V/mm."""
    (y, b, d, _), blocks = radial(v, order, cut, ms)
    mm = len(blocks) - 1
    p = zonal(angle, cut, mm) * (patch * diffuse(v, sd, cut))
    dp = grad(p)
    induced = np.zeros_like(p)
    delta = np.zeros_like(p)
    tip = 0.0
    k = 0
    voltage = 0.0
    for block in blocks:
        m = block.m
        sheet = block.induced(y[m:] * p[m, m:])
        induced[m, m:] = sheet @ block.t
        delta[m, m:] = block.t.T @ (block.inv @ (block.t @ (y[m:] * dp[m, m:])))
        if not m:
            tip = (
                sheet
                @ np.sqrt(2 * np.arange(len(sheet)) + 1)
                / (4 * np.pi * EPS * v.liquid * v.a**2)
            )
            voltage = ((block.a @ sheet)[0] + block.t[0] @ (y * p[0])) / v.unit
    weights = b * (grad(induced) + delta) / v.orbit
    f = np.zeros_like(weights)
    for block in blocks:
        m = block.m
        # Woodbury inverse: the whole surface may exchange charge with the
        # chosen voltage pattern. Only the sphere total must be conserved.
        t = block.t * b[m:] / d[m:]
        a = block.a + (t * d[m:]) @ t.T
        nz = int(m == 0)
        g = weights[m, m:]
        f[m, m:] = g / d[m:] - t[nz:].T @ np.linalg.solve(a[nz:, nz:], t[nz:] @ g)
        k += g @ f[m, m:]
    force = np.sum(induced * y * dp) / (v.orbit * v.unit)
    outer = induced + p
    phi = y * outer / v.unit
    near = np.sqrt(2 * np.arange(len(y)) + 1) @ phi[0]
    energy = 0.5 * (voltage + np.sum(phi * p))
    return Ideal(
        k / v.unit,
        np.linalg.norm(weights),
        force,
        voltage,
        tip,
        near,
        weights,
        f,
        energy,
    )
