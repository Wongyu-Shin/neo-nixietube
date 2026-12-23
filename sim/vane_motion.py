"""Read the separated charges while the far-side oil film drains.

Interpolate reduced capacitances, not instantaneous voltages. At a
geometry change the boundary charge stays fixed. Compare left, midpoint
and right holds. Capacitance interpolation is a model approximation.
"""

from __future__ import annotations
import numpy as np
from scipy.linalg import eigh, solve
from .vane_relax import T, cost
from .orbit_stop import TARGETS

START = (0.0, 0.1, 1.0, 5.0, 10.0, 60.0, 600.0, 3600.0, 28800.0)


class Drainage:
    def __init__(self, a, ratio):
        self.a = a
        self.ratio = ratio
        self.t = np.asarray(TARGETS)
        self.x = np.log1p(self.t / 0.01)
        self.samples = [a.g.oil(t) for t in self.t]
        self.base = a.mat - a.oil
        self.j = a.g.G / ratio
        self.src = np.zeros((len(self.base), a.g.k + 2))
        self.src[:, :2] = a.sources[:, :2]
        self.src[a.n :, 2:] = np.eye(a.g.k)
        self.loss = 1.0

    def sample(self, t):
        if t < 0 or t > self.t[-1]:
            raise ValueError("drainage time")
        pos = np.log1p(t / 0.01)
        i = min(max(np.searchsorted(self.x, pos) - 1, 0), len(self.x) - 2)
        w = (pos - self.x[i]) / (self.x[i + 1] - self.x[i])
        return self.samples[i] * (1 - w) + self.samples[i + 1] * w

    def combine(self, A, t):
        C = A.copy()
        n = self.a.n
        C[:n, :n] += self.sample(t)
        return C

    def transfer(self, Q, t, dt):
        if not dt:
            return Q
        C = self.combine(self.base, t)
        G = self.j.copy()
        n = self.a.n
        G[:n, :n] += self.sample(t) * self.loss
        rate, U = eigh(G, C, driver="gvd")
        if rate.min() < -1.0e-7:
            raise ArithmeticError("unstable")
        return Q + (C @ U) @ (
            np.expm1(-np.maximum(rate, 0.0) * dt / T)[:, None] * (U.T @ Q)
        )

    def read(self, Q, t):
        C = self.combine(self.base, t)
        psi = solve(C, Q, assume_a="pos")
        return self.a.lead @ psi[self.a.n :]

    def run(
        self, start, clock, frac=0.5, slow=1.0, oil=1.0, glass=1.0, film=0.0, extra=None
    ):
        if min(slow, oil, glass) <= 0:
            raise ValueError("time scale")
        self.loss = 1.0 / oil
        self.j = self.a.g.G / (self.ratio * glass)
        n = self.a.n
        self.j[n:, n:] += film * self.a.lateral
        Q = self.src.copy() if extra is None else np.c_[self.src, extra]
        t0 = start
        values = [self.read(Q, start)]
        for t in start + clock[1:] * T / slow:
            for end in np.r_[self.t[(self.t > t0) & (self.t < t)], t]:
                dt = end - t0
                Q = self.transfer(Q, t0 + frac * dt, dt * slow)
                t0 = end
            values.append(self.read(Q, t))
        err = max(
            abs(
                Q[self.a.n - 1, : self.src.shape[1]]
                - np.exp(-clock[-1] / oil) * self.src[self.a.n - 1]
            )
        )
        return np.vstack(values), err


def sequence(a, d, clock):
    model = Drainage(a, d["ratio"])
    k = d["fit"]
    cases = []
    for start in START:
        for frac in (0.0, 0.5, 1.0) if start in (0.0, 10.0, 28800.0) else (0.5,):
            mat, err = model.run(start, clock, frac)
            y = k @ mat
            cases.append(
                dict(
                    key=d["key"],
                    start=start,
                    frac=frac,
                    metal=40 * y[0],
                    ring=y[1],
                    dry=max(abs(y[2:])),
                    bound=cost(k, mat),
                    balance=err,
                )
            )
    return cases
