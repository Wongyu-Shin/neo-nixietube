"""What if glass retains only part of the opposite charge?
Separate the predicted displacement response from the stiffness crossover.
Also challenge a 145-micron nominal coupon with a deterministic held-out set.
No sample probabilities or material tolerances are inferred.
"""

from dataclasses import replace
from itertools import product
from scipy.stats import qmc

from .shell_files import save, table
from .shell_stock import WIDE, EYES, Plane, STEP, FINE, DIELECTRIC, measure
from .shell_trials import THIN

FRAC = [
    -1.5,
    -1.2,
    -1.0,
    -0.9,
    -0.8,
    -0.7,
    -0.6,
    -0.5,
    -0.45,
    -0.4,
    -0.3,
    -0.2,
    -0.1,
    0.0,
    0.25,
    0.5,
    1.0,
]
WIDTH = [1.15, 1.25, 1.35]
CHARGE = [40, 80, 90, 100]


def row(t, gap, k, sd, q, mesh, wall=-1.0, r=0.95, d=0.23, source="nominal"):
    v = replace(WIDE, glass=k, wall=t, gap=gap)
    device = Plane(v, replace(EYES, arc=r, space=d), sd, wall, mesh)
    z = measure(device, q)
    return dict(t=t, glass=k, r=r, d=d, case=source, **z)


def run():
    turns = []
    cells = []
    for k, sd, wall in product(DIELECTRIC, WIDTH, FRAC):
        for q in CHARGE:
            turns.append(row(0.145, 0.049, k, sd, q, STEP, wall))
        print("wall", k, sd, wall, len(turns), flush=True)
    for k, wall in product(DIELECTRIC, [-1.0, -0.6, -0.5, -0.45, -0.4, 0.0]):
        turns.append(row(0.145, 0.049, k, 1.25, 90, FINE, wall))
        print("verify", k, wall, turns[-1].get("k400"), flush=True)
    for attrs in product(
        [0.14, 0.15], [0.048, 0.05], DIELECTRIC, [1.15, 1.35], [80.0, 100.0]
    ):
        cells.append(row(*attrs, THIN, source="corner"))
        print("endpoint", len(cells), flush=True)
    grid = qmc.Sobol(7, scramble=False).random_base2(6)
    coords = qmc.scale(
        grid + 1 / 128,
        [0.14, 0.048, 4.6, 1.15, 80.0, 0.94, 0.22],
        [0.15, 0.05, 6.7, 1.35, 100.0, 0.96, 0.24],
    )
    for t, h, k, sd, q, r, d in coords:
        cells.append(row(t, h, k, sd, q, THIN, r=r, d=d, source="interior"))
        print("interior", len(cells), flush=True)
    table("fraction", turns + cells)
    save("fraction", dict(ratios=FRAC, values=turns, checks=cells), digits=11)


if __name__ == "__main__":
    run()
