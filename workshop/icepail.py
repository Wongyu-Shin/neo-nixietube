"""How far inside a dry, rectangular Faraday pail is deep enough?

The outer circuit is not needed for the bound. Assign unit *weighting*
potential to the inside collector, zero to all other electrodes. In the
open mouth the unknown weighting potential lies between 0 and 1. The
worst-case loss v=1-weight is bounded above by setting v=1 over that
entire mouth. All four walls and the floor have v=0. Includes a vertical
centred dielectric slide ending 10 mm past the centre of a 5 mm patch.
The bound assumes a connected, gap-free wall and no charge on the holder.
"""

from dataclasses import dataclass
from math import pi
import numpy as np
from scipy.sparse import coo_matrix, diags
from scipy.sparse.linalg import cg
from . import save
from .swirlcheck import sheet


@dataclass(frozen=True)
class Slot:
    depth: float = 40.0  # patch centre below rim, mm
    eps: float = 7.0
    width: float = 40.0
    slot: float = 20.0
    height: float = 70.0
    slide: float = 26.0
    thick: float = 1.0
    tail: float = 10.0
    diameter: float = 5.0


def empty(x, y, z, c, n=100):
    """Separation of variables, centre coordinates x, y; z down from opening."""
    m = np.arange(1, 2 * n, 2)
    kx, ky = pi * m[:, None] / c.width, pi * m[None, :] / c.slot
    k = np.hypot(kx, ky)
    mode = np.sin((x + c.width / 2) * kx) * np.sin((y + c.slot / 2) * ky)
    weight = np.exp(-k * z) * np.expm1(-2 * k * (c.height - z)) / np.expm1(-2 * k * c.height)
    return 16 / pi**2 * np.sum(mode * weight / (m[None, :] * m[:, None]))


def grid(planes, size):
    pts = np.unique(planes)
    return np.r_[
        0.0,
        np.concatenate(
            [np.linspace(a, b, int(np.ceil((b - a) / size)) + 1)[1:] for a, b in zip(pts, pts[1:])]
        ),
    ]


def bound(c, step=1.0):
    """3-D flux balance on quarter domain. Axis planes have zero normal flux."""
    assert c.diameter < c.slide < c.width and 0 < c.thick < c.slot
    assert c.diameter / 2 < c.tail and c.diameter / 2 < c.depth and c.depth + c.tail < c.height
    assert c.eps >= 1 and step > 0
    r = c.diameter / 2
    x = grid([0, r, c.slide / 2, c.width / 2], step)
    y = grid([0, c.thick / 2, c.slot / 2], step)
    z = grid([0, c.depth - r, c.depth, c.depth + r, c.depth + c.tail, c.height], step)
    X, Y, Z = np.meshgrid(x, y, z, indexing="ij")
    ids = np.arange(X.size, dtype=np.int32).reshape(X.shape)
    # Each edge gets the quarter faces of up to four adjacent cells.
    # The permittivity jump sits on a plane of nodes, not between two media in a cell.
    slab = (
        (X[:-1, :-1, :-1] < c.slide / 2)
        & (Y[:-1, :-1, :-1] < c.thick / 2)
        & (Z[:-1, :-1, :-1] < c.depth + c.tail)
    )
    dx, dy, dz = np.diff(x)[:, None, None], np.diff(y)[None, :, None], np.diff(z)[None, None, :]
    volume = dx * dy * dz * np.where(slab, c.eps, 1.0) * 0.25
    left = []
    right = []
    cond = []
    for axis, dl in enumerate([dx, dy, dz]):
        g = volume / dl**2
        for dim in range(3):
            if dim != axis:
                pads = [(0, 0)] * 3
                pads[dim] = (1, 0)
                shifted = np.pad(g, pads)
                pads[dim] = (0, 1)
                g = np.pad(g, pads) + shifted
        a, b = np.moveaxis(ids, axis, 0), np.moveaxis(g, axis, 0)
        left.append(a[:-1].ravel())
        right.append(a[1:].ravel())
        cond.append(b.ravel())
    i, j, v = map(np.concatenate, (left, right, cond))
    n = X.size
    mat = coo_matrix((v, (i, j)), shape=(n, n)).tocsr()
    mat = mat + mat.T
    K = diags(np.asarray(mat.sum(axis=0)).ravel()) - mat
    free = ids[:-1, :-1, 1:-1].ravel()
    loss = np.zeros(X.shape)
    loss[:, :, 0] = 1.0
    rhs = -(K @ loss.ravel())[free]
    A = K[free][:, free]
    pre = diags(1 / A.diagonal())
    value, info = cg(A, rhs, rtol=1e-12, maxiter=3200, M=pre)
    assert info == 0 and value.min() > -1.0e-9 and value.max() < 1 + 1e-9
    loss.ravel()[free] = value
    # Sample on the broad glass face. A circumscribed square also covers
    # every point of the disk for the trilinear interpolant.
    face = loss[:, np.searchsorted(y, c.thick / 2)]
    square = face[np.ix_(x <= r, abs(z - c.depth) <= r)]
    centre = face[0, np.searchsorted(z, c.depth)]
    exact = empty(0, c.thick / 2, c.depth, c) if c.eps == 1 else None
    return dict(
        nodes=n, centre=centre, worst=square.max(), exact=exact, residual=np.max(abs(A @ value - rhs))
    )


def table():
    cases = []
    records = []
    for eps in (1, 4.6, 7, 10):
        for depth in (5, 10, 20, 30, 40, 50):
            c = Slot(depth=depth, eps=eps)
            for step in (1.6, 1.0, 0.65, 0.45) if depth == 40 and eps in (1, 7) else (0.65,):
                q = bound(c, step)
                cases.append(
                    [eps, depth, step, q["nodes"], q["centre"], q["worst"], q["exact"], q["residual"]]
                )
                if step == 0.65:
                    records.append(dict(eps=eps, depth=depth, miss=round(q["worst"], 9)))
    sheet(
        "pail-loss",
        "eps centre_depth_mm max_step_mm nodes loss_centre loss_bound analytic_centre_empty residual",
        cases,
    )
    save("pail", records)


if __name__ == "__main__":
    table()
