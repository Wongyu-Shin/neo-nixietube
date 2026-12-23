"""Surface energy and admissible velocities for the inversion experiment.

Lengths in a, times in mu*a/gamma, pressure in gamma/a. Positive z is
down, measured from the upper window. Energies omit 2*pi*gamma*a**2.
The shape centre is a coordinate, not generally the centre of volume.
"""

from dataclasses import dataclass
from functools import lru_cache
import numpy as np
from numpy.polynomial import legendre as leg
from scipy.interpolate import CubicSpline
from scipy.optimize import brentq


@lru_cache(maxsize=30)
def rule(n):
    return leg.leggauss(n)


def polynomials(x, order):
    # Column n contains P_n(cos theta). The second array uses d/d theta.
    a = leg.legvander(x, order)
    h = np.sqrt(np.maximum(0.0, 1 - x * x))
    d = np.zeros_like(a)
    d[:, 1] = -h
    for j in range(1, order):
        d[:, j + 1] = ((2 * j + 1) * (x * d[:, j] - h * a[:, j]) - j * d[:, j - 1]) / (
            j + 1
        )
    return a, d


@lru_cache(maxsize=32)
def quadrature(n):
    x, w = rule(max(60, 3 * n + 5))
    return x, w, *polynomials(x, n)


@dataclass(frozen=True)
class Drop:
    origin: float
    coefs: np.ndarray

    @classmethod
    def sphere(cls, z, n=2):
        return cls(z, np.r_[1.0, np.zeros(n)])

    @classmethod
    def constrained(cls, z, terms):
        """Remove the first harmonic (translation), solve the cubic volume constraint."""
        x, w, P, d = quadrature(len(terms) + 1)
        u = P[:, 2:] @ terms
        h = 1.0
        for _ in range(9):
            r = u + h
            update = (w @ (r**3) - 2.0) / (3 * (w @ (r**2)))
            h -= update
            if abs(update) < 2.0e-15:
                break
        if np.min(u + h) <= 0 or abs(w @ ((u + h) ** 3) - 2) > 1.0e-11:
            raise ArithmeticError("non-star-shaped or incorrect volume")
        return cls(float(z), np.r_[h, 0.0, terms])

    @classmethod
    def match(cls, rz, n):
        """Project a monotone polar profile on a volume-preserving basis."""
        r, z = np.asarray(rz).T
        if z[0] < z[-1]:
            r, z = r[::-1], z[::-1]
        x, w, P, _ = quadrature(n)

        def radial(c):
            s = np.hypot(r, z - c)
            X = (z - c) / s
            if not np.all(np.diff(X) < 0):
                raise ValueError("profile must follow one monotone polar angle")
            return CubicSpline(X[::-1], s[::-1])(x)

        mid = (z[0] + z[-1]) * 0.5
        c = brentq(lambda v: w @ (x * radial(v)), mid - 0.12, mid + 0.12)
        a = P.T @ (w * radial(c)) * (0.5 + np.arange(n + 1))
        return cls.constrained(c, a[2:])

    @property
    def order(self):
        return len(self.coefs) - 1

    def step(self, du):
        return Drop.constrained(self.origin + du[0], self.coefs[2:] + du[1:])

    def interval(self):
        # Retain off-axis minima at both ends, e.g. the dimple on approach.
        x = np.cos(np.linspace(0, np.pi, 801))
        z = self.origin + x * leg.legval(x, self.coefs)
        return z.min(), z.max()

    def outline(self, theta):
        r = leg.legval(np.cos(theta), self.coefs)
        return np.c_[r * np.sin(theta), self.origin + r * np.cos(theta)]

    def radial(self, x):
        p, d = polynomials(x, self.order)
        return p @ self.coefs, d @ self.coefs

    def tangent_basis(self):
        x, w, P, D = quadrature(self.order)
        r = P @ self.coefs
        return (w * r**2) @ P[:, 2:] / (w @ r**2)

    def loads(self, bo):
        """Value, negative gradient and constrained Hessian of area minus buoyancy."""
        x, w, P, D = quadrature(self.order)
        r = P @ self.coefs
        d = D @ self.coefs
        B = P[:, 2:] - self.tangent_basis()
        C = D[:, 2:]
        j = np.hypot(r, d)
        vol = w @ (r**3) / 3
        delta = x @ (w * r**4) / (4 * vol)
        centre = self.origin + delta
        area = w @ (r * j)
        g = j + r**2 / j - bo * x * r**3
        gd = r * d / j
        pressure = (w @ g) / (w @ r**2)
        force = np.r_[bo * vol, -(w * g) @ B - (w * gd) @ C]
        rr = 3 * r / j - (r / j) ** 3 - 3 * bo * x * r**2 - 2 * pressure * r
        rd = (d / j) ** 3
        dd = (r / j) ** 3
        H = np.zeros((self.order, self.order))
        cross = B.T @ ((w * rd)[:, None] * C)
        H[1:, 1:] = (
            B.T @ ((w * rr)[:, None] * B)
            + C.T @ ((w * dd)[:, None] * C)
            + cross
            + cross.T
        )
        return dict(
            vol=vol,
            centre=centre,
            area=area,
            energy=area - bo * centre * vol,
            force=force,
            H=H,
        )

    def trace(self, theta, slip, rigid):
        """Columns for translation, shape velocities and optional free surface circulation."""
        x = np.cos(theta)
        st = np.sin(theta)
        P, D = polynomials(x, self.order)
        r, d = P @ self.coefs, D @ self.coefs
        m = len(theta)
        extra = m - 2 if slip else 0
        base = 1 if rigid else self.order
        T = np.zeros((2 * m, base + extra))
        T[m:, 0] = 1.0
        if not rigid:
            B = P[:, 2:] - self.tangent_basis()
            T[:m, 1:base] = st[:, None] * B
            T[m:, 1:base] = x[:, None] * B
        if slip:
            # A free surface has no prescribed tangent speed.
            j = np.hypot(r, d)
            rows = np.arange(1, m - 1)
            columns = rows - 1 + base
            T[rows, columns] = ((x * r + st * d) / j)[rows]
            T[m + rows, columns] = ((x * d - st * r) / j)[rows]
        T[[0, m - 1], :] = 0
        return T
