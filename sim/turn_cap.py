"""Gravity and distributed translational drag for a drop lifting off.

Lengths are in radii. The dimensionless axial coordinate is measured
from the fixed plane, positive into the bulk liquid. Add a first moment
to the Young-Laplace cap and match value and tangent to an annular film.
"""

from __future__ import annotations
from functools import lru_cache
import math
import numpy as np
from scipy.integrate import solve_ivp, quad
from scipy.interpolate import make_interp_spline, RectBivariateSpline


def cap_path(bo, k, b, points=0):
    def ode(_, q):
        r, z, phi, vol, mom = q
        s = math.sin(phi)
        return math.cos(phi), s, k + bo * z - s / r, r * r * s, z * r * r * s

    def hit(_, y):
        return b - y[0]

    hit.direction = 1
    hit.terminal = True
    e = 1.0e-6
    sol = solve_ivp(
        ode,
        (e, 12.0),
        (e, k * e**2 / 4.0, k * e / 2.0, 0.0, 0.0),
        method="DOP853",
        events=hit,
        rtol=3.0e-12,
        atol=1.0e-14,
        max_step=0.17,
        dense_output=bool(points),
    )
    if not sol.status == 1:
        raise ValueError("cap does not reach match")
    if points:
        return sol.sol(np.linspace(e, sol.t[-1], points)).T
    r, z, phi, v, m = sol.y[:, -1]
    if not math.pi * 0.53 < phi < math.pi:
        raise ValueError("exterior branch")
    slope = -math.tan(phi)
    edge = k + bo * z
    if abs(r * math.sin(phi) - 0.5 * (edge * r * r - bo * v)) > 1.0e-8:
        raise ArithmeticError("cap load")
    return np.array([v, edge, slope, k, z, z * v - m])


@lru_cache(maxsize=12)
def raw(b, L, N):
    grid = np.linspace(-0.45, 0.45, L)
    strips = []
    for bo in grid:
        row = []
        guess = 2.0 - 0.65 * bo + 0.14 * bo * bo
        for k in np.linspace(guess - 0.175, guess + 0.245, N):
            try:
                item = cap_path(bo, k, b)
            except ValueError:
                continue
            if not 0.73 < item[0] < 1.91:
                continue
            if row and item[0] >= row[-1][0]:
                continue
            row.append(item)
        if len(row) < 8:
            raise ValueError((b, bo, len(row)))
        strips.append(np.array(row[::-1]))
    return grid, strips


@lru_cache(maxsize=32)
def build(b, dr, L, N):
    gs, curves = raw(b, L, N)
    xs = np.linspace(0.985, 1.42, 127)
    mats = []
    for bo, a in zip(gs, curves):
        X = a[:, 0] + 0.5 * dr * b * b * a[:, 2]
        if min(X) > min(xs) or max(X) < max(xs):
            raise ValueError(("invalid cap range", b, bo, min(X), max(X)))
        mats.append(make_interp_spline(X, a, k=5)(xs))
    Y = np.array(mats)
    return [RectBivariateSpline(gs, xs, S, kx=5, ky=5) for S in Y.transpose(2, 0, 1)]


class Moving:
    def __init__(self, bo, b, dr, L=17, N=33):
        self.bo = bo
        self.b = b
        self.dr = dr
        self.tables = build(b, dr, L, N)

    def coefficients(self, h, w):
        B = self.b * self.b
        X = 4.0 / 3 + 2 * w @ h - B * h[-1]
        if not 0.985 < X < 1.42 or abs(self.bo) > 0.45000001:
            raise ValueError(("outside cap", X, self.bo))
        e, g, k, z, j = [float(s(self.bo, X, grid=False)) for s in self.tables[1:]]
        hb = h[-1] + 0.5 * self.dr * g
        v = X - 0.5 * self.dr * B * g
        return X, e, g, k, z, j, hb, v

    def boundary(self, h, w):
        B = self.b**2
        X, e, g, k, z, j, hb, v = self.coefficients(h, w)
        de, dg = [float(s(self.bo, X, dy=1, grid=False)) for s in self.tables[1:3]]
        dg *= 0.5 * self.dr
        return (
            e + self.bo * hb,
            0.5 * (B * e - self.bo * v),
            de + self.bo * dg,
            0.5 * (B * de - self.bo * (1.0 - B * dg)),
            v,
            k,
            z + hb,
            hb,
        )

    def centre(self, h, w):
        X, e, g, k, z, j, hb, v = self.coefficients(h, w)
        return 0.75 * (j + hb * v + 0.5 * self.b**2 * hb**2 - w @ (h * h))


def brenner(h):
    """F/(6π μ a U) for a no-slip sphere translating normally at gap h a."""
    if h < 4.9e-6 or h > 100:
        raise ValueError("sphere gap")
    a = math.acosh(1 + h)
    n = np.arange(1, math.ceil(28 / a) + 3, dtype=np.longdouble)
    z = 2 * n + 1
    alpha = np.arccosh(1 + np.longdouble(h))
    s = np.sinh(alpha)
    v = n * (n + 1) / ((z - 2) * (z + 2))
    den = 4 * np.sinh(0.5 * z * alpha) ** 2 - (z * s) ** 2
    num = 2 * np.sinh(z * alpha) + z * np.sinh(2 * alpha)
    return float((4.0 / 3.0) * s * (v * (num / den - 1.0)).sum())


def part(h, b):
    """Drag represented by solved film on a rigid sphere, cut at b."""
    if h <= 0 or b <= 0 or b >= 1:
        raise ValueError("spherical film")
    c = 1.0 - math.sqrt(1.0 - b * b)
    # y = 1 - sqrt(1-r^2), then u = log(1+y/h).
    return quad(
        lambda u: (
            (
                2 * math.expm1(u)
                - 3 * h * math.expm1(u) ** 2
                + h * h * math.expm1(u) ** 3
            )
            * math.exp(-2 * u)
            / h
        ),
        0.0,
        math.log1p(c / h),
        epsrel=1.0e-12,
    )[0]


def drag(h, b):
    return brenner(h) - part(h, b)
