"""Weighting potentials and electrostatic energy on the half-cell, mm, pC, pF, V."""

import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import cg
from sim.gallium import EPS0
from .core_mesh import (
    mesh,
    GROUND,
    WIRE,
    LEFT,
    RIGHT,
    DROPLET,
    WET,
    RAIL,
    GLASS,
    R,
    PI,
    state,
    footprint,
)


def stiffness(v, cells, regions, er):
    # Symmetric pair. Integrate 2 * (1/2) eps grad u^2 on the half-cell.
    n = len(v)
    k = 0
    sums = np.zeros(4)
    for i in range(0, len(cells), 80000):
        m = cells[i : i + 80000]
        zone = regions[i : i + 80000]
        a = v[m[:, 1:]] - v[m[:, 0], None]
        vol = np.linalg.det(a) / 6.0
        if min(vol) <= 0:
            raise ArithmeticError("volume")
        sums += np.bincount(zone, weights=vol, minlength=4)
        d = np.linalg.inv(a).transpose(0, 2, 1)
        g = np.concatenate([-d.sum(axis=1, keepdims=True), d], axis=1)
        kg = (g @ g.transpose(0, 2, 1)) * (
            2 * EPS0 * vol * np.where(zone == GLASS, er, 1.0)
        )[:, None, None]
        r, s = np.broadcast_arrays(m[:, :, None], m[:, None, :])
        k = k + coo_matrix((kg.ravel(), (r.ravel(), s.ravel())), shape=(n, n)).tocsr()
    return k, sums


class Solver:
    def __init__(self, sample, rtol=1e-10):
        import pyamg

        self.rtol = rtol
        self.v, m, j, self.faces, self.tags = mesh(sample)
        self.p = sample
        self.k, self.vol = stiffness(self.v, m, j, sample.wall)
        # A nearly flat tetrahedron can make the diagonal huge while the
        # recursive CG residual still appears small. The scale is pF.
        if not np.all(np.isfinite(self.k.data)) or max(self.k.diagonal()) > 1.0e5:
            raise ArithmeticError("stiffness outlier: regenerate the mesh")
        self.size = len(m)
        self.nodes = {}
        for key, tag in (
            ("cage", GROUND),
            ("wire", WIRE),
            ("left", LEFT),
            ("right", RIGHT),
            ("drop", DROPLET),
        ):
            active = self.tags == tag
            if tag == DROPLET:
                active |= self.tags == WET
            if np.any(active):
                self.nodes[key] = np.unique(self.faces[active])
        metal = np.concatenate(list(self.nodes.values()))
        if len(np.unique(metal)) != len(metal):
            raise ValueError("short")
        self.free = np.setdiff1d(np.arange(len(self.v)), metal)
        self.a = self.k[self.free, :][:, self.free]
        self.pre = pyamg.ruge_stuben_solver(self.a).aspreconditioner()
        self.errors = []
        self.u = {}

    def solve(self, b):
        x, flag = cg(self.a, b, M=self.pre, rtol=self.rtol, maxiter=600)
        if flag:
            raise ArithmeticError(("CG", flag))
        self.errors.append(
            float(np.linalg.norm(self.a @ x - b) / np.linalg.norm(b))
            if np.any(b)
            else 0.0
        )
        if not np.isfinite(self.errors[-1]) or self.errors[-1] > max(
            2.0e-9, 2 * self.rtol
        ):
            raise ArithmeticError("explicit residual")
        return x

    def unit(self, key):
        if key in self.u:
            return self.u[key]
        y = np.zeros(len(self.v))
        idx = self.nodes[key]
        y[idx] = 1.0
        y[self.free] = self.solve(-(self.k @ y)[self.free])
        self.u[key] = y
        return y

    def weight(self, key):
        """At unit electrode bias let the metal float with zero total charge.
        Its voltage also gives the response to one unit of droplet charge.
        """
        w = self.unit(key)
        if "drop" not in self.nodes:
            return w, 0.0
        drop = self.unit("drop")
        q = self.k @ drop
        a = -(w @ q) / (drop @ q)
        return w + a * drop, a

    def balance(self, w):
        d = self.k @ w
        return {k: d[n].sum() for k, n in self.nodes.items()}

    def replay(self, src, body):
        """Solve the loaded problem with the actual specified free charges.
        Reactions include sources assigned to the wet contact nodes.
        """
        p = np.zeros(len(self.v))
        p[self.free] = self.solve(src[self.free])
        u = self.unit("drop")
        c = u @ (self.k @ u)
        potential = (body + u @ src) / c
        p += u * potential
        q = self.k @ p - src
        metal = {k: q[t].sum() for k, t in self.nodes.items()}
        return p, metal, 0.5 * (p @ (self.k @ p))


class Trail:
    """Integrate deposits on the two unrolled surfaces. A material point is
    indexed by transverse arc u and the axial centre position t of the drop
    as it leaves that point. Matched charges on both sides are assumed.
    """

    def __init__(self, s, lead=30.0, pitch=0.125, n=24):
        from matplotlib.tri import Triangulation

        self.s = s
        p = s.p
        g, z = state(p.kind, p.moving)
        line = footprint(g, z, 3072)
        a = np.argmin(line[:, 0])
        b = np.argmax(line[:, 0])
        arc = line[(a + np.arange(1 + (b - a) % len(line))) % len(line)]
        if np.min(np.diff(arc[:, 0])) <= 0:
            raise ArithmeticError("overhanging")
        self.width = 2 * np.ptp(line[:, 0])
        tt, w = np.polynomial.legendre.leggauss(n)
        self.u = 0.5 * (tt * np.ptp(line[:, 0]) + np.sum(line[:, 0].take([a, b])))
        self.edge = np.interp(self.u, arc[:, 0], arc[:, 1])
        f = s.faces[(s.tags == RAIL) | (s.tags == WET)]
        x, y, z = s.v.T
        coords = np.angle(np.exp(1j * (np.arctan2(y - R, z) - g.phi)))
        f = f[(np.ptp(coords[f], axis=1) < PI)]
        h = Triangulation(x, coords, triangles=f)
        length = (p.x if p.x is not None else 30.0) + lead
        if length < 0 or pitch <= 0:
            raise ValueError("stroke")
        count = max(1, round(length / pitch))
        self.pixels = length / count
        self.t = (
            np.linspace(-lead, -lead + length, count, endpoint=False)
            + self.pixels * 0.5
        )
        self.x = self.t[:, None] + self.edge
        query = np.stack(np.broadcast_arrays(self.x, self.u), axis=-1)
        which = h.get_trifinder()(query[..., 0], query[..., 1])
        if which.min() < 0:
            raise ArithmeticError("outside wall")
        self.idx = h.triangles[which]
        xy = np.column_stack([x, coords])[self.idx]
        u = xy[:, :, :2, :] - xy[:, :, 2:, :]
        bary = np.linalg.solve(u.swapaxes(-1, -2), (query - xy[:, :, 2, :])[..., None])[
            ..., 0
        ]
        self.phi = np.concatenate([bary, 1 - bary.sum(axis=2, keepdims=True)], axis=2)
        if np.min(self.phi) < -1e-7:
            raise ArithmeticError("point outside")
        self.da = w * 0.5 * self.width * self.pixels
        self.mass = self.phi * self.da[None, :, None]

    def rhs(self, sigma=1.0):
        q = self.mass * np.broadcast_to(sigma, self.x.shape)[..., None]
        return np.bincount(self.idx.ravel(), weights=q.ravel(), minlength=len(self.s.v))

    def values(self, vec):
        return (vec[self.idx] * self.phi).sum(axis=2)
