"""Axisymmetric capillary modes and a contact-line *release* test.

The static meniscus is convex. Perturbations of its height are interpolated in
radius, and their harmonic velocity potentials in the meridian. A Neumann
solve lifts a surface velocity to an incompressible irrotational flow. Only
the *pinned* linear response is used to test release, never to animate droplets
or to infer the displacement after release.

All integration variables SI. Coil and magnet input dimensions in mm.
"""

from math import pi
from dataclasses import dataclass
import numpy as np
from scipy.linalg import eigh, null_space
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import splu
from scipy.special import ellipk, ellipe, jn_zeros
from .swirl import G, SIGMA, MU0, CU
from .meniscus import Glass, Pool


def surface(n, metal, height, angle=None):
    pool = Pool(metal, n * 3)
    s = 0.5 * (pool.A + pool.R) if angle is None else np.cos(np.radians(angle))
    eq = pool.solve(0.0, s=s)
    r = metal.radius * 0.001
    x = np.linspace(0.0, r, n + 1)
    top = (
        height * 0.001
        + np.interp(
            x * 1.0e3, np.r_[0.0, eq["x"], metal.radius], np.r_[eq["center"], eq["y"], eq["edge"]]
        )
        * 0.001
    )
    return x, top, s


def face(x, z, met):
    """Axisymmetric volume derivative, gravity and exact area Hessian."""
    m = len(x)
    idx = np.arange(m - 1)
    dr = np.diff(x)
    slope = np.diff(z) / dr
    area = np.zeros((m, m))
    surf = np.zeros_like(area)
    for row in (0, 1):
        for k in (0, 1):
            q = pi * (x[:-1] + x[1:]) / dr
            surf[idx + row, idx + k] = (
                surf[idx + row, idx + k] + (-1) ** (row + k) * q * met.sigma / (1 + slope * slope) ** 1.5
            )
    root, wt = np.polynomial.legendre.leggauss(2)
    for p0, w in zip((root + 1) * 0.5, wt * 0.5):
        for i, f in enumerate([1 - p0, p0]):
            for j, h in enumerate([1 - p0, p0]):
                area[idx + i, idx + j] += 2 * pi * (x[:-1] + dr * p0) * w * dr * f * h
    return area, met.rho * G * area + surf


def volume(x, top, bottom, nz):
    """Positive triangles, alternating diagonals. Coordinates r,z."""
    n = len(x) - 1
    # Finer elements at the surface for higher harmonics.
    t = np.linspace(0.0, 1.0, nz + 1)
    z = bottom[:, None] + (top - bottom)[:, None] * t
    nodes = np.stack([np.broadcast_to(x[:, None], z.shape), z], axis=-1).reshape(-1, 2)
    a = np.arange(len(nodes)).reshape(n + 1, nz + 1)
    lower, b, c, d = (a[:-1, :-1], a[1:, :-1], a[1:, 1:], a[:-1, 1:])
    odd = (np.indices(lower.shape).sum(axis=0) % 2).astype(bool)
    cells = (
        np.array([[lower, b, np.where(odd, d, c)], [np.where(odd, b, lower), c, d]])
        .transpose(0, 2, 3, 1)
        .reshape((-1, 3))
    )
    # Triangle integration of r with P1 basis gradients is exact.
    pts = nodes[cells]
    mean = pts.mean(axis=1)
    diff = np.roll(pts, -1, axis=1) - np.roll(pts, 1, axis=1)
    det = (pts[:, :, 0] * diff[:, :, 1]).sum(axis=1)
    assert np.all(det > 0.0)
    grad = diff[:, :, ::-1] * np.array([1.0, -1.0])[None, None, :] / det[:, None, None]
    dv = pi * mean[:, 0] * det
    stiff = (grad @ grad.transpose((0, 2, 1))) * dv[:, None, None]
    i, j = np.broadcast_arrays(cells[:, :, None], cells[:, None, :])
    mat = coo_matrix((stiff.ravel(), (i.ravel(), j.ravel())), shape=(len(nodes),) * 2).tocsc()
    # Boundary edges of the lower end and cylinder wall; unit normal not needed.
    ids = np.r_[a[:, 0], a[-1, 1:]]
    edges = nodes[np.column_stack((ids[:-1], ids[1:]))]
    ds = edges[:, 1] - edges[:, 0]
    length = np.linalg.norm(ds, axis=1)
    ds_area = pi * edges[:, :, 0].sum(axis=1) * length
    return mat, a[:, -1], cells, mean, dv, grad, ids, length, ds_area


class Basin:
    def __init__(self, n=40, metal=Glass(), height=21.0, angle=None, round_end=True, nz=None):
        self.n = n
        self.metal = metal
        x, top, self.cos = surface(n, metal, height, angle)
        self.x = x
        self.top = top
        self.r = x[-1]
        self.bottom = (
            self.r - np.sqrt(np.maximum(self.r**2 - x**2, 0.0)) if round_end else np.zeros_like(x)
        )
        self.area, self.stiff = face(x, top, metal)
        self.nz = nz or round(n * height / metal.radius)
        mat, free, cells, self.pos, self.dv, gradient, wall, length, sa = volume(
            x, top, self.bottom, self.nz
        )
        # Omit the constant surface mode; set one potential to zero as the gauge.
        weight = self.area.sum(0)
        basis = null_space(weight[None, :])
        rhs = np.zeros((mat.shape[0], n))
        rhs[free] = self.area @ basis
        phi = np.zeros_like(rhs)
        phi[1:] = splu(mat[1:, 1:]).solve(rhs[1:])
        mass = metal.rho * phi[free].T @ rhs[free]
        stiffness = basis.T @ self.stiff @ basis
        self.err = np.max(abs(mat @ phi - rhs)) / np.max(abs(rhs))
        freq, b = eigh(stiffness, mass)
        modes = basis @ b
        b *= np.where(modes[0] < 0, -1.0, 1.0)
        self.modes = basis @ b
        self.freq = np.sqrt(freq)
        self.trace = self.modes[-1]
        # Modal velocity vectors in the volume, mass normalized.
        wave = phi @ b
        self.u = np.einsum("tid,tij->tdj", gradient, wave[cells])
        self.wall = np.diff(wave[wall], axis=0) / length[:, None]
        self.weight = sa
        self.load = (
            2
            * pi
            * self.r
            * metal.sigma
            * np.array(
                [
                    self.cos - np.cos(np.radians(metal.advance)),
                    np.cos(np.radians(metal.recede)) - self.cos,
                ]
            )
        )
        assert np.all(self.load >= -1.0e-13)
        self.mass_error = np.max(
            abs(
                metal.rho * np.einsum("tdj,tdk,t->jk", self.u[:, :, :6], self.u[:, :, :6], self.dv)
                - np.eye(6)
            )
        )
        k = null_space(self.trace[None, :])
        self.pinned = np.sqrt(eigh(k.T @ (freq[:, None] * k), eigvals_only=True))
        self.limits = self.load.min()
        self.shear = self.wall.T @ (sa[:, None] * self.wall)
        self.k = jn_zeros(1, n) / self.r

    def theoretical(self, depth):
        # Flat cylinder, 90 degree contact angle free to move vertically.
        a = self.k * (G + self.metal.sigma / self.metal.rho * self.k**2)
        return np.sqrt(a * np.tanh(self.k * depth))

    def drag(self, omega, loss=0.0, visc=0.0024):
        # Real part of tangential Stokes layer impedance. Lamb bulk loss
        # on flat-disk wavelengths. loss is ADDITIONAL modal damping ratio.
        return np.sqrt(self.metal.rho * visc * omega / 2) * self.shear + np.diag(
            4.0 * visc / self.metal.rho * self.k**2 + 2.0 * loss * self.freq
        )


def loop(r, z, a, b):
    """A_phi, B_r and B_z per ampere from a loop of radius a at z=b."""
    x = z - b
    d = (a - r) ** 2 + x * x
    q = (a + r) ** 2 + x * x
    m = 4 * a * r / q
    K = ellipk(m)
    E = ellipe(m)
    c = MU0 / (2 * pi * np.sqrt(q))
    br = c * x / r * (-K + (a * a + r * r + x * x) / d * E)
    bz = c * (K + (a * a - r * r - x * x) / d * E)
    A = c * q / r * ((1.0 - m * 0.5) * K - E)
    return A, br, bz


@dataclass(frozen=True)
class Winding:
    inner: float = 12.0
    layers: int = 10
    turns: int = 28
    pitch: float = 0.6
    strand: float = 0.5
    top: float = 16.5

    @property
    def outer(self):
        return self.inner + self.pitch * self.layers

    @property
    def bottom(self):
        return self.top - self.pitch * self.turns

    @property
    def length(self):
        return pi * (self.inner + self.outer) * 0.001 * self.turns * self.layers

    @property
    def R(self):
        return CU * self.length / (pi * (self.strand * 0.0005) ** 2)

    def flux(self, pos, n=5):
        # Gauss quadrature of a uniformly packed winding, not wire centres.
        xi, w = np.polynomial.legendre.leggauss(n)
        xi = (1.0 + xi) * 0.5
        r, z = pos.T
        A = np.zeros_like(r)
        for p, t in zip(xi, w):
            for q, v in zip(xi, w):
                a = self.inner * (1 - p) + self.outer * p
                b = self.bottom * (1 - q) + self.top * q
                A += t * v * 0.25 * loop(r, z, a * 0.001, b * 0.001)[0]
        return A * self.turns * self.layers


@dataclass(frozen=True)
class Magnet:
    outer: float = 25.0
    inner: float = 19.0
    height: float = 10.0
    top: float = 16.0
    strength: float = 1.2

    def field(self, pos, n=10):
        """Uniform axial magnetisation, mu_r=1. Bound currents on both rims."""
        xi, w = np.polynomial.legendre.leggauss(n)
        r, z = pos.T
        Br, Bz = np.zeros_like(r), np.zeros_like(r)
        for p, t in zip((1 + xi) * 0.5, w * 0.5):
            for rad, sign in [(self.outer, 1.0), (self.inner, -1.0)]:
                if rad:
                    _, u, v = loop(r, z, rad * 0.001, (self.top - p * self.height) * 0.001)
                    Br += sign * t * u
                    Bz += sign * t * v
        return (
            Br * self.strength * self.height * 0.001 / MU0,
            Bz * self.strength * self.height * 0.001 / MU0,
        )


class Harmonic:
    """All phasors peak, except input current specified as RMS."""

    def __init__(self, b, flux, field):
        self.b = b
        self.flux = flux
        self.field = field
        br, bz = field
        # Eφ = -Aφ dI/dt + vz Br - vr Bz. The same overlap determines
        # the magnetic drag and the projection of the driving force.
        self.cross = cross = b.u[:, 0, :] * bz[:, None] - b.u[:, 1, :] * br[:, None]
        self.drag = SIGMA * cross.T @ (b.dv[:, None] * cross)
        self.force = -SIGMA * cross.T @ (b.dv * flux)
        self.input = SIGMA * np.dot(b.dv, flux**2)
        self.unit_Hz = SIGMA * MU0 * 2 * pi * b.r * b.r

    def solve(self, hz, current=1.0, loss=0.0, scale=1.0, visc=0.0024, pin=True):
        b = self.b
        t = b.trace
        w = 2 * pi * hz
        di = 1j * w * np.sqrt(2.0) * current
        drag = b.drag(w, loss, visc) + self.drag * scale**2
        system = np.diag(b.freq**2 - w**2) + 1j * w * drag
        rhs = self.force * scale * di
        free, by_wall = np.linalg.solve(system, np.stack([rhs, t], axis=1)).T
        holding = np.dot(t, free) / np.dot(t, by_wall) if pin else 0.0
        q = free - by_wall * holding
        height = b.modes @ q
        induced = di * self.flux + scale * self.cross @ (1j * w * q)
        thermal = 0.5 * SIGMA * np.dot(b.dv, abs(induced) ** 2)
        # Cycle-mean mechanical energy, input balance, and scale tests.
        energy = 0.25 * np.real(np.vdot(q, (w * w + b.freq**2) * q))
        loss_W = 0.5 * w * w * np.real(np.vdot(q, drag @ q))
        work_W = 0.5 * np.real(np.vdot(1j * w * q, rhs))
        if not np.isclose(loss_W, work_W, atol=1.0e-12, rtol=1.0e-6):
            raise ArithmeticError
        return dict(
            hz=hz,
            ratio=abs(holding) / max(1.0e-20, b.limits),
            holding=abs(holding),
            line=height * 1.0e3,
            middle=abs(height[0]) * 1.0e3,
            wall=abs(height[-1]) * 1.0e3,
            slope=np.max(abs(np.diff(height)) / np.diff(b.x)),
            mass=abs(b.area.sum(0) @ height),
            joule=thermal,
            energy=energy,
            loss=loss_W,
            modal=q,
            peak=float(np.max(abs(height)) * 1.0e3),
        )

    def lower_peak(self, current=1.0, loss=0.0, scale=1.0, visc=0.0024):
        # First axisymmetric release peak. Never infer a displacement after
        # depinning from this solution of the constrained problem.
        from scipy.optimize import minimize_scalar

        f = self.b.pinned[0] / (2 * pi)

        def run(x):
            return self.solve(x, current, loss, scale, visc)

        opt = minimize_scalar(
            lambda hz: -run(hz)["ratio"],
            bounds=(0.76 * f, 1.25 * f),
            method="bounded",
            options={"xatol": 1.0e-5},
        )
        return run(opt.x)


def reference_root(radius, depth, rho, gamma, count=20000):
    """Independent flat cylinder, constrained Bessel expansion. J1(kR)=0.
    A line force enforces zero edge displacement by 1-D root search.
    """
    from scipy.optimize import brentq

    k = jn_zeros(1, count) / radius
    stiffness = G + gamma / rho * k * k
    mass = 1.0 / (k * np.tanh(k * depth))
    # Integral of J0**2 divided by J0(kR)**2 equals disk area for every mode.
    root = np.sqrt(stiffness / mass)

    def f(omega):
        return np.sum(1.0 / (stiffness - omega**2 * mass))

    return brentq(f, root[0] * 1.0000001, root[1] * 0.9999999) / 2.0 / pi
