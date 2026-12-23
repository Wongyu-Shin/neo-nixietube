"""Geometry-based calibration target, independent of the detailed droplet shape.
A metal collar completely envelops the allowable drop without replacing the rail
dielectrics. It is a comparison body, not part of the electrical experiment.
"""

from dataclasses import replace
from argparse import ArgumentParser
import numpy as np
from .core_mesh import (
    Model,
    AIR,
    GLASS,
    GAS,
    WIRE,
    RIGHT,
    LEFT,
    SYM,
    GROUND,
    DROPLET,
    WET,
    RAIL,
    flat,
    circle,
    separate,
    deck,
)
from .core_field import stiffness
from .stagger_field import pair
from .gallium import EPS0
from .stagger_files import save, table

RADIUS = 1.4
FLOOR = 2 * np.pi * EPS0 * RADIUS
Y = 2.8
LOW = -1.3
TOP = 4.5


def solid(p, width):
    """Conforming rectangular comparison collar with two round holes."""
    e = 0.5 * width
    left, right = p.x - e, p.x + e
    g = Model(replace(p, x=None))
    g.tank(None)
    g.pins()
    # Rail faces within the block are metal/glass interfaces.
    edge = circle(g.wall)

    def segment(a, b, step):
        return np.linspace(a, b, int(np.ceil((b - a) / step)) + 1)

    d = 49.5 - p.box
    xs = [-d, p.centre - 0.5 * p.opening, p.centre + 0.5 * p.opening, left, right, d]
    knots = sorted(set(xs))
    for a, b in zip(knots, knots[1:]):
        band = segment(a, b, 1.65 * p.h)
        g.bridge(
            [flat(x, edge) for x in band], WET if left <= a and b <= right else RAIL
        )
    # Three outer sides, including a common edge at the mid-plane.
    y = segment(0, Y, p.h * 1.45)
    z = segment(LOW, TOP, p.h * 1.45)
    rim = np.vstack(
        [
            np.column_stack([y[:-1], np.full(len(y) - 1, LOW)]),
            np.column_stack([np.full(len(z) - 1, Y), z[:-1]]),
            np.column_stack([y[::-1], np.full(len(y), TOP)]),
        ]
    )
    # The two rails meet at the mirror plane. Keep the last edge
    # open until the negative and positive halves have been joined.
    skin = [flat(x, rim) for x in segment(left, right, p.h * 1.45)]
    tri = deck(len(skin), len(rim)).reshape(-1, len(rim), 3)
    g.add(np.vstack(skin), tri[:, :-1, :].reshape(-1, 3), DROPLET)
    # Close the end faces, omitting the circular holes.
    yz = np.stack(np.meshgrid(y, z), axis=2).reshape(-1, 2)
    boundary = (yz[:, 0] == 0) | (yz[:, 0] == Y) | (yz[:, 1] == LOW) | (yz[:, 1] == TOP)
    yz = yz[boundary | (np.hypot(yz[:, 0] - 1.5, yz[:, 1]) > 1.0 + 0.65 * p.h)]
    yz = np.vstack([yz, edge])
    tri, hole = separate(yz, edge)
    for x in (left, right):
        g.add(flat(x, yz), tri[~hole], DROPLET)
    pts, ix = np.unique(
        np.vstack(g.faces).reshape(-1, 3).round(10), axis=0, return_inverse=True
    )
    return pts, ix.reshape(-1, 3), np.concatenate(g.mark), g.volumes


def mesh(a, b, width):
    import tetgen

    pts = []
    tags = []
    seeds = []
    for p, sign in ((a, 1), (b, -1)):
        v, faces, m, regions = solid(p, width)
        keep = m != SYM
        mirror = np.array([1.0, sign, 1.0])
        pts.append(v[faces[keep]] * mirror)
        m = m[keep].copy()
        m[m == RIGHT] = LEFT
        if sign < 0:
            m[m == WIRE] = RIGHT
        tags.append(m)
        seeds.extend(
            (key, tuple(u * mirror)) for key, u in regions if key == AIR or sign > 0
        )
    v, ix = np.unique(np.vstack(pts).reshape(-1, 3), axis=0, return_inverse=True)
    triangles = ix.reshape(-1, 3).astype(np.int32)
    labels = np.concatenate(tags).astype(np.int32)
    collar = triangles[np.isin(labels, [DROPLET, WET])]
    edges = np.sort(
        np.stack([collar.ravel(), np.roll(collar, -1, axis=1).ravel()], 1), axis=1
    )
    if not np.all(np.unique(edges, axis=0, return_counts=True)[1] == 2):
        raise ArithmeticError("open or intersecting comparison metal")
    gen = tetgen.TetGen(v, triangles, labels)
    for key, coor in seeds:
        gen.add_region(key if coor[1] > 0 else key + 10, coor)
    gen.add_hole((a.x, 0.0, 2.0))
    x, t, z, _ = gen.tetrahedralize(
        regionattrib=True,
        quality=True,
        steinerleft=1000000,
        minratio=a.ratio,
        mindihedral=3,
        quiet=True,
    )
    if len(x) >= len(v) + 990000:
        raise ArithmeticError("partial refinement")
    z = z.reshape(-1).astype(int)
    z[z > 10] -= 10
    if not set(z) == {AIR, GLASS, GAS}:
        raise ValueError(np.unique(z))
    return x, t, z, gen.trifaces, gen.triface_markers


def solve(a, b, width=6.0):
    from scipy.sparse.linalg import cg
    import pyamg

    x, t, z, f, m = mesh(a, b, width)
    k, v = stiffness(x, t, z, a.wall)
    k *= 0.5
    if np.max(k.diagonal()) > 1e5:
        raise ArithmeticError("mesh")
    # Test volume against round tubing, not against the mesh.
    length = 99 - 2 * a.box
    rods = 2 * np.pi * length
    cell = length * (18 - 2 * a.box) * (17 - 2 * a.box)
    air = (
        2
        * np.pi
        * (
            0.25 * 99
            - (99 - a.opening) * 0.4**2
            - a.opening * 0.15**2
            + 2 * a.depth * (0.30**2 - 0.15**2)
        )
    )
    area = 2 * Y * (TOP - LOW) - 2 * np.pi
    compare = (
        v[1:]
        / [
            air,
            99 * 18 * 17 - cell + rods - 99 * np.pi * 0.5,
            cell - rods - width * area,
        ]
        - 1
    )
    if np.any(abs(compare) > [0.05, 0.002, 0.002]):
        raise ArithmeticError(compare)
    electrodes = [
        np.unique(f[np.isin(m, tags)])
        for tags in ([DROPLET, WET], [WIRE], [RIGHT], [LEFT], [GROUND])
    ]
    ids = np.concatenate(electrodes)
    if min(map(len, electrodes)) == 0 or len(np.unique(ids)) != len(ids):
        raise ValueError("short")
    free = np.setdiff1d(np.arange(len(x)), ids)
    A = k[free, :][:, free]
    pre = pyamg.ruge_stuben_solver(A).aspreconditioner()
    u = np.zeros(len(x))
    u[electrodes[0]] = 1
    rhs = -(k @ u)[free]
    u[free], flag = cg(A, rhs, M=pre, rtol=1.0e-11, maxiter=650)
    res = np.linalg.norm((k @ u)[free]) / np.linalg.norm(rhs)
    q = [(k @ u)[e].sum() for e in electrodes]
    if flag or res > 1.0e-9 or not max(q[1:]) < 0 or abs(sum(q)) > 1.0e-6:
        raise ArithmeticError((q, flag, res))
    return dict(
        x=a.x,
        width=width,
        h=a.h,
        ratio=a.ratio,
        wall=a.wall,
        Cdd_pF=q[0],
        A_fF=-1000 * q[1],
        B_fF=-1000 * q[2],
        guard_pF=q[3],
        cage_pF=q[4],
        residual=res,
        maxVolume=max(abs(compare)),
        cells=len(t),
    )


def inspect_shape():
    """Inclusion check on the closed triangulated surfaces. The lower
    hemisphere is inside the fluid too but not needed in the field estimate.
    """
    from cad.rail_pack import bead
    from sim.core_mesh import state
    from trimesh.proximity import closest_point_naive

    rows = []
    where = np.array([[0.0, 0.0, 2.25]])
    for kind in ("soda", "af"):
        for moving in (False, True):
            model = bead(*state(kind, moving), 48, 192, 22)
            v = model.vertices
            dist = closest_point_naive(model, where)[1][0]
            # Winding number using the signed solid angle of every triangle.
            a, b, c = (model.triangles - where).transpose(1, 0, 2)

            def dot(u, v):
                return np.sum(u * v, axis=1)

            la, lb, lc = (np.linalg.norm(j, axis=1) for j in (a, b, c))
            angle = np.arctan2(
                dot(a, np.cross(b, c)),
                la * lb * lc + dot(a, b) * lc + dot(b, c) * la + dot(a, c) * lb,
            )
            winding = angle.sum() / (2 * np.pi)
            small, big = model.bounds
            assert abs(winding - 1) < 1.0e-8 and dist > RADIUS
            assert (
                max(abs(v[:, 0])) < 2.35
                and max(abs(v[:, 1])) < Y
                and small[2] > LOW
                and big[2] < TOP
            )
            # Wet triangles approximate the exact tube surface with chords.
            minimum = np.min(np.hypot(abs(v[:, 1]) - 1.5, v[:, 2]))
            if minimum < 0.9999:
                raise ArithmeticError("contact")
            rows.append(
                dict(
                    kind=kind,
                    moving=moving,
                    inner=dist,
                    low=small.tolist(),
                    high=big.tolist(),
                    winding=winding,
                )
            )
    return rows


def choices():
    for w in (5.0, 6.0, 8.0, 10.0):
        for h, ratio in ((0.30, 2.0), (0.225, 2.0), (0.17, 1.6)):
            for x in (-30.0, 30.0):
                yield (x, w, h, ratio, 7.2)
    for wall in (4.6, 9.0):
        for x in (-30.0, 30.0):
            yield (x, 6.0, 0.225, 2.0, wall)


def run_case(args):
    x, w, h, r, wall = args
    return solve(*pair(x=x, h=h, ratio=r, wall=wall), width=w)


def main(jobs):
    from multiprocessing import get_context

    shapes = inspect_shape()
    with get_context("spawn").Pool(jobs) as pool:
        results = list(pool.imap(run_case, choices()))
    for r in results:
        print(r["x"], r["width"], r["h"], r["wall"], r["A_fF"], r["B_fF"], flush=True)
    # C >= integral over the upper hemisphere from the inscribed sphere.
    save(
        "collar",
        dict(rows=results, shape=shapes, r=RADIUS, bound=FLOOR, upper=[Y, LOW, TOP]),
    )
    table("collar", results)


if __name__ == "__main__":
    p = ArgumentParser()
    p.add_argument("--jobs", type=int, default=1)
    main(p.parse_args().jobs)
