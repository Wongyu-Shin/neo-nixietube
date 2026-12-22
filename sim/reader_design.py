"""How far apart are a weakly and a strongly charging continuation?

Fix a minimum first-patch dose of 90 pC on the low-ratio side. Convex
cones make the worst absolute separation occur at the minimum dose. Keep
both nuisance charges independent. The initial bias of the high-ratio
alternative is deliberately unrestricted. All channels have the same
absolute error; the threshold is half the closest L-infinity distance.
"""

from pathlib import Path
import argparse
import json
import numpy as np
from scipy.optimize import linprog
from .track_reader import FLOORS, SHIFTS
from .reader_check import candidates, ratio_bound, merge
from .feedback_report import csvfile, write
from .distribution import WEB


def distance(true, alternate):
    # x=(H,D,M',H',D',delta), true M=90.
    data = np.c_[true[:, 1:], -alternate]
    rhs = -90 * true[:, 0]
    left = np.c_[np.vstack([data, -data]), -np.ones(len(rhs) * 2)]
    out = linprog(
        [0, 0, 0, 0, 0, 1],
        np.vstack([left, [0.0, 0.0, 0.2, -1.0, 0.0, 0.0]]),
        np.r_[rhs, -rhs, 0.0],
        bounds=[(0, 9), (-8, 8), (0, None), (0, None), (None, None), (0, None)],
        method="highs",
    )
    assert out.success, out.message
    low = np.r_[90.0, out.x[:2]]
    high = out.x[2:5]
    z = np.max(np.abs(true @ low - alternate @ high))
    assert abs(z - out.fun) < 1e-6 and high[1] >= 0.2 * high[0] - 1e-6
    return z / 2, low, high


def entry(key, dx, xs, pads, models, others):
    a = models[key][xs][:, pads, :].reshape(-1, 3)
    pair = None
    best = np.inf
    for (time, edge, shift), mat in others.items():
        b = mat[xs][:, pads, :].reshape(-1, 3)
        cost, true, alt = distance(a, b)
        if cost < best - 1e-10:
            best = cost
            pair = dict(
                t=key[0],
                contact=key[1],
                critical_pC=cost,
                H_pC=true[1],
                D_pC=true[2],
                other_t=time,
                other_edge=edge,
                other_dx=shift,
                other_M_pC=alt[0],
                other_H_pC=alt[1],
                other_D_pC=alt[2],
            )
    return dict(
        depth_mm=dx,
        xs="|".join(map(str, xs)),
        pads="".join("ABC"[p] for p in pads),
        **pair,
    )


def design(label, folder):
    data = json.loads((WEB / "reader.json").read_text())
    models = candidates(data, label)
    y = FLOORS[label]
    full = {(a, b, 0.0): v for (a, b), v in models.items()}
    shifted = {
        (a, b, s): v
        for k, s in enumerate(SHIFTS)
        for (a, b), v in candidates(data, label, k).items()
    }
    xs = [0, 2, 4]
    reference = (0.5, 1)
    summary = []
    allrows = []
    for mode, xx, channels, others in [
        ("three", xs, [0, 1, 2], full),
        ("all", list(range(5)), [0, 1, 2], full),
        ("shift", xs, [0, 1, 2], shifted),
        ("two", xs, [0, 2], full),
    ]:
        rows = [
            dict(mode=mode, **entry(k, y, xx, channels, models, others)) for k in models
        ]
        allrows.extend(rows)
        focus = next(v for v in rows if (v["t"], v["contact"]) == reference)
        values = np.array([r["critical_pC"] for r in rows])
        summary.append(
            dict(
                mode=mode,
                depth=y,
                grid=label,
                reference=focus,
                count02=int((values > 0.02).sum()),
                count10=int((values > 0.1).sum()),
                worst=min(rows, key=lambda v: v["critical_pC"]),
                median=float(np.median(values)),
            )
        )
        print(
            label,
            mode,
            round(focus["critical_pC"], 4),
            summary[-1]["count02"],
            summary[-1]["count10"],
            round(float(min(values)), 5),
            flush=True,
        )
    records = []
    for e in [0.02, 0.1, 0.2]:
        raw = np.round(models[reference] @ np.array([90, 9, 8]), 5)
        sets = []
        for mat in models.values():
            hit = ratio_bound(mat[xs].reshape(-1, 3), raw[xs].ravel(), e)
            if hit:
                sets.append(hit)
        records.append(
            dict(
                group=label,
                depth=y,
                e=e,
                count=len(sets),
                observed=raw.tolist(),
                ranges=[
                    [float(v) if np.isfinite(v) else None for v in r]
                    for r in merge(sets)
                ],
            )
        )
    (folder / ("reader-design-" + label + ".json")).write_text(
        json.dumps(
            dict(summary=summary, rows=allrows, records=records), allow_nan=False
        )
    )


def collect(folder):
    groups = [
        json.loads((folder / ("reader-design-" + k + ".json")).read_text())
        for k in FLOORS
    ]
    csvfile("reader-distance", [r for g in groups for r in g["rows"]])
    write(
        "reader-distance",
        dict(
            summary=[r for g in groups for r in g["summary"]],
            records=[r for g in groups for r in g["records"]],
        ),
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("folder", type=Path)
    parser.add_argument("groups", nargs="+", choices=(*FLOORS, "collect"))
    arg = parser.parse_args()
    for group in arg.groups:
        collect(arg.folder) if group == "collect" else design(group, arg.folder)
