"""Tolerance about a flat candidate: vary the width of the free glass
charge separately from electrode dimensions. Explicitly include the
two endpoints of the thickness range in the dense interaction sweep.
"""

from dataclasses import replace
from itertools import product
from .shell_files import save, table
from .shell_stock import THICKNESS, DIELECTRIC, WIDE, EYES, Plane, measure, STEP, FINE


def run():
    dense = []
    high = []
    for k, t, gap, sd in product(
        DIELECTRIC, [0.13, 0.145, 0.19], [0.046, 0.048, 0.05], [1.15, 1.25, 1.35]
    ):
        v = replace(WIDE, glass=k, wall=t, gap=gap)
        cell = Plane(v, EYES, sd, -1.0, STEP)
        dense.extend(dict(glass=k, t=t, **measure(cell, q)) for q in (40, 80, 90, 100))
        print(k, t, gap, sd, len(dense), flush=True)
    for k, t in product(DIELECTRIC, THICKNESS):
        v = replace(WIDE, glass=k, wall=t, gap=0.048)
        cell = Plane(v, EYES, 1.25, -1.0, FINE)
        for q in [80, 100]:
            r = dict(glass=k, t=t, **measure(cell, q))
            high.append(r)
            print(k, t, q, r.get("k"), r.get("k400"), flush=True)
    table("window", dense + high)
    save("window", dict(rows=dense, checks=high), digits=11)


if __name__ == "__main__":
    run()
