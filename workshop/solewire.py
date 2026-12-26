"""Continuous wire STEP for the dry stand, including the inner layer change.

The circular cross sections at every station use four exact rational arcs.
The sections between stations interpolate both the centre and the transverse
basis. Bound that interpolation on each subinterval before clearance checks.
"""

from math import pi

import cadquery as cq
import numpy as np
from OCP.BRepBuilderAPI import BRepBuilderAPI_MakeFace
from OCP.Geom import Geom_BSplineSurface
from OCP.gp import gp_Pnt
from OCP.TColgp import TColgp_Array2OfPnt
from OCP.TColStd import (
    TColStd_Array1OfInteger,
    TColStd_Array1OfReal,
    TColStd_Array2OfReal,
)
from scipy.interpolate import make_interp_spline

from . import PLANS, save
from .pancake import min_distance
from .sole import RAW, double, pieces
from .stack import export
from .swirlcheck import sheet
from .wire import standard


def wrap(cls, a):
    x = cls(1, len(a))
    for i, v in enumerate(a):
        x.SetValue(i + 1, v.item())
    return x


def unit(x):
    return x / np.linalg.norm(x, axis=1)[:, None]


def surface(line):
    t = np.cumsum([0.0, *np.linalg.norm(np.diff(line, axis=0), axis=1)])
    t = t / t[-1]
    v = unit(make_interp_spline(t, line)(t, 1))
    u = unit(np.cross(v, [0.0, 0.0, 1.0]))
    w = np.cross(v, u)
    rows = np.stack(
        [
            line + RAW * (x * u + y * w)
            for x, y in [(1, 0), (1, 1), (0, 1), (-1, 1), (-1, 0), (-1, -1), (0, -1), (1, -1), (1, 0)]
        ],
        axis=1,
    )
    bank = make_interp_spline(t, rows, k=3)
    vt, vm = np.unique(bank.t, return_counts=True)
    vert = bank.c
    nr, nc, _ = vert.shape
    points = TColgp_Array2OfPnt(1, nc, 1, nr)
    weights = TColStd_Array2OfReal(1, nc, 1, nr)
    for i, row in enumerate(vert):
        for j, p in enumerate(row):
            points.SetValue(j + 1, i + 1, gp_Pnt(*p))
            weights.SetValue(j + 1, i + 1, 1.0 if j % 2 == 0 else np.sqrt(0.5))
    return (
        bank,
        Geom_BSplineSurface(
            points,
            weights,
            wrap(TColStd_Array1OfReal, np.arange(5, dtype=float)),
            wrap(TColStd_Array1OfReal, vt),
            wrap(TColStd_Array1OfInteger, np.array([3, 2, 2, 2, 3])),
            wrap(TColStd_Array1OfInteger, vm),
            2,
            3,
        ),
        t,
    )


def solid(q, k=52):
    bank, a, t = surface(q)
    faces = []
    n = np.rint(np.linspace(0, len(q) - 1, k + 1)).astype(int)
    for j, (begin, end) in enumerate(zip(t[n], t[n][1:])):
        cap = []
        for u in range(4):
            temp = a.Copy()
            temp.Segment(float(u), float(u + 1), begin, end)
            f = cq.Face(BRepBuilderAPI_MakeFace(temp, 1e-7).Face())
            faces.append(f)
            if j in (0, k - 1):
                cap.append(
                    min(
                        f.Edges(), key=lambda e: (e.Center() - cq.Vector(*q[0 if j == 0 else -1])).Length
                    )
                )
        if cap:
            faces.append(cq.Face.makeFromWires(cq.Wire.assembleEdges(cap)))
    return cq.Solid.makeSolid(cq.Shell.makeShell(faces)), bank, t


def enclosure(bank, t, m=8):
    """Enclose the entire curved surface in capsules around straight segments.

    Split longitudinal cubics at k/m of each original station span. Every
    coordinate has the Bernstein form with the following four controls. The
    two transverse vectors translate a point on the unit circle to the wire
    surface. Their largest singular value bounds its distance from the
    centre. Both this norm and the deviation from a chord are convex.
    """
    x = np.hstack([np.linspace(t[:-1], t[1:], m, endpoint=False).T.ravel(), 1.0])
    p = bank(x)
    dp = bank(x, 1)
    h = np.diff(x)[:, None, None] / 3.0
    ctrl = np.stack([p[:-1], p[:-1] + dp[:-1] * h, p[1:] - dp[1:] * h, p[1:]], axis=1)
    centre = (ctrl[:, :, 0] + ctrl[:, :, 4]) * 0.5
    axes = ctrl[:, :, [0, 2]] - centre[:, :, None]
    max_radius = np.linalg.svd(axes, compute_uv=False)[..., 0].max()
    chords = (p[:, 0] + p[:, 4]) * 0.5
    elevated = chords[:-1, None] + np.diff(chords, axis=0)[:, None] * np.arange(4)[None, :, None] / 3.0
    err = np.linalg.norm(centre - elevated, axis=2).max()
    # Verify that the rational control polygon transforms as one circle.
    np.testing.assert_allclose(ctrl[:, :, 8], ctrl[:, :, 0], atol=1.0e-9)
    for i, (u, v) in enumerate([(1, 0), (1, 1), (0, 1), (-1, 1), (-1, 0), (-1, -1), (0, -1), (1, -1)]):
        np.testing.assert_allclose(
            ctrl[:, :, i], centre + u * axes[:, :, 0] + v * axes[:, :, 1], rtol=0.0, atol=1.0e-10
        )
    # Five point Gauss-Legendre integration on each cubic of the centre.
    y, w = np.polynomial.legendre.leggauss(5)
    z = t[:-1, None] + (1 + y) * np.diff(t)[:, None] / 2.0
    vel = bank(z, 1)
    length = np.diff(t) @ (np.linalg.norm(0.5 * (vel[:, :, 0] + vel[:, :, 4]), axis=2) @ w) * 0.5
    return chords, max_radius, err, length


def stations(j):
    # The two changes of curvature at the inner crossover and outer
    # take-off need smaller intervals than a regular Archimedean turn.
    res = 384
    q = double(j, res)
    k = np.abs(np.arange(len(q)) - len(q) // 2)
    return q[(k < 0.48 * res) | (k > 11.73 * res) | (k % 8 == 0)]


def main():
    parts = pieces()
    stats = []
    chords = []
    for j in range(3):
        line = stations(j)
        obj, bank, t = solid(line)
        q, r, e, L = enclosure(bank, t)
        expected = pi * RAW * RAW * L
        assert obj.isValid() and abs(obj.Volume() / expected - 1) < 0.0001
        parts["wire" + str(j + 1)] = obj
        chords.append(q)
        stats.append([j + 1, L, expected, obj.Volume(), e, r, e + r])
    bounds = max(row[-1] for row in stats)
    closest = min_distance(*chords)
    lower = closest - 2 * bounds
    print("envelopes", stats, closest, bounds, lower, flush=True)
    assert lower > 0.027
    # The pack and swept-tail file handles housing booleans. Never ask the
    # B-rep kernel to intersect hundreds of almost parallel spline faces.
    report = export("sole-wound", list(parts.items()), verify_pairs=False)
    assert report["count"] == 11
    sheet(
        "sole-wound",
        "coil length_mm ideal_volume_mm3 solid_volume_mm3 chord_deviation_mm max_radius_mm enclosing_radius_mm",
        standard(stats),
    )
    save(
        "soleWire",
        standard(
            dict(
                wires=stats,
                lower=lower,
                closest=closest,
                solids=report["count"],
                bytes=(PLANS / "sole-wound.step").stat().st_size,
            )
        ),
    )


if __name__ == "__main__":
    main()
