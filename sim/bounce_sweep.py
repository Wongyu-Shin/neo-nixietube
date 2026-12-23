"""Scan optical tolerance, electrodes and 3-D departures in a sealed witness cell."""

from __future__ import annotations
from concurrent.futures import ProcessPoolExecutor
from itertools import product
import argparse
import numpy as np

from .bounce import Mesh, Drop, Vessel
from .bounce3d import solve
from .bounce_fit import family, LAYOUTS, Bounds, optimize, evaluate
from .pulse_report import write
from .feedback_report import csvfile

SIZES = (0.95, 0.98, 1.01)
BASE = (1.0, 4.6, 4.0)
SPECS = (
    BASE,
    (0.17, 4.6, 4.0),
    (8.0, 4.6, 4.0),
    (1.0, 6.7, 4.0),
    (1.0, 4.6, 3.25),
    (1.0, 4.6, 5.5),
)
GATES = (1.5, 2.0, 2.5)
SHIFTS = (0.0, 0.5, 1.0)


def cell(spec):
    return Vessel(floor=spec[0], eps=spec[1], bore=spec[2])


def frame(task, build=None):
    spec, target, a, tag = task
    high = target > 10.0
    dz = 0.5 if high else 0.05
    if tag == "design":
        h, modes, flip = 0.20, 2, False
        offsets = (-1, 0, 1)
        scales = (0.75, 1.0, 1.25)
        shifts = SHIFTS
    else:
        # Different mesh and mode count, including intermediate shapes and positions.
        h, modes, flip = 0.145, 3, True
        offsets = (-1, 0.43, 1)
        scales = (0.75, 0.89, 1.12, 1.25)
        shifts = (0.0, 0.27, 0.5, 0.77, 1.0)
    out = []
    for u, t in product(offsets, scales):
        d = target + u * dz
        drop = Drop(d, t, a)
        m = build(drop, h, flip) if build else Mesh(cell(spec), drop, h=h, flip=flip)
        for x in shifts:
            v = solve(m, x, modes)
            row = dict(
                thickness=spec[0],
                eps=spec[1],
                bore=spec[2],
                target=target,
                size=a,
                tag=tag,
                d=d,
                stretch=t,
                shift=x,
                h=h,
                modes=modes,
                jmin=v.jacobian,
                metal=v.metal,
                cap=v.cap[3:].sum(),
            )
            for cut in SHIFTS:
                lo, hi = v.ring_range(2.0 + cut)
                row["low" + str(int(10 * cut))] = lo
                row["high" + str(int(10 * cut))] = hi
            out.append((row, v.extrema(spec[2])))
    return out


def bounds(samples, limit, other=None):
    """Bounds at fixed volume. Old charge remains anywhere on inner base,
    C is for a common sleeve offset (all other electrodes tied to shield).
    The reference uses 14 mm minus 32 mm. Local comparisons can use any
    ordered pair of samples in one group, including different azimuths.
    """

    def columns(block):
        selected = [(r, e) for r, e in block if r["shift"] <= limit]
        v = np.array([[r["metal"], r["cap"]] for r, _ in selected])
        return [r for r, _ in selected], v, np.stack([e for _, e in selected])

    rows, v, e = columns(samples)
    _, u, f = columns(other) if other is not None else (rows, v, e)
    hi = v.max(axis=0) - u.min(axis=0)
    lo = v.min(axis=0) - u.max(axis=0)
    memory = max(
        (e[:, :, 1].max(0) - f[:, :, 0].min(0)).max(),
        (f[:, :, 1].max(0) - e[:, :, 0].min(0)).max(),
    )
    if other is None:
        p = str(int(10 * limit))
        least = min(r["metal"] - r["high" + p] for r in rows)
        most = max(r["metal"] - r["low" + p] for r in rows)
    else:
        least, most = lo[0], hi[0]
    return dict(
        lo=least,
        hi=most,
        approach=max(abs(lo[0]), abs(hi[0])) if other is None else 0.0,
        memory=memory,
        offset=max(abs(lo[1]), abs(hi[1])),
        n=len(rows),
    )


def join(series):
    return {
        key: (
            min(r[key] for r in series)
            if key == "lo"
            else sum(r[key] for r in series)
            if key == "n"
            else max(r[key] for r in series)
        )
        for key in series[0]
    }


def envelope(table, spec, d, limit, tags):
    ref = []
    local = []
    for a in SIZES:
        for tag in tags:
            # A fixed geometry mesh is shared within each before / after pair.
            def q(y):
                return table[(spec, y, a, tag)]

            ref.append(bounds(q(14.0), limit, q(32.0)))
            local.append(bounds(q(d), limit))
    return dict(ref=join(ref), local=join(local))


def scan(jobs):
    tasks = [(*key, "design") for key in product(SPECS, (*GATES, 14.0, 32.0), SIZES)]
    tasks.extend((BASE, y, a, "check") for y, a in product((*GATES, 14.0, 32.0), SIZES))
    with ProcessPoolExecutor(max_workers=jobs) as pool:
        table = dict(zip(tasks, pool.map(frame, tasks)))
    rows = [r for block in table.values() for r, _ in block]
    csvfile("bounce-frames", rows)
    summary = []
    for spec, d, limit in product(SPECS, GATES, SHIFTS):
        tags = ("design", "check") if spec == BASE else ("design",)
        r = envelope(table, spec, d, limit, tags)
        summary.append(
            dict(
                thickness=spec[0], eps=spec[1], bore=spec[2], target=d, shift=limit, **r
            )
        )
    checks = [
        dict(grid=tag, target=d, shift=shift, **envelope(table, BASE, d, shift, (tag,)))
        for tag, d, shift in product(("design", "check"), GATES, SHIFTS)
    ]
    write(
        "bounce-gates",
        dict(count=len(rows), specs=SPECS, summary=summary, checks=checks),
    )
    csvfile(
        "bounce-gates",
        [
            {
                **{k: v for k, v in r.items() if k not in ("ref", "local")},
                **{s + "_" + k: v for s in ("ref", "local") for k, v in r[s].items()},
            }
            for r in summary
        ],
    )
    print("3D", len(rows), len(summary), flush=True)


def compare(key):
    spec, d = key
    test = cell(spec)
    sam = family(test, d, h=0.165)
    confirm = family(
        test,
        d,
        h=0.13,
        flip=True,
        stretch=(0.75, 0.86, 1.09, 1.25),
        offsets=(-1.0, -0.33, 0.6, 1.0),
    )
    rows = []
    for prior, k in product((0.12, 10.0, 100.0), LAYOUTS):
        b = Bounds(prior)
        fit = optimize(sam, k, b)
        if fit is None:
            continue
        x = fit["x"]
        alt = evaluate(confirm, k, x, b)
        rows.append(
            dict(
                thickness=spec[0],
                eps=spec[1],
                bore=spec[2],
                target=d,
                incoming=prior,
                name=k,
                minimum=fit["floor"],
                check=alt["floor"],
                hi=fit["hi"],
                g_low=alt["lo"],
                g_high=alt["hi"],
                weights=fit["w"],
                losses=fit["loss"],
            )
        )
    return rows


def screen(jobs):
    with ProcessPoolExecutor(max_workers=jobs) as pool:
        groups = pool.map(compare, product(SPECS, GATES))
        rows = [r for g in groups for r in g]
    csvfile(
        "bounce-layouts",
        [
            {
                **r,
                "weights": " ".join("%.10g" % z for z in r["weights"]),
                "losses": " ".join("%.10g" % z for z in r["losses"]),
            }
            for r in rows
        ],
    )
    write(
        "bounce-layouts",
        [
            r
            for r in rows
            if r["thickness"] == 1.0 and r["bore"] == 4.0 and r["eps"] == 4.6
        ],
    )
    print("Layouts", len(rows), flush=True)


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--jobs", type=int, default=2)
    p.add_argument(
        "phase", choices=("layouts", "gates", "both"), default="both", nargs="?"
    )
    a = p.parse_args()
    if a.phase != "layouts":
        scan(a.jobs)
    if a.phase != "gates":
        screen(a.jobs)
