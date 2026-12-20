"""Regenerate the website's numerical evidence with Python 3.10+, numpy and scipy."""

import json
from pathlib import Path
from itertools import combinations
from functools import lru_cache
import sys

import numpy as np
from paschen import paschen_minimum, _curve, GAS_CONSTANTS, breakdown_voltage
from nist_data import REFERENCE_DATA

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "cad/path-2-room-temp"))
import parameters as cad


# Straight spans between routing plane and pin tips. Use centerline distances
# minus the sum of radii. Flat ends modelled conservatively as round caps.
def wire(layer, pin, size=11):
    theta = pin * 2 * np.pi / cad.FT_PIN_COUNT
    r = cad.FT_PIN_PCD / 2
    z = cad.FT_BODY_HEIGHT + cad.FT_PIN_LENGTH_IN - cad.END_CAP_THICKNESS
    return np.array(
        [
            [
                0.0,
                (layer - 4.5) * cad.CATH_PITCH,
                cad.ENVELOPE_LENGTH / 2 - (13 if size == 12 else 10),
            ],
            [r * np.cos(theta), r * np.sin(theta), z],
        ]
    )


def distance(first, second):
    a, b = first
    c, d = second
    u, v, w = b - a, d - c, a - c
    # Convex quadratic on the unit square. Check the interior and all edges.
    coords = [(t, np.clip((w + t * u) @ v / (v @ v), 0, 1)) for t in (0, 1)]
    coords += [(np.clip((t * v - w) @ u / (u @ u), 0, 1), t) for t in (0, 1)]
    den = (u @ u) * (v @ v) - (u @ v) ** 2
    if den > 1e-10:
        s = ((u @ v) * (v @ w) - (v @ v) * (u @ w)) / den
        t = ((u @ u) * (v @ w) - (u @ v) * (u @ w)) / den
        if 0 <= s <= 1 and 0 <= t <= 1:
            coords.append((s, t))
    return min(float(np.linalg.norm(w + s * u - t * v)) for s, t in coords)


@lru_cache(maxsize=None)
def gap(i, p, j, q, size):
    return distance(wire(i, p, size), wire(j, q, size)) - 0.4


def assess(pins):
    edges = sorted(
        (gap(i - 1, pins[i], j - 1, pins[j], len(pins)), i - 1, j - 1)
        for i, j in combinations(range(len(pins)), 2)
    )
    return dict(
        pins=pins,
        clearance=edges[0][0],
        collisions=[e for e in edges if e[0] < 0],
        closest=edges[0][1:],
    )


def reroute(free_header=False, size=11):
    # The constrained run preserves the anode and spare pins in assembly.py.
    # Pruning is exact: an extra wire can never improve the smallest gap.
    best = assess([0] + list(range(2, 12)))
    visited = 0

    def search(pins, remaining, margin):
        nonlocal best, visited
        visited += 1
        if len(pins) == size:
            best = assess(pins)
            return
        j = len(pins) - 1
        for p in sorted(remaining):
            limit = min(
                [margin] + [gap(i - 1, q, j, p, size) for i, q in enumerate(pins)]
            )
            if limit > best["clearance"] + 1e-10:
                search(pins + [p], remaining - {p}, limit)

    if free_header:
        best = assess([9, 8, 10, 7, 11, 6, 0, 5, 1, 4, 2, 3][:size])
        search([], set(range(12)), float("inf"))
    else:
        search([0], set(range(2, 12)), float("inf"))
    return best, visited


def stack():
    # Plane model only. Insert a screen in its own vacant slot, no tighter gaps.
    result = []
    for locations in [(0,), (0, 10), (5,), (2, 8), (2, 7), (1, 5, 9), (2, 9), (1, 8)]:
        planes = np.array([i + offset for offset, i in enumerate(locations)])
        digits = np.delete(np.arange(10 + len(planes)), planes)
        dist = np.min(abs(planes[:, None] - digits), axis=0) * cad.CATH_PITCH
        pressures = np.arange(40, 201) / 10
        # ±0.15 mm total distance error and ±10% pressure uncertainty.
        pd = (
            (dist[:, None, None] + np.array([-0.15, 0, 0.15])[None, :, None])
            * (pressures[:, None, None, None] * np.array([0.9, 1, 1.1]))
            / 10
        )
        volts = np.exp(_curve("Ne")(np.log(pd)))
        worst = np.max(volts, axis=(1, 2, 3))
        best = int(np.nanargmin(worst))
        result.append(
            dict(
                locations=locations,
                distance=dist.tolist(),
                stack=float((len(digits) + len(planes) - 1) * cad.CATH_PITCH),
                pressure=pressures[best],
                peak=worst[best],
                fixed=worst[110],
                screenCount=[int(np.sum(planes < i)) for i in digits],
            )
        )
    return result


def legacy(gas):
    p, v = paschen_minimum(gas)
    model = GAS_CONSTANTS[gas]
    old = np.e * np.log1p(1 / model["gamma"]) / model["A"]
    fit = _curve(gas)
    return dict(
        pd=p,
        minimum=v,
        oldPD=old,
        oldVoltage=old * model["B"],
        reevaluated=breakdown_voltage(old, 1, gas),
        raw=REFERENCE_DATA[gas].tolist(),
        coefficients=fit.c.T.tolist(),
    )


def independent():
    # Hridya & Choudhary, arXiv:2511.23108v1 p.8 Fig 4, d=2 cm, red circles.
    # Read four separated markers per series, within the interpolation domain.
    marks = {
        "80/80": [(1.209, 252), (1.755, 259), (1.982, 266), (2.333, 275)],
        "80/20": [(1.238, 289), (1.626, 294), (2.211, 309), (2.630, 319)],
    }
    rows = []
    for geometry, points in marks.items():
        for mbar_cm, v in points:
            pd = mbar_cm * 760 / 1013.25
            pred = breakdown_voltage(pd, 1, "Ar")
            rows.append(
                dict(
                    geometry=geometry,
                    mbar=mbar_cm,
                    pd=pd,
                    observed=v,
                    predicted=pred,
                    ape=abs(pred - v) / v * 100,
                )
            )
    return rows


if __name__ == "__main__":
    best, visited = reroute()
    free, free_visited = reroute(True)
    report = dict(
        split=reroute(True, 12)[0],
        external=independent(),
        free=free,
        freePrefixes=free_visited,
        original=assess([0] + list(range(2, 12))),
        optimized=best,
        prefixes=visited,
        screens=stack(),
        gases={g: legacy(g) for g in REFERENCE_DATA},
    )
    path = ROOT / "web/app/lab/evidence.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(report, indent=2, allow_nan=False) + "\n")
    print({key: val for key, val in report.items() if key != "gases"})
