"""Recheck all mechanically viable vented cells under finite-size electric loads."""

from concurrent.futures import ProcessPoolExecutor
import argparse, json
from pathlib import Path
import numpy as np
from .diaphragm_study import find, designs, spread
from .diaphragm import Circular, Film
from .pressure_field import Field


def viable(v):
    return (
        v["air"] == 0
        and v["tension_min"] > 0.2
        and v["slope"] < 0.12
        and v["force"] >= 1
        and v["remaining"] > -0.15
        and v["contact"] >= 2
    )


def post(s, step=0.04, **kwargs):
    f = Film(
        radius=s["radius"],
        depth=s["thickness"] * 0.001,
        gap=s["gap"] * 0.001,
        modulus=s["modulus"] * 1.0e3,
        poisson=s["nu"],
        tension=s["tension"],
    )
    return Field(Circular(f, s["n"]), s["ring"], step, **kwargs)


def verify(s, step=0.04):
    empty = dict(
        status="load",
        area=s["contact"],
        relaxed=None,
        field=None,
        potential=None,
        pressure=None,
    )
    if not viable(s):
        return empty
    r = post(s, step).equilibrate(50.0)
    if r["closed"]:
        return empty | dict(status="unresolved")
    return dict(
        status="pass" if r["gap_um"] >= 0.5 * s["gap"] else "return",
        area=s["contact"],
        relaxed=r["gap_um"],
        field=r["energy_nj"],
        potential=r["first_V"],
        pressure=r["pressure"],
    )


def perform(job):
    # Reuse the existing stress-test geometry where possible.
    sample, cache = job
    r = cache or find(sample)
    result = verify(r)
    return {
        k: r[k]
        for k in [
            "key",
            "radius",
            "thickness",
            "gap",
            "tension",
            "angle",
            "mass",
            "clear50",
            "field50",
            "force",
            "remaining",
            "tension_min",
            "slope",
            "defect",
        ]
    } | result


def arrange(folder, pool):
    options = list(designs())
    data = json.loads((folder / "designs.json").read_text())
    candidates = [x for x in data if viable(x)]
    base = list(pool.map(verify, candidates))
    output = [dict(key=s["key"], **r) for s, r in zip(candidates, base)]
    (folder / "post.json").write_text(json.dumps(output) + "\n")
    winners = [s["key"] for s in output if s["status"] == "pass"]
    print(len(output), len(winners), winners, flush=True)
    frozen = json.loads((folder / "ranges.json").read_text())
    index = {
        tuple(r[k] for k in ["key", "mass", "angle", "tension", "gap"]): r
        for r in frozen
    }
    jobs = []
    for i in winners:
        for sample in spread(options[i]):
            key = tuple(sample[k] for k in ["key", "mass", "angle", "tension", "gap"])
            jobs.append((sample, index.get(key)))
    print(len(jobs), flush=True)
    items = []
    for j, item in enumerate(pool.map(perform, jobs, chunksize=5)):
        items.append(item)
        if j % 200 == 0:
            print(j, flush=True)
    (folder / "finite.json").write_text(json.dumps(items) + "\n")


def score(rows):
    info = []
    for i in sorted(set(v["key"] for v in rows)):
        group = [v for v in rows if v["key"] == i]
        ok = [v for v in group if v["status"] == "pass"]
        floor = [v for v in group if v["status"] != "load"]
        info.append(
            dict(
                key=i,
                count=len(ok),
                total=len(group),
                touch=len(floor),
                unresolved=sum(v["status"] == "unresolved" for v in group),
                low=min((v["field"] for v in ok), default=0),
                median=float(np.median([v["field"] for v in ok])) if ok else 0.0,
                high=max((v["field"] for v in ok), default=0),
                dry=int(sum(v["clear50"] >= 0.5 * v["gap"] for v in floor)),
            )
        )
    return sorted(info, key=lambda s: (-s["count"], -s["median"]))


def holdout(job):
    from scipy.stats import qmc

    design, block = job
    # Fixed scramble and fixed point index used across designs.
    unit = qmc.Sobol(7, seed=3927).random_base2(8)
    out = []
    for i in range(4 * block, 4 * block + 4):
        v = unit[i]
        spec = dict(
            design,
            mass=0.375 + 0.25 * v[0],
            angle=121.5 + 31.3 * v[1],
            tension=design["tension"] * (0.75 + 0.50 * v[2]),
            gap=design["gap"] * (0.90 + 0.20 * v[3]),
            nu=0.38 + 0.1 * v[4],
            modulus=480 * (0.85 + 0.30 * v[5]),
            thickness=design["thickness"] * (0.92 + 0.16 * v[6]),
            n=96,
        )
        s = find(spec)
        out.append(
            dict(
                index=i,
                **spec,
                clear50=s["clear50"],
                field50=s["field50"],
                force=s["force"],
                remaining=s["remaining"],
                slope=s["slope"],
                tension_min=s["tension_min"],
                defect=s["defect"],
                **verify(s, 0.02),
            )
        )
    return out


def validation(rows, pool, folder):
    options = list(designs())
    jobs = [(options[v["key"]], i) for v in score(rows)[:5] for i in range(64)]
    new = []
    for i, part in enumerate(pool.map(holdout, jobs)):
        new.extend(part)
        if i % 25 == 0:
            print(i, flush=True)
    (folder / "holdout.json").write_text(json.dumps(new) + "\n")
    return new


if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("folder", type=Path)
    args.add_argument("--jobs", type=int, default=3)
    args.add_argument("--show", action="store_true")
    args.add_argument("--validate", action="store_true")
    flags = args.parse_args()
    if not flags.show and not flags.validate:
        with ProcessPoolExecutor(max_workers=flags.jobs) as pool:
            arrange(flags.folder, pool)
    rows = json.loads((flags.folder / "finite.json").read_text())
    if flags.validate:
        with ProcessPoolExecutor(max_workers=flags.jobs) as pool:
            rows = validation(rows, pool, flags.folder)
    for v in score(rows)[:5]:
        print(v)
