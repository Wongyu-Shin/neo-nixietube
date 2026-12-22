"""Pressure-equalised, open optical witness. Dry geometry in mm, no enclosure.

A removable pair of 1.55 mm spacers beneath the rim lowers the same support.
The upper glass always rests on the frame. No surface is a pressure boundary.
"""

import argparse
from itertools import combinations
from pathlib import Path
import json

import cadquery as cq

from .for_render import OUT, mesh


def solid(w, d, bottom, top, x=0.0, y=0.0):
    return cq.Solid.makeBox(w, d, top - bottom, (x - w / 2, y - d / 2, bottom))


def parts(far):
    t = 1.55 if far else 0.0
    z = -8.15 - t
    slide = solid(50.0, 24.0, -0.15, 0.0)
    frame = solid(54.0, 28.0, -8.15, -0.15).cut(solid(30.0, 20.0, -9.0, 0.1))
    lower = solid(29.0, 19.0, -1.05 - t, -0.2 - t)
    # The two narrow bearing lands are integral to an open carrier.
    carrier = solid(54.0, 28.0, z - 2.0, z).cut(solid(24.0, 16.0, z - 3.0, z + 1.0))
    for sign in (-1, 1):
        carrier = carrier.fuse(solid(2.4, 18.0, z, -1.05 - t, x=13.4 * sign))
    pieces = [slide, frame, lower, carrier.clean()]
    if far:
        pieces.extend(solid(9.0, 27.0, z, -8.15, x=20.0 * sign) for sign in (-1, 1))
    return pieces


def validate(items, far):
    assert len(items) == (6 if far else 4)
    assert all(p.isValid() and p.Volume() > 0 for p in items)
    sheet, frame, lower, carrier = items[:4]
    assert abs(sheet.distance(lower) - (0.05 if not far else 1.60)) < 1.0e-6
    assert sheet.distance(frame) < 1.0e-7 and carrier.distance(lower) < 1.0e-7
    assert abs(frame.distance(lower) - 0.5) < 1.0e-7
    assert abs(carrier.distance(frame) - (0.4 if far else 0.0)) < 1.0e-6
    for shim in items[4:]:
        assert shim.distance(frame) < 1.0e-7 and shim.distance(carrier) < 1.0e-7
    for left, right in combinations(items, 2):
        assert left.intersect(right).Volume() < 1.0e-9
    return [p.Volume() for p in items]


def write(directory):
    directory.mkdir(parents=True, exist_ok=True)
    for far in (False, True):
        key = "metal-back-" + ("far" if far else "near")
        path = OUT / (key + ".step")
        shapes = parts(far)
        cq.exporters.export(cq.Compound.makeCompound(shapes), str(path))
        check = cq.importers.importStep(str(path)).val().Solids()
        print(key, validate(check, far))
        (directory / (key + ".json")).write_text(
            json.dumps([mesh(x) for x in check], separators=(",", ":")) + "\n"
        )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("directory", type=Path)
    write(**vars(parser.parse_args()))
