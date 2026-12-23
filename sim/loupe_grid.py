import csv
import numpy as np
from .loupe_eye import AM, mask
from .loupe_rays import Lens
from .transit_run import LAB
from itertools import product

GAUGE = np.arange(28.0, 61.0, 1.0)
OFFSETS = list(
    product((350.0, 450.0, 550.0), (60.0, 64.0, 68.0), (0.0, 4.0, 8.0), (0.0, 3.0, 6.0))
)
FOCAL = (90.0, 95.0, 100.0, 105.0, 110.0)
BEND = (0.0, 0.25, 0.5, 0.75, 1.0)


def checks(r, d):
    diameter = 2 * np.arctan2(r["minimum"], 2 * d) * AM
    # Tolerances are engineering choices expressed relative to the dot,
    # not claims about binocular comfort or clinical limits.
    return dict(
        path=r["seen"] & r["rgb"] & (r["J"] >= 0.03),
        edge=r["margin"] >= 1.0,
        port=r["window"] >= 0.25,
        spread=r["blur"] <= 0.05 * diameter,
        vertical=r["pairError"] <= 0.1 * diameter,
        color=r["chromatic"] <= 0.06 * diameter,
        shape=r["aspect"] <= 0.1,
    )


def clean(a):
    if isinstance(a, (np.floating, float)):
        return float(a) if np.isfinite(a) else None
    if hasattr(a, "item"):
        return a.item()
    return a


def convert(d, i):
    return {k: clean(v[i]) for k, v in d.items()}


def sweep(lens, offsets=OFFSETS, gaps=GAUGE, num=8, lift=0.0):
    values = []
    for d, ipd, x, y in offsets:
        result = mask(gaps, lens, d, ipd, x, y, num=num, lift=lift)
        cuts = checks(result, d)
        ok = np.logical_and.reduce(list(cuts.values()))
        values.append(dict(**result, **cuts, ok=ok))
    allruns = {k: np.stack([v[k] for v in values], axis=1) for k in values[0]}
    counts = allruns["ok"].sum(axis=1)
    failures = {k: (~allruns[k]).sum(axis=1) for k in cuts}
    rows = []
    for i, g in enumerate(gaps):
        accepted = allruns["ok"][i]
        pivot = np.flatnonzero(accepted)

        def stats(k, op=max):
            return clean(op(allruns[k][i])) if len(pivot) == len(accepted) else None

        rows.append(
            dict(
                f=lens.f,
                fraction=lens.fraction,
                gap=g,
                passCount=int(counts[i]),
                count=len(offsets),
                **convert(failures, i),
                margin=stats("margin", min),
                portMin=stats("window", min),
                worstJ=stats("J", min),
                biggestRatio=stats("aspect"),
                maxSpread=stats("blur"),
                maxColor=stats("chromatic"),
                maxVert=stats("pairError"),
                leastGain=stats("mag", min),
                smallest=stats("minimum", min),
            )
        )
    return rows


RAISED = list(
    product(
        (350.0, 450.0, 550.0),
        (60.0, 64.0, 68.0),
        (0.0, 4.0, 8.0),
        (-6.0, -3.0, 0.0, 3.0, 6.0),
    )
)


def study(pair):
    f, bend, lift = pair
    rows = sweep(Lens(f=f, fraction=bend), RAISED if lift else OFFSETS, lift=lift)
    top = max((r["gap"] for r in rows if r["passCount"] == r["count"]), default=0)
    print(f, bend, top, flush=True)
    return rows


def save(name, rows):
    with (LAB / ("metal-loupe-" + name + ".csv")).open("w", newline="") as fp:
        tab = csv.DictWriter(fp, fieldnames=list(rows[0]), lineterminator="\n")
        tab.writeheader()
        tab.writerows(rows)


def main(jobs, lift=0):
    from concurrent.futures import ProcessPoolExecutor

    with ProcessPoolExecutor(jobs) as pool:
        rows = [
            r for batch in pool.map(study, product(FOCAL, BEND, [lift])) for r in batch
        ]
    save("raised" if lift else "field", rows)


if __name__ == "__main__":
    import argparse

    p = argparse.ArgumentParser()
    p.add_argument("--jobs", default=3, type=int)
    p.add_argument("--raise-cell", action="store_true")
    args = p.parse_args()
    main(args.jobs, 2.0 if args.raise_cell else 0.0)
