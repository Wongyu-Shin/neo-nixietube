"""Conservative p-polarized loss envelopes for a continuous material box.

This is a second evaluator independent of the transfer-matrix recursion.
Every point in an optical and thickness cell shares the inequalities.
The final envelopes include deliberate numeric padding in binary64.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np
from scipy.optimize import linprog

from .oil_light import VIEW, ERR, TOL
from .oil_area import budget

# Wavelength, internal angle relative to setting, plasma and scattering
# energies, oxide thickness, oxide index, oil index, glass index.
WIDE = (
    (600.0, 666.0),
    (-0.5, 0.5),
    (13.35, 13.65),
    (1.01, 1.09),
    (2.0, 4.0),
    (1.77, 1.87),
    (1.401, 1.405),
    (1.5145, 1.5155),
)
BINS = (16, 4, 2, 2, 2, 2, 1, 1)
EDGES = np.r_[
    np.arange(0.0, 1300.0, 2.0),
    np.arange(1300.0, 3000.0, 10.0),
    np.arange(3000.0, 6001.0, 100.0),
    np.inf,
]


@dataclass(frozen=True)
class Span:
    lo: np.ndarray
    hi: np.ndarray

    def __mul__(self, rhs):
        q = rhs if isinstance(rhs, Span) else Span(rhs, rhs)
        return Span(self.lo * q.lo, self.hi * q.hi)

    __rmul__ = __mul__

    def __add__(self, rhs):
        q = rhs if isinstance(rhs, Span) else Span(rhs, rhs)
        return Span(self.lo + q.lo, self.hi + q.hi)

    __radd__ = __add__

    def __sub__(self, rhs):
        q = rhs if isinstance(rhs, Span) else Span(rhs, rhs)
        return Span(self.lo - q.hi, self.hi - q.lo)

    def __truediv__(self, rhs):
        if isinstance(rhs, Span):
            if np.any(rhs.lo <= 0):
                raise ArithmeticError("nonpositive interval divisor")
            return Span(self.lo / rhs.hi, self.hi / rhs.lo)
        return Span(self.lo / rhs, self.hi / rhs)

    def up(self, fn):
        return Span(fn(self.lo), fn(self.hi))

    def pos(self):
        if np.any(self.lo < 0) or not np.all(np.isfinite(self.hi)):
            raise ArithmeticError("positive expression expected")
        return self


def cells(box, bins):
    if len(box) != len(bins):
        raise ValueError("input dimensions")
    ids = np.indices(bins, dtype=int).reshape(len(bins), -1)
    for (a, b), n, i in zip(box, bins, ids, strict=True):
        edges = np.linspace(a, b, n + 1)
        yield Span(edges[i, None], edges[i + 1, None])


def terms(angle, box=WIDE, bins=BINS):
    lam, offset, wp, scatter, h, oxide, oil, glass = cells(box, bins)
    theta = (angle + offset).up(np.deg2rad)
    if theta.lo.min() < 0 or theta.hi.max() >= np.pi / 2:
        raise ValueError("internal angle")
    S = glass * theta.up(np.sin)
    q = S * S
    y = glass / Span(np.cos(theta.hi), np.cos(theta.lo))
    # Drude energy form. u+iv is the square root of epsilon - q.
    energy = Span(1239.841984332, 1239.841984332) / lam
    amp = wp * wp / (energy * energy + scatter * scatter)
    neg = (amp + q - 1.08).pos()
    im = amp * scatter / energy
    mag = (neg * neg + im * im).up(np.sqrt)
    v = ((mag + neg) * 0.5).up(np.sqrt)
    u = im / (2 * v)
    a0 = u * (1 + q / mag)
    b0 = v * (Span(1.0, 1.0) - q / mag).pos()
    # Effective admittance through the oxide. Use the monotonicity of
    # (b - c)/(1 + b*g) in b to avoid losing correlation.
    k = Span(2 * np.pi, 2 * np.pi) / lam
    wz = (oxide * oxide - q).pos().up(np.sqrt)
    delta = k * wz * h
    if np.any(delta.hi >= np.pi * 0.5):
        raise ValueError("oxide phase")
    t = delta.up(np.tan)
    g = t * wz / (oxide * oxide)
    thick = oxide * oxide * k * h * delta.up(lambda d: np.tan(d) / d)
    den = 1 + b0 * g
    ag = a0 * g
    a = a0 * (1 + t * t) / (den * den + ag * ag)
    b = (
        Span(
            (b0.lo - thick.hi) / (1 + b0.lo * g.hi),
            (b0.hi - thick.lo) / (1 + b0.hi * g.lo),
        ).pos()
        + a * a0 * g / den
    )
    evan = (q - oil * oil).pos().up(np.sqrt)
    return y, oil * oil / evan, a.pos(), b.pos(), k * evan


def abs2(low, high):
    return np.maximum(0, np.maximum(low, -high)) ** 2, np.maximum(
        low * low, high * high
    )


def channel(angle, edges=EDGES, box=WIDE, bins=BINS):
    y, d, a, b, k = terms(angle, box, bins)
    # Glass, evanescent oil, and oxide-coated metal admittances are
    # y, -i d, and a+i b. The glass/oil transfer reduces to a tanh.
    if (np.diff(edges) <= 0).any() or edges[0] < 0:
        raise ValueError("ascending nonnegative gaps")
    z = k * Span(edges[:-1], edges[1:])
    t = z.up(np.tanh)
    ratio = b * t / d
    u = (1 - ratio.hi) * np.where(ratio.hi <= 1, y.lo, y.hi) + a.lo
    v = (1 - ratio.lo) * np.where(ratio.lo <= 1, y.hi, y.lo) + a.hi
    p, q = abs2(u, v)
    signed = y * a / d - d
    u = b.lo + signed.lo * np.where(signed.lo >= 0, t.lo, t.hi)
    v = b.hi + signed.hi * np.where(signed.hi >= 0, t.hi, t.lo)
    r, s = abs2(u, v)
    top = 4 * y * a

    # sech^2(z) written in terms of exp(-2z) to include the infinite tail.
    def ratio2(z):
        e = np.exp(-2 * z)
        return 4 * e / (1 + e) ** 2

    low = (top.lo * ratio2(z.hi) / (q + s)).min(axis=0)
    high = (top.hi * ratio2(z.lo) / np.maximum(1e-20, p + r)).max(axis=0)
    return np.maximum(0.0, low - 1.0e-9), np.minimum(1.0, high + 1.0e-9)


def envelope(angles, **kw):
    return np.array([channel(angle, **kw) for angle in angles])


def linear_bound(bounds, obs, level, sign=1, err=ERR, rel=TOL, edges=EDGES):
    n = len(obs)
    if level not in edges:
        raise ValueError("cell boundary")
    # Split signed coefficients into their positive and negative parts.
    # With intervals, choose low for positive and high for negative.
    cost = np.r_[VIEW**2, obs + budget(obs, err, rel), -obs + budget(obs, err, rel)]
    lo, hi = bounds[:, 0], bounds[:, 1]
    A = np.column_stack((-np.ones(lo.shape[1]), -lo.T, hi.T))
    # The interval to the left covers the level itself.
    flag = (edges[1:] <= level).astype(float) * sign
    r = linprog(cost, A_ub=A, b_ub=-flag, method="highs")
    if not r.success:
        raise ValueError("incompatible data")
    w = r.x[1 : n + 1] - r.x[n + 1 :]
    offset = max(0.0, np.max(flag - np.maximum(w, 0) @ lo + np.maximum(-w, 0) @ hi))
    return offset + 1e-9, w
