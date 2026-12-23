"""A rotating cartridge and a fixed support. mm. Envelope study only.

The wetted bore has a flat, nominally compliant back at rest. Its dry
side vents through the rotor. No pressure, seal or drive rating is implied.
Positive Z faces the camera. Positive Y points up.
"""

from __future__ import annotations

import sys
from pathlib import Path
import math
import cadquery as cq
from .bounce import annulus, cylinder, export_parts, Vessel
from sim.orbit import R, L


def stand(x, z, radius, y0, y1, offset):
    base = cq.Workplane("XY").box(x, z, y1 - y0).edges("|Z").fillet(radius).val()
    return base.rotate((0, 0, 0), (1, 0, 0), 90).translate((0, (y0 + y1) / 2, offset))


def parts(pair=False):
    forward = 3.5 if pair else 0.0
    if pair:
        yield "window", "film", cylinder(26.5, 13.0, 13.25)
        yield "body", "press", annulus(19.0, 26.5, 13.25, 14.25)
        yield "body", "airgap", annulus(24.0, 26.5, 14.25, 16.5)
        outer = cylinder(26.5, 16.5, 18.5)
        for k in range(6):
            a = math.pi * k / 3.0
            outer = outer.cut(
                cylinder(1.3, 16.4, 18.6).translate(
                    (22 * math.cos(a), 22 * math.sin(a), 0)
                )
            )
        yield "window", "face", outer.clean()
    else:
        yield "window", "face", cylinder(26.5, 13, 15)
    yield "cell", "bore", annulus(R, 26.5, -13, 13)
    yield "membrane", "flex", cylinder(26.5, -13.25, -13)
    yield "body", "relief", annulus(19, 26.5, -16.5, -13.25)
    lid = cylinder(26.5, -18, -16.5)
    for k in range(6):
        a = math.pi * k / 3.0
        lid = lid.cut(
            cylinder(1.3, -18.1, -16.4).translate(
                (15 * math.cos(a), 15 * math.sin(a), 0)
            )
        )
    yield "body", "vent", lid.clean()
    yield "body", "rim", annulus(26.5, 29, 11, 15 + forward)
    yield "body", "rear", annulus(26.5, 29, -18, -10.5)
    yield "trim", "lip", annulus(24, 29, 15 + forward, 15.65 + forward)
    yield "trim", "front", annulus(29, 29.55, 12 + forward, 13.5 + forward)
    yield "trim", "back", annulus(29, 29.55, -16.5, -15)
    yield "body", "hub", cylinder(8.5, -20, -18)
    yield "drive", "shaft", cylinder(2.5, -24, -20)
    # A volume reserved for the motor and bearings, with space for a carrier wall.
    yield "drive", "motor", cylinder(14, -43, -24)
    tower = (
        cq.Workplane("XY")
        .box(34, 58, 19)
        .edges("|Z and >Y")
        .fillet(15)
        .val()
        .translate((0, -11, -33.5))
        .cut(cylinder(14, -43.2, -23.8))
        .clean()
    )
    yield "stand", "fork", tower
    yield "stand", "cap", cylinder(15, -44, -43)
    yield "foot", "plinth", stand(90, 67, 12, -48, -40, -13.5)
    yield "trim", "line", stand(88, 65, 11, -48.65, -48, -13.5)
    yield "stand", "pad", stand(84, 61, 9, -49.65, -48.65, -13.5)


def export(folder, pair):
    assert R == 24 and L == 26
    body = list(parts(pair))
    # Conservative swept volumes for the spinning faces, also covering all azimuths.
    region = cylinder(29.55, -18, 19.15 if pair else 15.65).fuse(
        cylinder(8.5, -20, -18)
    )
    fixed = [
        shape
        for group, key, shape in body
        if group in ("stand", "foot") or key in ("line", "motor")
    ]
    assert min(region.distance(x) for x in fixed) >= 4 - 1e-7
    export_parts(
        folder, "orbitpair" if pair else "orbit", Vessel(height=L), body, radius=R
    )


def run(folder):
    export(folder, False)
    export(folder, True)


if __name__ == "__main__":
    run(Path(sys.argv[1]))
