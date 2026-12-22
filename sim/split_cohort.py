"""Re-bin exactly the same families before assigning ion-driven feedback.

Equal per-patch sample counts are not equal areas. Keep the observed
area mixture at both the first launch and the conditional re-launch.
"""

from dataclasses import replace
from pathlib import Path
from multiprocessing import get_context
import argparse
import numpy as np

from .split_gas import Flight
from .split_path import MAIN, LARGE, FINAL, SPLIT
from .split import Modes, Twins
from .feedback_report import csvfile, width
from .pulse_report import write

LEVELS = ((1, 1), (1, 4), (1, 8), (2, 8), (4, 8), (4, 16))
GAMMAS = (0.01, 0.03, 0.05, 0.1)


def reduce(events, mass, n, m, source=(4, 16)):
    a, b = source
    r, t, d = events.shape
    if not (
        t == d == a * b
        and a % n == 0
        and b % m == 0
        and np.isclose(mass.sum(), 1.0)
        and min(mass) > 0
    ):
        raise ValueError("partition")
    code = np.arange(t)
    idx = code // b // (a // n) * m + code % b // (b // m)
    membership = np.eye(n * m)[idx]
    group = mass @ membership
    mixing = membership * mass[:, None] / group[None, :]
    target = events @ membership
    per = mixing.T @ target
    averaged = per.mean(0)
    # Each block is one family from each source patch.
    rng = np.random.default_rng(61347)
    weights = rng.multinomial(r, np.full(r, 1 / r), size=128) / r
    blocks = (weights @ per.reshape(r, -1)).reshape(128, n * m, n * m)
    lo, hi = np.percentile(width(blocks), [2.5, 97.5])
    assert abs(group @ averaged.sum(1) - mass @ events.mean(0).sum(1)) < 1.0e-8
    gamma = np.array(GAMMAS)
    prob = np.ones((m * n, len(gamma)))
    for _ in range(6):
        survive = -np.expm1(target @ np.log1p(-gamma * prob))
        prob = mixing.T @ survive.mean(0)
    final = group @ prob
    assert np.max(prob) <= 1.0 and np.min(prob) >= 0.0
    return dict(
        rows=n,
        cols=m,
        rho=float(width(averaged)),
        low=lo,
        high=hi,
        once=group @ averaged.sum(1),
        s1=final[0],
        s3=final[1],
        s5=final[2],
        s10=final[3],
    )


def cohort(job):
    folder, h, factors = job
    grid = replace(MAIN, step=h)
    q = -Twins(Modes(LARGE, grid)).solve(0.0, 2.5)[0][0]
    b = Flight(LARGE, grid, FINAL, SPLIT)
    rows = []
    for cutoff in (0.5, 0.9, 0.995):
        for f in factors:

            def observe(events, mass):
                for i, j in LEVELS:
                    rows.append(
                        dict(
                            h=h,
                            cutoff=cutoff,
                            f=f,
                            q=f * q,
                            voltage=2 * f * q / b.cmm,
                            samples=events.shape[0] * events.shape[1],
                            **reduce(events, mass, i, j),
                        )
                    )

            record, _ = b.count(
                folder,
                f * q,
                30.0,
                repeat=256,
                seed=55281,
                rows=4,
                cols=16,
                cutoff=cutoff,
                observer=observe,
            )
            assert abs(rows[-1]["rho"] - record["rho"]) < 1.0e-7
            assert abs(rows[-1]["s3"] - record["survival6"]) < 1.0e-8
            print(h, cutoff, f, round(record["rho"], 2), flush=True)
    return rows


def run(folder, jobs):
    data = []
    values = [0.50, 0.60, 0.65, 0.70, 0.725, 0.75, 0.775, 0.80, 0.85, 0.90, 1.0]
    with get_context("spawn").Pool(min(jobs, 3)) as pool:
        for rows in pool.imap(cohort, [(folder, h, values) for h in [0.1, 0.08, 0.05]]):
            data.extend(rows)
    csvfile("split-bin", data)
    write("split-bin", data)


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("folder", type=Path)
    p.add_argument("--jobs", type=int, default=2)
    args = p.parse_args()
    run(args.folder, args.jobs)
