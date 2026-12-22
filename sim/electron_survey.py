"""Reproducible scans, independent checks and web export for a P10 anode."""

import argparse
from concurrent.futures import ThreadPoolExecutor
from functools import partial
import hashlib
import json
from pathlib import Path

import numpy as np
from .electron import run, measure, geometry, data, analytic_plane


def screening():
    for p in [2, 5, 10, 16, 24]:
        for r in [0, 1, 2, 3, 4, 6]:
            for clearance in [0.0, 0.4]:
                yield dict(p=p, rows=r, guard=clearance, n=75000)


def driven():
    for b in [0, 5, 10, 14, 16]:
        for r in [0, 1, 2, 3, 4, 6]:
            for clearance in [0.0, 0.4]:
                yield dict(p=12, rows=r, guard=clearance, n=160000, bias=b, stop=110.0)


def comparison():
    for h in [0.2, 0.1]:
        for r in [0, 1, 4, 6]:
            for flip, mode in [(False, 0), (True, 0), (False, 1)]:
                yield dict(
                    p=12,
                    rows=r,
                    n=400000,
                    h=h,
                    mode=mode,
                    bias=10,
                    flipped=flip,
                    stop=110.0,
                )


def labels():
    for r in [3, 4, 6, 0]:
        for digit in range(10):
            yield dict(p=12, rows=r, digit=digit, n=450000, bias=10, stop=110.0)


def response():
    for p in [4, 8, 12, 16, 24]:
        for v in [19, 20, 21, 22, 24, 27, 30]:
            yield dict(p=p, rows=4, n=250000, v=v, bias=10, stop=110.0)


def sheet():
    for r in [0, 1, 3, 4, 6]:
        for b in [0, 10]:
            for region, n in [("local", 400000), ("row", 1000000), ("array", 1500000)]:
                yield dict(p=12, rows=r, n=n, bias=b, stop=110.0, region=region)


def residence():
    for v in [20, 21, 22, 24, 27, 30]:
        for region in ["local", "array"]:
            yield dict(p=12, rows=4, n=360000, v=v, bias=10, stop=110.0, region=region)


def planes():
    for p in [0.5, 1, 2, 4, 8, 12, 16, 24]:
        for v in [18, 19, 20, 21, 22, 24, 27, 30]:
            yield dict(digit=-1, p=p, v=v, n=160000)


def checks():
    for p in [2, 8, 16]:
        for v in [20, 24, 30]:
            yield dict(kt=0.0, mode=2, p=p, v=v, digit=-1, n=500000)


def configurations(group):
    for j, opts in enumerate(globals()[group]()):
        args = dict(
            n=100000,
            v=24,
            p=10,
            mode=0,
            kt=0.09,
            stop=40.0,
            digit=8,
            rows=0,
            guard=0.0,
            h=0.2,
            gap=1.5,
            bias=0.0,
            region="local",
            flipped=False,
        )
        args.update(opts)
        args["seed"] = (
            int(hashlib.sha256((group + "/" + str(j)).encode()).hexdigest()[:8], 16)
            + 571
        )
        yield dict(group=group, id=j, **args)


def trial(config, folder):
    group = config["group"]
    key = config["id"]
    path = folder / f"{group}-{key:03}.json"
    if path.exists():
        existing = json.loads(path.read_text())
        assert existing["config"] == config
        return existing
    args = {k: v for k, v in config.items() if k not in ("id", "group")}
    out = run(folder, **args)
    r, m = measure(folder, out, args["digit"], args["rows"])
    if group == "residence":
        # Upper bound from the positive plane Green function on a uniformly
        # distributed first-flight current. Integrated time before removal.
        r["meanNs"] = out[:, 4].mean()
        r["p90Ns"] = np.quantile(out[:, 4], 0.9)
        r["p99Ns"] = np.quantile(out[:, 4], 0.99)
        r["midNsMm"] = out[:, 13].mean()
    if group == "checks":
        exact = analytic_plane(folder, args["p"], args["v"])
        r["expected"] = exact.tolist()
        total = exact[6:16].sum()
        r["z"] = (r["first3p"] / args["n"] - total) / np.sqrt(
            total * (1 - total) / args["n"]
        )
    if m is not None:
        np.save(path.with_suffix(".npy"), m)
    blob = dict(config=config, result=r)
    path.write_text(json.dumps(blob, separators=(",", ":")) + "\n")
    print(
        group,
        key,
        args["p"],
        args["v"],
        args["rows"],
        args["guard"],
        round(r.get("core", r["flux"]), 3),
        round(r.get("front", 0), 3),
        r["counts"][3],
        flush=True,
    )
    return blob


def execute(folder, groups, jobs):
    geometry()
    data(folder)
    with ThreadPoolExecutor(max_workers=jobs) as pool:
        for group in groups:
            list(pool.map(partial(trial, folder=folder), configurations(group)))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("folder", type=Path)
    parser.add_argument("groups", nargs="+")
    parser.add_argument("--jobs", type=int, default=4)
    args = parser.parse_args()
    execute(args.folder, args.groups, args.jobs)
