"""Neon transport checks for two oppositely charged Galinstan lobes.

Run after split_path and the usual electron cross-section build. A pressure
grid is a sensitivity study, not a proposed operating point for a product.
"""

from __future__ import annotations

import argparse
import csv
import json
from dataclasses import replace
from itertools import product
from multiprocessing import get_context
from pathlib import Path

import numpy as np

from .distribution import PUBLIC
from .feedback_report import csvfile
from .split import Modes, Twins
from .split_gas import Flight
from .split_path import PLATES, MAIN, FINAL, SPLIT, opening

BASE_COLS = 8
P = (6, 10, 14, 18, 24, 30, 36, 44, 60)
F = (0.25, 0.4, 0.5, 0.6, 0.65, 0.7, 0.75, 0.8, 0.85, 0.9, 0.95, 1.0)
TAGS = ("base", "large", "tall", "light")


def plan():
    for tag in PLATES:
        tests = []
        for p in P:
            tests.append(dict(kind="size", p=p))
        if tag == "large":
            tests.extend(
                dict(kind="loss", p=p, f=f)
                for p, f in product((14, 24, 30, 44), F[:-1])
            )
            tests.extend(
                dict(kind="perturb", p=30, repeat=320, **opts)
                for opts in [
                    dict(mode=1),
                    dict(share=1),
                    dict(share=2),
                    dict(kt=0.1),
                    dict(kt=2.0),
                    dict(spacing=0.08),
                    dict(stop=640.0),
                    dict(cutoff=0.5),
                    dict(cutoff=0.90),
                    dict(rows=1, cols=1),
                    dict(rows=1, cols=8),
                    dict(rows=3, cols=12),
                    dict(rows=4, cols=12),
                    dict(rows=4, cols=16),
                    dict(rows=5, cols=16),
                    dict(seed=528310),
                    dict(seed=64081),
                ]
            )
        if tag in ["tall", "light"]:
            tests.extend(
                dict(kind="loss", p=p, f=f)
                for p, f in product((18, 30, 44), (0.5, 0.65, 0.75, 0.85, 0.95))
            )
        yield tag, SPLIT, FINAL, MAIN, tests
    for tag in ("base", "large"):
        for w in [0.4, 0.6, 0.8, 1.0, 1.6, 2.0, 2.4, 3.0, 4.0, 6.0]:
            yield (
                tag,
                w,
                FINAL,
                MAIN,
                [dict(kind="separation", p=p, repeat=220) for p in (10, 18, 30, 44)],
            )
    for tag in ("large",):
        for y in [7.0, 8.0, 9.0, 10.0, 10.5, 11.0, 11.5, 12.0, 12.5, 13.0, 13.5]:
            yield (
                tag,
                SPLIT,
                y,
                MAIN,
                [dict(kind="travel", p=p, repeat=220) for p in (18, 30)],
            )
        for g in (
            replace(MAIN, step=0.2),
            replace(MAIN, step=0.08),
            replace(MAIN, step=0.05),
            replace(MAIN, x=25.6, y=32.0, cover=20.0),
            replace(MAIN, depth=10),
            replace(MAIN, cover=2.0),
            replace(MAIN, cover=6.0),
        ):
            yield tag, SPLIT, FINAL, g, [dict(kind="mesh", p=30, repeat=400)]


def charge_rows():
    with (PUBLIC / "metal-split-path.csv").open() as f:
        return {
            r["tag"]: float(r["tm"]) * 2.5
            for r in csv.DictReader(f)
            if r["group"] == "path" and float(r["y"]) == 0
        }


def collect(job):
    folder, tag, w, y, grid, tests = job
    c = PLATES[tag]
    q = (
        charge_rows()[tag]
        if grid == MAIN
        else -Twins(Modes(c, grid)).solve(0.0, 2.5)[0][0]
    )
    pos = Flight(c, grid, y, opening(y, w))
    rows = []
    arrays = []
    for options in tests:
        options = dict(options)
        p = options.pop("p")
        f = options.pop("f", 1.0)
        kind = options.pop("kind")
        params = dict(repeat=320, rows=3, cols=BASE_COLS, mode=0, share=0, kt=0.5)
        params.update(options)
        record, data = pos.count(folder, q * f, p, **params)
        end = data["alive"][:, :, -1] @ np.array(data["fraction"])
        row = dict(
            kind=kind,
            tag=tag,
            w=w,
            y=y,
            f=f,
            step=grid.step,
            x=grid.x,
            z=grid.cover,
            dz=pos.dz,
            mode=params["mode"],
            share=params["share"],
            kt=params["kt"],
            cmm=pos.cmm,
            s1=end[0],
            s5=end[2],
            s10=end[3],
            **record,
        )
        rows.append(row)
        if kind == "size" and tag in TAGS:
            arrays.append(dict(tag=tag, torr=p, **data))
    return rows, arrays


def run(folder, jobs):
    todo = [(folder, *item) for item in plan()]
    full = []
    samples = []
    with get_context("spawn").Pool(jobs) as pool:
        tasks = sorted(enumerate(todo), key=lambda t: -len(t[1][-1]))
        work = [(i, pool.apply_async(collect, [item])) for i, item in tasks]
        for i, task in sorted(work):
            z, a = task.get()
            print(i, len(todo), z[0]["tag"], z[0]["kind"], len(z), flush=True)
            full.extend(z)
            samples.extend(a)
    csvfile("split-gas", full)
    (folder / "split-results.json").write_text(
        json.dumps(samples, default=lambda a: a.tolist())
    )


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("folder", type=Path)
    p.add_argument("--jobs", type=int, default=2)
    x = p.parse_args()
    run(x.folder, x.jobs)
