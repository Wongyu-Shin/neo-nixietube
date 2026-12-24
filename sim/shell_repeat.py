"""Recompute all chamber candidates, without relying on a coarse first pass.
The displayed criteria are choices for this comparison, not physical constants.
"""

from concurrent.futures import ProcessPoolExecutor
import argparse
import json
from .shell_files import APP, save, table, K
from .shell_search import design, Pair, Vessel, Cell, FINE


def solve(args):
    i, row = args
    wall, gap, r, d = row[:4]
    result = design("full", Cell, Vessel(gap=gap, wall=wall), Pair(r, d), mesh=FINE)
    return dict(i=i, **result)


def run(jobs):
    initial = json.loads((APP / "screen.json").read_text())["values"]
    out = []
    with ProcessPoolExecutor(max_workers=jobs) as pool:
        for row in pool.map(solve, enumerate(initial)):
            out.append(row)
            if len(out) % 4 == 0:
                print(len(out), len(initial), row.get("eta"), flush=True)
    table("full", out)

    def pack(row):
        if not row["ok"]:
            return []
        return [
            row[k]
            for k in [
                "room",
                "e",
                "odd",
                "slow",
                "relaxed",
                "peak",
                "traction",
                "residual",
            ]
        ]

    save("full", dict(rows=list(map(pack, out)), mesh=FINE, K=K), digits=11)


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--jobs", type=int, default=2)
    run(p.parse_args().jobs)
