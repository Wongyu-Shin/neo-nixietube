"""Field-line check independent of the ion return map.

Classical first Townsend coefficient in air or nitrogen (p in Torr, E in
V/cm). Integrate along the curved gas trajectory and also report separately
the part outside the tabulated E/p interval. Surface density in µC/m².
"""

from dataclasses import dataclass
import numpy as np
from scipy.interpolate import RectBivariateSpline, CubicSpline
from .wetcharge import frame

GAS = {"air": (15.0, 365.0, 100.0, 800.0), "n2": (12.0, 342.0, 100.0, 600.0)}


class Potential:
    def __init__(self, s, v):
        self.limit = s.far
        self.a = s.a
        self.lip = CubicSpline(s.rad, s.lid, extrapolate=True)
        self.v = RectBivariateSpline(s.rad, s.h, v[s.ids])

    def sample(self, x):
        r, z = x.T
        f = self.lip(r)
        H = self.limit
        # z = u + f(r) (1-u/H)^2. Use the well-conditioned inverse.
        t = 2.0 * (H - z) / (H + np.sqrt(H * H - 4.0 * f * (H - z)))
        h = H * (1 - t)
        value = self.v.ev(r, h)
        dz = self.v.ev(r, h, dy=1) / (1.0 - 2.0 * f * t / H)
        dr = self.v.ev(r, h, dx=1) - dz * self.lip(r, 1) * t**2
        strength = np.hypot(dr, dz)
        return value, np.column_stack((-dr, -dz)) / np.maximum(1.0e-18, strength[:, None]), strength


@dataclass
class Paths:
    points: np.ndarray
    length: np.ndarray
    field: np.ndarray
    start: np.ndarray
    hit: np.ndarray
    end: np.ndarray

    @property
    def error(self):
        return np.max(abs((self.length * self.field).sum(0) - self.start)[self.hit]) / self.start.max()

    def gain(self, gas, sigma, pressures):
        A, B, lo, hi = GAS[gas]
        results = []
        # 1 mm = .1 cm. 1 V/mm = 10 V/cm.
        for p in pressures:
            ep = self.field * (10 * sigma / p)
            alpha = A * p * np.exp(-B / np.maximum(ep, 1.0e-15))
            q = alpha * self.length * 0.1
            q[:, ~self.hit] = 0.0
            counts = q.sum(0)
            good = (q * ((ep >= lo) & (ep <= hi))).sum(0)
            i = int(counts.argmax())
            results.append(
                dict(
                    p=p,
                    alpha=counts[i],
                    valid=good[i],
                    inRange=good.max(),
                    index=i,
                    height=self.points[0, i, 1],
                    drop=self.start[i] * sigma,
                    dist=self.length[:, i].sum(),
                    bound=A * self.start[i] * sigma / (B * np.e),
                )
            )
        return results

    def curve(self, i, n=45):
        X = self.points[:, i]
        s = np.r_[0.0, np.cumsum(self.length[:, i])]
        grid = np.linspace(0.0, s[-1], n)
        return np.column_stack([np.interp(grid, s, X[:, k]) for k in (0, 1)])


def routes(s, v, starts, step=0.002):
    m = Potential(s, v)
    x = np.column_stack((np.full(len(starts), s.a), starts))
    v0, p0, _ = m.sample(x)
    ok = p0[:, 0] > 0.0
    hit = np.zeros(len(starts), bool)
    pts = [x]
    values = []
    lengths = []
    for _ in range(int(s.far * 3 / step)):
        if not np.any(ok):
            break
        _, d, _ = m.sample(x)
        _, u, val = m.sample(x + 0.5 * step * d)
        y = x + step * u
        ok &= (y[:, 0] >= s.a) & (y.max(1) < s.far)
        touch = ok & (y[:, 1] <= m.lip(y[:, 0]))
        dl = step * ok
        if np.any(touch):
            r = x[touch]
            ds = u[touch]
            lo, hi = np.zeros(len(r)), np.full(len(r), step)
            for _ in range(24):
                t = 0.5 * (lo + hi)
                q = r + t[:, None] * ds
                wet = q[:, 1] <= m.lip(q[:, 0])
                lo = np.where(wet, lo, t)
                hi = np.where(wet, t, hi)
            dl[touch] = 0.5 * (lo + hi)
            val[touch] = m.sample(r + ds * dl[touch, None] * 0.5)[2]
        x = x + u * dl[:, None]
        hit |= touch
        ok &= ~touch
        pts.append(x)
        lengths.append(dl)
        values.append(val)
    if not hit.any():
        raise ArithmeticError("no trajectories ending on conductor")
    return Paths(np.array(pts), np.array(lengths), np.array(values), v0, hit, x)


def trace(t, j, tau=0.0, n=64, res=16, step=0.002, **kw):
    m, s, q, v = next(frame(t, j, res=res, taus=(tau,), **kw))
    starts = t.cut(j)[1].max() * (np.arange(n) + 0.5) / n
    return routes(s, v, starts, step)
