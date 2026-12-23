"""Unmoving witness cassette. Flat gap shim. Fasteners have no threads.
Use only the R pickup of board NXL-04. Q is externally referenced to G.
Dimensions in mm. Mechanical offsets and preload require separate checks.
"""

from __future__ import annotations
import sys
from pathlib import Path
from types import SimpleNamespace
import cadquery as cq
from . import vane_cam, coin_cam, board_cam as cam
from .bounce import annulus, cylinder, export_parts
from .vane import block, stack, FLOOR

BASE = -3.0
GAP = 0.3
HIGH = GAP + 12.018


def plate(low, high):
    slab = (
        cq.Workplane("XY", origin=(0, 0, low))
        .box(34.0, 34.0, high - low, centered=(True, True, False))
        .edges("|Z")
        .fillet(3.75)
        .val()
    )
    for x, y in cam.HOLES:
        slab = slab.cut(cylinder(1.10, low - 0.1, high + 0.1).translate((x, y, 0)))
    return slab.clean()


def fasteners():
    rod = cylinder(1.0, BASE - 1.6, HIGH + 1.5)
    bolt = cylinder(1.83, HIGH + 1.5, HIGH + 2.90)
    socket = (
        cq.Workplane("XY", origin=(0, 0, HIGH + 2.05))
        .polygon(6, 1.73)
        .extrude(1.0)
        .val()
    )
    solid = bolt.cut(socket).fuse(rod).clean()
    nut = (
        cq.Workplane("XY", origin=(0, 0, BASE - 1.60))
        .polygon(6, 4.60)
        .extrude(1.6)
        .val()
    )
    nut = nut.cut(cylinder(1.0, BASE - 2.0, BASE + 0.1)).clean()
    sleeve = annulus(1.1, 2.12, -0.015, HIGH)
    for i, (x, y) in enumerate(cam.HOLES):
        for g, name, shape in (
            ("fastener", "bolt", solid),
            ("bottom", "nut", nut),
            ("post", "stand", sleeve),
        ):
            yield g, name + str(i), shape.translate((x, y, 0))


def parts(art):
    base = plate(BASE, FLOOR)
    for x in (-12, 12):
        base = base.cut(block(x - 1.95, x + 1.95, -5.1, 5.1, BASE - 0.1, FLOOR + 0.2))
    yield "bottom", "base", base.clean()
    for name, z, o in stack(art):
        (solid,) = o.Solids()
        yield "pcb", name, solid.translate((0.0, 0.0, z))
    yield "shim", "spacer", annulus(13.0, 13.9, 0.0, GAP - 0.10)
    # The thin foot covers the outer 0.25 mm of the dry window.
    ledge = annulus(11.75, 14.6, GAP - 0.10, GAP)
    collar = annulus(12.10, 14.6, GAP, GAP + 1.35)
    yield "seat", "seat", ledge.fuse(collar).clean()
    yield "window", "bottom", cylinder(12.0, GAP, GAP + 1.0)
    yield "window", "wall", annulus(10.0, 12.0, GAP + 1.0, GAP + 10.0)
    yield "window", "lid", cylinder(12.0, GAP + 10.0, GAP + 12.0)
    yield "window", "coat", annulus(12.0, 12.0002, GAP, GAP + 12.0)
    yield "upper", "top", cylinder(12.0, GAP + 12.0, HIGH)
    yield (
        "cap",
        "crown",
        plate(HIGH, HIGH + 1.50).cut(cylinder(10.25, HIGH - 0.1, HIGH + 1.6)).clean(),
    )
    yield from fasteners()


def export(folder):
    for name, art, label in (
        ("quiet", vane_cam, "NXL-03"),
        ("coin", coin_cam, "NXL-04"),
    ):
        items = list(parts(art))
        export_parts(
            folder,
            name,
            SimpleNamespace(height=9.0),
            items,
            rear=-FLOOR,
            ink=cam.INK,
            legend=list(cam.legend(False, label)),
        )


if __name__ == "__main__":
    export(Path(sys.argv[1]))
