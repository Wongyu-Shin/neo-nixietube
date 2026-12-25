"""Drop a single extra anode onto the two-wire fixture with no new tooling.
Blockage tests compare the same 1,225 views before scoring the candidates.
"""

import csv
import sys
from pathlib import Path
import numpy as np
from . import PLANS
from .compare import engine, probe, views
from .design import layout
from .stack import box, sweep, export
from .cell import metal


def parts(digit):
    for j, i in enumerate((digit, 9, 6)):
        yield f"wire-{i}", sweep(metal(i), -j * 1.5)
        yield f"lower-{j}", box(0, -32.5, 0.75 - j * 1.5, 75, 25, 1.1)
    for j in [2, 3]:
        yield f"upper-{j}", box(0, 32.5, 0.75 - j * 1.5, 75, 25, 1.1)
    yield "datum", box(0, -32.5, -3.55, 75, 25, 1.5)


def coverage(folder):
    fn = engine(folder)
    info = layout()[1]
    angles = views(0.5)
    with open(PLANS / "three.csv", "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["extra", "digit", "min", "front", "mean", "min_yaw_deg", "min_tilt_deg"])
        for d in [-1, 0, 1, 2, 3, 4, 5, 7, 8]:
            order = ([d] if d >= 0 else []) + [9, 6]
            order.extend(i for i in range(10) if i not in order)
            result = probe(fn, info, order, angles, 1536, np.arange(10) * 1.5)
            for i in (6, 9):
                score = (result[:, i] >= 0.2**2).mean(axis=-1)
                w.writerow(
                    [
                        d,
                        i,
                        *np.round(
                            [score.min(), score[len(score) // 2], score.mean(), *angles[score.argmin()]],
                            6,
                        ),
                    ]
                )
            f.flush()
            del result


if __name__ == "__main__":
    coverage(Path(sys.argv[1]))
    if len(sys.argv) > 2:
        print(export("three", list(parts(int(sys.argv[2])))))
