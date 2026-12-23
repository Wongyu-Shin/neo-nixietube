"""Through-bore pickups for a pair of electrically isolated carriers.

All distances in mm. The dry sensing columns do not seal the specimen.
They fit within a separate containment and motion system. With no rod
through the front of a parked carrier the front buffer is empty.
"""

from dataclasses import dataclass
from functools import lru_cache
import json
from pathlib import Path
import numpy as np
from shapely.geometry import Polygon, box
from shapely.ops import unary_union

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "web/app/gallium/cups"
LAB = ROOT / "web/public/lab"


@dataclass(frozen=True)
class Tubes:
    bore: float = 3.1
    body: float = 4.0
    shield: float = 7.0
    outer: float = 7.9
    start: float = 5.0
    guard: float = 21.0
    slot: float = 0.5
    width: float = 47.0
    post: float = 0.5
    silica: float = 3.8
    spacer: float = 2.1
    glass: float = 2.0
    thickness: float = 0.5
    holder: float = 1.25
    tape: float = 0.10
    film: float = 3.0
    offset: float = -1.0
    chamber: float = 17.0
    reach: float = 118.0
    image: int = 276
    swell: float = 1.0
    flex: float = 0.0
    exposed: float | None = None
    chuck: float = 1.0

    @property
    def collar(self):
        return self.start + self.guard

    @property
    def pickup(self):
        return self.collar + self.slot

    @property
    def center(self):
        return self.pickup + self.width / 2

    @property
    def rear(self):
        return self.pickup + self.width + self.slot

    @property
    def end(self):
        return self.rear + self.guard

    @property
    def stroke(self):
        return self.center + self.offset

    @property
    def seats(self):
        return (
            (self.pickup + 3.5, self.pickup + 5.5),
            (self.rear - self.slot - 5.5, self.rear - self.slot - 3.5),
        )

    def check(self):
        if not (
            0
            < self.post
            < self.holder
            < self.glass
            < self.bore
            < self.body
            < self.shield
            < self.outer
            < self.chamber
        ):
            raise ValueError("Invalid radii")
        if not (
            self.start > 2
            and self.slot > 0
            and self.width > 12
            and self.guard > 1
            and self.end + 1 < self.reach
        ):
            raise ValueError("Invalid lengths")
        if not (
            self.silica >= 1
            and self.spacer >= 1
            and self.film >= 1
            and self.tape > 0
            and self.thickness > 0
        ):
            raise ValueError("Invalid material")
        p = profile(self.image, self.swell, self.flex)
        if not (p[0, 1] > 0 and p[:, 0].max() < self.bore and p[-1, 0] <= self.holder):
            raise ValueError("Unsupported head")


@lru_cache(maxsize=1)
def records():
    return json.loads((APP.parent / "peel/shapes.json").read_text())["2"]


@lru_cache(maxsize=64)
def profile(frame=276, swell=1.0, flex=0.0):
    """Center the measured diameter at each height. Stretch at fixed volume."""
    if frame not in range(275, 289) or swell <= 0:
        raise ValueError("Expected a detached contour")
    p = records()[str(frame)]
    r = np.array(p["r"], float) * 0.001
    z = np.linspace(p["base"], p["height"], len(r))
    if not (r[0] == 0 and np.all(r[1:] > 0) and np.diff(z).min() > 0):
        raise ValueError("The meniscus grid is not supported")
    # Change the lateral width without changing the radius at the seat.
    s = r * swell
    s[-1] = r[-1]

    def square(v):
        return np.sum(v[1:] ** 2 + v[1:] * v[:-1] + v[:-1] ** 2)

    z = z[0] + (z - z[0]) * square(r) / square(s)
    if flex:
        # Keep the first and last height, top radius and total volume
        # to test the influence of an internal change in shape alone.
        if abs(flex) > 0.2:
            raise ValueError("Excessive shape perturbation")
        before = square(s)
        s[1:-1] *= 1 + flex * np.sin(
            2 * np.pi * np.arange(1, len(s) - 1) / (len(s) - 1)
        )
        for _ in range(12):
            s[1:-1] *= np.sqrt(before / square(s))
        if abs(square(s) / before - 1) > 1.0e-12:
            raise ArithmeticError("Volume mismatch")
    a = np.column_stack((s, z))
    a.flags.writeable = False
    return a


def volume(p):
    dr = p[:, 0]
    return float(
        np.pi
        / 3
        * np.sum(np.diff(p[:, 1]) * (dr[1:] ** 2 + dr[1:] * dr[:-1] + dr[:-1] ** 2))
    )


def objects(t: Tubes, upper, lower):
    """Meridian cross section. Negative labels denote dielectric permittivity."""
    t.check()
    if min(upper, lower) < 0 or max(upper, lower) > t.reach - 3:
        raise ValueError("Heads beyond travel limits")
    lo = t.offset - lower
    p = profile(t.image, t.swell, t.flex) + [0.0, t.offset + upper]
    top = p[-1, 1]
    if lo >= p[0, 1]:
        raise ValueError("After release only")
    yield "metal", 3, Polygon([*p, (0.0, top)])
    yield "pad", -t.film, box(0, top, t.holder, top + t.tape)
    yield "crown", -t.silica, box(0, top + t.tape, t.holder, top + t.tape + t.thickness)
    yield "plate", -t.silica, box(0, lo - t.thickness, t.glass, lo)
    tip = top + t.tape + t.thickness
    foot = lo - t.thickness
    e = t.exposed
    if e is not None:
        if not (0 < e < t.reach - max(tip, -foot) and t.post < t.chuck < t.bore):
            raise ValueError("Invalid grounded carrier")
        yield "socket1", 4, box(0, -t.reach, t.chuck, foot - e)
        yield "socket2", 5, box(0, tip + e, t.chuck, t.reach)
    yield "up", -t.silica, box(0, tip, t.post, t.reach if e is None else tip + e)
    yield "down", -t.silica, box(0, -t.reach if e is None else foot - e, t.post, foot)
    for sign, c in [(1, 2), (-1, 1)]:

        def ring(a, b, u, v):
            return box(a, sign * u, b, sign * v)

        yield (
            "wall" + str(c),
            0,
            unary_union(
                [
                    ring(t.bore, t.body, t.start, t.collar),
                    ring(t.bore, t.body, t.rear, t.end),
                    ring(t.shield, t.outer, t.start, t.end),
                    ring(t.body, t.shield, t.start, t.start + 1),
                    ring(t.body, t.shield, t.end - 1, t.end),
                ]
            ),
        )
        yield "sense" + str(c), c, ring(t.bore, t.body, t.pickup, t.pickup + t.width)
        for i, (a, b) in enumerate(t.seats):
            yield f"space{c}_{i}", -t.spacer, ring(t.body, t.shield, a, b)
