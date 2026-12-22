"""Edge cases deliberately arranged to defeat the ratio rule.

The choice of nominal gaps moves a thin and thick dielectric towards
the same effective series thickness. Test both a pinned meniscus and
retreat with the largest displacement allowed by each pose.
"""

import argparse
import itertools
from multiprocessing import get_context

import numpy as np

from .feedback_report import csvfile
from .ratio import Gap, prior
from .ratio_stress import extra, test


def corners():
    # Two thicknesses and permittivities; extremes of stand-off drift;
    # large changes in gap, highly different meniscus angles and electrode cuts.
    for i, bits in enumerate(itertools.product([0.0, 1.0], repeat=9)):
        a, t, k, h, m, edge, width, advance, top = bits
        v = np.full(20, 0.5)
        v[:11] = [h, advance, advance, edge, width, t, k, m, a, top, 1.0]
        (idx, _, c, _, depth, _), _ = extra(i, v)
        gap = np.clip(0.0355 - c.thickness / c.k, 0.001, 0.019)
        yield (idx + 2000, "corner", c, Gap(gap), depth, bool(i % 2))


def evaluate(job):
    idx, key, c, b, depth, flip = job
    load, _ = test((job, None))
    r = c.state(c.height)["points"][[0, -1], 0]
    lift = c.state(c.start)["points"][[0, -1], 0] - r
    high = min(60.0, float(1000 * lift.min()) - 0.5)
    steps = []
    for x, y, age in [(0.0, 0.0, 300.0), (high, high, 300.0), (20.0, 0.0, 100.0)]:
        ratio = age / 100
        shifts = 0.1 * ratio * np.array([-1.0, -1.0, 1.0, -1.0])
        a = prior(c, age, x, y, 10.0 * ratio, shifts, b, depth, flip)
        if a is not None:
            rec = {
                k: v
                for k, v in load.items()
                if k[0] == "c"
                or k in ["idx", "group", "k", "t", "h", "gap", "r", "old"]
            }
            steps.append(dict(**rec, **a))
    if not steps:
        raise ArithmeticError(f"no admissible endpoints at {idx}")
    return load, steps


def run(n):
    all_cases = []
    rows = []
    with get_context("spawn").Pool(n) as pool:
        for i, (a, b) in enumerate(pool.imap(evaluate, corners())):
            all_cases.append(a)
            rows.extend(b)
            if i % 50 == 0:
                print(i, len(rows), flush=True)
    csvfile("ratio-extrema", all_cases)
    csvfile("ratio-corners", rows)
    print(len(all_cases), len(rows))


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--jobs", type=int, default=2)
    run(cli.parse_args().jobs)
