"""Closed configuration of a grounded translating steel shutter.

Check the full swept volume of the blade and its insulated grip against
the stationary parts. Guide friction, tolerances and leads are separate
requirements. The oil and floating metal are not STEP solids.
"""

from __future__ import annotations
from pathlib import Path
from types import SimpleNamespace
import sys
import cadquery as cq

from . import board_cam as cam, vane_cam as pcb
from .board import plate, ring, line, bore, MASK, P
from .bounce import cylinder, annulus, export_parts
from sim.feedback_report import csvfile

CORE = 0.800 - P.copper
BACK = -0.800 - P.copper
FLOOR = BACK - MASK
TRAVEL = 30.0


def block(x, X, y, Y, z, Z):
    return cq.Solid.makeBox(X - x, Y - y, Z - z, cq.Vector(x, y, z))


def route(name, d, board=pcb):
    trace = line(name, d, board.LINES)
    if name == "R" and board.BRANCH is not None:
        extra = ring(0, cam.VIA_PAD / 2 + d, P.copper, *board.BRANCH)
        trace = trace.fuse(extra).clean()
    return trace


def stack(board=pcb):
    for i, (k, a, b) in enumerate(board.FACES):
        vias = [(x, y) for x, y in board.VIAS[k] if a <= (x * x + y * y) ** 0.5 < b]
        yield k + str(i), -P.copper, bore(ring(a, b, P.copper), vias, board.PTH)
    stop = plate(30.0, MASK).cut(cylinder(board.MASK, -0.01, MASK + 0.01))
    yield "mask", -P.copper, bore(stop, cam.HOLES, cam.NPTH)
    sheet = bore(plate(30.0, CORE), cam.HOLES, cam.NPTH)
    yield "core", -0.8, bore(sheet, board.ALL, board.PTH + 0.04)
    for k, spots in board.VIAS.items():
        for j, xy in enumerate(spots):
            yield (
                k + "-via" + str(j),
                -0.8,
                ring(board.PTH / 2, board.PTH / 2 + 0.02, CORE, *xy),
            )
    plane = bore(plate(cam.PLANE, P.copper), cam.HOLES, cam.VOID)
    for k in ("R", "Q"):
        plane = plane.cut(route(k, cam.MOAT, board)).clean()
        yield k + "-trace", BACK, bore(route(k, 0, board), board.VIAS[k], board.PTH)
    yield "G-plane", BACK, bore(plane, board.VIAS["G"], board.PTH)
    mask = bore(plate(30.0, MASK), cam.HOLES, cam.NPTH)
    yield (
        "rear",
        FLOOR,
        bore(mask, [p for pts in cam.PADS.values() for p in pts], cam.PAD_MASK),
    )


def slide(travel=0.0):
    # Gravity acts toward the lid during readout. At rest the blade is
    # against the upper retainer at z=.55. For collision checks sweep
    # both translations allowed by the rail, as well as the full stroke.
    lateral, down = (0.30, 0.050) if travel else (0.0, 0.0)
    yield (
        "blade",
        block(-15, 26 + travel, -17.6 - lateral, 17.6 + lateral, 0.45 - down, 0.55),
    )
    yield (
        "grip",
        block(18, 26 + travel, -16.4 - lateral, 16.4 + lateral, 0.55 - down, 7.5),
    )


def parts():
    base = block(-19, 60, -21, 21, -4, FLOOR)
    for x in (-12, 12):
        base = base.cut(block(x - 1.85, x + 1.85, -5.2, 5.2, -4.5, 0.1))
    for x, y in cam.HOLES:
        base = base.cut(cylinder(1.1, -4.5, 0).translate((x, y, 0)))
    yield "support", "base", base.clean()
    for i, (low, high) in enumerate(((-21, -15.25), (15.25, 21))):
        rail = block(-19, 60, low, high, FLOOR, 0.40)
        lip = block(
            -19, 60, low if not i else 17.90, -17.90 if not i else high, 0.40, 1.0
        )
        capture = block(
            -19, 60, low if not i else 16.85, -16.85 if not i else high, 0.55, 1.0
        )
        yield "support", "guide" + str(i), rail.fuse(lip, capture).clean()
    yield "support", "limit", block(56, 60, -15, 15, FLOOR, 6.0)
    yield (
        "support",
        "bezel",
        block(-18, 18, -21, 21, 1.0, 3.0).cut(cylinder(12.0002, 0.9, 3.1)).clean(),
    )
    for name, z, o in stack():
        (solid,) = o.Solids()
        yield "pcb", name, solid.translate((0, 0, z))
    for name, part in slide():
        yield "slide", name, part
    yield "window", "bottom", cylinder(12.0, 1.0, 2.0)
    yield "window", "wall", annulus(10.0, 12.0, 2.0, 11.0)
    yield "window", "lid", cylinder(12.0, 11.0, 13.0)
    yield "window", "coat", annulus(12.0, 12.0002, 1.0, 13.0)
    yield "upper", "top", cylinder(12.0, 13.0, 13.018)


def sweep(items):
    rows = []
    for name, a in slide(TRAVEL):
        for g, k, b in items:
            if g == "slide":
                continue
            dist = a.distance(b)
            vol = 0.0
            if dist < 1.0e-6:
                vol = a.intersect(b).Volume()
            if vol > 1.0e-8:
                raise ArithmeticError((name, k, vol))
            rows.append(
                dict(
                    moving=name,
                    fixed=k,
                    min_mm=round(dist, 7),
                    overlap_mm3=round(vol, 10),
                )
            )
    return rows


def export(folder):
    items = list(parts())
    sweep_path = sweep(items)
    csvfile("vane-travel", sweep_path)
    print("travel", len(items), len(sweep_path), flush=True)
    export_parts(
        folder,
        "vane",
        SimpleNamespace(height=9.0),
        items,
        rear=-FLOOR,
        ink=cam.INK,
        legend=list(cam.legend(False, "NXL-03")),
    )


if __name__ == "__main__":
    export(Path(sys.argv[1]))
