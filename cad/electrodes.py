"""Independent electrode insert for mechanical fit checks, no envelope or seal.
Generate sim/review.py output first. Requires CadQuery 2.7 and Arial.
"""

import sys
import json
import csv
from itertools import combinations
from pathlib import Path
import cadquery as cq

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "sim"))
from review import wire, cad
from anode_mesh import make_anode_mesh
from cathode_stack import make_digit, _cylinder_between

public = ROOT / "web/public/lab"
public.mkdir(parents=True, exist_ok=True)
evidence = json.loads((ROOT / "web/app/lab/evidence.json").read_text())


def digit_with_tab(digit):
    # Use the glyph only. The previous 3 mm tab was a separate floating solid.
    glyph = max(make_digit(digit).solids().vals(), key=lambda s: s.BoundingBox().zmax)
    z = glyph.BoundingBox().zmin + 0.32
    x = next(
        x / 10 for i in range(65) for x in (i, -i) if glyph.isInside((x / 10, -0.1, z))
    )
    points = [(0, -9.0), (0, -8.2), (x, -7.1), (x, z)]
    plate = cq.Workplane("XZ")
    for a, b in zip(points, points[1:]):
        dx, dz = b[0] - a[0], b[1] - a[1]
        length = (dx * dx + dz * dz) ** 0.5
        nx, nz = -dz * 0.33 / length, dx * 0.33 / length
        corners = [
            (u + k * nx, v + k * nz) for (u, v), k in [(a, 1), (b, 1), (b, -1), (a, -1)]
        ]
        plate = plate.union(cq.Workplane("XZ").polyline(corners).close().extrude(0.2))
        plate = plate.union(cq.Workplane("XZ").center(*b).circle(0.33).extrude(0.2))
    return plate.union(glyph).val()


def make_insert(pins, order):
    result = []
    for i, pin in enumerate(pins):
        start, end = wire(i - 1, pin, len(pins)).tolist()
        y = start[1]
        lead = _cylinder_between(tuple(start), tuple(end), 0.4)
        screen = str(order[i]).startswith("A")
        top = 24 if screen else 21.7
        stem = _cylinder_between(tuple(start), (0, y, top), 0.4)
        plate = make_anode_mesh(y).val() if screen else digit_with_tab(order[i])
        shape = lead.union(stem).union(plate.translate((0, y, 30))).val()
        assert len(shape.Solids()) == 1 and shape.isValid(), (i, len(shape.Solids()))
        result.append(shape)
    return result


def export(revision, key, order):
    pins = evidence[key]["pins"]
    parts = make_insert(pins, order)
    save(revision, key, order, parts)


def save(revision, key, order, parts):
    pins = evidence[key]["pins"]
    step = public / f"electrodes-{revision}.step"
    cq.exporters.export(cq.Compound.makeCompound(parts), str(step))
    solids = cq.importers.importStep(str(step)).solids().vals()
    assert len(solids) == len(order) and all(s.isValid() for s in solids)
    mesh = cq.Compound.makeCompound(solids)
    mesh.exportStl(
        str(public / f"electrodes-{revision}.stl"),
        tolerance=0.01,
        angularTolerance=0.14,
    )
    distances = [a.distance(b) for a, b in combinations(solids, 2)]
    assert abs(min(distances) - evidence[key]["clearance"]) < 1e-5, min(distances)
    print(
        "STEP reimport:",
        len(solids),
        "solids,",
        len(distances),
        "pairs, min mm",
        min(distances),
    )
    with (public / f"electrodes-{revision}.csv").open("w", newline="") as f:
        writer = csv.writer(f, lineterminator="\n")
        writer.writerow(
            [
                "electrode",
                "pin_index",
                "start_x_mm",
                "start_y_mm",
                "start_z_mm",
                "end_x_mm",
                "end_y_mm",
                "end_z_mm",
            ]
        )
        for i, p in enumerate(pins):
            writer.writerow(
                [order[i], p, *wire(i - 1, p, len(pins)).flatten().round(5)]
            )


if __name__ == "__main__":
    export("r1", "free", ["A", *range(10)])
    export("r2", "split", [0, 1, "A1", *range(2, 9), "A2", 9])
