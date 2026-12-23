"""Concentrate the field mesh near the four pickup edges and repeat the same trials."""

from __future__ import annotations
from concurrent.futures import ProcessPoolExecutor
from itertools import product
import argparse
import numpy as np
from .footprint_trials import args, shots, envelope, criterion
from .feedback_report import csvfile
from .pulse_report import write


def job(t):
    return shots(t, 6 if t[2] == "verify" else 4)


def audit(jobs):
    groups = {"all": [], "verify": []}
    count = 0
    with ProcessPoolExecutor(max_workers=jobs) as pool:
        for (name, size, kind), r in zip(args(), pool.map(job, args())):
            print(name, size, kind, len(r), flush=True)
            count += len(r)
            groups.setdefault(name, []).append(r)
            groups["all"].append(r)
            if kind == "verify":
                groups["verify"].append(r)
    rows = []
    for (name, scenes), dx, wide in product(
        groups.items(), (0.0, 0.25, 0.50, 1.0), (False, True)
    ):
        b = envelope(scenes, dx, wide)
        rows.append(dict(board=name, dx=dx, wide=wide, **b, **criterion(b)))
    write("annular-audit", dict(count=count, rows=rows))
    csvfile(
        "annular-audit",
        [{k: v for k, v in r.items() if not isinstance(v, np.ndarray)} for r in rows],
    )
    print(count, len(rows))


if __name__ == "__main__":
    a = argparse.ArgumentParser()
    a.add_argument("--jobs", type=int, default=3)
    audit(a.parse_args().jobs)
