"""Separation benchmark. No assumed glass charging efficiency.

Evaluate signed pickup, field and the *initial* on-axis nitrogen criterion.
The delivered linear maps are normalized to one µC/m². Real, independent
charge on the conductor is allowed in the measurement, but not silently
carried into the equal-and-opposite optical branch.
"""

from dataclasses import replace
from math import e, log1p
import numpy as np
from scipy.optimize import minimize_scalar
from . import save
from .contactbench import Test, FACES, EDGES, bead, mesh, elements, solve, disk
from .swirlcheck import sheet
from .stempaths import GAS

MATERIALS = ((3.3, 4.6), (1.1, 4.6), (0.15, 6.7))
ANGLES = (142, 122, 75)
GAPS = (0.5, 1, 2, 3, 5)
RADII = (1.5, 2, 2.5, 3, 4)


def critical(z, volts, gamma=0.01, gas="n2"):
    """Maximize alpha integral per sigma over x=p/sigma, within table only.

    At a fixed x the integral is linear in sigma. The gap mesh need not be
    uniform. (1 mm = 0.1 cm.) Reject turning points and empty validity bands.
    """
    A, B, lo, hi = GAS[gas]
    need = log1p(1 / gamma)
    dz = np.diff(z) * 0.1
    field = np.diff(volts) / dz
    left, right = field.max() / hi, field.min() / lo
    if not 0 < left <= right:
        return {}

    def loss(x):
        return -A * x * (np.exp(-B * x / field) @ dz)

    # Over the valid intervals B/(E/p) < 4. The negative objective need
    # not be globally convex, so bracket the best cell, keep both endpoints.
    grid = np.linspace(left, right, 65)
    k = int(np.argmin(list(map(loss, grid))))
    bounds = (grid[max(k - 1, 0)], grid[min(k + 1, len(grid) - 1)])
    opt = minimize_scalar(loss, bounds=bounds, method="bounded", options={"xatol": 1e-11})
    x = min([opt.x, left, right, grid[k]], key=loss)
    sigma = -need / loss(x)
    assert sigma * (volts[-1] - volts[0]) >= need * B * e / A - 1e-8
    return dict(
        crit=sigma,
        torr=x * sigma,
        start=field[0] / 10,
        end=field[-1] / 10,
        low=field.min() / x,
        high=field.max() / x,
    )


def report(s, r=2.5):
    values = disk(s, r)
    j = EDGES.index(r)
    volts = s["axis"][:, :j] @ s["area"][:j]
    values.update(critical(s["base"], volts))
    return values


def compact(d):
    return {k: round(float(v), 7) for k, v in d.items()}


def table(c):
    model = mesh(c)
    elem = elements(c, model)
    return {k: solve(model, elem, k) for k in FACES}


def verify():
    c = Test()
    items = []
    for scale, box in [(2, 60), (1, 60), (0.5, 60), (0.35, 60), (1, 30), (1, 120)]:
        settings = replace(c, scale=scale, distance=box)
        t = table(settings)
        r = report(t["ring"])
        b = report(t["bare"])
        items.append(
            [
                scale,
                box,
                int(t["ring"]["n"]),
                r["pickup"],
                r["noise"],
                r["volt"],
                b["volt"],
                r["energy"],
                b["energy"],
                r["crit"],
                b["crit"],
            ]
        )
    sheet(
        "contact-check",
        "mesh_scale reach_mm nodes ring_pickup ring_noise_gain ring_V bare_V ring_pJ bare_pJ ring_uC_m2 bare_uC_m2",
        items,
    )
    return [[round(float(v), 6) for v in row] for row in items]


def summarize():
    rows = []
    records = []
    shape = []
    full = []
    for angle in ANGLES:
        drop = bead(Test().mass, angle)
        shape.append(
            dict(
                angle=angle,
                foot=round(drop.foot, 6),
                height=round(drop.height, 6),
                laplace=round(drop.pressure, 4),
                profile=drop.points[::3].round(6).tolist(),
            )
        )
    for thickness, er in MATERIALS:
        for angle in ANGLES:
            for gap in GAPS:
                c = Test(gap=gap, angle=angle, glass=thickness, er=er)
                series = table(c)
                for r in RADII:
                    item = dict(t=thickness, angle=angle, gap=gap, r=r)
                    for kind, s in series.items():
                        metrics = report(s, r)
                        rows.append(
                            [
                                c.mass,
                                thickness,
                                er,
                                angle,
                                gap,
                                r,
                                kind,
                                *[metrics.get(k, "") for k in FIELDS],
                            ]
                        )
                        item[kind] = compact({k: metrics[k] for k in KEYS if k in metrics})
                    records.append(item)
                if c == Test():
                    # Verify how an area average differs from a concentration at the edge.
                    for kind, s in series.items():
                        for a, b in zip(EDGES, EDGES[1:]):
                            q = disk(s, b, a)
                            full.append(
                                [
                                    kind,
                                    a,
                                    b,
                                    *[
                                        q.get(k, "")
                                        for k in (
                                            "area",
                                            "top",
                                            "bottom",
                                            "mt",
                                            "mb",
                                            "pickup",
                                            "volt",
                                            "energy",
                                        )
                                    ],
                                ]
                            )
    sheet(
        "contact-zones",
        "electrodes inner_mm outer_mm mm2 topGlass bottomGlass topMetal bottomMetal pickup centre_V pJ",
        full,
    )
    sheet(
        "contact-fields",
        "mass_g glass_mm permittivity angle_deg gap_mm patchRadius_mm electrodes " + " ".join(FIELDS),
        rows,
    )
    save("contactBench", dict(mass=Test().mass, shapes=shape, cases=records, check=verify()))


FIELDS = (
    "area",
    "volt",
    "peak",
    "energy",
    "top",
    "bottom",
    "mt",
    "mb",
    "pickup",
    "condition",
    "noise",
    "ca",
    "cb",
    "cab",
    "crit",
    "torr",
    "start",
    "end",
    "low",
    "high",
)
KEYS = ("volt", "energy", "top", "bottom", "mt", "mb", "crit", "torr")


if __name__ == "__main__":
    summarize()
