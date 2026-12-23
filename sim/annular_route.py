"""Reciprocal sensitivity of a concentric probe to the rear copper pattern.

An axisymmetric *charge source* on an axisymmetric vessel is essential.
Only the angular average of the weighting potential on the cut is needed.
Distances mm, q in pC, current output expressed as an integral in fC.
"""

from __future__ import annotations

from dataclasses import replace
from math import pi
import numpy as np
from .bounce import Drop
from .footprint_trials import NOMINAL
from .sleeve import distribution
from .feedback_report import csvfile
from .pulse_report import write
from .meridian_zoom import subdivide
from .rings import _laplace

TRACK = 0.30
PAD = 0.70
CLEAR = 0.25
HOLE = 0.30
RADII = (1.60, 4.30)
SCALE = 0.20165194  # nominal best k from annular-audit, checked in the parity test


def circle(r, center, radius):
    """Fraction of each circumference under a circular pad at (center,0)."""
    if not center > radius > 0:
        raise ValueError("pad")
    d = (r * r + (center + radius) * (center - radius)) / (
        2 * np.maximum(r, 1.0e-30) * center
    )
    return np.arccos(d.clip(-1.0, 1.0)) / pi


def strip(r, center, clearance=0.0):
    """Union of the via pad and outgoing straight track to r>8, over 2 pi."""
    if not 0 <= clearance <= CLEAR:
        raise ValueError("clearance")
    disk = circle(r, center, PAD / 2 + clearance)
    s = np.maximum(r, 1.0e-30)
    line = (
        np.minimum(
            np.arccos((center / s).clip(0.0, 1.0)),
            np.arcsin(((TRACK / 2 + clearance) / s).clip(0.0, 1.0)),
        )
        / pi
    )
    return np.maximum(disk, line)


def fractions(r):
    signal = np.array([strip(r, a) for a in RADII])
    outer = np.array([strip(r, a, CLEAR) for a in RADII])
    exposed = np.maximum(outer - signal, 0.0)
    if outer.sum(0).max() > 1 or (outer - signal).min() < -1.0e-11:
        raise ArithmeticError("overlapping or non-nested patterns")
    return signal, exposed


def flux(mesh, phi, z):
    ids = np.flatnonzero(np.abs(mesh.p[:, 1] - z) < 1.0e-9)
    ids = ids[np.argsort(mesh.p[ids, 0])]
    r = mesh.p[ids, 0]
    f = (mesh.K @ phi)[ids]
    if np.min(np.diff(r)) <= 0.0 or abs(r[-1] - 8.0) > 1.0e-8:
        raise ArithmeticError("radial boundary")
    return r, f


def slots(m, pcb, levels):
    corners = [
        s + c for s in (pcb.first, pcb.outer) for c in (-pcb.slot / 2.0, pcb.slot / 2.0)
    ]
    for j in range(levels):
        x, z = m.p[m.tri].mean(1).T
        r = 0.28 * 0.56**j
        hit = (np.minimum.reduce([np.abs(x - a) for a in corners]) <= r) & (
            np.abs(z + 4) <= r
        )
        if not np.any(hit):
            raise ArithmeticError("no edge to refine")
        subdivide(m, hit, on_electrodes=True)
    if levels:
        m.K = _laplace(m.p, m.tri, m.eps)


def samples(h, flip=False, b=0.80, eps=4.4, levels=0):
    # Knots at the radial endpoints of the pads and slots. The last board
    # connector begins beyond the grounded cylindrical screen at r=8 mm.
    if not 0 < h <= 0.25:
        raise ValueError("mesh")
    edge = tuple(
        x
        for a in RADII
        for x in (
            a - PAD / 2 - CLEAR,
            a - PAD / 2,
            a - HOLE / 2,
            a,
            a + HOLE / 2,
            a + PAD / 2,
            a + PAD / 2 + CLEAR,
        )
        if x < 5
    )
    pcb = replace(NOMINAL, board=b, eps=eps)
    m = pcb.mesh(Drop(), h, flip, radial=(*edge, 1.4, 1.56))
    slots(m, pcb, levels)
    out = []
    for inner in (0.0, 1.4):
        w = distribution(m, 1.56, inner)
        c, v, e, phi = m.direct(1.0, -w, field=True)
        if abs(2 * e - w @ (v - phi[m.face])) > 2.0e-8:
            raise ArithmeticError("energy")
        r, f = flux(m, phi, -4.0 - b)
        scale = 40000.0
        f = f * scale
        # The Dirichlet bottom plane is a cut, not a porous electrode.
        # For an actual passive rear exterior its weighting potential is
        # between the extrema of the terminals by the maximum principle.
        a, g = fractions(r)
        copper = a @ f
        cut = g.sum(0)
        k = SCALE
        cone = np.array([1.0, -k]) / (1 + k)
        exact = cone @ copper
        limits = np.array(
            [
                np.minimum(f * cone[0], f * cone[1]) @ cut,
                np.maximum(f * cone[0], f * cone[1]) @ cut,
            ]
        )
        row = dict(
            levels=levels,
            h=h,
            flip=flip,
            b=b,
            eps=eps,
            inner=inner,
            base=(c[1:3] @ cone) * scale,
            bottom=f.sum(),
            wire=copper,
            clear=g @ f,
            delta=exact,
            low=exact + limits[0],
            high=exact + limits[1],
            n=len(m.p),
            resid=abs(c.sum()),
        )
        out.append(row)
    return out


def run():
    rows = []
    for b, eps in ((0.8, 4.4), (0.7, 3.8), (0.9, 4.8)):
        for h, flip, levels in (
            (0.12, False, 0),
            (0.12, False, 3),
            (0.12, False, 6),
            (0.075, True, 6),
            (0.05, False, 7),
        ):
            v = samples(h, flip, b, eps, levels)
            rows.extend(v)
            print(
                b,
                h,
                v[0]["bottom"],
                v[0]["wire"],
                v[0]["low"],
                v[0]["high"],
                flush=True,
            )
    write("annular-route", dict(rows=rows))
    csvfile(
        "annular-route",
        [
            {k: v for k, v in row.items() if k not in ("wire", "clear")}
            | {
                k + tag: row[k][i]
                for k in ("wire", "clear")
                for i, tag in enumerate(("R", "Q"))
            }
            for row in rows
        ],
    )


if __name__ == "__main__":
    run()
