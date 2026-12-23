"""Two sealed-cell study geometries with the same glass body.

The guard coating is represented by a 0.2 micrometre sleeve in STEP.
Electrostatics neglects its thickness. No wiring or seal design here.
"""

from pathlib import Path
from types import SimpleNamespace
import sys

from sim.oil_gate import jar
from sim.oil_memory import TRIAL
from .bounce import annulus, cylinder, export_parts, FOIL


def parts(c):
    r = c.radius + c.back
    z = c.top + c.back
    y = -c.thick
    yield "window", "wall", annulus(c.radius, r, 0, c.top)
    yield "window", "floor", cylinder(r, y, 0)
    yield "window", "lid", cylinder(r, c.top, z)
    yield "window", "film", annulus(r, r + 0.0002, y, z)
    for i, b in enumerate(c.ends):
        shape = (
            annulus(c.ends[i - 1] + c.slot, b, y - FOIL, y)
            if i
            else cylinder(b, y - FOIL, y)
        )
        yield "lower", f"pick{i}", shape
    a = c.ends[-1] + c.slot
    yield "lower", "rim0", annulus(a, r, y - FOIL, y)
    if c.mirror:
        yield "upper", "pick3", cylinder(c.ends[0], z, z + FOIL)
        yield "upper", "rim1", annulus(a, r, z, z + FOIL)
    else:
        yield "upper", "rim1", cylinder(r, z, z + FOIL)


def export(path):
    for name, c in (("through", jar()), ("memory", TRIAL)):
        export_parts(path, name, SimpleNamespace(height=c.top), list(parts(c)))


if __name__ == "__main__":
    export(Path(sys.argv[1]))
