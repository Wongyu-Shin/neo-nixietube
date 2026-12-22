"""Can a monotone but unobserved track still provide excitation energy?

Use the same trajectory with and without virtual-ground pickups. For each
wall allow any nonnegative mixture of unit steps in distance since release.
A lifetime is measured in micrometres of plate travel. Lower/upper signs
can differ but do not vary along an individual track. No plasma, wall
motion or delayed deposition during one frozen field calculation.
"""

from __future__ import annotations

from dataclasses import replace
from functools import lru_cache
from itertools import product
from math import pi
from pathlib import Path

import numpy as np
from scipy.optimize import linprog
from scipy.sparse.linalg import splu

from .feedback_report import csvfile
from .pulse_report import write
from .rim import refined
from .rim_energy import exterior
from .rim_study import candidate, timing
from .ring_clock import POSITIONS, Segment
from .ring_design import MASKS, design


def distances(n=192):
    return np.r_[0.0, np.geomspace(0.015, 1200.0, n), np.inf]


def contributions(d, side, edges, step=0.005):
    """Integral of every FE basis over the dry annulus younger than each edge."""
    m = d.mesh
    s = Segment(d, timing(m.cell, step), side, side)
    r0 = m.r[side]
    dry = (r0 >= m.cur[side] - 1.0e-10) & (r0 <= m.old[side] + 1.0e-10)
    r = r0[dry]
    nodes = m.faces[side][dry]
    left = r[:-1]
    h = np.diff(r)
    x = np.interp(s.h - edges * 0.001, s.heights, s.radii)
    v = np.clip(x[:, None] - left, 0.0, h)
    total = pi * v * (2 * left + v)
    right = pi * v**2 * (left + 2 * v / 3) / h
    b = np.zeros((len(edges), len(nodes)))
    b[:, :-1] += total - right
    b[:, 1:] += right
    check = pi * (x * x - r[0] ** 2)
    if np.max(abs(check - b.sum(axis=1))) > 1.0e-7 or b.min() < -1.0e-11:
        raise ArithmeticError("contact-area quadrature")
    return nodes, b


def tap(d, nodes):
    f = d.field[nodes, :6]
    return (f - np.outer(f.sum(axis=1), d.coupling)) @ d.T.T


def footprint(d, edges, step=0.005):
    pairs = [contributions(d, i, edges, step) for i in range(2)]
    pos = []
    neg = []
    a = []
    columns = []
    for nodes, b in pairs:
        p = tap(d, nodes)
        pos.append(b @ np.maximum(p, 0))
        neg.append(b @ np.maximum(-p, 0))
        a.append(b)
        columns.append(nodes)
    return np.array(pos), np.array(neg), a, columns


def gas_response(m, nodes, bases, back=5.0, block=16):
    """Bound all gas vertices. Each projected point source is neutralized
    by the metal. Its surface and volume responses are used before taking
    extrema. Small negative numerical responses are retained separately.
    """
    g = exterior(m, back)
    free = np.ones(g.shape[0], bool)
    free[np.flatnonzero(m.index == 6)] = False
    factor = splu(g[free, :][:, free].tocsc())
    dof = np.cumsum(free) - 1
    gas = np.flatnonzero(
        (m.points[:, 1] >= 0)
        & (m.points[:, 1] <= m.cell.height)
        & free[: len(m.points)]
    )
    r = dof[gas]
    npts = len(r)
    # Work with strips of source columns to limit memory.
    curves = []
    locations = []
    for ix, b in zip(nodes, bases):
        active = free[ix]
        ids = dof[ix[active]]
        B = b[:, active].T
        vp = np.zeros((npts, len(b)))
        vn = np.zeros_like(vp)
        for j in range(0, len(ids), block):
            sel = ids[j : j + block]
            rhs = np.zeros((free.sum(), len(sel)), order="F")
            rhs[sel, np.arange(len(sel))] = 1
            y = factor.solve(rhs)[r]
            vp += np.maximum(y, 0) @ B[j : j + block]
            vn += np.maximum(-y, 0) @ B[j : j + block]
        curves.append(vp.max(axis=0) + vn.max(axis=0))
        locations.append(gas[np.argmax(vp - vn, axis=0)])
    # A realizable contrast: select the actual peaks for a *single* duration.
    # Returned coordinates also permit a direct re-solve against any witness.
    picks = np.unique(np.r_[locations[0], locations[1]])
    response = []
    for j in range(0, len(picks), block):
        tgt = dof[picks[j : j + block]]
        rhs = np.zeros((free.sum(), len(tgt)), order="F")
        rhs[tgt, np.arange(len(tgt))] = 1
        col = factor.solve(rhs)
        ys = []
        for ix, b in zip(nodes, bases):
            active = free[ix]
            ys.append((b[:, active] @ col[dof[ix[active]]]).T)
        response.append(np.stack(ys, axis=1))
    return np.array(curves), np.concatenate(response), m.points[picks]


def single(label, h, level=1.75, depth=9, count=192, back=5.0, step=0.005, flip=False):
    c = replace(
        (
            candidate(0.025, 0.20, 0.15, 2.85, level, 5.3)
            if label == "sheet"
            else design(*MASKS[label], level=level)
        ),
        height=h,
    )
    d = refined(c, depth, 0.021, flip, both=True)
    edges = distances(count)
    p, n, B, ix = footprint(d, edges, step)
    v, evals, at = gas_response(d.mesh, ix, B, back)
    return dict(
        h=h,
        edges=edges,
        positive=p,
        negative=n,
        spans=v,
        probe=evals,
        at=at,
        nodes=len(d.mesh.points),
        upper=len(ix[1]),
        lower=len(ix[0]),
    )


GAPS = np.unique(np.r_[2.23, 2.24, 2.26, 2.28, POSITIONS])


def compute(job):
    root, label, h, lv, depth, count, back, step, flip = job
    trial = single(label, h, lv, depth, count, back, step, flip)
    np.savez(Path(root) / f"{label}-{h:.3f}.npz", **trial)
    return label, h, trial["probe"].shape[0]


def study(
    root,
    jobs=1,
    labels=("thin", "fast", "sheet"),
    gaps=GAPS,
    level=2.25,
    depth=9,
    count=256,
    back=5.0,
    step=0.005,
    flip=False,
):
    from multiprocessing import get_context

    Path(root).mkdir(exist_ok=True, parents=True)
    runs = [
        (root, s, h, level, depth, count, back, step, flip)
        for s in labels
        for h in gaps
    ]
    with get_context("spawn").Pool(jobs) as pool:
        for i, z in enumerate(pool.imap(compute, runs)):
            print(i, z, flush=True)


def recover(root, label, gaps=GAPS):
    result = []
    for h in gaps:
        with np.load(Path(root) / f"{label}-{h:.3f}.npz") as v:
            result.append(dict(v))
    return result


def windows(records, read=None, sign=-1, sides=2, inner=False):
    """Each wall has positive weights, possibly negative voltages on the upper."""
    p = np.array([a["positive"] for a in records])[:, :sides]
    n = np.array([a["negative"] for a in records])[:, :sides]
    if sign < 0 and sides > 1:
        p[:, 1], n[:, 1] = n[:, 1].copy(), p[:, 1].copy()
    if read is not None:
        p, n = p[read], n[read]

    def mat(x):
        return x.transpose(0, 3, 1, 2).reshape(2 * len(x), -1)

    if inner:
        x = mat((p - n)[:, :, 1:])
        return np.vstack((x, -x))
    low = mat(p[:, :, :-1] - n[:, :, 1:])
    high = mat(p[:, :, 1:] - n[:, :, :-1])
    return np.vstack((low, -high))


def best_weights(A, objective, cap=6.0, limit=0.2, sides=2):
    """Return a feasible mixture, plus an independent upper certificate.

    Multipliers are checked directly. Tighten the per-wall row when a small
    numerical residual could otherwise overstate exclusion.
    """
    cols = A.shape[1]
    cap_rows = np.repeat(np.eye(sides), cols // sides, axis=1)
    B = np.vstack([A, cap_rows])
    b = np.r_[np.full(len(A), limit), np.full(sides, cap)]
    y = np.asarray(objective).ravel()
    # The dual rows are rechecked against the original coefficients even
    # if the internal solver dropped an entry in a nearly blind column.
    D = 1.0 / np.max(abs(B) / b[:, None], axis=0)
    cost = max(float(abs(y * D).max()), 1.0e-7)
    residuals = []
    for method, eps, scale, units in [
        ("highs-ds", 1.0e-9, True, 1.0),
        ("highs-ds", 1.0e-9, True, 8192.0),
        ("highs-ds", 1.0e-10, False, 8192.0),
        ("highs-ipm", 1.0e-9, True, 4096.0),
    ]:
        u, v, r = (D, cost, b) if scale else (np.ones_like(D), 1, np.ones_like(b))
        # Rescale rows when HiGHS omits small cross-channel coefficients.
        r = r / units
        sol = linprog(
            -y * u / v,
            B * u / r[:, None],
            b / r,
            bounds=(0, None),
            method=method,
            options={
                "primal_feasibility_tolerance": eps,
                "dual_feasibility_tolerance": eps,
            },
        )
        if not sol.success:
            continue
        w = np.maximum(0.0, -sol.ineqlin.marginals) * v / r
        residual = (y - w @ B).reshape(sides, -1).max(axis=1)
        w[-sides:] += np.maximum(0.0, residual) + 1e-11
        mix = np.maximum(sol.x, 0.0) * u
        mix /= max(1.0, np.max(B @ mix / b))
        residuals.append([float(w @ b - mix @ y), float(w @ b), float(mix @ y)])
        if (
            (w @ B - y).min() >= -1.0e-9
            and (B @ mix - b).max() <= 1e-8
            and w @ b - mix @ y <= 2.0e-6 + 1.0e-6 * abs(w @ b)
        ):
            return w @ b, w, mix.reshape(sides, -1)
    raise ArithmeticError(
        ("dual and primal disagreement", cap, limit, len(A), sol.message, residuals)
    )


def actual(rec, mix, sign=-1):
    response = rec["probe"][:, : len(mix), 1:]
    signed = mix.copy()
    if len(signed) > 1:
        signed[1] *= sign
    v = np.einsum("ijk,jk->i", response, signed)
    return max(0.0, v.max()) - min(0.0, v.min()), int(np.argmax(v)), int(np.argmin(v))


def witness(rec, A, cap=6.0, limit=0.2, sign=-1, sides=2):
    """Find an actual vector of step amplitudes, not the relaxed upper LP."""
    # First approximate the best spatial contrast, then polish for a fixed pair.
    _, _, mix = best_weights(A, rec["spans"][:sides, 1:], cap, limit, sides)
    for _ in range(4):
        old, i, j = actual(rec, mix, sign)
        points = rec["probe"][:, :sides, 1:]
        contrast = points[i] - points[j]
        if sides > 1:
            contrast[1] *= sign
        _, _, new = best_weights(A, contrast, cap, limit, sides)
        if actual(rec, new, sign)[0] < old:
            break
        mix = new
        if actual(rec, new, sign)[0] - old < 1.0e-8:
            break
    return actual(rec, mix, sign)[0], mix


def assess(
    records, cap=6.0, limit=0.2, read=None, sign=-1, sides=2, with_witness=False
):
    if min(cap, limit) <= 0 or sides not in (1, 2):
        raise ValueError("nonzero finite budgets")
    A = windows(records, read, sign, sides)
    if with_witness:
        Ai = windows(records, read, sign, sides, True)
    out = []
    for rec in records:
        peak, w, _ = best_weights(A, rec["spans"][:sides, 1:], cap, limit, sides)
        physical = None
        mix = None
        if with_witness:
            physical, mix = witness(rec, Ai, cap, limit, sign, sides)
            if physical > peak + 1.0e-6:
                raise ArithmeticError("physical span exceeds bound")
        out.append(
            dict(
                gap=float(rec["h"]),
                ceiling=float(peak),
                lower=physical,
                density=w[-sides:],
                weights=w[:-sides].reshape(2, -1, 2).sum(axis=0),
                mix=mix,
            )
        )
    return out


PAIRS = {
    "thin": [(2.60, 1), (2.70, 0)],
    "fast": [(2.45, 1), (2.50, 0)],
    "sheet": [(2.26, 1), (2.30, 0)],
}
CAPS = [6.0, 30.0, 100.0, 300.0, 1000.0]
ERRORS = [0.05, 0.1, 0.2, 0.5, 1.0]
MASKS_RIM = list(PAIRS)
PLANS = ["full", "both", "pair", "late"]


@lru_cache(maxsize=2)
def dataset(root, label):
    return recover(root, label)


def observe(records, label, plan):
    if plan == "full":
        return np.arange(2 * len(records))
    if plan == "both":
        return np.array(
            [2 * list(GAPS).index(h) + k for h, _ in PAIRS[label] for k in [0, 1]]
        )
    if plan == "pair":
        return np.array([2 * list(GAPS).index(h) + j for h, j in PAIRS[label]])
    if plan == "late":
        return np.array([2 * len(records) - 2, 2 * len(records) - 1])
    raise ValueError(plan)


def submatrix(rs, at, sign, inner=False):
    return windows(rs, None, sign, 2, inner)[np.r_[at, at + 2 * len(rs)]]


def chart(job):
    root, label, plan, cap, limit = job
    rs = dataset(root, label)
    at = observe(rs, label, plan)
    D = rs[0]["edges"][1:]
    peaks = []
    checks = []
    for sign in [-1, 1]:
        outer = submatrix(rs, at, sign)
        inner = submatrix(rs, at, sign, True)
        for j, r in enumerate(rs):
            val, w, _ = best_weights(outer, r["spans"][:, 1:], cap, limit)
            peaks.append(
                dict(
                    sign=sign,
                    gap=float(r["h"]),
                    i=j,
                    cap=w[-2:],
                    w=w[:-2].reshape(2, -1).sum(axis=0),
                    bound=val,
                )
            )
    # A lower witness does not need to be a global maximum. Test the leading
    # poses and both endpoints, and independently check its measurements.
    top = sorted(peaks, key=lambda o: -o["bound"])
    best = -1.0
    model = None
    picks = {0, 1, len(rs) - 1}
    picks.update(row["i"] for row in top[:6])
    for sign in [-1, 1]:
        inner = submatrix(rs, at, sign, True)
        for i in sorted(picks):
            val, mix = witness(rs[i], inner, cap, limit, sign)
            if val > best:
                q = (windows(rs, None, sign, 2, True) @ mix.ravel())[: 2 * len(rs)]
                active = np.argwhere(mix > 1.0e-9)
                model = dict(
                    gap=float(rs[i]["h"]),
                    sign=sign,
                    volts=val,
                    charge=mix.sum(axis=1),
                    max_read=max(abs(q[at])),
                    read=q.reshape(-1, 2),
                    atoms=[
                        [int(k), None if not np.isfinite(D[j]) else D[j], mix[k, j]]
                        for k, j in active
                    ],
                )
                best = val
    hi = top[0]
    if (
        best > hi["bound"] + 1.0e-6
        or model["max_read"] > limit + 1.0e-7
        or max(model["charge"]) > cap + 1.0e-7
    ):
        raise ArithmeticError("nonphysical witness")
    M = len(rs)
    a = hi["w"]
    dual = [
        [float(rs[at[k] // 2]["h"]), int(at[k] % 2), a[k]]
        for k in range(len(a))
        if a[k] > 1.0e-9
    ]
    summary = dict(
        mask=label,
        plan=plan,
        budget=cap,
        noise=limit,
        ceiling=hi["bound"],
        peak=hi["gap"],
        sign=hi["sign"],
        mu=hi["cap"],
        terms=dual,
        example=model,
        profile=np.maximum(
            [x["bound"] for x in peaks[:M]], [x["bound"] for x in peaks[M:]]
        ),
    )
    key = dict(mask=label, plan=plan, budget=cap, noise=limit)
    for p in peaks:
        checks.append(
            dict(
                **key,
                gap=p["gap"],
                sign=p["sign"],
                bound=p["bound"],
                cap_bottom=p["cap"][0],
                cap_top=p["cap"][1],
                per_pc=p["w"].sum(),
            )
        )
    return summary, checks


def report(root, jobs=1):
    from multiprocessing import get_context

    tests = [(root, *t) for t in product(MASKS_RIM, PLANS, CAPS, ERRORS)]
    cards = []
    tab = []
    members = []
    steps = []
    with get_context("spawn").Pool(jobs) as pool:
        for i, (m, details) in enumerate(pool.imap(chart, tests)):
            if i % 15 == 0:
                print(i, len(tests), flush=True)
            cards.append(m)
            tab.extend(details)
            key = {x: m[x] for x in ("mask", "plan", "budget", "noise")}
            for gap, side, weight in m["terms"]:
                members.append(
                    dict(
                        **key,
                        peak=m["peak"],
                        sign=m["sign"],
                        gap=gap,
                        side=side,
                        weight=weight,
                    )
                )
            w = m["example"]
            for k, T, s in w["atoms"]:
                steps.append(
                    dict(
                        **key,
                        gap=w["gap"],
                        sign=w["sign"],
                        side=k,
                        distance=T,
                        density=s,
                        span=w["volts"],
                    )
                )
    csvfile("rim-hidden", tab)
    csvfile("rim-dual", members)
    csvfile("rim-witness", steps)
    write(
        "rim-hidden",
        dict(gaps=GAPS, caps=CAPS, errors=ERRORS, pairs=PAIRS, examples=cards),
    )


def audit(root, high):
    """Repeat the full readout under a different mesh, spacing and triangulation."""
    from .pulse_report import write

    out = []
    for label, directory in [("normal", root), ("fine", high)]:
        for mode in PLANS:
            for cap, eps in [(100.0, 0.2), (1000.0, 0.2), (300.0, 0.5)]:
                card, _ = chart((directory, "thin", mode, cap, eps))
                out.append(
                    dict(
                        mesh=label,
                        mode=mode,
                        cap=cap,
                        limit=eps,
                        peak=card["peak"],
                        bound=card["ceiling"],
                        realized=card["example"]["volts"],
                    )
                )
    csvfile("rim-refinement", out)
    write("rim-refinement", out)
