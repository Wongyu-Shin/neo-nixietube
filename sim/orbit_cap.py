"""Hydrostatic exterior of a sessile drop matched to a lubricating film.

All lengths in units of the volume-equivalent sphere radius a. Integrate
down from the apex. z grows downwards, theta goes from zero to pi. The
volume variable is physical volume divided by pi a^3. Pressure is the
difference between drop and quiescent bath at the same depth in gamma/a.
"""

from __future__ import annotations
from functools import lru_cache
from math import pi, sin, cos
import numpy as np
from scipy.integrate import solve_ivp
from scipy.optimize import brentq
from scipy.interpolate import CubicSpline


def outer(bo, k, b=None, samples=0):
    """Return (radius, depth, tangent angle, volume/pi) at the inward cut."""

    def rhs(s, q):
        r, z, theta, volume = q
        return cos(theta), sin(theta), k + bo * z - sin(theta) / r, r * r * sin(theta)

    def hit(s, q):
        return q[2] - pi if b is None else b - q[0]

    hit.direction = 1
    hit.terminal = True
    e = 1.0e-6
    sol = solve_ivp(
        rhs,
        (e, 19.0),
        (e, k * e * e / 4, k * e / 2, 0.0),
        method="DOP853",
        events=hit,
        rtol=1.0e-11,
        atol=1.0e-13,
        max_step=0.135,
        dense_output=bool(samples),
    )
    if sol.status != 1:
        raise ValueError("exterior does not reach cut")
    if samples:
        return sol.sol(np.linspace(e, sol.t[-1], samples)).T
    return sol.y[:, -1]


@lru_cache(maxsize=60)
def limit(bo):
    if not 0 < bo <= 2.5:
        raise ValueError("Bond number")
    k = brentq(lambda p: outer(bo, p)[3] - 4 / 3, 0.45, 2.1, xtol=1.0e-12)
    r, z, t, v = outer(bo, k)
    return dict(top=k, r=r, height=z, k=k + bo * z, volume=v)


@lru_cache(maxsize=80)
def catalog(bo, b, n):
    """Interpolate apex solutions on the branch with a non-overhanging underside."""
    k = limit(bo)["top"]
    if b <= limit(bo)["r"]:
        raise ValueError("cut within nominal contact disk")
    data = []
    for top in np.linspace(0.94 * k, 1.19 * k, n):
        try:
            r, z, theta, volume = outer(bo, top, b)
        except ValueError:
            continue
        if not pi * 0.54 < theta < pi:
            continue
        edge = top + bo * z
        grad = -np.tan(theta)
        # Integrated vertical balance for this cap. Do not fit slope separately.
        if abs(r * sin(theta) - 0.5 * (edge * r * r - bo * volume)) > 1.0e-8:
            raise ArithmeticError("exterior load")
        data.append([volume, edge, grad, top, z])
    return np.array(data[::-1])


class Cap:
    def __init__(self, bo, b, dr, n=33):
        self.bo, self.b, self.dr = bo, b, dr
        self.data = catalog(bo, b, n)
        length = self.data[:, 0] + b * b * 0.5 * dr * self.data[:, 2]
        self.map = CubicSpline(length, self.data, extrapolate=False)

    def boundary(self, h, weights):
        # V_cap + b^2 H_b - 2 integral_0^b r H(r) dr = 4/3.
        # H_b = H_last + (dr/2) times the slope of the outside solution.
        b2 = self.b**2
        lookup = 4 / 3 + 2 * weights @ h - b2 * h[-1]
        v, edge, g, k, z = self.map(lookup)
        if not np.isfinite(v):
            raise ValueError(f"exterior table: {lookup}")
        dv, de, dg, _, _ = self.map(lookup, nu=1)
        height = h[-1] + self.dr * 0.5 * g
        pressure = edge + self.bo * height
        # Enforce the integrated normal force to roundoff.
        flux = 0.5 * (b2 * edge - self.bo * v)
        return (
            pressure,
            flux,
            de + self.bo * self.dr * 0.5 * dg,
            0.5 * (b2 * de - self.bo * dv),
            v,
            k,
            z + height,
            height,
        )
