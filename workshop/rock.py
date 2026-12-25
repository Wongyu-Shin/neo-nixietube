"""Gravity-capillary slosh in a cylinder with a curved equilibrium surface.

One real azimuthal harmonic cos(m theta), m >= 1. The corresponding velocity
has sin(m theta) in its angular component. Unknowns are vertical displacement
and potential, using the projected top area, not area along the meniscus.
Units inside the solver are SI. Quadratures fold the angular integral in.
"""

from math import pi
import numpy as np
from scipy.linalg import eigh, null_space
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import splu
from scipy.special import jnp_zeros

from .meniscus import Glass
from .ripple import surface, face, volume
from .swirl import G, RHO

MASS = 20.0
RADIUS = 13.0
DEPTH = MASS * 1.0e6 / (pi * RADIUS**2 * RHO)


def quadrature(n):
    u, w = np.polynomial.legendre.leggauss(n)
    return zip(0.5 * (u + 1.0), 0.5 * w)


def weight(r, m):
    """Consistent linear triangle integral (m^2/r) N_i N_j. Omit axial DOFs."""
    Q = np.zeros((len(r), 3, 3))
    for t, s in quadrature(4):
        for a, b in quadrature(4):
            u = np.array([1.0 - t, t * (1.0 - a), t * a])
            Q += (2 * t * s * b * m * m / (r @ u))[:, None, None] * np.outer(u, u)
    return Q


def edge(x, h, m):
    """Integral m^2/r times 1/sqrt(1+h'^2) on top, or 1 on solid edges."""
    z = np.zeros((len(x), len(x)))
    i = np.arange(len(x) - 1)
    dx = np.diff(x)
    if h is None:
        dr = abs(dx)
    else:
        dr = dx / np.hypot(1.0, np.diff(h) / dx)
    for t, w in quadrature(5):
        r = (1.0 - t) * x[:-1] + t * x[1:]
        for a, u in enumerate([1.0 - t, t]):
            for b, v in enumerate([1.0 - t, t]):
                z[i + a, i + b] += m * m * w * u * v * dr / r
    return z


class Slosh:
    def __init__(self, n=40, m=1, metal=Glass(radius=RADIUS), height=DEPTH, angle=None, nz=None):
        assert m >= 1
        self.n = n
        self.m = m
        self.depth = height
        self.metal = metal
        x, top, self.cos = surface(n, metal, height, angle)
        dev = top - height * 0.001
        # Correct for representing the reference profile by linear segments.
        area, stiff = face(x, top, metal)
        top -= area.sum(0) @ dev / area.sum()
        self.x = x
        self.r = x[-1]
        self.top = top
        self.area = 0.5 * area
        self.stiff = 0.5 * stiff + pi * metal.sigma * edge(x, top, m)
        assert min(top) > 0
        self.nz = nz or max(4, round(n * height / metal.radius))
        zero = np.zeros_like(x)
        mat, free, cells, self.pos, dv, grad, wall, length, ds = volume(x, top, zero, self.nz)
        self.dv = dv * 0.5
        r = self.pos[:, 0]
        rr = np.repeat(x, self.nz + 1)
        i, j = np.broadcast_arrays(cells[:, :, None], cells[:, None, :])
        ang = weight(rr[cells], m) * (self.dv / r)[:, None, None]
        mass = coo_matrix((ang.ravel(), (i.ravel(), j.ravel())), shape=mat.shape).tocsc()
        A = mat * 0.5 + mass
        rhs = np.zeros((A.shape[0], n))
        rhs[free] = self.area[:, 1:]
        # Both scalars vanish at the axis. This eliminates the constant potential.
        phi = np.zeros_like(rhs)
        ok = slice(self.nz + 1, None)
        phi[ok] = splu(A[ok, ok]).solve(rhs[ok])
        M = metal.rho * phi[free].T @ rhs[free]
        self.err = np.max(abs((A @ phi - rhs)[ok])) / abs(rhs).max()
        f, b = eigh(self.stiff[1:, 1:], M)
        b *= np.where(b[-1] < 0, -1.0, 1.0)
        self.modes = np.vstack([np.zeros(n), b])
        self.trace = self.modes[-1]
        self.freq = np.sqrt(f)
        self.pinned = np.sqrt(eigh(self.stiff[1:-1, 1:-1], M[:-1, :-1], eigvals_only=True))
        wave = phi @ b
        u, w = np.einsum("tid,tij->dtj", grad, wave[cells])
        v = -m * wave[cells].mean(1) / r[:, None]
        self.u = np.stack([u, v, w], axis=1)
        # Kinetic energy with angular velocity at the centroid for load transfer.
        self.mass_error = np.max(
            abs(
                metal.rho * np.einsum("tdj,tdk,t->jk", self.u[:, :, :5], self.u[:, :, :5], self.dv)
                - np.eye(5)
            )
        )
        along = np.diff(wave[wall], axis=0) / length[:, None]
        self.shear = along.T @ ((0.5 * ds)[:, None] * along)
        between = edge(x, None, m)
        self.shear += pi * wave[wall[: n + 1]].T @ between @ wave[wall[: n + 1]]
        side = wave[wall[n:]]
        for t, a in quadrature(2):
            wm = (1 - t) * side[:-1] + t * side[1:]
            self.shear += (pi * m * m * a / self.r) * wm.T @ (length[n:, None] * wm)
        self.k = jnp_zeros(m, n) / self.r
        ca, cr = np.cos(np.deg2rad([metal.advance, metal.recede]))
        self.limit = pi * self.r * metal.sigma * np.array([self.cos - ca, cr - self.cos])
        self.load = self.limit * (4 / pi)

    def theoretical(self):
        depth = self.depth
        k = self.k
        return np.sqrt(k * (G + self.metal.sigma * k**2 / self.metal.rho) * np.tanh(k * depth * 0.001))

    def drag(self, omega, loss=0.0, visc=0.0024):
        return np.sqrt(self.metal.rho * visc * omega / 2) * self.shear + np.diag(
            4 * visc / self.metal.rho * self.k**2 + 2 * loss * self.freq
        )

    def fixed(self, load, hz, loss=0.0, count=None):
        """Linear response with zero edge motion. Returns complex wall reaction."""
        n = count or self.n
        w = 2 * pi * hz
        A = np.diag(self.freq[:n] ** 2 - w * w) - 1j * w * self.drag(w, loss)[:n, :n]
        e = self.trace[:n]
        yh, yf = np.linalg.solve(A, np.column_stack((e, load[:n]))).T
        reaction = (e @ yf) / (e @ yh)
        return reaction, self.modes[:, :n] @ (yf - reaction * yh)

    @property
    def fixed_basis(self):
        return null_space(self.trace[None, :])
