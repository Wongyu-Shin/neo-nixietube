"""Electrostatic energy of a surviving charge track, without a reader drive.

Lengths in mm, charge in pC, energy in pJ and potential in V. Only the
liquid receives opposite charge. Dirichlet and insulating truncations
bound field energy at fixed charge, not pointwise gas voltage.
"""

from __future__ import annotations

from dataclasses import replace
from math import pi

import numpy as np
from scipy.constants import c, e, h
from scipy.sparse import block_diag, coo_matrix
from scipy.sparse.linalg import splu

from .feedback_report import csvfile
from .pulse_report import write
from .rim import refined
from .rim_study import candidate, timing
from .ring_clock import Segment
from .ring_design import MASKS, design
from .rings import _laplace, triangles

EXC = 134041.8400 * 100 * h * c / e
ION = 21.56454
TRAVEL = np.array(
    [0.5, 2.0, 5.0, 10.0, 20.0, 50.0, 100.0, 200.0, 500.0, 1000.0, 2000.0, np.inf]
)


def load(d, dist=TRAVEL, step=0.005, n=12):
    """Negative glass charge of unit density. Hat functions integrated along each ring."""
    m = d.mesh
    g, w = np.polynomial.legendre.leggauss(n)
    t = (1 + g) * 0.5
    f = np.zeros((len(m.points), 2 * len(dist)))
    for i in (0, 1):
        s = Segment(d, timing(m.cell, step), i, i)
        pts = (s.r[:-1, None] + np.diff(s.r)[:, None] * t).ravel()
        age = (s.ages[:-1, None] + np.diff(s.ages)[:, None] * t).ravel() * 1000
        a = (pi * np.diff(s.r)[:, None] * w).ravel() * pts
        x = m.r[i]
        j = np.clip(np.searchsorted(x, pts) - 1, 0, len(x) - 2)
        z = (pts - x[j]) / (x[j + 1] - x[j])
        ix = m.faces[i]
        for k, L in enumerate(dist):
            values = -a * np.exp(-age / L)
            f[ix, i * len(dist) + k] = np.bincount(
                j, values * (1 - z), minlength=len(x)
            ) + np.bincount(j + 1, values * z, minlength=len(x))
    return f


def exterior(m, back):
    """Continue the gas at the rear into flat insulating sleeves, no external plates."""
    g = m.K
    if back <= 0:
        return g
    x = m.points
    delta = np.geomspace(0.003, back, 32)
    for i, edge in enumerate(m.backs):
        xx = x[edge, 0]
        yy = x[edge[0], 1] + delta * (2 * i - 1)
        slab = np.stack(np.meshgrid(xx, yy), axis=-1).reshape(-1, 2)
        ids = np.vstack([edge, len(x) + np.arange(len(slab)).reshape(len(yy), -1)])
        nodes = triangles(ids if i else ids[::-1])
        x = np.vstack((x, slab))
        g = block_diag(
            (g, coo_matrix((len(slab), len(slab)))), format="csr"
        ) + _laplace(x, nodes, np.ones(len(nodes)))
    return g


def solve(m, f, back=0.0):
    """Unscreened metal voltage reference, or a grounded plane at each rear."""
    K = exterior(m, back)
    y = np.zeros((K.shape[0], f.shape[1]), order="F")
    y[: len(f)] = f
    ids = np.flatnonzero(m.index == 6)
    if back >= 0:
        # Liquid defines zero, total charge fixes the remaining Neumann boundary.
        free = np.ones(len(y), dtype=bool)
        free[ids] = False
        u = np.zeros_like(y)
        u[free] = splu(K[free, :][:, free].tocsc()).solve(y[free])
    else:
        # All rear nodes grounded. The metal now has a single unknown potential.
        free = m.index != 6
        free[np.concatenate(m.backs)] = False
        i = np.flatnonzero(free)
        P = coo_matrix(
            (
                np.ones(len(i) + len(ids)),
                (np.r_[i, ids], np.r_[np.arange(len(i)), np.full(len(ids), len(i))]),
            ),
            shape=(len(y), len(i) + 1),
        ).tocsc()
        b = P.T @ y
        b[-1] -= y.sum(axis=0)
        u = P @ splu((P.T @ K @ P).tocsc()).solve(b)
    flux = K @ u
    check = (flux[ids] - y[ids]).sum(axis=0) + f.sum(axis=0)
    energy = 0.5 * (u * flux).sum(axis=0)
    v = u[: len(f)] - u[ids[:1]]
    if (
        np.max(abs(check)) > 1.0e-7
        or np.max(abs(energy - 0.5 * (v * f).sum(axis=0))) > 1.0e-6
    ):
        raise ArithmeticError("field source and energy mismatch")
    return v, energy


def cases(d, dist=TRAVEL, backs=(-1.0, 0.0, 5.0), step=0.005, n=12):
    m = d.mesh
    f = load(d, dist, step, n)
    gas = (m.points[:, 1] >= 0) & (m.points[:, 1] <= m.cell.height)
    output = []
    for back in backs:
        v, _ = solve(m, f, back)
        for label, k in [("lower", 0.0), ("both", 1.0), ("opposite", -1.0)]:
            # Compare equal density *on each active wall*. Charge magnitudes add.
            a = 6 * (v[:, : len(dist)] + k * v[:, len(dist) :])
            s = 6 * (f[:, : len(dist)] + k * f[:, len(dist) :])
            U = 0.5 * (s * a).sum(axis=0)
            lo = a[gas].min(axis=0)
            hi = a[gas].max(axis=0)
            for j, x in enumerate(dist):
                output.append(
                    dict(
                        h=m.cell.height,
                        back=back,
                        mode=label,
                        travel=x,
                        lower=-6 * f[:, j].sum(),
                        upper=-6 * k * f[:, len(dist) + j].sum(),
                        low=lo[j],
                        high=hi[j],
                        span=hi[j] - lo[j],
                        energy=U[j],
                    )
                )
    return output


def coupon(label, level=2.25):
    if label == "sheet":
        return candidate(0.025, 0.2, 0.15, 2.85, level, 5.3)
    return design(*MASKS[label], level=level)


REAR = [-1.0, 0.0, 5.0]
LAYOUTS = ["lower", "both", "opposite"]


def simulate(job):
    label, H, level, depth, flip, step, n = job
    d = refined(replace(coupon(label, level), height=H), depth, 0.021, flip, both=True)
    table = cases(d, backs=REAR, step=step, n=n)
    ordered = np.array([s["energy"] for s in table]).reshape(3, -1)
    if (
        np.min(ordered[1] - ordered[2]) < -1.0e-6
        or np.min(ordered[2] - ordered[0]) < -1.0e-6
    ):
        raise ArithmeticError("rear variational order")
    return [
        dict(
            mask=label,
            level=level,
            depth=depth,
            flip=int(flip),
            step=step,
            order=n,
            **r,
        )
        for r in table
    ]


def report(jobs=2):
    from multiprocessing import get_context

    from .rim_hidden import GAPS

    data = []
    compact = []
    with get_context("spawn").Pool(jobs) as pool:
        for label in ("thin", "fast", "sheet"):
            tests = [(label, H, 2.25, 9, False, 0.005, 12) for H in GAPS]
            grid = []
            for h, rows in zip(GAPS, pool.imap(simulate, tests)):
                data.extend(rows)
                charge = [
                    [z["lower"], z["upper"]]
                    for z in rows
                    if z["back"] == 5 and z["mode"] == "both"
                ]
                scores = np.array(
                    [[z["low"], z["high"], z["energy"]] for z in rows]
                ).reshape(3, 3, len(TRAVEL), 3)
                grid.append(dict(h=h, q=charge, values=scores))
                print(label, h, flush=True)
            compact.append(dict(label=label, poses=grid))
            tests = [
                (label, H, lv, dp, fl, s, num)
                for H in (2.23, 2.5, 3.2)
                for lv, dp, fl, s, num in [
                    (1.5, 7, False, 0.01, 10),
                    (3.0, 11, True, 0.0025, 18),
                ]
            ]
            for rows in pool.imap(simulate, tests):
                data.extend(rows)
    csvfile("rim-voltage", data)
    write(
        "rim-voltage",
        dict(
            distance=[*TRAVEL[:-1], None],
            exc=EXC,
            ion=ION,
            modes=LAYOUTS,
            back=REAR,
            channels=compact,
        ),
    )


def edgecase(job):
    """Test a near-threshold example between poses, and change the glass permittivity."""
    h, k, level, depth, flip, step, n = job
    d = refined(
        replace(coupon("thin", level), height=h, k=k), depth, 0.021, flip, both=True
    )
    return [
        dict(
            h=h,
            k=k,
            level=level,
            depth=depth,
            flip=int(flip),
            step=step,
            order=n,
            rear=row["back"],
            travel=row["travel"],
            span=row["span"],
            energy=row["energy"],
        )
        for row in cases(d, [5.0, 100.0, 200.0], (-1.0, 0.0, 5.0, 10.0), step, n)
        if row["mode"] == "opposite"
    ]


def margin(jobs=2):
    from multiprocessing import get_context

    fine = (3.25, 11, True, 0.0025, 18)
    test = [
        (2.70, 4.6, lv, dep, flip, dx, n)
        for lv, dep, dx, n in [
            (1.5, 7, 0.01, 10),
            (2.25, 9, 0.005, 12),
            (3.25, 11, 0.0025, 18),
            (4.0, 12, 0.00125, 22),
        ]
        for flip in (False, True)
    ]
    test.extend(
        (round(h, 4), 4.6, *fine) for h in np.arange(2.65, 2.701, 0.0025) if h < 2.699
    )
    test.extend((h, k, *fine) for h in [2.675, 2.7] for k in (4.5, 4.59, 4.61, 4.7))
    data = []
    with get_context("spawn").Pool(jobs) as pool:
        for rows in pool.imap(edgecase, test):
            data.extend(rows)
    best = max(
        (
            r
            for r in data
            if r["k"] == 4.6 and r["rear"] == 5.0 and r["travel"] == 200.0
        ),
        key=lambda r: r["span"],
    )
    print("energy check", best, flush=True)
    csvfile("rim-margin", data)
    return data
