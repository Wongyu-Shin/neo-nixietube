"""Tune the field from below the contact, keeping the top face unchanged.

A second parallel dielectric below a thin glass coupon is placed at a
variable separation. The gas can reach both sides. The test coupon is not
a pressure boundary. No metal pickups, no biased plates.
"""

import argparse
import json
from pathlib import Path

from .contact3d import volume
from .tracks import screening


def settings():
    # Reference geometry and an unchanged 0.15 mm glass coupon with
    # a separate insulating 0.85 mm support. The two layers touch
    # in the ideal zero-gap control and match the 1.00 mm reference.
    param = {"standard": {}, "bare": dict(glass=0.15)}
    for j, gap in enumerate([0.0, 0.05, 0.1, 0.2, 0.4, 0.8, 1.6, 3.2]):
        param["gap" + str(j)] = dict(glass=0.15, backing=(gap, 0.85, 4.6))
    for i, val in enumerate([0.1, 0.17, 0.25, 0.5, 0.75, 1.5, 3.0]):
        param["slab" + str(i)] = dict(glass=val)
    for key in ["standard", "bare", "gap1", "gap4", "gap6"]:
        for suffix, config in [
            ("high", dict(epsilon=6.7)),
            ("half", dict(covered=0.5)),
            ("fine", dict(step=0.125)),
            ("large", dict(radius=18.0)),
            ("film", dict(film=0.1)),
        ]:
            param[key + suffix] = param[key] | config
    return param


def evaluate(item):
    name, options = item
    sim = volume(**options)
    row = screening(sim, pressures=(40,))["rows"][0]
    # dU/dQ is the voltage conjugate to scaling all charges on the
    # fixed footprint. It is not the maximum field or interface potential.
    scale = sim["area"]
    vbar = 2 * sim["energy_pJ"] / scale
    result = dict(
        params=options,
        area=scale,
        peak=sim["peakV"],
        mean=vbar,
        energy=sim["energy_pJ"],
        capacitance=scale / vbar,
        sigma=row["threshold"],
        pC=row["pC"],
        residual=sim["residual"],
    )
    print(
        name,
        round(result["peak"], 2),
        round(result["mean"], 2),
        round(row["threshold"], 4),
        round(row["pC"], 1),
        flush=True,
    )
    return name, result


if __name__ == "__main__":
    from concurrent.futures import ThreadPoolExecutor

    p = argparse.ArgumentParser()
    p.add_argument("folder", type=Path)
    args = p.parse_args()
    with ThreadPoolExecutor(max_workers=2) as pool:
        summary = dict(pool.map(evaluate, settings().items()))
    (args.folder / "backing.json").write_text(json.dumps(summary) + "\n")
