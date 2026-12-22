"""Local electrostatic resolution at a receding liquid / gas / glass junction.

Use an independent refinement of the conforming mesh only near the circular
metal edge. Refining the acute gas wedge leaves the metal boundary segments
straight, so the measured numerical exponent must be compared with the
*discrete* contact angle as well as the capillary boundary condition.
"""

from __future__ import annotations

from math import pi, tan
from types import SimpleNamespace

import numpy as np
from scipy.optimize import brentq

from .rings import Mesh, _dirichlet, _full_cover, _laplace, normalize, triangles


def corner(theta, k):
    """Power of potential on the dry face. theta is the angle inside metal."""
    if not (0 < theta < 180 and np.isfinite(k) and k >= 1):
        raise ValueError("opening and permittivity")
    beta = pi - np.deg2rad(theta)
    return brentq(lambda x: k / tan(pi * x) + 1 / tan(beta * x), 0.5, 1.0 - 1.0e-11)


def _red(nodes, eps, split, points, metal, base):
    """Split every marked element in four and stitch the remaining edges."""
    a, b, c = nodes.T
    e = np.stack((nodes, np.roll(nodes, -1, axis=1)), axis=2)
    code = e.min(axis=2) * base + e.max(axis=2)
    cut = np.unique(code[split])
    i, j = cut // base, cut % base
    idx = np.searchsorted(cut, code)
    hit = (idx < len(cut)) & (cut[np.minimum(idx, len(cut) - 1)] == code)
    p, q, r = np.where(hit, idx + len(points), -1).T
    points = np.vstack((points, (points[i] + points[j]) * 0.5))
    metal = np.r_[metal, metal[i] & metal[j]]
    groups = []
    values = []

    def include(which, *cols):
        groups.append(np.column_stack([x[which] for x in cols]))
        values.append(eps[which])

    n = hit.sum(axis=1)
    include(n == 0, a, b, c)
    include(n == 3, a, p, r)
    include(n == 3, p, b, q)
    include(n == 3, q, c, r)
    include(n == 3, p, q, r)
    for x, y, z, u, v, w in [
        (a, b, c, p, q, r),
        (b, c, a, q, r, p),
        (c, a, b, r, p, q),
    ]:
        one = (n == 1) & (u >= 0)
        include(one, x, u, z)
        include(one, u, y, z)
        two = (n == 2) & (u >= 0) & (v >= 0)
        include(two, u, y, v)
        # Choose the shorter diagonal for the remaining quadrilateral.
        first = two & (
            np.sum((points[x] - points[v]) ** 2, axis=1)
            <= np.sum((points[z] - points[u]) ** 2, axis=1)
        )
        include(first, x, u, v)
        include(first, x, v, z)
        include(two & ~first, x, u, z)
        include(two & ~first, u, v, z)
    return np.vstack(groups), np.concatenate(values), points, metal


def adapted(mesh, flip, depth=10, radius=0.025, both=False):
    """Millimetres. Refine both triangles on a cut edge, avoiding hanging nodes."""
    if mesh.cell.wet_um or not (0 < radius < mesh.cell.thickness and 0 <= depth <= 20):
        raise ValueError("ideal metal and refinement range")
    points = mesh.points.copy()
    metal = mesh.index == 6
    groups = [
        triangles(q, flip if i != 1 else not flip)
        for i, q in enumerate([*mesh.glass, mesh.gas])
    ]
    nodes = np.vstack(groups)
    eps = np.full(len(nodes), mesh.cell.k, dtype=float)
    eps[-len(groups[-1]) :] = 1
    center = [mesh.cur[0], 0.0]
    # Keep an outer band of neighbours at each level for conformity.
    # Any two elements sharing an edge of the current patch touch that band.
    far = []
    other = []
    for level in range(depth):
        d2 = np.sum((points - center) ** 2, axis=1)
        if both:
            d2 = np.minimum(
                d2, np.sum((points - [mesh.cur[1], mesh.cell.height]) ** 2, axis=1)
            )
        active = d2[nodes].min(axis=1) < (radius / 2**level) ** 2
        patch = np.zeros(len(points), bool)
        patch[nodes[active]] = True
        close = patch[nodes].any(axis=1)
        far.append(nodes[~close])
        other.append(eps[~close])
        count = len(points)
        nodes, eps, points, metal = _red(
            nodes[close], eps[close], active[close], points, metal, len(points)
        )
        if np.any(points[count:, 1] <= -mesh.cell.thickness + 1.0e-12) or np.any(
            points[count:, 1] >= mesh.cell.height + mesh.cell.thickness - 1.0e-12
        ):
            raise ArithmeticError("patch meets rear")
    nodes = np.vstack(far + [nodes])
    eps = np.concatenate(other + [eps])
    index = np.r_[mesh.index, np.full(len(points) - len(mesh.points), -1)]
    index[metal] = 6
    face = np.flatnonzero(points[:, 1] == 0)
    face = face[np.argsort(points[face, 0])]
    return points, nodes, eps, index, face


def refined(
    cell, depth=10, radius=0.025, flip=False, both=False, board=None, anchor=None
):
    m = Mesh(cell, flip, anchor=anchor)
    full = _full_cover(m) if board is None else None
    points, tri, eps, index, face = adapted(m, flip, depth, radius, both)
    if board is not None:
        points, tri, eps, index = board.attach(m, points, tri, eps, index, flip)
    K = _laplace(points, tri, eps)
    C, field = _dirichlet(K, index)
    F = C[:6, :6] - np.outer(C[:6, 6], C[6, :6]) / C[6, 6]
    from .gallium import EPS0

    if board is None:
        T, D = normalize(F, full, EPS0 * cell.k / cell.thickness)
    else:
        # This case uses charge only. No single layer area conversion is valid.
        from .rings import reject_common

        T, D = reject_common(F), None
    start = m.points[m.gas[0, 0]]
    vec = m.points[m.gas[1, 0]] - start
    angle = 180 - np.rad2deg(np.arctan2(vec[1], vec[0]))
    closure = np.max(abs(C.sum(axis=0)))
    if closure > 2e-8 or np.min(np.diff(points[face, 0])) <= 0:
        raise ArithmeticError("net charge or trace order")
    m.faces[0] = face
    m.r[0] = points[face, 0]
    if both:
        upper = np.flatnonzero(points[:, 1] == cell.height)
        upper = upper[np.argsort(points[upper, 0])]
        if len(upper) <= 1 or np.min(np.diff(points[upper, 0])) <= 0:
            raise ArithmeticError("upper trace")
        m.faces[1] = upper
        m.r[1] = points[upper, 0]
    m.points = points
    m.K = K
    m.index = index
    return SimpleNamespace(
        mesh=m,
        field=field,
        T=T,
        D=D,
        F=F,
        c=C[6, 6],
        angle=angle,
        closure=closure,
        coupling=-C[6, :6] / C[6, 6],
        neutral=-T @ C[6, :6] / C[6, 6],
        elements=len(tri),
        triangles=tri,
        permittivity=eps,
    )
