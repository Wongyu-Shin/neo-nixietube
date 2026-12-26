"""Recalculate the orbit for open cups small enough to consider through a GL 45 neck.

Diameters in the sweep are hypothetical *body bores*, never neck dimensions
or guaranteed tolerances. All fields are computed again at the new shape.
"""

from concurrent.futures import ProcessPoolExecutor
from math import pi, ceil, floor
from pathlib import Path
import gc
import json
import sys

from . import save
from .clearance import MIDDLE, EXTRA, EXTRA_HEADERS, sample
from .liner import apparatus, FOIL, MID, FINE, TOP, PAIRS
from .linedata import FIELDS, COLUMNS
from .orbit import Orbit
from .proximity import losses
from .rockstudy import numbers
from .sessile import profile
from .swirlcheck import sheet

SIZES = (
    (26, 20),
    (24, 20),
    (24, 16),
    (23, 20),
    (23, 16),
    (23, 14),
    (22, 20),
    (22, 16),
    (20, 20),
    (20, 12),
)
CASES = [(d, m, t) for d, m in SIZES for t in ("glass", "muscovite")]
DRIVE = 3500
REFERENCE = 6.1
FOCUS = (23, 16)


def problem(path, d, grams, wall, mesh, gap=8):
    # The field solver and its modes reference one another. Drop unreachable
    # matrices between independent resolutions before allocating the next set.
    gc.collect()
    radius = d / 2 - (FOIL if wall == "muscovite" else 0)
    return apparatus(path, kind=wall, mesh=mesh, gap=gap, coil=MIDDLE, radius=radius, mass=grams)


def neighbourhood(q):
    # Include both dry limiting modes and a small margin. 0.1 Hz increments.
    u = floor(10 * q.ref.freq[0] / (2 * pi)) - 1
    v = ceil(10 * q.ref.pinned[0] / (2 * pi)) + 3
    return [k / 10 for k in range(u, v + 1)]


def run(path, case):
    d, grams, wall = case
    count = 2 if wall == "muscovite" else 0
    target = (d, grams) == FOCUS
    rows = []

    def trial(q, f, tag, **kwargs):
        rec = sample(q, DRIVE, f, tag, count=count, **kwargs)
        rec.update(bore=d, grams=grams)
        rows.append(rec)
        return rec

    def response(q, name):
        speeds = neighbourhood(q)
        anchor = speeds[len(speeds) // 2]
        drop = losses(q.base, Orbit(carrier=DRIVE, speed=anchor, current=1.0), 8)
        # Freeze only the AC copper correction in the coarse scan. At
        # every candidate we keep the three true electrical frequencies.
        best = max((trial(q, f, name, loss_table=drop, nt=8) for f in speeds), key=lambda a: a["mean"])
        return round(best["speed"] * 10)

    def refine(gap):
        center = response(problem(path, *case, MID, gap), "band")
        q = problem(path, *case, FINE, gap)
        best = max(
            (trial(q, i / 10, "detail") for i in range(center - 2, center + 3)), key=lambda a: a["mean"]
        )
        return q, best["speed"]

    q, f = refine(8)
    trial(q, REFERENCE, "original")
    if target:
        for w in [1.5, 2.5]:
            trial(q, f, "budget", target=w)
        for scale in [1.5, 2]:
            trial(q, f, "adhesion", window=scale)
        trial(q, f, "duration", cycles=72)
        trial(q, f, "viscous", loss=0.02)
        del q
        trial(problem(path, *case, TOP), f, "mesh")
        for gap in [6, 10, 12]:
            refine(gap)
    print("finished", d, grams, wall, "at", f, "Hz", len(rows), flush=True)
    return numbers(rows)


def job(folder, case):
    dest = folder / ("-".join(map(str, case)))
    dest.mkdir(exist_ok=True, parents=True)
    out = run(dest, case)
    (dest / "table.json").write_text(json.dumps(out, allow_nan=False))


def publish(folder):
    rows = [
        r
        for case in CASES
        for r in json.loads((folder / ("-".join(map(str, case))) / "table.json").read_text())
    ]
    fields = ["bore", "grams"] + FIELDS + EXTRA
    headings = "cup_inner_mm grams " + COLUMNS + " " + EXTRA_HEADERS
    assert len(headings.split()) == len(fields)
    sheet("bore", headings, ([row[k] for k in fields] for row in rows))
    grouped = []
    keys = "family gap speed mean whole peak fraction05 fraction1 rotations area repeat lowest amps volts va total metal window arcs cycles loss width arcLength count free pinned".split()

    def brief(row):
        return {k: row[k] for k in keys}

    for d, m, t in CASES:
        selected = [a for a in rows if (a["bore"], a["grams"], a["material"]) == (d, m, t)]

        def peak(g):
            return brief(
                max(
                    (a for a in selected if a["family"] == "detail" and a["gap"] == g),
                    key=lambda a: a["mean"],
                )
            )

        group = dict(
            bore=d,
            grams=m,
            wall=t,
            peak=peak(8),
            comparison=brief(next(a for a in selected if a["family"] == "original")),
            curve=[[a["speed"], a["mean"]] for a in selected if a["family"] == "band" and a["gap"] == 8],
            detail=[
                [a["speed"], a["mean"]] for a in selected if a["family"] == "detail" and a["gap"] == 8
            ],
            checks=[brief(a) for a in selected if a["family"] not in ("original", "band", "detail")],
            gaps=[peak(g) for g in (6, 8, 10, 12)] if (d, m) == FOCUS else [],
        )
        grouped.append(group)
    reach = []
    for grams in sorted({g for _, g in SIZES}):
        for angle in PAIRS["glass"]:
            q = profile(grams, angle)
            reach.append(
                dict(
                    grams=grams,
                    angle=angle,
                    foot=2 * q.foot,
                    spread=2 * q.radius,
                    residual=q.force_error,
                )
            )
    save(
        "bore",
        numbers(dict(cases=grouped, reach=reach, carrier=DRIVE, reference=REFERENCE, rows=len(rows))),
    )


if __name__ == "__main__":
    folder = Path(sys.argv[1]) / "bore"
    with ProcessPoolExecutor(max_workers=2) as executor:
        list(executor.map(job, [folder] * len(CASES), CASES))
    publish(folder)
