"""Axisymmetric sheet charges on a released diaphragm and a dry plate.
The nodal electrical forces are shape derivatives of the same energy used
by the triangular Poisson solve. No imposed potential or electron source.
Units mm, µC/m² = pC/mm², pF, V, pJ. Mechanical loads returned in mN.
"""

import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve
from .diaphragm import shape, restored
from .gallium import EPS0


def radial(a, b, h, ratio):
    """Fine at a, coarser toward b."""
    length = abs(b - a)
    n = int(np.ceil(np.log1p((ratio - 1) * length / h) / np.log(ratio)))
    q = np.expm1(np.log(ratio) * np.arange(n + 1))
    return a + (b - a) * q / q[-1]


class Field:
    def __init__(
        self,
        c,
        contact,
        h=0.02,
        size=2.0,
        glass=4.6,
        poly=2.0,
        grounded=False,
        alternate=False,
    ):
        f = c.f
        self.plate = c
        assert 0 < contact < f.radius
        self.radius = a = contact
        outer = size * f.radius
        # Resolve the disk rim without taking thousands of elements to the far field.
        inner = np.linspace(0, a, int(np.ceil(a / h)) + 1)
        scale = max(0.12, float(np.sqrt(h / 0.8)))
        middle = np.linspace(a, f.radius, int(np.ceil((f.radius - a) / (2 * h))) + 1)
        r = np.r_[inner[:-1], middle[:-1], radial(f.radius, outer, 2 * h, 1 + scale)]
        self.r = r
        self.nx = len(r)
        self.dof = 3 * (c.n + 1)
        ii = np.clip(np.floor(r / c.h).astype(int), 0, c.n - 1)
        self.indices = c.index[ii]
        self.matrix = shape(np.minimum(1.0, r / c.h - ii), 0)
        self.matrix[r > f.radius] = 0.0
        # Film underside at gap-w, top surface follows the same w. The outer
        # mesh is stationary. Air between the two charged faces is remeshed.
        bottom = np.r_[
            radial(-1.0, -outer, 0.06, 1 + scale)[:0:-1],
            radial(0.0, -1.0, h * 0.7, 1 + scale)[::-1],
        ]
        lower = len(bottom) - 1
        void = np.linspace(0, f.gap, max(5, int(np.ceil(f.gap / h)) + 1))
        upper = lower + len(void) - 1
        film = np.linspace(0, f.depth, max(3, int(np.ceil(f.depth / h)) + 1))
        sky = radial(f.gap + f.depth, outer, h * 0.7, 1 + scale)
        self.y = np.r_[bottom, void[1:], f.gap + film[1:], sky[1:]]
        self.yd = np.r_[
            0 * bottom,
            -void[1:] / f.gap,
            0 * film[1:] - 1.0,
            (sky[1:] - outer) / (outer - sky[0]),
        ]
        self.low, self.high = lower, upper
        ids = np.arange(len(self.y) * len(r)).reshape(len(self.y), -1)
        self.n = ids.size
        k = ids[:-1, :-1].ravel()
        v = k + 1
        j = k + self.nx
        l = j + 1
        self.tri = np.stack(([k, v, l], [k, l, j]), axis=2).reshape(3, -1).T
        if alternate:
            self.tri = np.stack(([k, v, j], [v, l, j]), axis=2).reshape(3, -1).T
        self.x3 = np.tile(r, len(self.y))[self.tri]
        self.rows = np.broadcast_to(self.tri[:, :, None], (len(self.tri), 3, 3)).ravel()
        self.cols = np.broadcast_to(self.tri[:, None, :], (len(self.tri), 3, 3)).ravel()
        mid = self.y[self.tri // self.nx].mean(axis=1)
        ep = np.ones(len(mid))
        ep[(mid < 0) & (mid >= -1)] = glass
        ep[(mid > f.gap) & (mid < f.gap + f.depth)] = poly
        self.glass = (mid < 0) & (mid >= -1)
        self.fac = np.pi * EPS0 * ep * self.x3.mean(axis=1)
        # The coordinate origin is an axis of symmetry. No 1/r source.
        mask = np.ones(ids.shape, bool)
        if grounded:
            mask[[0, -1], :] = False
            mask[:, -1] = False
        else:
            mask[0, -1] = False  # gauge only
        self.free = mask.ravel()
        q0 = np.zeros_like(r)
        weight = np.pi * np.diff(inner) / 3
        q0[: len(inner) - 1] += weight * (2 * inner[:-1] + inner[1:])
        q0[1 : len(inner)] += weight * (inner[:-1] + 2 * inner[1:])
        assert np.isclose(q0.sum(), np.pi * a * a)
        self.charge = np.zeros_like(ids, dtype=float)
        self.charge[lower, :] = -q0
        self.charge[upper, :] = q0
        self.charge = self.charge.ravel()

    def compute(self, x, sigma, keep=False):
        w = (x[self.indices] * self.matrix).sum(axis=1)
        sheet = self.y[:, None] + self.yd[:, None] * w
        if np.diff(sheet, axis=0).min() <= 0:
            raise ArithmeticError("gap closed")
        z = sheet.ravel()[self.tri]
        r = self.x3
        d = (r[:, 1] - r[:, 0]) * (z[:, 2] - z[:, 0]) - (r[:, 2] - r[:, 0]) * (
            z[:, 1] - z[:, 0]
        )
        assert np.all(d > 0)

        def diff(v):
            return (
                np.stack(
                    [v[:, 1] - v[:, 2], v[:, 2] - v[:, 0], v[:, 0] - v[:, 1]], axis=1
                )
                / d[:, None]
            )

        dr = diff(z)
        dz = -diff(r)
        coef = self.fac * d
        k = coef[:, None, None] * (
            dr[:, :, None] * dr[:, None, :] + dz[:, :, None] * dz[:, None, :]
        )
        mat = coo_matrix(
            (k.ravel(), (self.rows, self.cols)), shape=(self.n, self.n)
        ).tocsr()
        q = self.charge * sigma
        phi = np.zeros_like(q)
        free = self.free
        phi[free] = spsolve(
            mat[free][:, free].tocsc(), q[free], permc_spec="MMD_AT_PLUS_A"
        )
        vals = phi[self.tri]
        g = (dr * vals).sum(axis=1)
        h = (dz * vals).sum(axis=1)
        # Fixed-charge energy is q^T K^{-1} q / 2, force is -dU/dw.
        dv = coef[:, None] * (
            ((g * g - h * h) * 0.5)[:, None] * dz - (g * h)[:, None] * dr
        )
        nodal = np.bincount(self.tri.ravel(), weights=dv.ravel(), minlength=self.n)
        vertical = self.yd @ nodal.reshape((-1, self.nx))
        force = (
            np.bincount(
                self.indices.ravel(),
                weights=(self.matrix * vertical[:, None]).ravel(),
                minlength=self.dof,
            )
            * 1e-6
        )
        residual = float(np.max(abs((mat @ phi - q)[free])))
        per = coef * (g * g + h * h) * 0.5
        energy = phi @ q * 0.5
        assert abs(per.sum() - energy) < 1.0e-6 * max(1.0, abs(energy))
        summary = dict(
            energy_nj=float(energy * 1.0e-3),
            residual=residual,
            pressure=float(vertical.sum() * 1e-3 / (np.pi * self.radius**2)),
            glass_nj=float(per[self.glass].sum() * 1e-3),
            gap_um=float(sheet[self.high].min() * 1000),
            first_V=float(
                (
                    phi.reshape(sheet.shape)[self.high]
                    - phi.reshape(sheet.shape)[self.low]
                )[0]
            ),
        )
        if keep:
            summary["detail"] = (r, z, phi.reshape(sheet.shape), sheet, g, h)
        return force, summary

    def equilibrate(self, sigma, keep=False):
        c = self.plate
        x, ref = restored(c, self.radius, sigma)
        if ref["open"] < 0.0001:
            x *= 0.7
        for iteration in range(25):
            load, stats = self.compute(x, sigma)
            solution, p, state = c.solve(load, x)
            if p.sum() > 0.0001 or solution[0] > c.f.gap - 0.00005:
                return dict(closed=True, iteration=iteration + 1)
            delta = float(np.max(abs(solution - x)))
            if delta < 5.0e-7:
                if keep:
                    load, stats = self.compute(x, sigma, True)
                return stats | dict(
                    closed=False,
                    iteration=iteration + 1,
                    defect=delta,
                    ref_nj=ref["field_nj"],
                    ref_gap=ref["open"] * 1000,
                    ref_pressure=ref["pressure"],
                    u=x if keep else None,
                )
            x = solution
        raise ArithmeticError("field/plate mismatch")
