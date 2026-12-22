"""Independent interval checks by linear programming in charge-ratio coordinates.

The browser intersects planes in the original charges (M, H, D).
Here divide all six, nine or fifteen rows by positive M and optimize
directly over (H/M, D/M, 1/M). No numerical charge box is imposed.
"""

import json
from collections import defaultdict
import numpy as np
from scipy.optimize import linprog
from .distribution import WEB
from .feedback_report import csvfile, write
from .track_reader import SHIFTS


def candidates(data, group="moving", offset=0):
    batches = defaultdict(dict)
    for r in data[group]["rows"]:
        batches[(r["t"], r["contact"])][r["x"]] = np.asarray(r["pads"][offset])
    return {k: np.stack([rows[i] for i in range(5)]) for k, rows in batches.items()}


def ratio_bound(A, b, e):
    assert np.linalg.matrix_rank(A) == 3
    a = np.vstack((A, -A))
    c = np.r_[b + e, -b + e]
    left = np.c_[a[:, 1:], -c]
    ends = []
    for sign in (1, -1):
        lp = linprog(
            [sign, 0, 0],
            left,
            -a[:, 0],
            bounds=[(None, None), (None, None), (0, None)],
            method="highs",
        )
        if lp.status == 2:
            return None
        if lp.status == 3:
            ends.append(-sign * np.inf)
        else:
            assert lp.success, lp.message
            ends.append(lp.x[0])
    return ends


def floor(A, b):
    # Smallest possible peak disagreement over M>=0 and unrestricted H,D.
    a = np.vstack((A, -A))
    result = linprog(
        [0, 0, 0, 1],
        np.c_[a, -np.ones(len(a))],
        np.r_[b, -b],
        bounds=[(0, None), (None, None), (None, None), (0, None)],
        method="highs",
    )
    assert result.success
    return result.fun


def merge(intervals):
    merged = []
    for a, b in sorted(intervals):
        if merged and a <= merged[-1][1] + 1e-9:
            merged[-1][1] = max(merged[-1][1], b)
        else:
            merged.append([a, b])
    return merged


def evaluate(data):
    grid = candidates(data)
    # Model, offset, reduced ms/mm, edge, signed charges, pointwise tolerance.
    batches = [
        ("reference", "moving", 0, 0.5, 1, [90, 9, 8], 0.02),
        ("loose", "moving", 0, 0.5, 1, [90, 9, 8], 0.1),
        ("fine", "moving", 0, 0.5, 1, [90, 9, 8], 0.005),
        ("loss", "moving", 0, 5, 1, [90, 0, 8], 0.02),
        ("opposite", "moving", 0, 1, 0, [90, -9, -8], 0.02),
        ("noPrior", "moving", 0, 0.5, 1, [90, 9, 0], 0.02),
        ("uniform", "moving", 0, 0.25, 2, [90, 90, -5], 0.02),
        ("weak", "moving", 0, 0.5, 1, [9, 0.9, 0.8], 0.02),
        ("zero", "moving", 0, 0.5, 1, [0, 0, 8], 0.02),
        ("left", "moving", 1, 0.5, 1, [90, 9, 8], 0.02),
        ("right", "moving", 2, 0.5, 1, [90, 9, 8], 0.02),
        ("wide", "expanded", 0, 0.5, 1, [90, 9, 8], 0.02),
        ("refined", "refined", 0, 0.5, 1, [90, 9, 8], 0.02),
        ("between", "between", 0, round(np.sqrt(0.5), 8), 1, [90, 9, 8], 0.02),
    ]
    table = []
    trials = []
    for name, group, offset, t, edge, q, e in batches:
        family = candidates(data, group, offset)
        pair = min(
            [key for key in family if key[1] == edge], key=lambda z: abs(z[0] - t)
        )
        assert abs(pair[0] - t) < 1e-6
        values = np.round(family[pair] @ q, 5)
        tests = {}
        for mode, x in [
            ("one", [2]),
            ("fit", [0, 2]),
            ("three", [0, 2, 4]),
            ("all", list(range(5))),
        ]:
            results = []
            best = float("inf")
            n = 0
            for (time, idx), a in grid.items():
                mat = a[x].reshape(-1, 3)
                b = values[x].ravel()
                delta = floor(mat, b)
                best = min(best, delta)
                if delta > e + 1e-8:
                    continue
                n += 1
                bound = ratio_bound(mat, b, e)
                if bound:
                    results.append(bound)
            compact = merge(results)
            tests[mode] = dict(
                peak=float(best),
                admitted=n,
                ranges=[[v if np.isfinite(v) else None for v in ab] for ab in compact],
            )
            table.append(
                dict(
                    test=name,
                    model=group,
                    shift_mm=SHIFTS[offset],
                    time_ms_per_mm=pair[0],
                    contact=edge,
                    M_pC=q[0],
                    H_pC=q[1],
                    D_pC=q[2],
                    point_error_pC=e,
                    centres_mm="|".join(map(str, x)),
                    min_error_pC=float(best),
                    admitted=n,
                    intervals=len(compact),
                    min_ratio=compact[0][0] if compact else "",
                    max_ratio=compact[-1][-1] if compact else "",
                    contains=any(
                        a - 1e-8 <= q[1] / q[0] <= b + 1e-8 for a, b in compact
                    )
                    if q[0]
                    else "undefined",
                )
            )
        trials.append(
            dict(
                name=name,
                group=group,
                shift=SHIFTS[offset],
                t=pair[0],
                edge=edge,
                truth=q,
                e=e,
                observed=values.tolist(),
                tests=tests,
            )
        )
        s = tests["three"]
        print(name, s["admitted"], round(s["peak"], 5), s["ranges"][:2], flush=True)
    csvfile("reader-check", table)
    write("reader-check", trials)


if __name__ == "__main__":
    evaluate(json.loads((WEB / "reader.json").read_text()))
