"""Axisymmetric finite elements for two open, guarded pickup cylinders.

The metal is one floating equipotential with prescribed total free charge.
Eliminate its potential by Schur complement. Columns 0 and 1 of weight()
indicate the fraction of a unit charge seen on the lower and upper pickup.
Shield, radial wall and all guards are taken at the input reference.
The socket variant uses an insulating truncation at the axial exits.
"""

from dataclasses import dataclass
from itertools import pairwise
import numpy as np
from scipy.sparse.linalg import splu
from shapely.geometry import box
from shapely.ops import polygonize, unary_union
from .cup_shape import Tubes, objects
from .rings import _laplace


def _mesh(t, upper, lower, pitch):
    import gmsh

    gmsh.option.setNumber("General.Terminal", 0)
    gmsh.option.setNumber("General.NumThreads", 1)
    m = gmsh.model
    g = m.geo
    m.add("pickups")
    parts = list(objects(t, upper, lower))
    vessel = box(0, -t.reach, t.chamber, t.reach)
    walls = unary_union([vessel.boundary] + [piece.boundary for _, __, piece in parts])
    pts, edges, solids, regions = {}, {}, {}, []
    boundary = {}
    face_edges = []
    stem_edges = [[], []]

    def point(v):
        if v not in pts:
            r, z = v
            h = 0.85 if r < t.outer + 0.1 and abs(z) < t.end + 0.1 else 2.2
            if r <= t.body + 0.01:
                h = 0.54
                if (
                    min(
                        abs(abs(z) - s)
                        for s in (
                            t.start,
                            t.end,
                            t.collar,
                            t.pickup,
                            t.rear - t.slot,
                            t.rear,
                        )
                    )
                    < 0.81
                ):
                    h = 0.10
                if min(abs(z - t.offset - upper - 1), abs(z - t.offset + lower)) < 2.4:
                    h = 0.075
            pts[v] = g.addPoint(r, z, 0, pitch * h)
        return pts[v]

    def curve(a, b):
        if (a, b) not in edges:
            idx = g.addLine(point(a), point(b))
            edges[a, b] = idx
            edges[b, a] = -idx
            u, v = a
            r, z = b
            if r == u == t.chamber or (
                v == z
                and abs(v) == t.reach
                and (t.exposed is None or min(r, u) > t.chuck + 0.01)
            ):
                boundary[idx] = 0
            if v == z == t.offset - lower and max(u, r) <= t.glass:
                face_edges.append(idx)
            if u == r == t.post:
                stem_edges[int(z > 0)].append(idx)
        return edges[a, b]

    def loop(v):
        return [curve(tuple(a), tuple(b)) for a, b in pairwise(v.coords)]

    covered = 0.0
    for poly in polygonize(walls):
        sample = poly.representative_point()
        which = [(n, e) for n, e, p in parts if p.contains(sample)]
        if len(which) > 1:
            raise ArithmeticError(f"Overlapping material {which}")
        name, region = which[0] if which else ("air", -1.0)
        covered += poly.area
        paths = [loop(p) for p in [poly.exterior, *poly.interiors]]
        if region >= 0:
            solids[name] = poly.area
            for path in paths:
                for k in path:
                    boundary[abs(k)] = region
        else:
            loops = [g.addCurveLoop(p, reorient=True) for p in paths]
            regions.append((g.addPlaneSurface(loops), -region))
    if (
        len(solids) != (5 if t.exposed is None else 7)
        or abs(covered - vessel.area) > 1e-8
    ):
        raise ArithmeticError("Section is not a conforming partition")
    g.synchronize()
    m.mesh.generate(2)
    tags, coords, _ = m.mesh.getNodes()
    ids = np.zeros(int(tags.max()) + 1, int)
    ids[tags] = np.arange(len(tags))
    xy = coords.reshape((-1, 3))[:, :2]
    tri = []
    eps = []
    for area, k in regions:
        kinds, _, nodes = m.mesh.getElements(2, area)
        if list(kinds) != [2]:
            raise ArithmeticError("Linear triangles only")
        ix = ids[nodes[0]].reshape(-1, 3)
        # Surface orientations can differ between the material regions.
        d = xy[ix[:, 1:]] - xy[ix[:, 0, None]]
        rev = d[:, 0, 0] * d[:, 1, 1] < d[:, 1, 0] * d[:, 0, 1]
        ix[rev] = ix[rev, ::-1]
        tri.append(ix)
        eps.append(np.full(len(ix), k))

    def group(seq, axis):
        rows = np.unique(
            np.concatenate(
                [ids[m.mesh.getNodes(1, i, includeBoundary=True)[0]] for i in seq]
            )
        )
        return rows[np.argsort(xy[rows, axis])]

    index = np.full(len(xy), -1, int)
    for conductor in range(4 if t.exposed is None else 6):
        ix = group([k for k, v in boundary.items() if v == conductor], 1)
        if np.any(index[ix] >= 0):
            raise ArithmeticError("Conductors touch")
        index[ix] = conductor
    return (
        xy,
        np.vstack(tri),
        np.concatenate(eps),
        index,
        group(face_edges, 0),
        [group(s, 1) for s in stem_edges],
    )


def mesh(t, upper, lower, pitch=1):
    import gmsh

    if not (0.1 <= pitch <= 5):
        raise ValueError("Check pitch")
    gmsh.initialize(readConfigFiles=False)
    try:
        return _mesh(t, upper, lower, pitch)
    finally:
        gmsh.finalize()


def disk_average(r, w, limit):
    if not (
        0 < limit <= r[-1] + 1e-10 and abs(r[0]) < 1e-12 and np.all(np.diff(r) > 0)
    ):
        raise ValueError("Test radius must be on the face")
    a = r[:-1]
    d = np.maximum(0, np.minimum(r[1:], limit) - a)
    slope = (w[1:] - w[:-1]) / np.diff(r)[:, None]
    return ((2 * a * d + d * d) @ w[:-1] + (a * d * d + (2 / 3) * d**3) @ slope) / (
        limit**2
    )


@dataclass
class Solution:
    xy: np.ndarray
    triangles: np.ndarray
    eps: np.ndarray
    index: np.ndarray
    face: np.ndarray
    stems: list
    weights: np.ndarray
    liquid: np.ndarray
    K: np.ndarray
    C: np.ndarray
    residual: float

    def chuck(self):
        # Positive readout is minus the induced free electrode charge.
        # Cmm * Vm + Cmj * Vj = 0 in the neutral-metal small-signal test.
        return -self.C[1:3, 4:] - np.outer(self.liquid, self.C[3, 4:])

    def plate(self, radius=1.212174):
        return disk_average(self.xy[self.face, 0], self.weights[self.face], radius)

    def limits(self):
        w = self.weights[self.face]
        return np.concatenate([w.min(axis=0), w.max(axis=0)])

    def trace(self, upper=True):
        i = self.stems[int(upper)]
        return np.column_stack([self.xy[i, 1], self.weights[i]])


def solve(t=Tubes(), upper=49.0, lower=None, pitch=1):
    lower = upper if lower is None else lower
    xy, tri, e, index, face, stem = mesh(t, upper, lower, pitch)
    K = _laplace(xy, tri, e)
    live = index < 0
    fix = ~live
    # Zero-area edges on the symmetry axis can leave isolated metal vertices.
    if np.any(K.diagonal()[live] <= 0):
        raise ArithmeticError("Empty free node")
    A = K[live, :][:, live].tocsc()
    n = 4 if t.exposed is None else 6
    u = np.zeros((len(xy), n))
    u[fix] = np.eye(n)[index[fix]]
    u[live] = splu(A).solve(-(K @ u)[live])
    rhs = K @ u
    C = u[fix].T @ rhs[fix]
    if C[3, 3] <= 0:
        raise ArithmeticError("Invalid liquid capacitance")
    drop = -C[3, 1:3] / C[3, 3]
    w = u[:, 1:3] + u[:, 3, None] * drop
    cap = C[1:3, 1:3] + np.outer(C[1:3, 3], drop)
    residual = max(
        abs(C - C.T).max(),
        abs(C.sum(axis=0)).max(),
        abs(rhs[live]).max(),
        abs(u.sum(axis=1) - 1).max(),
    )
    return Solution(xy, tri, e, index, face, stem, w, drop, cap, C, residual)
