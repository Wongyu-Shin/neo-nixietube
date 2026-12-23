"""Axisymmetric electrostatic experiment using Movie 2 silhouettes.

Coordinates in mm, capacitances in pF and charges in pC. Unit surface
density in pC/mm^2 is 1 uC/m^2. Solve the dielectric once with every
candidate electrode node independent, then remove just the unused nodes
in open insulating slots using a Schur complement. The liquid and shaft
are a single conductor of unknown potential.
"""

from dataclasses import dataclass
from itertools import combinations
from math import pi

import numpy as np
from scipy.sparse.linalg import splu
from .rings import _laplace


@dataclass(frozen=True)
class Substrate:
    glass: float = 0.17
    eps: float = 5.0
    board: float = 0.4
    backing: float = 4.2
    bond: float = 0.0
    fill: float = 1.0
    radius: float = 5.0
    height: float = 6.0
    # root pitch 25 um guarantees every 0.05 mm slot lip below
    h: float = 0.025


@dataclass
class Response:
    radius: np.ndarray  # Back electrode node radii excluding outer ground
    grid: np.ndarray  # Front-surface radii
    C: np.ndarray  # Ports [ground, liquid, node 0, ...]
    w: np.ndarray
    size: int
    residual: float

    def pads(self, edges, slot=0.1):
        edge = np.asarray(edges)
        if not len(edge) or slot <= 0 or np.min(np.diff(np.r_[0.0, edge])) <= slot:
            raise ValueError("Require disjoint gaps and positive pad widths")
        if edge[-1] + slot / 2 > self.radius[-1]:
            raise ValueError("Extend the active mesh")
        # Keep the two edges of a slot connected to their own pads.
        tol = 1.0e-8
        lips = (edge[:, None] + np.array([-0.5, 0.5]) * slot).ravel()
        if np.max(np.min(abs(lips[:, None] - self.radius), axis=1)) > tol:
            raise ValueError("Place slot edges on the grid")
        gap = np.min(abs(self.radius[:, None] - edge), axis=1) < slot / 2 - tol
        ii = np.searchsorted(edge, self.radius) + 2
        ii[ii == len(edge) + 2] = 0
        ids = np.r_[0, 1, ii]
        unused = np.r_[False, False, gap]
        # Compress fixed Dirichlet data and solve for every free gap node.
        m = np.eye(2 + len(edge))[ids]
        m[unused] = 0.0
        if np.any(unused):
            k = self.C[unused]
            m[unused] = np.linalg.solve(k[:, unused], -(k @ m))
        return Reading(self.grid, m.T @ self.C @ m, self.w @ m)


@dataclass
class Reading:
    grid: np.ndarray
    C: np.ndarray
    w: np.ndarray

    def primitive(self, r):
        """Exact integral up to r of 2*pi*r times a linear basis trace."""
        x = np.atleast_1d(r)
        if x.min() < 0 or x.max() > self.grid[-1] + 1.0e-9:
            raise ValueError("Radius outside the glass surface")
        u = self.grid[:-1, None]
        a = self.w[:-1]
        d = np.diff(self.grid)[:, None]
        slope = np.diff(self.w, axis=0) / d
        cumulative = np.vstack(
            (
                np.zeros(self.w.shape[1]),
                np.cumsum(
                    2
                    * pi
                    * d
                    * (u * a + 0.5 * d * (a + slope * u) + d * d * slope / 3),
                    axis=0,
                ),
            )
        )
        j = np.clip(np.searchsorted(self.grid, x) - 1, 0, len(a) - 1)
        t = x[:, None] - u[j]
        return cumulative[j] + 2 * pi * t * (
            u[j] * a[j] + 0.5 * t * (a[j] + slope[j] * u[j]) + t * t * slope[j] / 3
        )


def _mesh(p, b):
    import gmsh

    m = gmsh.model
    g = m.geo
    gmsh.option.setNumber("General.Terminal", 0)
    gmsh.option.setNumber("General.NumThreads", 1)
    m.add("peel")
    h = b.h
    outer = b.radius
    bottom = -b.glass - b.bond
    back = bottom - b.board
    contact = p.z[0] == 0
    if (
        (not contact and p.r[0] != 0)
        or np.min(np.diff(p.z)) <= 0
        or p.z[-1] >= b.height
    ):
        raise ValueError("Invalid bridge")
    if b.radius < 3 or min(b.eps, b.backing) < 1 or min(b.board, b.glass, h) <= 0:
        raise ValueError("Invalid substrate")
    count = round(2.5 / h)
    if abs(count * h - 2.5) > 1e-9:
        raise ValueError("Back plane resolution must divide 2.5 mm")

    def point(x, y, v):
        return g.addPoint(float(x), float(y), 0.0, float(v))

    def path(v):
        return [g.addLine(a, c) for a, c in zip(v, v[1:])]

    def reverse(v):
        return [-j for j in v[::-1]]

    def surface(v):
        return g.addPlaneSurface([g.addCurveLoop(v)])

    def line(a, c):
        return g.addLine(a, c)

    stem = point(p.r[-1], b.height, h * 13)
    liquid = [
        point(x, y, h * 0.38 if y < 0.06 else min(3 * h, h * 0.65 + y * 0.18))
        for x, y in zip(p.r, p.z)
    ]
    shaft = path([*liquid, stem])
    # Mesh the front face conformally to both adjacent materials.
    axis = point(0, 0, h)
    wall = point(outer, 0, h * 8)
    rim = point(outer, b.height, h * 13)
    air0 = liquid[0] if contact else axis
    top = [air0]
    if p.r[0] < 1.7:
        top.append(point(2.0, 0, h))
    top += [wall]
    dry = path(top)
    wet = [line(axis, liquid[0])] if contact else []
    side = line(wall, rim)
    gas = surface(
        dry
        + [side, line(rim, stem)]
        + reverse(shaft)
        + ([] if contact else [line(liquid[0], axis)])
    )
    pads = [point(i * h, bottom, h) for i in range(count + 1)] + [
        point(outer, bottom, h * 8)
    ]
    plane = path(pads)
    for edge in plane[:-1]:
        g.mesh.setTransfiniteCurve(edge, 2)
    layers = []
    rims = []
    if b.bond > 0:
        top_l = point(0, -b.glass, h)
        top_r = point(outer, -b.glass, h * 8)
        upper = path([top_l, point(2.5, -b.glass, h), top_r])
        outer_edge = line(pads[-1], top_r)
        bond = surface(plane + [outer_edge] + reverse(upper) + [line(top_l, pads[0])])
        layers.append((bond, b.fill))
        rims.append(outer_edge)
    elif b.bond == 0:
        top_l, top_r = pads[0], pads[-1]
        upper = plane
    else:
        raise ValueError("Negative bond")
    rim1 = line(top_r, wall)
    glass = surface(upper + [rim1] + reverse(wet + dry) + [line(axis, top_l)])
    corner = point(0, back, h * 3)
    r = point(outer, back, h * 8)
    rim2 = line(r, pads[-1])
    zero = line(corner, r)
    board = surface([zero, rim2] + reverse(plane) + [line(pads[0], corner)])
    g.synchronize()
    mesh = m.mesh
    mesh.generate(2)
    tags, coords, _ = mesh.getNodes()
    ids = np.zeros(int(tags.max()) + 1, int)
    ids[tags] = np.arange(len(tags))
    xy = coords.reshape((-1, 3))[:, :2]
    tr = []
    perm = []
    for region, k in ((board, b.backing), (glass, b.eps), (gas, 1.0), *layers):
        kinds, _, nodes = mesh.getElements(2, region)
        if list(kinds) != [2]:
            raise ArithmeticError("Require linear triangles")
        v = ids[nodes[0]].reshape((-1, 3))
        tr.append(v)
        perm.append(np.full(len(v), k))

    def group(curves):
        return np.unique(
            np.concatenate(
                [ids[mesh.getNodes(1, i, includeBoundary=True)[0]] for i in curves]
            )
        )

    def sorted_nodes(curves):
        ind = group(curves)
        return ind[np.argsort(xy[ind, 0])]

    idx = np.full(len(xy), -1, dtype=int)
    idx[group([zero, side, rim1, rim2, *rims])] = 0
    idx[group(shaft + wet)] = 1
    row = sorted_nodes(plane)
    idx[row] = 0
    row = row[xy[row, 0] <= 2.5 + 1.0e-9]
    idx[row] = np.arange(len(row)) + 2
    front = sorted_nodes(wet + dry)
    return xy, np.vstack(tr), np.concatenate(perm), idx, row, front


def solve(p, b=Substrate()):
    import gmsh

    gmsh.initialize(readConfigFiles=False)
    try:
        xy, tri, eps, idx, row, front = _mesh(p, b)
    finally:
        gmsh.finalize()
    k = _laplace(xy, tri, eps)
    fixed = idx >= 0
    free = ~fixed
    # Batch back-substitution keeps memory bounded at high resolution.
    lu = splu(k[free, :][:, free].tocsc())
    n = idx.max() + 1
    C = np.zeros((n, n))
    W = np.zeros((len(front), n))
    residual = 0.0
    for lo in range(0, n, 16):
        js = np.arange(lo, min(lo + 16, n))
        u = np.zeros((len(idx), len(js)))
        u[fixed] = idx[fixed, None] == js
        u[free] = lu.solve(-(k @ u)[free])
        f = k @ u
        np.add.at(C, (idx[fixed, None], js[None, :]), f[fixed])
        W[:, js] = u[front]
        residual = max(residual, np.max(abs(f[free])))
    return Response(xy[row, 0], xy[front, 0], C, W, len(xy), residual)


def designs(count):
    for e in combinations(np.round(np.arange(0.3, 1.91, 0.10), 2), count):
        if e[-1] >= 1.39 and np.min(np.diff(e)) >= 0.2999 and e[0] <= 0.8:
            yield e
