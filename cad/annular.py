"""NXL-02 replaces the bottom plate of the two-band cell at z=-4 mm.

One copper plane at the dry face, separate plated vias to rear traces.
Finished hole sizes, no plated finish thickness, 20 μm ideal mask.
"""

from __future__ import annotations
import sys
from pathlib import Path
from . import board_cam as cam
from .board import P, MASK, bore, line, plate, ring
from .annular_cam import FACES, VIAS, LINES, PTH
from .bounce import Vessel, parts, export_parts

CELL = Vessel(bands=(14.15, 24.0))
TOP = -CELL.floor - CELL.shield
FR = 0.800 - P.copper
CORE = TOP - FR - P.copper
BACK = CORE - P.copper
BORE = PTH + 2 * 0.020


def layers():
    for name, a, b in FACES:
        yield name, TOP - P.copper, bore(ring(a, b, P.copper), VIAS[name], PTH)
    face = plate(cam.PCB, MASK).cut(plate(cam.FRONT, MASK))
    yield "mask", TOP - P.copper, bore(face, cam.HOLES, cam.NPTH)
    slab = bore(plate(cam.PCB, FR), cam.HOLES, cam.NPTH)
    yield "core", CORE, bore(slab, [p for pts in VIAS.values() for p in pts], BORE)
    for name, pts in VIAS.items():
        for i, (x, y) in enumerate(pts):
            yield f"{name}-via{i + 1}", CORE, ring(PTH / 2, BORE / 2, FR, x, y)
    plane = bore(plate(cam.PLANE, P.copper), cam.HOLES, cam.VOID)
    for name, (via, _) in LINES.items():
        plane = plane.cut(line(name, cam.MOAT, LINES)).clean()
        yield name + "-trace", BACK, bore(line(name, lines=LINES), [via], PTH)
    yield "G-plane", BACK, bore(plane, VIAS["G"], PTH)
    rear = bore(plate(cam.PCB, MASK), cam.HOLES, cam.NPTH)
    yield (
        "rear",
        BACK - MASK,
        bore(rear, [p for v in cam.PADS.values() for p in v], cam.PAD_MASK),
    )


def assembly():
    for item in parts(CELL, base=False):
        if item[1] != "back":
            yield item
    for name, low, obj in layers():
        (solid,) = obj.Solids()
        assert solid.isValid()
        yield "pcb", name, solid.translate((0, 0, low))


def export(folder):
    export_parts(
        folder,
        "annular",
        CELL,
        list(assembly()),
        legend=list(cam.legend(False, "NXL-02")),
        rear=MASK - BACK,
        ink=cam.INK,
    )


if __name__ == "__main__":
    export(Path(sys.argv[1]))
