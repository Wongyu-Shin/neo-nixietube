"""Half-cup equilibrium with an off-axis stationary cylindrical wall.

The geometry is mirror symmetric in y. Coordinates are mm, energy microjoule,
force mN and pressure mN/mm2. The flat lower face of the post is submerged.
"""

from functools import cached_property
from math import pi, sqrt, radians, cos
import numpy as np
from scipy.spatial import Delaunay
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import splu
from .contact import GAMMA, MID, A, R
from .swirl import RHO, G

B = 11.5
GRT = RHO * G * 1e-6
VOL = 16e6 / RHO
S0 = cos(radians(MID))


def draw(x, a, level, cup=B):
    h = 0.52 / level
    rows = []

    def arc(r, n, o):
        angle = np.linspace(0, pi, n + 1)
        rows.append(o + r * np.exp(1j * angle))
        return np.arange(len(rows[-1])) + sum(len(v) for v in rows[:-1])

    n = max(10, round(12 * level))
    ins = arc(a, n, x)
    dense = max(42, round(74 * level))
    outer = arc(cup, dense, 0.0)
    for k in [0.20, 0.65, 1.32]:
        arc(cup - k * h, dense, 0.0)
    r = a
    while r < a + min(1.25, 3 * h):
        dr = min(h * 0.78, r * pi / n)
        r += dr
        arc(r, max(n, round(pi * r / (min(h * 0.85, r * pi / n)))), x)
    if abs(x) + r + 3 * h >= cup:
        raise ValueError("separate rod and outer boundary nodes")
    for k, y in enumerate(np.arange(0.0, cup, h * sqrt(0.75))):
        z = np.arange(-cup, cup, h) + (k % 2) * h / 2 + 1j * y
        v = z[(abs(z) < cup - 2.15 * h) & (abs(z - x) > r + 0.68 * h)]
        if len(v):
            rows.append(v)
    vec = np.concatenate(rows)
    p = np.stack((vec.real, vec.imag), axis=1)
    p[np.abs(p[:, 1]) < 1.0e-10, 1] = 0.0
    cells = Delaunay(p).simplices
    t = cells[~np.all(np.isin(cells, ins), axis=1)]
    assert np.min(np.abs(vec[t].mean(1) - x)) > a
    return p, t, ins, outer


class Section:
    def __init__(self, x=6.0, a=0.15, level=1.0, lower=2.0, cup=B):
        self.x, self.a, self.cup = x, a, cup
        self.p, self.t, self.inner, self.outer = draw(x, a, level, cup)
        t = self.t
        self.n = len(self.p)
        x, y = self.p[t].transpose(2, 0, 1)
        den = np.sum(x * np.roll(y, -1, axis=1) - y * np.roll(x, -1, axis=1), axis=1)
        assert np.min(den) > 0
        self.area = area = den / 2
        s = np.stack((y, -x), axis=-1)
        self.gradient = (np.roll(s, -1, axis=1) - np.roll(s, 1, axis=1)) / den[:, None, None]
        self.i, self.j = np.broadcast_arrays(t[:, :, None], t[:, None, :])
        self.mass = self.assemble((np.eye(3) + 1)[None, :, :] * (area / 12)[:, None, None])
        self.vol = np.asarray(self.mass.sum(1)).ravel()
        self.ins = self.line(self.inner, pi * a)
        self.out = self.line(self.outer, pi * cup)
        self.volume = (VOL - pi * a * a * lower) * 0.5
        self.lower = lower
        self.xy = p = self.p[:, 0] + 1j * self.p[:, 1]
        self.radius = abs(p - self.x)
        self.angle = np.angle(p - self.x)
        self.border = np.unique(np.r_[self.inner, self.outer])
        self.inside = np.setdiff1d(np.arange(self.n), self.border)

    def assemble(self, val):
        return coo_matrix(
            (val.ravel(), (self.i.ravel(), self.j.ravel())), shape=(self.n, self.n)
        ).tocsc()

    def line(self, nodes, length):
        t = np.zeros(self.n)
        t[nodes] = length / (len(nodes) - 1)
        t[nodes[[0, -1]]] *= 0.5
        return t

    def forces(self, h):
        G = self.gradient
        g = np.einsum("tik,ti->tk", G, h[self.t])
        w = np.sqrt(1 + (g * g).sum(1))
        v = GAMMA * self.area / w
        r = np.einsum("tik,tk->ti", G, g)
        residual = np.bincount(
            self.t.ravel(), weights=(v[:, None] * r).ravel(), minlength=self.n
        ) + GRT * (self.mass @ h)
        s = r / w[:, None]
        K = (
            self.assemble(v[:, None, None] * (G @ G.transpose(0, 2, 1) - s[:, :, None] * s[:, None, :]))
            + GRT * self.mass
        )
        return residual, K

    def solve(self, pin=S0, wall=S0, held=None, seed=None):
        f = GAMMA * (pin * self.ins + wall * self.out)
        idx = np.arange(self.n) if held is None else np.setdiff1d(np.arange(self.n), self.outer)
        h = np.full(self.n, self.volume / self.vol.sum()) if seed is None else seed.copy()
        if held is not None:
            h[self.outer] = held[self.outer]
        p = GRT * self.volume / self.vol.sum() - f.sum() / self.vol.sum()
        for i in range(25):
            lhs, K = self.forces(h)
            err = lhs - f - p * self.vol
            if np.max(np.abs(err[idx])) < 1e-11 and abs(self.vol @ h - self.volume) < 2.0e-9:
                assert np.min(h[self.inner]) > self.lower
                return h, p, err
            du, dv = splu(K[idx, :][:, idx]).solve(np.column_stack((-err[idx], self.vol[idx]))).T
            dp = (self.volume - self.vol @ h - du @ self.vol[idx]) / (dv @ self.vol[idx])
            d = du + dp * dv
            k = min(1.0, 4.0 / np.max(abs(d)))
            h[idx] += d * k
            p += dp * k
        raise ArithmeticError("equilibrium did not converge")

    @cached_property
    def rest(self):
        return self.solve()[0]

    def compare(self, pair=(A, R), pinned=True):
        curves = []
        for theta in pair:
            h, p, res = self.solve(
                cos(radians(theta)), held=self.rest if pinned else None, seed=self.rest
            )
            curves.append(h)
        lo, hi = curves
        m = hi - lo
        av = m @ self.ins / (pi * self.a)
        force = pi * 2 * self.a * GAMMA * (cos(radians(pair[1])) - cos(radians(pair[0])))
        return dict(
            nodes=self.n,
            area=self.area.sum() * 2,
            top=self.rest.max(),
            pin=self.rest @ self.ins / (pi * self.a),
            slope=np.ptp(self.rest[self.inner]),
            lo=m[self.inner].min(),
            hi=m[self.inner].max(),
            dead=av,
            compliance=av / force,
        )
