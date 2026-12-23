"""A slotted guard is avoided with a continuous conducting diaphragm.

SI inside the solver. The central disk (boss) translates and tilts as a
rigid solid. The unloaded annulus is isotropic, flat and homogeneous with
prescribed uniform, tensile or zero membrane stress. This linear response
is about the observed working position. Gravity is in the plane of the
foil for the nominal mount. No initial curvature, creep or contact.
"""

from dataclasses import dataclass, replace
from functools import lru_cache
import numpy as np
from scipy import linalg

GRAVITY = 9.80665
MG = GRAVITY * 1e-6
EPS = 8.8541878188e-12
MU = 1.82e-5
TAU = 2 * np.pi


@dataclass(frozen=True)
class Device:
    a: float = 0.008  # radius of central boss
    b: float = 0.012  # inner clamp radius
    rim: float = 0.013  # atmospheric vent at exterior of sample
    t: float = 10e-6
    young: float = 193e9
    nu: float = 0.29
    rho: float = 7900.0
    stress: float = 0.5e6
    plate: float = 0.0003
    glue: float = 2.0e-5
    gap: float = 70e-6  # rear readout gap at mechanical zero
    read: float = 0.005
    cal_a: float = 0.0054
    cal_b: float = 0.0075

    @property
    def disk_mass(self):
        return (
            np.pi
            * self.a**2
            * (7900 * self.plate + self.rho * self.t + 1200 * self.glue)
        )

    @property
    def moment_arm(self):
        # Vertical force through the centre of mass of the moving stack.
        w = self.t / 2
        return (
            np.pi
            * self.a**2
            * (
                7900 * self.plate * (w + self.glue + self.plate / 2)
                + 1200 * self.glue * (w + self.glue / 2)
            )
        )

    @property
    def bend(self):
        return self.young * self.t**3 / (12 * (1 - self.nu**2))

    @property
    def tension(self):
        return self.stress * self.t

    def resized(self, **kwargs):
        return replace(self, **kwargs)


@lru_cache(maxsize=6)
def gauss(n=6):
    x, w = np.polynomial.legendre.leggauss(n)
    return (x + 1) / 2, w / 2


def hermite(x):
    return (
        np.stack(
            (
                1 - 3 * x * x + 2 * x**3,
                x * (1 - x) ** 2,
                3 * x * x - 2 * x**3,
                x * x * (x - 1),
            ),
            axis=-1,
        ),
        np.stack(
            (
                6 * x * x - 6 * x,
                1 - 4 * x + 3 * x * x,
                6 * x - 6 * x * x,
                3 * x * x - 2 * x,
            ),
            axis=-1,
        ),
        np.stack((12 * x - 6, 6 * x - 4, 6 - 12 * x, 6 * x - 2), axis=-1),
    )


def basis(d, n, x):
    """Array of cubic basis functions [node value, pitch times slope]."""
    dist = (d.b - d.a) / n
    u = np.clip((x - d.a) / dist, 0, n)
    idx = np.minimum(n - 1, np.floor(u).astype(int))
    out = []
    for j, h in enumerate(hermite(u - idx)):
        v = np.zeros((len(x), 2 * n + 2))
        v[np.arange(len(x))[:, None], 2 * idx[:, None] + np.arange(4)] = h / dist**j
        out.append(v)
    return tuple(out)


def mat(d, n, tilt=False):
    """Exact axisymmetric or first azimuthal harmonic displacement energy.

    Unknown 0 = displacement at boss centre, or at radius a for tilt.
    Outer position and slope zero; inner slope follows rigid rotation.
    """
    if not (
        d.rim >= d.b > d.a > d.cal_b > d.cal_a > d.read > 0 and d.t > 0 and d.plate > 0
    ):
        raise ValueError("Layer dimensions")
    x, w = gauss()
    dist = (d.b - d.a) / n
    r = (d.a + (np.arange(n)[:, None] + x) * dist).reshape(-1)
    dw = r * dist * np.tile(w, n) * (np.pi if tilt else TAU)
    m = np.zeros((2 * n + 2, 2 * n - 1))
    m[0, 0] = 1
    m[2:-2, 1:] = np.eye(2 * n - 2)
    if tilt:
        m[1, 0] = dist / d.a
    y, first, second = [z @ m for z in basis(d, n, r)]
    denom = r[:, None]
    twist = (first - y / denom) / denom
    tang = twist if tilt else first / denom

    def prod(q, z):
        return q.T @ (z * dw[:, None])

    k = d.bend * (
        prod(second, second)
        + prod(tang, tang)
        + d.nu * (prod(second, tang) + prod(tang, second))
    )
    g = prod(first, first)
    if tilt:
        k += 2 * d.bend * (1 - d.nu) * prod(twist, twist)
        g += prod(y / denom, y / denom)
        # Inner-edge in-plane shortening at second order for a rigid rotation.
        g[0, 0] += np.pi
    mass = d.rho * d.t * prod(y, y)
    if tilt:
        # Parallel-axis moment around a diameter on the film.
        centroid = d.moment_arm / d.disk_mass
        mass[0, 0] += d.disk_mass * (0.25 + (centroid**2 + d.plate**2 / 12) / d.a**2)
    else:
        mass[0, 0] += d.disk_mass
    return k, g, mass, m


def equilibrium(d, n=40, tilt=False):
    k, g, mass, m = mat(d, n, tilt)
    elastic = k + d.tension * g
    drive = np.zeros(len(k))
    drive[0] = 1.0
    w = linalg.solve(elastic, drive, assume_a="pos")
    amp = w[0]
    factor = d.a**2 if tilt else 1.0
    return 1 / amp * factor, (w @ mass @ w) / amp**2 * factor, (m @ w) / amp


def sample(d, shape, r):
    """Normalized translation sensitivity or edge-normalized tilt profile."""
    a = len(shape) // 2 - 1
    r = np.asarray(r)
    profile, grad, curve = [v @ shape for v in basis(d, a, r)]
    tilted = abs(shape[1]) > 1.0e-10
    centre = r / d.a if tilted else np.ones_like(r)
    return (
        np.where(r <= d.a, centre, np.where(r >= d.b, 0, profile)),
        np.where(r <= d.a, (1 / d.a if tilted else 0), np.where(r >= d.b, 0, grad)),
        np.where((r < d.a) | (r > d.b), 0, curve),
    )


def exact_zero(d):
    """Closed-form zero-tension annulus: 1, log r, r², r² log r."""
    q = d.b / d.a

    def block(x):
        return [
            [1, np.log(x), x * x, x * x * np.log(x)],
            [0, 1 / x, 2 * x, x * (1 + 2 * np.log(x))],
        ]

    coeff = np.linalg.solve(block(1.0) + block(q), [1.0, 0.0, 0.0, 0.0])
    return 8 * np.pi * d.bend * coeff[-1] / d.a**2


def buckling(d, n=40):
    """First compressive stress magnitude in m=0 and m=1; not higher modes."""
    out = []
    for tilt in [False, True]:
        k, g, _, _ = mat(d, n, tilt)
        out.append(linalg.eigvalsh(k, g, subset_by_index=[0, 0])[0] / d.t)
    return out


def plate(d=Device(), n=40):
    k, m, shape = equilibrium(d, n)
    kt, it, alpha = equilibrium(d, n, True)
    r = np.linspace(0, d.b, n * 24 + 1)
    r = np.sort(np.r_[r, d.a, d.b])
    w, _, cur = sample(d, shape, r)
    a = sample(d, alpha, r)[0]
    angle = d.moment_arm * GRAVITY / kt
    # Rigid disk tilt and bending near the edges under a reference 10 mg.
    flat = MG * 10 / k
    bend_stress = np.max(abs(cur)) * flat * d.t * d.young / (2 * (1 - d.nu**2))
    return dict(
        k=k,
        mass_mg=m * 1e6,
        boss_mg=d.disk_mass * 1e6,
        normal_hz=np.sqrt(k / m) / TAU,
        kt=kt,
        tilt_hz=np.sqrt(kt / it) / TAU,
        edge_um=angle * d.a * 1e6,
        gravity_um=d.disk_mass * GRAVITY / k * 1e6,
        nm_mg=MG / k * 1e9,
        lean_nm_mg=MG * 0.004 * d.a / kt * 1e9,
        stress_mpa=bend_stress / 1e6,
        range_min=float(w.min()),
        range_max=float(w.max()),
        rise=float(np.max(np.diff(w))),
        tilt_max=float(a.max()),
    )
