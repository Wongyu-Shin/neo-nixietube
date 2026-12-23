"""Local mesh audit of narrow charged regions at the glass/gas interface.

Add exact radial endpoints to the base grid. Split marked triangles into
four children at edge midpoints and subdivide incident neighbours on all
sides they share. Only free nodes are added; conductors stay unchanged.
"""

from __future__ import annotations

from dataclasses import dataclass
from functools import lru_cache
import numpy as np
from .sleeve import SETUPS, PATCH, Drop, Solved, distribution
from .rings import _laplace
from .meridian import domain
from .footprint_trials import NOMINAL


def refine(m, inner, radius, width, extra=()):
    # All edges shared by the active region must split together, including
    # edges on the internal boundary between the gas and the glass.
    xy = m.p[m.tri].mean(axis=1)
    r, z = xy.T
    near = np.abs(r - radius)
    if inner > 0:
        near = np.minimum(near, np.abs(r - inner))
    for edge in extra:
        near = np.minimum(near, np.abs(r - edge))
    sel = (near <= width) & (np.abs(z) <= width)
    if not np.any(sel):
        raise ArithmeticError("unresolved interface")
    subdivide(m, sel)


def subdivide(m, sel, *, on_electrodes=False):
    """Split selected triangles and share every new vertex with the neighbour.

    on_electrodes is only valid for a straight fixed-potential electrode
    along edges joining two vertices of the same label.
    """
    n = len(m.p)
    v = m.tri
    w = np.roll(v, -1, axis=1)
    code = np.minimum(v, w) * n + np.maximum(v, w)
    edges = np.unique(code[sel])
    a, b = edges // n, edges % n
    if not on_electrodes and np.any(m.index[np.r_[a, b]] != -1):
        raise ArithmeticError("too close to a conductor")
    mid = m.p[a] * 0.5 + m.p[b] * 0.5
    labels = np.where(m.index[a] == m.index[b], m.index[a], -1)
    tags = np.searchsorted(edges, code).clip(0, len(edges) - 1)
    matched = edges[tags] == code
    num = matched.sum(axis=1)
    tri = [v[num == 0]]
    eps = [m.eps[num == 0]]

    def add(mask, *cells):
        tri.extend(np.stack(t, axis=1) for t in cells)
        eps.extend([m.eps[mask]] * len(cells))

    def rotate(count, seed):
        ix = (np.argmax(seed[num == count], axis=1)[:, None] + np.arange(3)) % 3
        return (
            np.take_along_axis(v[num == count], ix, 1).T,
            np.take_along_axis(n + tags[num == count], ix, 1).T,
        )

    (a, b, c), (x, y, z) = rotate(3, matched)
    add(num == 3, (a, x, z), (x, b, y), (z, y, c), (x, y, z))
    (a, b, c), (x, _, _) = rotate(1, matched)
    add(num == 1, (a, x, c), (x, b, c))
    # ab and bc split if ca is uncut.
    (a, b, c), (x, y, _) = rotate(2, np.roll(~matched, 1, axis=1))
    p = np.vstack((m.p, mid))
    prefer = np.sum((p[a] - p[y]) ** 2, axis=1) < np.sum((p[x] - p[c]) ** 2, axis=1)
    add(
        num == 2,
        (x, b, y),
        (a, x, np.where(prefer, y, c)),
        (np.where(prefer, a, x), y, c),
    )
    m.index = np.r_[m.index, labels]
    m.p = p
    m.tri = np.vstack(tri)
    m.eps = np.concatenate(eps)
    m.face = np.r_[m.face, n + np.flatnonzero(mid[:, 1] == 0.0)]
    m.face = m.face[np.argsort(m.p[m.face, 0])]
    m.r = m.p[m.face, 0]
    if np.min(np.diff(m.r)) <= 0 or np.any(num[sel] != 3):
        raise ArithmeticError("edge split")


@dataclass(frozen=True)
class Zoom:
    name: str = "pair"
    levels: int = 3

    def mesh(self, inner, radius, h, flip):
        if not 0 <= self.levels <= 6:
            raise ValueError("refinement")
        layout = NOMINAL if self.name == "back" else SETUPS[self.name]
        m = layout.mesh(
            Drop(2.0), h, flip, radial=tuple(x for x in (inner, radius) if x)
        )
        for j in range(self.levels):
            refine(m, inner, radius, 0.32 * 0.60**j)
        if self.levels:
            m.K = _laplace(m.p, m.tri, m.eps)
        return m


@lru_cache(maxsize=2)
def resolved(name, inner, h, flip, levels, radius=PATCH):
    m = Zoom(name, levels).mesh(inner, radius, h, flip)
    profile = distribution(m, radius, inner)
    pads, v, energy, phi = m.direct(1.0, -profile, field=True)
    s = Solved(m, phi, pads, v, energy, profile)
    if abs(pads.sum()) > 1e-7 or abs(profile @ s.surface - 2 * energy) > 1e-7:
        raise ArithmeticError("electrostatic consistency")
    return domain(s)
