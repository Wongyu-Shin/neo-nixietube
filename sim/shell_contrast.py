"""Can rigid motion during an exposure reproduce six integrated intensities?
Use a generous null. Any mixture of the computed rigid guides is permitted.
Distance and separating contrast are checked from opposite linear programs.
"""

import json
from itertools import product
import numpy as np
from scipy.optimize import linprog
from .shell_files import APP, save, table


def samples(label):
    return json.loads((APP / (label + ".json")).read_text())


def rigid(d, stop=0.05, focus=0, scale=False):
    bands = []
    coords = []
    for i, ap in enumerate(d["stops"]):
        if stop is not None and stop != ap:
            continue
        for j, f in enumerate(d["focus"]):
            if focus is not None and focus != f:
                continue
            for k, h in enumerate(d["h"]):
                for v in d["scales"]:
                    if v != 1 and not scale:
                        continue
                    key = [
                        int(np.argmin(abs(np.array(d["x"]) - x * v)))
                        for x in d["sites"]
                    ]
                    bands.append(np.array(d["cube"][i][j][k])[key])
                    coords.append((ap, f, h, v))
    return np.array(bands), coords


def fit(a, y, gain=0.0, dark=0.0):
    a = np.asarray(a)
    y = np.asarray(y)
    n, m = a.shape
    if y.shape != (m,) or not 0 <= gain < 1 or dark < 0 or not np.isfinite(y).all():
        raise ValueError("Out-of-range probe")
    # Nonnegative intensities with an uncertain total weight, one common
    # offset and a common bound on all residuals.
    b = np.column_stack([a.T, np.ones(m)])
    h = np.ones(n + 1)
    h[-1] = 0.0
    constraints = np.vstack([b, -b, h, -h])
    last = np.r_[np.full(2 * m, -1.0), 0.0, 0.0]
    bounds = [(0.0, None)] * n + [(-dark, dark), (0.0, None)]
    eq = linprog(
        np.r_[np.zeros(n + 1), 1.0],
        np.column_stack([constraints, last]),
        np.r_[y, -y, 1 + gain, gain - 1.0],
        bounds=bounds,
        method="highs",
    )
    if not eq.success:
        raise ArithmeticError(eq.message)
    weights = eq.x[:n]
    bias = eq.x[n]
    target = weights @ a + bias
    residual = np.max(abs(target - y))
    # The dual maximises a signed linear combination with L1 cost <=1.
    # Its offset support is B*|sum(w)|. Eliminate absolute values with
    # both choices of gain and black offset on each candidate.
    limits = np.concatenate(
        [g * a + b for g in set((1.0 - gain, 1.0 + gain)) for b in set((-dark, dark))]
    )
    mat = np.column_stack([limits, -limits, -np.ones(len(limits))])
    mat = np.vstack((mat, np.r_[np.ones(2 * m), 0.0]))
    dual = linprog(
        np.r_[-y, y, 1.0],
        mat,
        np.r_[np.zeros(len(limits)), 1.0],
        bounds=[(0.0, None)] * (2 * m) + [(None, None)],
        method="highs",
    )
    if not dual.success:
        raise ArithmeticError(dual.message)
    w = dual.x[:m] - dual.x[m : 2 * m]
    edge = float(np.max(a @ w))
    upper = edge + abs(edge) * gain + abs(sum(w)) * dark
    lower = float(w @ y) - upper
    if (
        abs(lower - residual) > 4e-6
        or abs(w).sum() > 1 + 1e-7
        or abs(sum(weights) - 1) > gain + 1.0e-7
        or abs(bias) > dark + 1.0e-7
        or min(weights) < -1.0e-7
    ):
        raise ArithmeticError("Contrast did not certify the minimum error")
    return dict(
        error=residual,
        contrast=w,
        maximum=upper,
        score=w @ y,
        bias=bias,
        power=sum(weights),
        fit=target,
        atoms=[[int(i), weights[i]] for i in np.flatnonzero(weights > 1.0e-10)],
    )


def build():
    d = samples("round")
    cuts = samples("cuts")["rows"]
    trials = []
    for row in cuts:
        for mode, gain, bias in product(
            ["set", "loose", "all"], [0.0, 0.02, 0.1], [0.0, 0.5]
        ):
            stop = row["stop"] if mode != "all" else None
            focus = row["focus"] if mode == "set" else None
            a, key = rigid(d, stop, focus, mode != "set")
            y = np.array(row["profile"])[:, 2]
            r = fit(a, y, gain, bias)
            trials.append(
                dict(
                    case=row["case"],
                    stop=row["stop"],
                    focus=row["focus"],
                    mode=mode,
                    gain=gain,
                    black=bias,
                    count=len(a),
                    distance=r["error"],
                    upper=r["maximum"],
                    score=r["score"],
                    **{f"w{i}": w for i, w in enumerate(r["contrast"])},
                )
            )
    table("contrast", trials)
    save("witness", [list(r.values())[:8] for r in trials], 9)


if __name__ == "__main__":
    build()
