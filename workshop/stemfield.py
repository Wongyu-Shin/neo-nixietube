"""Local field of a newly exposed dielectric above a conducting meniscus.

Length in mm, surface density in µC/m², charge in pC, capacity in pF.
A rotational model resolves the small contact and the depression of the metal
at the dielectric. The liquid is equipotential. An insulated outer boundary
forces its induced charge to cancel the source. A fixed potential on that
boundary is a separate domain-size check.
"""

from math import pi
from functools import cached_property
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import splu
from scipy.interpolate import PchipInterpolator

from .strand import depression, R

EPS0 = 0.0088541878128


def axis(hi, step, q=1.085, uniform=0.0):
    n = int(np.ceil(uniform / step))
    s = step if not n else uniform / n
    x = np.arange(n + 1) * s
    y = [0.0]
    while y[-1] < hi - uniform:
        y.append(y[-1] + s * q ** (len(y) - 1))
    return np.r_[x, uniform + np.array(y[1:]) * ((hi - uniform) / y[-1])]


def faces(v):
    a = v[:-1, :-1].ravel()
    b = v[1:, :-1].ravel()
    c = v[1:, 1:].ravel()
    d = v[:-1, 1:].ravel()
    q = (np.indices((v.shape[0] - 1, v.shape[1] - 1)).sum(axis=0).ravel() % 2).astype(bool)
    return np.vstack(
        (
            np.c_[a[q], b[q], c[q]],
            np.c_[a[q], c[q], d[q]],
            np.c_[a[~q], b[~q], d[~q]],
            np.c_[b[~q], c[~q], d[~q]],
        )
    )


class Field:
    def __init__(self, a=0.15, theta=R, eps=4.6, res=12, far=6.0, ground=False, depth=3.0, window=1.25):
        assert a > 0 and eps >= 1 and far > window and depth > 0
        self.a, self.eps, self.far, self.ground = a, eps, far, ground
        self.res = res
        dr = a / res
        growth = 1 + 0.8 / res
        r = np.r_[np.linspace(0, a, res + 1)[:-1], a + axis(far - a, dr, growth)]
        h = self.h = axis(far, dr, growth, window)
        k = axis(depth, dr, growth)
        # Coordinates at z=0 coincide with the dielectric/liquid contact line.
        x, y = np.meshgrid(r, h, indexing="ij")
        if theta != 90:
            offset, rad, z, s = depression(a, theta)
            v = PchipInterpolator(rad, z)(r[res:])
            if not np.isfinite(v).all():
                raise ValueError("far radius beyond meniscus")
            y[res:] += (offset + v)[:, None] * (1 - h / far)[None, :] ** 2
        u = np.arange(x.size).reshape(x.shape)
        R2, Z2 = np.meshgrid(r[: res + 1], -k[:0:-1], indexing="ij")
        v = x.size + np.arange(R2.size).reshape(R2.shape)
        v = np.column_stack((v, u[: res + 1, 0]))
        self.tag = u[res]
        self.rad, self.lid, self.ids = r[res:], y[res:, 0], u[res:]
        self.theta = theta
        self.xyz = np.vstack((np.c_[x.ravel(), y.ravel()], np.c_[R2.ravel(), Z2.ravel()]))
        self.mesh = t = np.vstack((faces(u), faces(v)))
        self.metal = np.unique(np.r_[u[res:, 0], v[-1], v[:, 0]])
        self.edge = np.unique(np.r_[u[:, -1], u[-1, 1:]])
        fixed = np.r_[self.metal, self.edge] if ground else self.metal
        self.free = np.setdiff1d(np.arange(len(self.xyz)), fixed)
        X, Y = self.xyz[t].transpose(2, 0, 1)
        det = (X * np.roll(Y, -1, axis=1) - Y * np.roll(X, -1, axis=1)).sum(1)
        assert np.min(det) > 0
        mid = X.mean(axis=1)
        T = np.stack((Y, -X), axis=-1)
        g = (np.roll(T, -1, axis=1) - np.roll(T, 1, axis=1)) / det[:, None, None]
        self.grad = g
        self.gas = mid > a
        weight = EPS0 * np.where(self.gas, 1.0, eps) * pi * mid * det
        blocks = (g @ g.transpose(0, 2, 1)) * weight[:, None, None]
        i, j = np.broadcast_arrays(t[:, :, None], t[:, None, :])
        self.K = coo_matrix((blocks.ravel(), (i.ravel(), j.ravel())), shape=(len(self.xyz),) * 2).tocsc()

    @cached_property
    def lu(self):
        return splu(self.K[self.free, :][:, self.free])

    def charge(self, width):
        # Exact loading of piecewise-linear boundary functions on 0<=z<=width.
        h = self.h
        if not 0 <= width <= h[-1]:
            raise ValueError("width")
        dh = np.diff(h)
        w = np.clip((width - h[:-1]) / dh, 0.0, 1.0)
        b = 2 * pi * self.a * dh * w
        a = np.zeros(len(h))
        a[:-1] = b * (1 - w * 0.5)
        a[1:] += b * w * 0.5
        return a

    def solve(self, strip):
        q = np.zeros(len(self.xyz))
        q[self.tag] = strip
        v = np.zeros(len(q))
        v[self.free] = self.lu.solve(q[self.free])
        d = self.K @ v
        g = d - q
        residual = np.max(abs(g[self.free]))
        work = 0.5 * (q @ v)
        cancel = g[self.metal].sum() + q.sum()
        if not self.ground and abs(cancel) > 1.0e-8:
            raise ArithmeticError("net charge")
        err = abs(0.5 * d @ v - work)
        if max(err, residual) > 1.0e-8:
            raise ArithmeticError((err, residual))
        return v, dict(
            pC=q.sum(),
            pJ=work,
            peak=np.max(v[self.tag]),
            gas=v.max(),
            min=v.min(),
            leak=cancel,
            work=err,
            error=residual,
        )
