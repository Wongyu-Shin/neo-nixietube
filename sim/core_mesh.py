"""Conforming half-cell for induced charge measurements on two rails.
Distances in mm. The mirror plane is Y=0, the droplet travels along X.
"""

from dataclasses import dataclass
from functools import lru_cache

import numpy as np
from scipy.spatial import Delaunay, ConvexHull, cKDTree
from sim.rail_cap import Tracks
from sim.rail_law import reference, slide
from sim.rail_shape import surface, footprint

GROUND, WIRE, LEFT, RIGHT, DROPLET, WET, RAIL, INNER, BORE, END, SYM = range(1, 12)
AIR, GLASS, GAS = 1, 2, 3
R = 1.5
PI = np.pi
T = 2 * PI


@dataclass(frozen=True)
class Sample:
    kind: str = "soda"
    moving: bool = True
    sensor: str = "window"
    centre: float = 0.0
    opening: float = 20.0
    x: float | None = 30.0
    h: float = 0.225
    ratio: float = 2.0
    wall: float = 7.2
    wire: float = 0.15
    shield: float = 0.40
    inner: float = 0.30
    depth: float = 1.1
    eccentric: float = 0.0
    core_z: float = 0.0
    box: float = 1.25

    def __post_init__(self):
        if self.sensor not in ("window", "whole", "split", "empty"):
            raise ValueError("pick-up")
        if self.kind not in ("soda", "af") or not 0.09 <= self.h <= 0.36:
            raise ValueError("material or step")
        if not 0 < self.wire or not self.wire + abs(
            self.core_z
        ) < self.inner < self.shield < 0.5 - abs(self.eccentric):
            raise ValueError("diameter")
        if (
            self.depth < 0.35
            or self.opening < 0.25
            or abs(self.centre) + self.opening / 2 + self.depth >= 48
        ):
            raise ValueError("length")
        if self.x is not None and abs(self.x) > 42:
            raise ValueError("end")
        if not 0.40 < self.box < 1.75 or self.ratio < 1.35 or self.wall < 1:
            raise ValueError("case")


@lru_cache(maxsize=5)
def state(kind, moving):
    g = Tracks(reference(kind), n=20, m=56)
    z = g.solve(cycles=48)
    if moving:
        z, _ = slide(g, kind, 0.3)
    return g, z


def circle(t, r=1.0, z=0.0):
    return np.stack([R + r * np.sin(t), z + r * np.cos(t)], axis=-1)


def flat(x, v):
    return np.column_stack([np.full(len(v), x), v])


def circular_faces(n):
    j = np.arange(n)
    a = np.roll(j, -1)
    return np.vstack(
        [np.column_stack([j, a, n + j]), np.column_stack([n + j, a, n + a])]
    )


def deck(length, n):
    return np.vstack([circular_faces(n) + i * n for i in range(length - 1)])


def separate(v, loop):
    # Both the seam and unrolled line are convex for the cases considered.
    tri = Delaunay(v).simplices
    hull = ConvexHull(loop)
    if len(hull.vertices) != len(loop):
        raise ValueError("nonconvex loop")
    covered = inside(v[tri].mean(1), hull, 1e-9)
    return tri, covered


def inside(pts, hull, tol):
    a = hull.equations
    return np.all(pts @ a[:, :2].T + a[:, 2] < tol, axis=1)


class Model:
    def __init__(self, p):
        self.p = p
        self.faces = []
        self.mark = []
        self.volumes = []
        self.m = max(24, 4 * round(T / p.h / 4))
        self.t = T * np.arange(self.m) / self.m
        self.phi = state(p.kind, p.moving)[0].phi
        self.wall = self.t + self.phi - PI

    def add(self, pts, tri, mark):
        self.faces.append(np.asarray(pts)[tri])
        self.mark.append(np.broadcast_to(mark, (len(tri),)))

    def bridge(self, rows, mark):
        self.add(np.vstack(rows), deck(len(rows), len(rows[0])), mark)

    def revolve(self, points, tag, n, z=0.0):
        knots = [points[0]]
        for (x0, r0), (x, r) in zip(points[:-1], points[1:]):
            slices = max(1, int(np.ceil(abs(x - x0) / (1.4 * self.p.h))))
            knots.extend(np.linspace([x0, r0], [x, r], slices + 1)[1:])
        rows = []
        for j, (x, r) in enumerate(knots):
            v = flat(x, circle(T * np.arange(n) / n, r, z))
            if j and j < len(knots) - 1 and knots[j - 1][1] == r == knots[j + 1][1]:
                # Dephase coplanar Delaunay ties without changing the cylinder.
                eps = 0.09 * min(abs(x - knots[j - 1][0]), abs(x - knots[j + 1][0]))
                v[:, 0] += eps * np.sin(1.178 * j + np.arange(n) * 2.396)
            rows.append(v)
        self.bridge(rows, tag)

    def tank(self, rim):
        """Join the glass and the cavity to the symmetry plane. Tessellate
        even the flat walls to avoid long constraints passing near the seam.
        The grounded film covers the outside except for the open lumens.
        """
        p = self.p

        def rect(k):
            return (49.5 - k, 9 - k, -4.5 + k, 12.5 - k)

        def grid(*args):
            return np.stack(np.meshgrid(*args), axis=-1).reshape(-1, len(args))

        def place(pts, axis, x):
            return np.insert(pts, axis, x, axis=1)

        def flatplate(u, v, axis, x, tag):
            pts = grid(u, v)
            self.add(place(pts, axis, x), Delaunay(pts).simplices, tag)

        def hole(u, v, axis, x, tag, loop, refine):
            pts = grid(u, v)
            if loop is None:
                self.add(place(pts, axis, x), Delaunay(pts).simplices, tag)
                return
            if refine:
                for spacing, r in ((0.84, 8.0), (1.35 * p.h, 3.9)):
                    a = np.arange(
                        max(p.x - r, u[0] + spacing * 0.7),
                        min(p.x + r, u[-1] - spacing * 0.7),
                        spacing,
                    )
                    b = np.arange(max(2 - r, v[0] + spacing * 0.7), 2 + r, spacing)
                    extra = grid(a, b)
                    pts = np.vstack(
                        [pts, extra[cKDTree(pts).query(extra)[0] > 0.45 * spacing]]
                    )
            h = ConvexHull(loop)
            border = (
                (pts[:, 0] == min(u))
                | (pts[:, 0] == max(u))
                | (pts[:, 1] == min(v))
                | (pts[:, 1] == max(v))
            )
            d = np.linalg.norm(loop - np.roll(loop, -1, axis=0), axis=1)
            pts = pts[
                border
                | (
                    (~inside(pts, h, 0.0001))
                    & (cKDTree(loop).query(pts)[0] > 0.8 * max(d))
                )
            ]
            pts = np.unique(pts.round(10), axis=0)
            pts = np.vstack([pts, loop])
            tri, c = separate(pts, loop)
            self.add(place(pts, axis, x), tri[~c], tag)

        bands = []
        for tag, d in ((GROUND, 0.0), (INNER, p.box)):
            e, y, a, b = rect(d)
            u, v, t = (
                np.linspace(spacing, r, n + 1)
                for spacing, r, n in ((-e, e, 66), (0, y, 9), (a, b, 12))
            )
            loop = circle(self.wall, 1) if tag == INNER else circle(self.t, 0.5)
            for sx in [-e, e]:
                hole(v, t, 0, sx, tag, loop, False)
            for zz in [a, b]:
                flatplate(u, v, 2, zz, tag)
            flatplate(u, t, 1, y, tag)
            bands.append(
                np.vstack(
                    [
                        grid(u[:-1], [a]),
                        grid([e], t[:-1]),
                        grid(u[:0:-1], [b]),
                        grid([-e], t[:0:-1]),
                    ]
                )
            )
            if tag == INNER:
                hole(u, t, 1, 0.0, SYM, rim, True)
        self.bridge([place(pts, 1, 0.0) for pts in bands], SYM)
        self.volumes.extend(
            [(GLASS, (0.0, 4.0, -4.5 + 0.5 * p.box)), (GAS, (0.0, 5.0, 8.0))]
        )
        self.revolve([(-49.5, 0.5), (49.5, 0.5)], BORE, self.m)

    def bead(self):
        p = self.p
        if p.x is None:
            return None, None
        g, z = state(p.kind, p.moving)
        n = max(12, round(5 / p.h))
        m = max(32, 4 * round(11 / p.h / 4))
        v = surface(g, z, n, m)
        v[-1, :, 0] = 0.0
        v = v[:, :, [1, 0, 2]] + [p.x, 0, 0]
        b = footprint(g, z, m)[:, [1, 0]] + [p.x, 0]
        v[0] = np.column_stack([b[:, 0], circle(g.phi + b[:, 1])])
        self.bridge(v, DROPLET)
        # Hole meets symmetry boundary, no hole point needed here.
        return b, v[-1][:, [0, 2]]

    def skin(self, b):
        p = self.p
        d = 49.5 - p.box
        h = T / self.m
        # Fine near the contact line and any transition of the guard.
        xs = np.linspace(-d, d, 10001)
        spacing = h * np.minimum(6, 1 + np.maximum(abs(xs - (p.x or 0)) - 2, 0) * 0.85)
        for xx in (p.centre - p.opening / 2, p.centre + p.opening / 2):
            spacing = np.minimum(spacing, h * (1.2 + abs(xs - xx)))
        integral = np.r_[0.0, np.cumsum(np.diff(xs) / spacing[1:])]
        x = np.interp(
            np.linspace(0, integral[-1], int(np.ceil(integral[-1])) + 1), integral, xs
        )
        pts = np.stack(
            np.meshgrid(x, np.linspace(-PI, PI, self.m + 1)), axis=2
        ).reshape(-1, 2)
        if b is None:
            f = Delaunay(pts).simplices
            wet = np.zeros(len(f), bool)
        else:
            dist = np.linalg.norm(np.roll(b, -1, axis=0) - b, axis=1)
            pts = pts[cKDTree(b).query(pts)[0] > max(0.52 * h, 0.76 * max(dist))]
            pts = np.vstack([pts, b])
            f, wet = separate(pts, b)
        v = np.column_stack([pts[:, 0], circle(self.phi + pts[:, 1])])
        self.add(v, f, np.where(wet, WET, RAIL))

    def pins(self):
        """Continue the air inside a sleeve for depth mm. The coaxial tail
        beyond this plane is represented analytically by its capacitance.
        The cut plane has zero normal flux.
        """
        p = self.p
        n = max(12, self.m // 2)
        self.volumes.append((AIR, (0.0, R + 0.47, 0.0)))
        for sign, tag in ((-1.0, LEFT), (1.0, RIGHT)):
            e = sign * 49.5
            s = p.centre + sign * 0.5 * p.opening
            if p.sensor == "empty":
                self.add(
                    flat(e, circle(self.t, 0.5)),
                    Delaunay(circle(self.t, 0.5)).simplices,
                    END,
                )
                continue
            a = circle(self.t, 0.5)
            b = circle(T * np.arange(n) / n, p.shield, p.eccentric)
            v = np.vstack([a, b])
            tri, inside0 = separate(v, b)
            self.add(flat(e, v), tri[~inside0], END)
            if p.sensor == "window":
                r = s + sign * p.depth
                self.revolve(
                    [(e, p.shield), (s, p.shield), (s, p.inner), (r, p.inner)],
                    tag,
                    n,
                    p.eccentric,
                )
                c = circle(T * np.arange(n) / n, p.inner, p.eccentric)
                d = circle(T * np.arange(n) / n, p.wire, p.eccentric + p.core_z)
                tri, covered = separate(np.vstack([c, d]), d)
                self.add(flat(r, np.vstack([c, d])), tri[~covered], END)
            elif p.sensor == "split":
                self.revolve([(e, p.shield), (s, p.shield)], tag, n, p.eccentric)
                self.add(flat(s, b), Delaunay(b).simplices, tag)
        if p.sensor == "window":
            w = 0.5 * p.opening + p.depth
            self.revolve(
                [(p.centre - w, p.wire), (p.centre + w, p.wire)],
                WIRE,
                n,
                p.eccentric + p.core_z,
            )
        if p.sensor == "whole":
            self.revolve([(-49.5, p.shield), (49.5, p.shield)], WIRE, n, p.eccentric)

    def obtain(self):
        b, rim = self.bead()
        self.tank(rim)
        self.skin(b)
        self.pins()
        v, face = np.unique(
            np.vstack(self.faces).reshape(-1, 3).round(10), axis=0, return_inverse=True
        )
        f = face.reshape(-1, 3)
        return v, f.astype(np.int32), np.concatenate(self.mark).astype(np.int32)


def mesh(p):
    import tetgen

    scene = Model(p)
    v, f, m = scene.obtain()
    t = tetgen.TetGen(v, f, m)
    for num, pt in scene.volumes:
        t.add_region(num, pt)
    points, elements, regions, _ = t.tetrahedralize(
        regionattrib=True,
        quality=True,
        steinerleft=670000,
        minratio=p.ratio,
        mindihedral=3,
        quiet=True,
    )
    # Never accept a partial refinement that hit the auxiliary vertex limit.
    if len(points) >= len(v) + 660000:
        raise ArithmeticError("refinement stopped")
    regions = regions.reshape(-1).astype(int)
    unknown = regions == 0
    if np.any(unknown):
        # Only an air element in the dry bore can use the default permittivity.
        centres = points[elements[unknown]].mean(axis=1)
        if np.max(np.hypot(centres[:, 1] - R, centres[:, 2])) >= 0.50:
            raise ArithmeticError("region gap")
        regions[unknown] = AIR
    return points, elements, regions, t.trifaces, t.triface_markers
