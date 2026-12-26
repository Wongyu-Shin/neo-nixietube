"""Search for a different speed at lower dissipation in the same 23 mm cup."""

from pathlib import Path
import sys

from . import save
from .bore import DRIVE, FOCUS, neighbourhood, problem
from .clearance import sample, EXTRA, EXTRA_HEADERS
from .linedata import FIELDS, COLUMNS
from .liner import MID, FINE
from .orbit import Orbit
from .proximity import losses
from .rockstudy import numbers
from .swirlcheck import sheet

BUDGETS = (1.25, 1.5, 2.5)
# Anchors from the higher-power scan, cross-checked in the regression tests.
ORIGINAL = {"glass": 8.0, "muscovite": 7.1}


def study(folder, wall):
    dest = folder / wall
    dest.mkdir(exist_ok=True, parents=True)
    count = 2 if wall == "muscovite" else 0
    ref = ORIGINAL[wall]
    q = problem(dest, *FOCUS, wall, MID)
    band = neighbourhood(q)
    f0 = band[len(band) // 2]
    fixed = losses(q.base, Orbit(speed=f0, carrier=DRIVE, current=1.0), 8)
    rows = []
    for speed in band:
        for w in BUDGETS:
            rows.append(sample(q, DRIVE, speed, "band", fixed, nt=8, count=count, target=w))
    del q
    q = problem(dest, *FOCUS, wall, FINE)
    tables = {}
    out = []

    def measure(speed, w, label, cycles=24):
        if speed not in tables:
            sig = Orbit(speed=speed, carrier=DRIVE, current=1.0)
            tables[speed] = losses(q.base, sig, 16)
        row = sample(q, DRIVE, speed, label, tables[speed], count=count, target=w, cycles=cycles)
        rows.append(row)
        return row

    for w in BUDGETS:
        rough = [a for a in rows if a["family"] == "band" and a["target"] == w]
        centre = max(rough, key=lambda a: (round(a["mean"], 8), -abs(a["speed"] - ref)))["speed"]
        initial = measure(ref, w, "fixed")
        speeds = sorted({ref} | {round(centre + i / 20, 2) for i in range(-3, 4)})
        profile = [measure(s, w, "detail") for s in speeds]
        best = max(profile, key=lambda a: (round(a["mean"], 8), -abs(a["speed"] - ref)))
        long = measure(best["speed"], w, "duration", 72)
        out.append(
            dict(
                wall=wall,
                watts=w,
                fixed=ref,
                original=initial["mean"],
                speed=best["speed"],
                mean=best["mean"],
                whole=best["whole"],
                repeat=best["repeat"],
                extended=long["mean"],
                extendedMin=long["whole"],
                last=long["repeat"],
                amps=best["amps"],
                volts=best["volts"],
                va=best["va"],
                band=[[s["speed"], s["mean"]] for s in rough],
                detail=[[s["speed"], s["mean"]] for s in profile],
            )
        )
    return rows, out


def main(folder):
    rows, summary = [], []
    for wall in ORIGINAL:
        trials, groups = study(folder, wall)
        rows.extend(trials)
        summary.extend(groups)
    fields = FIELDS + EXTRA
    header = COLUMNS + " " + EXTRA_HEADERS
    assert len(header.split()) == len(fields)
    sheet("retune", header, ([r[k] for k in fields] for r in numbers(rows)))
    save("retune", numbers(dict(bore=FOCUS[0], grams=FOCUS[1], rows=len(rows), groups=summary)))


if __name__ == "__main__":
    main(Path(sys.argv[1]) / "retune")
