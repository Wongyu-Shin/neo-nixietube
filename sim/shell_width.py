"""How much of the switch signature identifies charge, if the surface
width is unknown? These are deterministic cases, with no likelihood order."""

from concurrent.futures import ProcessPoolExecutor
from itertools import product
from dataclasses import replace
import argparse
import numpy as np
from .shell_modes import linearise
from .shell_relay import fixed
from .shell_trials import WIDE, EYES, Plane, STEP, THIN, FINE, reaction
from .shell_files import save, table

SD = (0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0, 1.1, 1.2, 1.25, 1.35, 1.5, 1.7, 2.0, 3.0)
Q = (5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100)
GAPS = (0.042, 0.08, 0.16)


def measure(f, q):
    name = dict(
        gap=f.v.gap,
        sd=f.sd,
        q=q,
        ratio=f.wall,
        order=f.mesh.degree,
        peakDensity=abs(f.wall) * q / (2 * np.pi * f.sd**2),
    )
    try:
        z = fixed(f, q, xtol=1.0e-11)
    except ArithmeticError:
        return dict(**name, ok=False)
    info = reaction(f, z)
    a = linearise(f, z)
    r = a.response(0.0, short=True)
    kg = r["ground"].real
    g = r["g"].real
    c = r["c"].real
    low = kg + g * g / (c + 0.40)
    room = info["room"]
    return dict(
        **name,
        ok=True,
        room=room,
        h=info["h"],
        peak=info["peak"],
        force=info["traction"],
        e=f.slope(z)[0][0],
        c=c,
        g=g,
        k=kg,
        k400=low,
        small=np.linalg.eigvalsh(a.k)[0],
    )


def sweep(args):
    gap, sd, ratio, counts, mesh = args
    p = Plane(replace(WIDE, gap=gap, wall=0.145), EYES, sd, ratio, mesh)
    return [measure(p, q) for q in counts]


def scan(jobs):
    todo = [(gap, sd, -1.0, Q, STEP) for gap, sd in product(GAPS, SD)]
    todo += [(gap, 1.25, 0.0, Q, STEP) for gap in GAPS]
    todo += [
        (gap, sd, -1.0, [40, 75, 100], THIN)
        for gap, sd in product(GAPS, [0.5, 0.7, 1.0, 1.25, 1.7, 3.0])
    ]
    todo += [(0.042, sd, -1.0, [40, 75, 100], FINE) for sd in [0.5, 1.0, 1.25, 1.7]]
    rows = []
    with ProcessPoolExecutor(max_workers=jobs) as pool:
        for i, r in enumerate(pool.map(sweep, todo)):
            rows.extend(r)
            print(i + 1, len(todo), len(rows), flush=True)
    table("width", rows)

    def compact(x):
        a = [x[k] for k in ["gap", "sd", "q", "ratio"]]
        return (
            a + [x[k] for k in ["room", "e", "small", "k", "c", "g", "peak", "force"]]
            if x["ok"]
            else a
        )

    save(
        "width",
        dict(
            gaps=GAPS,
            sd=SD,
            charges=Q,
            rows=[compact(x) for x in rows if x["order"] == STEP.degree],
            checks=[x for x in rows if x["order"] != STEP.degree],
        ),
        10,
    )


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--jobs", type=int, default=2)
    scan(p.parse_args().jobs)
