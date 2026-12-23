"""Recheck the readout after changing the electrostatic boundary conditions."""

import argparse
from concurrent.futures import ProcessPoolExecutor
from itertools import product

from .sleeve import SETUPS
from .footprint_trials import NOMINAL
from .bounce_sweep import frame, envelope, BASE, SIZES, GATES, SHIFTS
from .feedback_report import csvfile
from .pulse_report import write

LAYOUTS = {k: v for k, v in SETUPS.items() if v.side != "none"}
LAYOUTS["back"] = NOMINAL
SETS = ("design", "check")


def probe(task):
    return frame((BASE, *task[1:]), LAYOUTS[task[0]].mesh)


def budget(row, old=1.0, noise=0.01, incoming=0.1, bias=0.001):
    a = row["ref"]
    b = row["local"]
    prior = (incoming + noise + old * a["memory"] + bias * a["offset"]) / a["lo"]
    err = noise + prior * b["approach"] + old * b["memory"] + bias * b["offset"]
    return float(2 * err / b["lo"])


def run(jobs=4):
    tasks = list(product(LAYOUTS, (*GATES, 14.0, 32.0), SIZES, SETS))
    with ProcessPoolExecutor(max_workers=jobs) as pool:
        table = dict(zip(tasks, pool.map(probe, tasks)))
    rows = []
    for name, d, shift in product(LAYOUTS, GATES, SHIFTS):
        r = envelope(table, name, d, shift, SETS)
        rows.append(dict(name=name, target=d, shift=shift, threshold=budget(r), **r))
    count = sum(map(len, table.values()))
    csvfile(
        "sleeve-gates",
        [
            dict(
                name=r["name"],
                target=r["target"],
                shift=r["shift"],
                threshold_pC=r["threshold"],
                **{k + "_" + v: x for k in ("ref", "local") for v, x in r[k].items()},
            )
            for r in rows
        ],
    )
    write("sleeve-gates", dict(count=count, rows=rows))
    print(count, len(rows))


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--jobs", type=int, default=4)
    run(p.parse_args().jobs)
