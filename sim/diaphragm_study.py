"""Screen the buried pressure transfer and verify selected settings."""

from pathlib import Path
from itertools import product
from dataclasses import replace
from functools import lru_cache
from concurrent.futures import ProcessPoolExecutor
import argparse, csv, json
import numpy as np
from .diaphragm import Film, Circular, load, deform, contact, restored

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "web/app/gallium/pressure"
OUT = ROOT / "web/public/lab"
CHARGES = (10, 30, 50, 70)


@lru_cache(maxsize=64)
def static(mass, angle):
    return load(mass, angle)


def find(spec):
    c = Circular(
        Film(
            radius=spec["radius"],
            depth=spec["thickness"] * 0.001,
            gap=spec["gap"] * 0.001,
            tension=spec["tension"],
            poisson=spec.get("nu", 0.45),
            modulus=spec.get("modulus", 480) * 1.0e3,
            closed_height=spec["air"] if spec["air"] else np.inf,
        ),
        spec["n"],
    )
    a = static(spec["mass"], spec["angle"])
    f = c.f
    if spec["mode"] == "linked":
        x, p, o, d = deform(c, spec["mass"], spec["angle"], a)
    else:
        d = a if spec["mode"] == "flat" else replace(a, lift=0)
        x, p, o = c.solve(c.gravity(d))
        o.update(extra=0.0, angle_eff=d.angle, loops=1, balance=0.0, mismatch=0.0)
    rr = np.linspace(0, f.radius, 4 * c.n + 1)
    w = c.evaluate(x, rr)
    r = contact(c, x, p, o, d)
    area = np.pi * r * r
    metrics = dict(
        pressure=d.pressure * 1000,
        lift=float(d.lift),
        liquid_r=d.radius,
        effective=d.angle,
        height=d.height,
        bottom=float(c.evaluate(x, d.radius)),
        vol=o["extra"],
        air_pa=o["air"] * 1000,
        net=float(o["balance"]),
        loops=o["loops"],
        remaining=(f.gap - float(w.max())) * 1000,
        center=x[0] * 1000,
        ring=r,
        contact=area,
        force=p.sum(),
        tension_min=o["min_tension"],
        slope=o["angle"],
        strain=o["strain"],
        defect=o["mismatch"] + o["residual"],
        linear=o["linear"] * 1e3,
        stretch=o["stretch"] * 1e3,
        gas=o["work"] * 1e3,
    )
    energy = metrics["linear"] + metrics["stretch"] + metrics["gas"]
    metrics.update(energy=energy, per_area=energy / area if area else None)
    answers = {}
    for q in CHARGES:
        m = restored(c, r, q)[1]
        vals = [m["field_nj"], 1e3 * m["open"], m["push"], m["relaxed_nj"]]
        for k, v in zip(("field", "clear", "reaction", "stored"), vals):
            answers[k + str(q)] = v
    return dict(**spec, **metrics, **answers)


def designs():
    for i, (r, t, g, n, b) in enumerate(
        product(
            [3.5, 4.0, 4.5, 5.0, 5.5],
            [12.5, 25.0, 50.0],
            [25.0, 50.0, 75.0, 100.0],
            [1.0, 2.0, 5.0, 10.0],
            [0.0, 0.001, 10.0, 30.0],
        )
    ):
        yield spec(
            i,
            72,
            radius=r,
            thickness=t,
            gap=g,
            tension=n,
            air=(g * 0.001 if b == 0.001 else b),
        )


def spec(key, n=96, **opt):
    return dict(
        dict(
            key=key,
            n=n,
            mode="linked",
            radius=4.0,
            thickness=25.0,
            gap=50.0,
            tension=2.0,
            mass=0.5,
            angle=134.15,
            air=0.0,
            nu=0.45,
            modulus=480.0,
        ),
        **opt,
    )


def store(name, rows):
    with (OUT / ("metal-" + name + ".csv")).open("w", newline="") as f:
        w = csv.DictWriter(f, list(rows[0]))
        w.writeheader()
        w.writerows(rows)


def best(rows, full=False):
    # Reject configurations in compression, with undersampled contact disks,
    # or which fail to recover half the nominal gap at 50 µC/m².
    pool = [
        r
        for r in rows
        if r["tension_min"] > 0.2
        and r["slope"] < 0.12
        and r["ring"] >= 0.5
        and r["clear50"] >= r["gap"] * 0.5
        and r["force"] >= 1.0
        and r["remaining"] > -0.15
        and r["contact"] >= 2
        and (full or r["air"] == 0)
    ]
    pool.sort(key=lambda r: -min(r["field50"], r["field30"] * 2.0))
    return pool


def spread(s):
    specs = []
    for m in [0.375, 0.5, 0.625]:
        for theta in [121.5, 134.15, 146.8, 152.8]:
            for tension in (0.75, 1.0, 1.25):
                for gap in (0.9, 1.1):
                    specs.append(
                        dict(
                            s,
                            angle=theta,
                            mass=m,
                            n=64,
                            tension=s["tension"] * tension,
                            gap=s["gap"] * gap,
                        )
                    )
    return specs


def write_stats(folder):
    rows = json.loads((folder / "designs.json").read_text())
    picks = best(rows)
    for v in picks[:10]:
        print(
            v["key"],
            *[
                round(v[k], 3)
                for k in (
                    "radius",
                    "thickness",
                    "gap",
                    "tension",
                    "contact",
                    "force",
                    "clear50",
                    "field30",
                    "field50",
                    "per_area",
                )
            ],
        )
    print(len(picks), len(best(rows, True)))
    return picks


def worker(job):
    return find(job)


def search(folder, pool):
    rows = []
    for i, r in enumerate(pool.map(worker, designs(), chunksize=2)):
        rows.append(r)
        if i % 50 == 0:
            print(i, flush=True)
    (folder / "designs.json").write_text(json.dumps(rows) + "\n")
    write_stats(folder)


def ranges(folder, pool):
    picks = write_stats(folder)
    jobs = [r for s in picks for r in spread(list(designs())[s["key"]])]
    cases = []
    for i, v in enumerate(pool.map(worker, jobs, chunksize=4)):
        cases.append(v)
        if i % 200 == 0:
            print(i, v["key"], flush=True)
    (folder / "ranges.json").write_text(json.dumps(cases) + "\n")
    compare(folder)


def compare(folder):
    rows = json.loads((folder / "ranges.json").read_text())
    info = []
    for key in sorted(set(v["key"] for v in rows)):
        batch = [r for r in rows if r["key"] == key]
        ok = best(batch)
        info.append(
            dict(
                key=key,
                count=len(ok),
                total=len(batch),
                low=min(v["field30"] for v in batch),
                high=max(v["field30"] for v in batch),
                middle=float(np.median([v["field30"] for v in batch])),
                ok_min=min((v["field30"] for v in ok), default=0),
                med_clear=float(np.median([v["clear50"] for v in batch])),
                med_active=float(
                    np.median([v["field30"] * int(v in ok) for v in batch])
                ),
            )
        )
    info.sort(key=lambda v: (-v["count"], -v["middle"]))
    for i in info[:5]:
        print(i)
    return info


if __name__ == "__main__":
    cmd = argparse.ArgumentParser()
    cmd.add_argument("folder", type=Path)
    cmd.add_argument("command", choices=["search", "show", "ranges", "compare"])
    cmd.add_argument("--jobs", type=int, default=3)
    arg = cmd.parse_args()
    arg.folder.mkdir(exist_ok=True, parents=True)
    with ProcessPoolExecutor(max_workers=arg.jobs) as pool:
        if arg.command == "search":
            search(arg.folder, pool)
        elif arg.command == "ranges":
            ranges(arg.folder, pool)
        elif arg.command == "compare":
            compare(arg.folder)
        else:
            write_stats(arg.folder)
