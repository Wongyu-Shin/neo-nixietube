"""Check the real outlines at the ends, across the stroke and off axis."""

import argparse
from concurrent.futures import ProcessPoolExecutor
from itertools import product
import numpy as np
from .loupe_grid import RAISED, save
from .loupe_motion import data, profile, through
from .loupe_eye import Observer

GAP = 44.0
LIFT = 2.0
TAILS = [("held", 0.0), ("held", 5930.0), ("free", 2116.0)]
SIGHT = [
    (350, 64, 0, 0),
    (350, 68, 8, 6),
    (350, 68, 8, -6),
    (550, 68, 8, 6),
    (550, 68, 8, -6),
]


def plan():
    # x sign is covered by the opposite eye. No symmetry in y after lifting.
    for tag, ms in TAILS:
        for d, x, y in product((350, 450, 550), (32, 42), (-6, 0, 6)):
            for lift in np.arange(0.0, 3.01, 0.125):
                yield "height", tag, ms, d, 2 * x, 0, y, 1, lift, 3, 64
    for tag, ms in TAILS:
        for (d, ipd, x, y), side, lift in product(RAISED, [0, 1], [0, LIFT]):
            yield "corners", tag, ms, d, ipd, x, y, side, lift, 2, 80
    for tag in data():
        ts = np.linspace(0, data()[tag][0][-1, 0], 49)
        for (d, ipd, x, y), side, ms in product(SIGHT, [0, 1], ts):
            yield "stroke", tag, ms, d, ipd, x, y, side, LIFT, 2, 80
    for tag, ms in TAILS + [("held", 1430.0), ("free", 600.0)]:
        for (d, ipd, x, y), side, lift, (stride, az) in product(
            SIGHT, [0, 1], [0, LIFT], [(4, 40), (3, 64), (2, 80), (1, 160)]
        ):
            yield "order", tag, ms, d, ipd, x, y, side, lift, stride, az


def work(row):
    mode, tag, ms, d, ipd, x, y, side, lift, stride, az = row
    eye = Observer(d, ipd, x, y).pair()[side]
    report = through(profile(ms, tag)[::stride], eye, d, GAP, az=az, lift=lift)
    return dict(
        stage=mode,
        metal=tag,
        ms=ms,
        d=d,
        ipd=ipd,
        headX=x,
        headY=y,
        eye=side,
        lift=lift,
        stride=stride,
        az=az,
        **report,
    )


def run(jobs):
    with ProcessPoolExecutor(jobs) as pool:
        values = list(pool.map(work, plan(), chunksize=12))
    save("sight", values)
    for name in ("height", "corners", "order", "stroke"):
        rows = [r for r in values if r["stage"] == name]
        print(name, len(rows), max(r["delta"] for r in rows), flush=True)
        worst = {
            lift: min(r["clear"] for r in rows if r["lift"] == lift)
            for lift in sorted({r["lift"] for r in rows})
        }
        print({k: round(float(v), 6) for k, v in worst.items()})
        print("best", max(worst, key=worst.get), max(worst.values()))


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--jobs", type=int, default=3)
    run(p.parse_args().jobs)
