"""A grounded pickup translates in dry air below a sealed resting sample.

Split the Dirichlet-to-Neumann map at the exterior glass surface.
This exposes an exact ambiguity: for fixed internal geometry a free
charge on the dry surface can duplicate the exterior response of an
internal charge for every air gap. Use matched reference readings.
"""

from __future__ import annotations
from dataclasses import dataclass, replace

import numpy as np
from scipy.linalg import solve

from .oil_shell import Jar, cells, rectangular, compress
from .rings import _laplace, triangles


@dataclass(frozen=True)
class Cell(Jar):
    pitch: float = 0.18
    ends: tuple = (2.0, 6.0)

    def axes(self):
        h = self.pitch
        x = cells(
            np.r_[
                0.0,
                0.88617418,
                0.932,
                0.96281465,
                1.0,
                1.35,
                [
                    a
                    for p in self.ends
                    for a in (
                        p,
                        p + self.slot / 4,
                        p + self.slot / 2,
                        p + 3 * self.slot / 4,
                        p + self.slot,
                    )
                ],
                self.radius,
            ],
            min(h, 0.18),
        )
        # Fine upper face where an inverted drop has settled.
        neck = cells([0.8, 0.88617418, 0.932, 0.96281465, 1.065], h * 0.055)
        rear = cells(
            np.r_[cells(np.r_[0.0, neck, 1.32, 2.35], h * 0.28), self.radius], h
        )
        return x, cells([0.0, self.top], h), rear


class Glass:
    def __init__(self, c=Cell()):
        self.cell = c
        frame = c.frame()
        self.f = frame
        x, y, rear = c.axes()
        t, outer = c.thick, c.radius + c.back
        ext = cells([c.radius, outer], min(c.pitch, c.back / 6))
        r = np.r_[x, ext[1:]]
        self.r = r
        n = frame.size
        k = len(r) - 1
        self.n = n
        self.k = k
        blocks = [
            rectangular(r, cells([-t, 0.0], min(t / 7, c.pitch))),
            rectangular(ext, y),
            rectangular(
                np.r_[rear, ext[1:]],
                cells([c.top, c.top + c.back], min(c.back / 6, c.pitch)),
            ),
        ]
        flat = np.vstack([b.reshape(-1, 2) for b in blocks] + [frame.edge])
        points, ids = np.unique(flat.round(10), axis=0, return_inverse=True)
        ids = ids.ravel()
        tri = []
        off = 0
        for b in blocks:
            ix = ids[off : off + b.size // 2].reshape(b.shape[:2])
            tri.append(triangles(ix, c.reverse))
            off += ix.size
        tri = np.vstack(tri)
        a = _laplace(points, tri, np.full(len(tri), c.glass))
        labels = np.full(len(points), -1, int)
        labels[ids[off:]] = np.arange(n - 1)
        labels[ids[:k]] = n + np.arange(k)
        labels[
            (points[:, 0] >= outer - 1e-9) | (points[:, 1] >= c.top + c.back - 1e-9)
        ] = n + k
        self.G = compress(a, labels, n + k + 1)[: n + k, : n + k]

    def oil(self, seconds=28800.0, ball=None):
        if ball is not None:
            return self.f.pose(ball=ball).oil
        e = self.f.edge[::-1].copy()
        e[:, 1] = self.cell.top - e[:, 1]
        inv = replace(self.f, edge=e)
        ids = np.r_[np.arange(self.n - 2, -1, -1), self.n - 1]
        return inv.pose(seconds=seconds).oil[np.ix_(ids, ids)]

    def basis(self):
        f = self.f
        m = np.zeros(self.n)
        m[-1] = 1.0
        return np.column_stack(
            [m, f.ring(), f.ring(0.0, 1.0), f.ring(0.0, 0.20), f.ring(1.28, 1.35)]
        )

    def section(self, seconds=28800.0, ball=None):
        """Equivalent Norton charge source at the dry face."""
        n = self.n
        h = self.G[:n, :n] + self.oil(seconds, ball)
        interface = self.G[:n, n:]
        coupling = -solve(h, interface, assume_a="pos").T
        return self.G[n:, n:] + coupling @ interface, coupling

    def air(self, gap):
        c = self.cell
        k = self.k
        r = self.r
        if gap <= 0 or gap > 5:
            raise ValueError("air gap")
        block = rectangular(r, cells([-gap, 0.0], min(gap / 6, c.pitch)))
        ix = np.arange(block.size // 2).reshape(block.shape[:2])
        tri = triangles(ix, c.reverse)
        a = _laplace(block.reshape(-1, 2), tri, np.ones(len(tri)))
        group = np.full(ix.shape, -1, int)
        group[-1, :-1] = np.arange(k)
        group[:, -1] = k + len(c.ends)
        for j, end in enumerate(c.ends):
            begin = 0.0 if not j else c.ends[j - 1] + c.slot
            group[0, (r <= end + 1e-9) & (r >= begin - 1e-9)] = k + j
        group[0, r >= c.ends[-1] + c.slot - 1e-9] = k + len(c.ends)
        K = compress(a, group.ravel(), k + len(c.ends) + 1)
        return K[:k, :k], K[k:-1, :k]


def response(section, air):
    E, B = section
    C, S = air
    dry = solve(E + C, S.T, assume_a="pos").T
    return dry @ B, dry


def change(section, near, far):
    a, b = response(section, near)
    c, d = response(section, far)
    return a - c, b - d


def window(g, gap=1.0, overhang=2.0, closed=False, refine=1):
    """Terminate the horizontal slot at r=12+overhang.

    In an adjoint problem, the side aperture potential is between zero
    and one for a unit pickup potential and all grounded conductors.
    The last matrix row retains the response to a unit side potential.
    With a grounded closed blade covering the whole truncated domain
    only the upper half of the slot can communicate with the glass.
    """
    c = g.cell
    k = g.k
    if gap < 0.2 or gap > 3.0 or overhang < 0.1:
        raise ValueError("slot dimensions")
    depth = 0.5 * gap - 0.05 if closed else gap
    edge = c.radius + c.back
    ext = cells([edge, edge + overhang], min(c.pitch, depth / 7) / refine)
    x = np.r_[g.r, ext[1:]]
    z = cells([-depth, 0.0], min(c.pitch, depth / 10) / refine)
    block = rectangular(x, z)
    ix = np.arange(block.size // 2).reshape(block.shape[:2])
    tri = triangles(ix, c.reverse)
    a = _laplace(block.reshape(-1, 2), tri, np.ones(len(tri)))
    j = k + len(c.ends)
    group = np.full(ix.shape, -1, int)
    group[-1, :k] = np.arange(k)
    group[-1, k:] = j + 1
    group[1:-1, -1] = j
    if not closed:
        for i, b in enumerate(c.ends):
            start = 0.0 if not i else c.ends[i - 1] + c.slot
            group[0, (x >= start - 1.0e-9) & (x <= b + 1e-9)] = k + i
        group[0, x >= c.ends[-1] + c.slot - 1e-9] = j + 1
    else:
        group[0] = j + 1
    M = compress(a, group.ravel(), j + 2)
    return M[:k, :k], M[k:-1, :k]


def view(s, gapShell):
    p, b = response(s, gapShell)
    return p[:-1], b[:-1], -p[-1], -b[-1]


def bias(g, gap=1.0, blade=0.0, overhang=2.0):
    """Charge induced on each signal electrode by +1 V on a continuous,
    flat shutter, including the insulating slits between electrodes.
    """
    c = g.cell
    depth = 0.5 * gap - 0.05 + blade
    edge = c.radius + c.back
    r = np.r_[g.r, cells([edge, edge + overhang], min(c.pitch, depth / 5))[1:]]
    if depth <= 0.05:
        raise ValueError("blade clearance")
    z = cells([0.0, depth], min(depth / 8, 0.10))
    block = rectangular(r, z)
    ix = np.arange(block.size // 2).reshape(block.shape[:2])
    tri = triangles(ix, c.reverse)
    a = _laplace(block.reshape(-1, 2), tri, np.ones(len(tri)))
    group = np.full(ix.shape, -1, int)
    for i, b in enumerate(c.ends):
        start = 0.0 if not i else c.ends[i - 1] + c.slot
        group[0, (r >= start - 1.0e-9) & (r <= b + 1e-9)] = i
    group[0, r >= c.ends[-1] + c.slot - 1e-9] = len(c.ends)
    group[-1] = len(c.ends) + 1
    return -compress(a, group.ravel(), len(c.ends) + 2)[:-2, -1]


def combined(n):
    if n == 2:
        return np.eye(2)
    if n == 3:
        return np.array([[1.0, 0.0, 1.0], [0.0, 1.0, 0.0]])
    raise ValueError("two or three faces")


def electrode(inner=3.08, outer=9.5, width=0.70, **kw):
    return Cell(
        ends=(inner, outer - width - 0.20, outer) if width else (inner, outer),
        slot=0.20,
        thick=kw.pop("thick", 1.0),
        **kw,
    )


def score(c, gap=1.0, guard=2.0, blade=0.0, full=False):
    g = Glass(c)
    s = g.section()
    q = g.basis()
    w, b, edge, _ = view(s, window(g, gap, guard))
    count = len(c.ends)
    m = combined(count)
    A = m @ (w @ q)
    k = np.linalg.inv(A[:, :2])[1]
    cap = m @ bias(g, gap, blade, guard)
    noise = 0.004 * abs(k).sum()
    gain = 0.005 * abs(k) @ (abs(A[:, :2]) @ [40.0, 1.0] + 0.1 * cap)
    voltage = 0.1 * abs(k @ cap)
    data = dict(
        first=c.ends[0],
        width=c.ends[-1] - c.ends[1] - 0.2 if count == 3 else 0.0,
        last=c.ends[-1],
        thick=c.thick,
        gap=gap,
        step=c.pitch,
        ringA=A[0, 1],
        ringB=A[1, 1],
        metalA=A[0, 0],
        metalB=A[1, 0],
        capA=cap[0],
        capB=cap[1],
        a=k[0],
        b=k[1],
        offset=k @ cap,
        noise=noise,
        gain=gain,
        voltage=voltage,
        total=gain + noise + voltage,
        disk=k @ A[:, 2],
        center=k @ A[:, 3],
        far=k @ A[:, 4],
    )
    if full:
        return data, g, s, A, k, m, w, b
    return data
