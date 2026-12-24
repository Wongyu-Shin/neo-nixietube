"""Effect of glass permittivity and thickness at the bench.
Evaluate the crossed samples explicitly. No interpolation of collapsed states.
"""

from dataclasses import replace
from itertools import product

from .shell_trials import WIDE, EYES, Plane, STEP, FINE
from .shell_width import measure
from .shell_files import save, table

THICKNESS = [0.13, 0.145, 0.16, 0.17, 0.19]
DIELECTRIC = [4.6, 6.7]
GAP = [0.042, 0.048, 0.056, 0.08]
CHARGE = [5, 10, 20, 40, 60, 80, 90, 100]


def sweep(k, t, h, grid, charges):
    device = replace(WIDE, wall=t, glass=k, gap=h)
    cell = Plane(device, EYES, 1.25, -1.0, grid)
    for q in charges:
        r = measure(cell, q)
        yield dict(t=t, glass=k, **r)


def run():
    records = []
    for k, t, h in product(DIELECTRIC, THICKNESS, GAP):
        rows = list(sweep(k, t, h, STEP, CHARGE))
        records.extend(rows)
        print(k, t, h, [r.get("room") for r in rows[-2:]], flush=True)
    high = []
    for k, t, h in product(DIELECTRIC, [0.13, 0.145, 0.19], [0.042, 0.056]):
        rows = list(sweep(k, t, h, FINE, [40, 100]))
        high.extend(rows)
        print(
            "check", k, t, h, [(r.get("room"), r.get("k400")) for r in rows], flush=True
        )
    table("stock", records + high)
    save(
        "stock",
        dict(
            rows=records,
            checks=high,
            t=THICKNESS,
            permittivity=DIELECTRIC,
            gap=GAP,
            charges=CHARGE,
        ),
        digits=11,
    )


if __name__ == "__main__":
    run()
