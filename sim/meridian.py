"""First-generation electron collisions on the actual P1 electrostatic surface.

A regular polygonal approximation of the azimuth extrudes each triangle in
straight sectors. Face crossings and the orbit integral are analytic between
collisions. Sector count is independently refinable from the meridional mesh.
"""

from __future__ import annotations
import ctypes as ct
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
import numpy as np

from .electron import NS
from .sleeve import Solved


@lru_cache(maxsize=1)
def native(folder: Path):
    f = ct.CDLL(str(folder.resolve() / "meridian.so")).neon_meridian
    i, d, a = ct.c_int, ct.c_double, ct.c_void_p
    f.argtypes = [
        i,
        ct.c_uint64,
        i,
        i,
        d,
        d,
        d,
        a,
        a,
        a,
        a,
        i,
        d,
        d,
        a,
        d,
        i,
        i,
        a,
        a,
        a,
        a,
        i,
        i,
    ]
    f.restype = i
    sigma = np.fromfile(folder / "wide.bin").reshape(70001, 50)
    loss = np.fromfile(folder / "loss.bin").reshape(48)
    if sigma.min() < 0 or not np.isfinite(sigma).all() or loss.min() < 10:
        raise ValueError("collision data")
    return f, sigma, loss


def neighbors(m, tri):
    n = len(m.p)
    i = tri[:, [1, 2, 0]].ravel()
    j = tri[:, [2, 0, 1]].ravel()
    code = i * n + j
    order = np.argsort(code)
    rev = j * n + i
    k = order[np.searchsorted(code[order], rev).clip(max=len(code) - 1)]
    inside = code[k] == rev
    adj = np.full(len(k), -7, np.int32)
    adj[inside] = k[inside] // 3
    # All free cavity faces align with a physical boundary or the axis.
    a, b = i[~inside], j[~inside]
    edge = m.p[np.array([a, b])]
    dst = adj[~inside]
    for dim, x, tag in (
        (1, 0, -1),
        (0, m.cell.bore, -3),
        (1, m.cell.height, -4),
        (0, 0, -6),
    ):
        dst[np.all(np.abs(edge[:, :, dim] - x) < 1.0e-9, axis=0)] = tag
    ids = m.index[[a, b]]
    dst[np.all(ids == len(m.cell.names), axis=0)] = -2
    adj[~inside] = dst
    if np.any(dst == -7) or set(dst) != {-1, -2, -3, -4, -6}:
        raise ArithmeticError("unmatched gas face")
    return adj.reshape(-1, 3)


@dataclass
class Domain:
    state: Solved
    cells: np.ndarray
    adj: np.ndarray
    tri: np.ndarray
    swing: float
    anchors: np.ndarray

    def starts(self, sign, cut, repeat, seed):
        """Stratify by height on the sphere, or by arbitrary radii on glass.

        On each polygonal patch sample an equal-area variate along a conical
        frustum. The second in-plane coordinate is randomized in the kernel.
        """
        m = self.state.mesh
        rings = len(cut) - 1
        metal = sign < 0
        ids, ed = np.nonzero(self.adj == (-2 if metal else -1))
        ends = m.p[self.tri[ids[:, None], (ed[:, None] + np.array([1, 2])) % 3]]
        d = 1 if metal else 0
        end = np.sort(ends[:, :, d], axis=1)
        j = np.argsort(end[:, 0])
        ids, ed, end = ids[j], ed[j], end[j]
        pos = np.where(
            (ends[j, 0, d] <= ends[j, 1, d])[:, None, None], ends[j], ends[j, ::-1]
        )
        diff = np.diff(pos, axis=1)[:, 0, :]
        length = np.linalg.norm(diff, axis=1)
        n = self.cells[ids].reshape(len(ids), 6, 3)[np.arange(len(ids)), ed, :2]
        n /= np.linalg.norm(n, axis=1)[:, None]
        rng = np.random.default_rng(seed ^ 0xA35BD)
        starts = np.empty((repeat, rings, 5))
        for g, (lo, hi) in enumerate(zip(cut[:-1], cut[1:])):
            r = pos[:, 0, 0]
            take = np.clip(
                (np.array([lo, hi])[:, None] - end[:, 0]) / (end[:, 1] - end[:, 0]),
                0.0,
                1.0,
            )
            u, v = take
            r0 = r + diff[:, 0] * u
            dr = diff[:, 0] * (v - u)
            weight = length * (v - u) * (r0 + 0.5 * dr)
            c = np.cumsum(weight)
            if not c[-1] > 0:
                raise ArithmeticError("empty start window")
            z = c[-1] * rng.random(repeat)
            k = np.searchsorted(c, z, side="right")
            f = 1.0 - (c[k] - z) / weight[k]
            target = f * (r0[k] + 0.5 * dr[k])
            alpha = (2 * target) / (
                r0[k] + np.sqrt(np.maximum(0.0, r0[k] ** 2 + 2 * dr[k] * target))
            )
            offset = u[k] + alpha * (v[k] - u[k])
            starts[:, g, :2] = pos[k, 0] + offset[:, None] * diff[k]
            starts[:, g, 2:4] = n[k]
            starts[:, g, 4] = ids[k]
        if not np.isfinite(starts).all():
            raise ArithmeticError("invalid start")
        return starts

    def track(
        self,
        folder,
        q,
        p,
        *,
        seed=39170,
        disk=1.56,
        inner=0.0,
        rings=8,
        repeat=128,
        slices=64,
        drift=0.025,
        mode=0,
        share=0,
        kt=0.5,
        stop=240.0,
        sigma=None,
        images=False,
        cuts=None,
    ):
        if not (
            0.0 < abs(q) * self.swing < 694.99
            and 0.0 < p <= 760
            and 0.0 < kt <= 5.0
            and 8 <= slices <= 1024
            and 0.001 <= drift <= 0.25
            and 0.0 < stop < 1.0e4
            and np.isfinite([p, kt, stop, self.swing]).all()
        ):
            raise ValueError("conditions exceed transport data or numerical range")
        if self.state.drop.stretch != 1.0:
            raise ValueError("polar binning requires a sphere")
        f, default, loss = native(Path(folder))
        if sigma is None:
            sigma = default
        if not (
            sigma.shape == default.shape
            and sigma.dtype == np.float64
            and sigma.flags.c_contiguous
        ):
            raise ValueError("collision table")
        sign = 1 if q > 0 else -1
        if (
            rings < 1
            or repeat < 1
            or not 0 <= inner < disk <= self.state.mesh.cell.bore
        ):
            raise ValueError("launch conditions")
        if cuts is None:
            u = np.linspace(0.0, 1.0, rings + 1)
            cuts = (
                self.state.drop.center + self.state.drop.a * (2 * u - 1)
                if sign < 0
                else np.sqrt(inner**2 + (disk**2 - inner**2) * u)
            )
        else:
            cuts = np.ascontiguousarray(cuts, dtype=np.float64)
            if (
                sign < 0
                or cuts.shape != (rings + 1,)
                or not np.all(np.diff(cuts) > 0)
                or cuts[0] < 0
                or cuts[-1] > self.state.mesh.cell.bore
            ):
                raise ValueError("glass emission intervals")
        starts = self.starts(sign, cuts, repeat, seed)
        count = rings * repeat
        values = self.cells.copy()
        values[:, 9:] *= q
        values[:, 11] -= np.max(q * self.anchors)
        records = np.zeros((repeat, rings, 32))
        returns = np.zeros((repeat, rings, rings))
        nr, nz = [
            int(np.ceil(x * 40.0))
            for x in (self.state.mesh.cell.bore, self.state.mesh.cell.height)
        ]
        bins = np.zeros((2, nz, nr)) if images else None

        def ptr(a):
            return a.ctypes.data

        status = f(
            count,
            seed,
            mode,
            share,
            p,
            kt,
            stop / NS,
            ptr(sigma),
            ptr(loss),
            ptr(values),
            ptr(self.adj),
            slices,
            self.state.drop.center,
            self.state.drop.a,
            ptr(cuts),
            drift,
            sign,
            rings,
            ptr(starts),
            ptr(records),
            ptr(returns),
            None if bins is None else ptr(bins),
            nr,
            nz,
        )
        if status or records[:, :, 9].sum() or records[:, :, 10].max() > 1.0e-6:
            raise ArithmeticError(
                (
                    status,
                    records[:, :, 9].sum(),
                    records[:, :, 10].max(),
                    records[:, :, 3].max(),
                )
            )
        if not np.all(returns.sum(2) + records[:, :, 28:30].sum(2) == records[:, :, 3]):
            raise ArithmeticError("ion count")
        if not np.all(records[:, :, [0, 1, 2, 8, 12]].sum(2) == 1 + records[:, :, 3]):
            raise ArithmeticError("electron count")
        if images:
            if not np.array_equal(records[:, :, [5, 3]].sum((0, 1)), bins.sum((1, 2))):
                raise ArithmeticError("event map count")
            return records, returns, bins
        return records, returns


def domain(field: Solved):
    m = field.mesh
    c = m.cell
    x, z = m.p[m.tri].mean(axis=1).T
    tri = m.tri[(x < c.bore) & (z > 0) & (z < c.height)]
    adj = neighbors(m, tri)
    verts = m.p[tri]
    b00 = verts[:, 1, :] - verts[:, 0, :]
    b01 = verts[:, 2, :] - verts[:, 0, :]
    area = b00[:, 0] * b01[:, 1] - b00[:, 1] * b01[:, 0]
    if area.min() <= 0:
        raise ArithmeticError("inverted cell")
    bary = np.linalg.inv(
        np.concatenate((verts, np.ones((*tri.shape, 1))), axis=2)
    ).transpose(0, 2, 1)
    local = field.phi[tri]
    value = (local[:, None, :] @ bary)[:, 0, :]
    weights = np.bincount(tri.ravel(), weights=area.repeat(3), minlength=len(m.p))
    recovered = np.array(
        [
            np.bincount(tri.ravel(), weights=(a * area).repeat(3), minlength=len(m.p))
            / np.maximum(weights, 1e-24)
            for a in value[:, :2].T
        ]
    ).T.copy()
    recovered[m.p[:, 0] == 0, 0] = 0.0
    cells = np.ascontiguousarray(
        np.c_[bary.reshape((-1, 9)), value, recovered[tri].reshape((-1, 6))]
    )
    anchors = np.array([local.min(), local.max()])
    return Domain(field, cells, adj, tri, float(np.ptp(anchors)), anchors)
