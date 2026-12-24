"""Projected centre stress test for the return seen in Chen and Lee S3.

Adversarial front/back redistribution conserves volume. We keep every
visible chord and its central normal position fixed, but allow the thickness
at different tangent stations to vary independently by a bounded fraction.
"""

import json
from pathlib import Path
import numpy as np
from scipy.optimize import linprog

from .bowl_report import APP, save, table
from .bowl_trace import load, fit_wall, edge, heel, angle, support, chords, CUTS
from .bowl_sources import time_ms
from .bowl_turn import accel_range, window_bound
from .bowl_energy import G


def weights(profile):
    s, h, r = profile.T
    # Trapezoidal quadrature, including both neighbours at each point.
    w = r * r * (np.roll(s, -1) - np.roll(s, 1)) * 0.5
    if r[0] != 0 or r[-1] != 0 or min(w) < 0 or min(h) <= 0:
        raise ValueError("Bad support")
    return w / w.sum()


def distort(c, w):
    """Optimal signed weight change per unit thickness allowance."""
    order = np.argsort(c)
    a = w[order]
    fill = np.cumsum(a) - a
    z = 2 * np.clip(0.5 - fill, 0, a) - a
    # At the lowest half, remove mass. At the highest half, add it.
    out = np.empty_like(w)
    out[order] = -z
    return out


def extreme(profile, w, rho, sign):
    s, h, _ = profile.T
    r = (w @ s) / (w @ h)
    if not 0 <= rho <= 1 or sign not in (-1, 1):
        raise ValueError("Bad fractional thickness")
    for _ in range(20):
        w2 = w + rho * distort(sign * (s - r * h), w)
        updated = (w2 @ s) / (w2 @ h)
        if abs(updated - r) < 1.0e-13:
            return np.degrees(np.arctan(updated)), w2
        r = updated
    raise ArithmeticError("Direction did not converge")


def by_lp(profile, w, rho, sign):
    """Charnes-Cooper substitution y=w'/dot(w',h), lambda=sum(y)."""
    s, h, _ = profile.T
    n = len(w)
    mat = np.eye(n)
    ub = np.vstack([np.c_[mat, -w * (1 + rho)], np.c_[-mat, w * (1 - rho)]])
    eq = np.stack([np.r_[h, 0.0], np.r_[np.ones(n), -1.0]])
    sol = linprog(
        np.r_[-sign * s, 0.0],
        A_ub=ub,
        b_ub=np.zeros(2 * n),
        A_eq=eq,
        b_eq=[1.0, 0.0],
        options={
            "primal_feasibility_tolerance": 1e-9,
            "dual_feasibility_tolerance": 1e-9,
        },
    )
    if not sol.success:
        raise ArithmeticError("LP failure")
    return np.degrees(np.arctan(-sign * sol.fun))


def interval(profile, axis, rho):
    w = weights(profile)
    c = profile[:, :2]
    p = w @ c
    unit = p / np.linalg.norm(p)
    radial = c @ unit
    side = c @ np.array([unit[1], -unit[0]])
    pr = rho * (distort(radial, w) @ radial)
    sw = rho * (distort(side, w) @ side)
    lo, a = extreme(profile, w, rho, -1)
    hi, b = extreme(profile, w, rho, 1)
    radius = w @ radial
    return [axis + lo, axis + hi, radius - pr, np.hypot(radius + pr, sw)]


def profiles(a, bg, wall, cut, cap, d, indices):
    rows = []
    for i in indices:
        q, z, *_ = edge(bg, a[i], wall, cut, cap)
        ray = heel(bg - a[i], wall, d, cut)
        profile, _, _ = chords(support(q, wall, ray), angle(z))
        rows.append((profile / wall.ppm, angle(z)))
    return rows


def main(root):
    a, bg, _ = load(root)
    fall = json.loads((APP / "descent.json").read_text())
    t = np.array(fall["t"])
    ii = np.arange(fall["frame"], fall["last"] + 1)
    ms = time_ms(93, ii)
    tests = []
    envelopes = []
    slopes = []
    debug = []
    for x0, x1 in [(200, 765), (280, 716)]:
        wall = fit_wall(bg, x0, x1)
        slopes.append(G * wall.ppm / 1000)
        for cut, cap in CUTS:
            for depth in (6, 11):
                batch = profiles(a, bg, wall, cut, cap, depth, ii)
                envelopes.append(batch)
                for p, ax in batch:
                    w = weights(p)
                    for sign in [-1, 1]:
                        tests.append(
                            abs(
                                extreme(p, w, 0.105, sign)[0] - by_lp(p, w, 0.105, sign)
                            )
                        )
    worst = max(tests)
    assert worst < 1e-6
    scans = []
    for e in np.arange(1, 11) / 10:
        gs = [
            accel_range(t, np.array(q["xy"])[:, j], e, gp)
            for q in fall["tracks"]
            for j in range(4)
            for gp in slopes
        ]
        live = [v for v in gs if v is not None]
        if live:
            scans.append(
                dict(
                    e=e,
                    count=len(live),
                    lo=min(q[0] for q in live),
                    hi=max(q[1] for q in live),
                )
            )
    choices = []
    records = []
    series = []
    for percent in np.arange(0, 15):
        rho = percent / 100
        b = np.array([[interval(p, ax, rho) for p, ax in batch] for batch in envelopes])
        lo = b[:, :, 0].min(0)
        hi = b[:, :, 1].max(0)
        minr = b[:, :, 2].min()
        maxr = b[:, :, 3].max()
        assert minr > fall["rlo"] and maxr < fall["rhi"]
        for i, index in enumerate(ii):
            records.append(
                dict(
                    percent=int(percent),
                    frame=index,
                    low_deg=lo[i],
                    high_deg=hi[i],
                    min_mm=b[:, i, 2].min(),
                    max_mm=b[:, i, 3].max(),
                )
            )
        for scan in scans:
            down = scan["lo"]
            proof = window_bound(ms, lo, hi, down)
            debug.append(
                dict(
                    percent=percent,
                    horizontal_px=scan["e"],
                    directions=scan["count"],
                    least_deg=down,
                    high_deg=scan["hi"],
                    triples=proof is not None,
                    force_m_s2=proof["force"] if proof else 0,
                    i=ii[proof["i"]] if proof else "",
                    j=ii[proof["j"]] if proof else "",
                    k=ii[proof["k"]] if proof else "",
                )
            )
        choices.append(dict(percent=percent, lo=lo, hi=hi, rmin=minr, rmax=maxr))
        p, axis = envelopes[2][6]
        w = weights(p)
        val, alter = extreme(p, w, rho, 1)
        series.append(
            dict(
                percent=percent,
                angle=axis + val,
                ratio=np.divide(alter, w, out=np.ones_like(w), where=w > 0),
            )
        )
    table("envelopes", records)
    table("uncertainty", debug)
    save(
        "depth",
        dict(
            bands=choices,
            directions=scans,
            station=envelopes[2][6][0],
            series=series,
            checks=len(tests),
            worst=worst,
        ),
    )
    print("verified", len(tests), worst, scans)
    print([v for v in debug if v["horizontal_px"] == 0.5])


if __name__ == "__main__":
    import sys

    main(Path(sys.argv[1]))
