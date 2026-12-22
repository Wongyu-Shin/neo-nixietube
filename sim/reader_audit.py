"""Displaced pickup, finite time aperture, enlarged and refined numerical checks."""

import argparse
import json
from pathlib import Path
import numpy as np
from .track_reader import FLOORS, run
from .reader_check import candidates, floor, ratio_bound, merge
from .feedback_report import csvfile, write
from .distribution import WEB

TRUTH = np.array([90.0, 9.0, 8.0])
BASE = [0, 2, 4]
# The widest rectangular aperture extends to +/- 0.8 mm.
# Its composite trapezoid is computed from 0.2 mm samples.
SCAN = tuple(round(j * 0.2, 2) for j in range(-4, 25))


def simulate(folder, name, scope):
    depth = FLOORS[name]
    if scope == "scan":
        run(folder, "moving", depth=depth, centres=SCAN, case=name + "-scan")
        for key in (-0.1, 0.1):
            run(folder, "moving", depth=depth + key, case=name + str(key))
    elif scope == "resolution":
        for label in ("refined", "expanded"):
            run(folder, label, depth=depth, case=name + "-" + label)


def load(folder, tag):
    data = json.loads((folder / ("read-" + tag + ".json")).read_text())
    return {
        r["x"]: np.asarray(r["pads"][0]) @ TRUTH for r in data["rows"] if r["t"] == 0.5
    }


def exposures(folder, name):
    scan = load(folder, name + "-scan")
    for step in [1, 2, 4]:
        values = []
        for centre in range(5):
            series = [scan[round(centre + 0.2 * j, 2)] for j in range(-step, step + 1)]
            values.append(
                (np.sum(series, axis=0) - 0.5 * (series[0] + series[-1])) / (2 * step)
            )
        yield "span" + str(round(0.4 * step, 1)), np.stack(values)
    for tag in ("-0.1", "0.1", "-refined", "-expanded"):
        test = load(folder, name + tag)
        yield tag, np.stack([test[x] for x in range(5)])
    for offset in [-0.2, 0.2]:
        yield (
            "at" + str(offset),
            np.stack([scan[round(x + offset, 2)] for x in range(5)]),
        )


def evaluate(folder):
    data = json.loads((WEB / "reader.json").read_text())
    table = []
    for name, depth in FLOORS.items():
        models = candidates(data, name)
        baseline = models[(0.5, 1)][BASE] @ TRUTH
        for tag, observed in exposures(folder, name):
            lower = np.inf
            sets = []

            def discrepancy(xs):
                return min(
                    floor(model[xs].reshape(-1, 3), observed[xs].ravel())
                    for model in models.values()
                )

            lower = discrepancy(BASE)
            for m in models.values():
                valid = ratio_bound(m[BASE].reshape(-1, 3), observed[BASE].ravel(), 0.1)
                if valid:
                    sets.append(valid)
            compact = merge(sets)
            inside = any(a <= 0.1 <= b for a, b in compact)
            table.append(
                dict(
                    depth_mm=depth,
                    case=tag,
                    peak_pC=float(np.max(np.abs(observed[BASE] - baseline))),
                    min_error_pC=lower,
                    with1_pC=discrepancy([0, 1, 2, 4]),
                    with3_pC=discrepancy([0, 2, 3, 4]),
                    with13_pC=discrepancy(list(range(5))),
                    count=len(sets),
                    intervals=len(compact),
                    has_truth=inside,
                    ratio_min=compact[0][0] if compact else None,
                    ratio_max=compact[-1][-1] if compact else None,
                    **{
                        p + str(x): observed[j, i]
                        for j, x in enumerate(range(5))
                        for i, p in enumerate("ABC")
                    },
                )
            )
    csvfile("reader-audit", table)
    write("reader-audit", table)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("folder", type=Path)
    parser.add_argument("scope", choices=["scan", "resolution", "collect"])
    parser.add_argument("models", nargs="*")
    args = parser.parse_args()
    if args.scope == "collect":
        evaluate(args.folder)
    else:
        for name in args.models or FLOORS:
            simulate(args.folder, name, args.scope)
