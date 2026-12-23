"""Traction on a conductor separated from a charged annulus.

The two flat benchmarks are exact for infinite layers and a fixed charge.
The local approximation treats each film column as a different parallel
gap, integrating the squared field over its annular cell before advancing.
Lengths in mm, capacitance in pF, surface charge in pC/mm^2.
"""

from __future__ import annotations
from dataclasses import dataclass
from functools import lru_cache
import math
import numpy as np
from scipy.special import j1, j0
from scipy.interpolate import CubicSpline
from .gallium import EPS0

OIL = 2.76
GLASS = 4.6
NU = (GLASS - OIL) / (GLASS + OIL)
R = (0.88617418 + 0.96281465) / 2
WIDTH = 0.96281465 - 0.88617418
NARROW = 0.02118 / (2 * math.pi * R)
TAU = EPS0 * OIL * 1000.0


def transfer(k, h, thick=None):
    decay = np.exp(-k * h)
    if thick is None:
        return (1 - NU) * decay / (1 - NU * decay**2)
    return (
        2 * decay / (1 + decay**2 + GLASS / OIL * (1 - decay**2) / np.tanh(k * thick))
    )


def normal(x, h, w, terms=16):
    """Conductor displacement relative to a strip's surface charge density."""
    out = 0.0
    for n in range(terms):
        a = (2 * n + 1) * h
        # angle difference in [0,pi] with cancellation-free tails
        out = out + NU**n * np.arctan2(a * w, (x - w / 2) * (x + w / 2) + a * a)
    return (1 - NU) / np.pi * out


def line(q, gap, r=R):
    """Traction integral in µN in the zero-width straight strip limit."""
    return q * q * (1.0 - NU) * 1.0e-3 / (8 * math.pi**2 * r * OIL * EPS0 * gap)


def stripe_ratio(gap, w):
    # Integral of sinc^2(k w/2) times the geometric series for the
    # squared transfer function. The zero-gap ratio is one.
    j = np.arange(1, 26)
    t = 2 * j * gap / w
    return float(
        np.sum(j * NU ** (j - 1) * (np.arctan2(1.0, t) - 0.5 * t * np.log1p(t**-2)))
        * (1.0 - NU) ** 2
        * 2
        / np.pi
    )


@dataclass(frozen=True)
class Band:
    radius: float = R
    width: float = WIDTH
    q: float = 40.0
    lifetime: float = math.inf

    def __post_init__(self):
        if self.width <= 0 or self.radius <= self.width / 2 or self.lifetime <= 0:
            raise ValueError("annulus")

    @property
    def area(self):
        return 2 * np.pi * self.radius * self.width

    @property
    def pressure(self):
        return 1.0e-3 * (self.q / self.area) ** 2 / (2 * EPS0 * OIL)

    @property
    def force(self):
        return self.area * self.pressure

    def spectral(self, gap, step=0.1, thick=None, filament=False):
        """Axisymmetric total force in µN at a uniform gap. Midpoint quadrature."""
        if gap <= 0 or step <= 0:
            raise ValueError("spacing")
        a, b = self.radius - self.width / 2, self.radius + self.width / 2
        k = np.arange(0.5 * step, 16 / gap, step)
        factor = (
            j0(self.radius * k)
            if filament
            else 2 * (b * j1(k * b) - a * j1(k * a)) / ((b * b - a * a) * k)
        )
        return float(
            self.q**2
            * 1.0e-3
            / (4 * np.pi * OIL * EPS0)
            * np.sum(k * (factor * transfer(k, gap, thick)) ** 2)
            * step
        )

    def couple(self, case, nq=4):
        mm = case.sc["a"] * 1.0e3
        columns = lookup(case.f.n, case.f.dr * mm, self.width, self.radius, nq)
        fac = self.pressure / case.sc["scale"]

        def source(t):
            strength = fac * math.exp(-2 * t / self.lifetime)

            def stress(h):
                return columns(mm, h, strength)

            return stress

        return source


@lru_cache(maxsize=3)
def lookup(n, step, w, r, nq):
    x0 = -12.0
    sy = 0.044
    lg = x0 + np.arange(329) * sy
    h = np.exp(lg)[:, None]
    ids = np.arange(n)
    centers = (ids + 0.5) * step
    val = np.zeros((len(lg), n))
    u, v = np.polynomial.legendre.leggauss(nq)
    for d, wt in zip(u, v):
        pos = centers + 0.5 * d * step
        val += 0.5 * wt * pos / centers * normal(pos - r, h, w) ** 2
    # log-pressure interpolation keeps the stress positive across decades.
    mat = CubicSpline(lg, np.log(val)).c.copy()

    def evaluate(mm, h, a):
        scaled = (np.log(h * mm) - x0) / sy
        i = np.clip(scaled.astype(int), 0, len(lg) - 2)
        dx = (scaled - i) * sy
        p3, p2, p1, p0 = mat[:, i, ids]
        val = a * np.exp(((p3 * dx + p2) * dx + p1) * dx + p0)
        slope = ((3 * p3 * dx + 2 * p2) * dx + p1) * val / h
        return val, slope

    return evaluate
