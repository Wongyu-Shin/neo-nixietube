"""Dimension check for a three-pad laboratory pickup. Not a containment design."""

from pathlib import Path
from itertools import combinations
import csv
import json
import sys

import cadquery as cq
from shapely import box, Point, union_all
from .folio import OUT, prism
from .for_render import mesh
from sim.track_reader import PADS


def stack(gap=5.0):
    if gap not in (5.0, 2.0, 1.0, 0.4):
        raise ValueError("spacing")
    d = 5.0 - gap
    rim = box(-16, -16, 16, 16)
    hole = box(-14.1, -14.1, 14.1, 14.1)
    floor = box(-14.9, -14.9, 14.9, 14.9)
    pad = [box(a, -6, b, 6) for a, b in PADS]
    guard = rim.difference(
        union_all([box(a - 0.15, -6.15, b + 0.15, 6.15) for a, b in PADS])
    )
    assert guard.is_valid and len(guard.interiors) == 3
    vias = []
    for (a, b), p, name in zip(PADS, pad, "ABC"):
        x = (a + b) / 2
        goal = Point(x, 0).buffer(0.2, quad_segs=10)
        vias.append(goal)
        yield "pad " + name, "lower", p, -6.035 + d, 0.035
        yield "via " + name, "via", goal, -7.635 + d, 1.6
        yield (
            "pickup " + name,
            "lead",
            box(x - 0.85, -0.85, x + 0.85, 0.85),
            -7.67 + d,
            0.035,
        )
        assert abs(p.distance(guard) - 0.15) < 1e-8
    yield "copper guard", "lowerguard", guard, -6.035 + d, 0.035
    yield "laminate", "case", rim.difference(union_all(vias)), -7.635 + d, 1.6
    yield "lower frame", "rail", rim.difference(hole), -6 + d, gap
    yield "coupon", "floor", floor, -1, 1
    yield "seat", "rail", rim.difference(box(-15, -15, 15, 15)), -1, 1
    yield "upper frame", "lid", rim.difference(hole), 0, 9
    yield "cover", "window", rim, 9, 1


def export(folder, gap=5.0, key="reader"):
    write_stack(folder, key, list(stack(gap)))


def write_stack(folder, key, plan):
    parts = [prism(g, z, h) for _, _, g, z, h in plan]
    path = str(OUT / f"metal-{key}.step")
    cq.exporters.export(cq.Compound.makeCompound(parts), path)
    back = cq.importers.importStep(path).val().Solids()
    assert len(parts) == len(back)
    for a, b in zip(parts, back):
        assert a.isValid() and b.isValid() and abs(a.Volume() - b.Volume()) < 1e-6
    with (OUT / f"metal-{key}-fit.csv").open("w", newline="") as stream:
        writer = csv.writer(stream)
        writer.writerow(["a", "b", "distance_mm", "overlap_mm3"])
        for i, j in combinations(range(len(back)), 2):
            d = back[i].distance(back[j])
            v = 0 if d > 1e-7 else back[i].intersect(back[j]).Volume()
            assert v < 1e-8
            writer.writerow([plan[i][0], plan[j][0], round(d, 6), v])
    with (OUT / f"metal-{key}-parts.csv").open("w", newline="") as stream:
        writer = csv.writer(stream)
        writer.writerow(
            [
                "part",
                "group",
                "x_min_mm",
                "y_min_mm",
                "x_max_mm",
                "y_max_mm",
                "z_mm",
                "height_mm",
                "area_mm2",
            ]
        )
        for name, group, p, z, h in plan:
            writer.writerow(
                [name, group, *[round(v, 4) for v in p.bounds], z, h, round(p.area, 6)]
            )
    folder.mkdir(parents=True, exist_ok=True)
    packets = [[name, group, *mesh(s)] for (name, group, *_), s in zip(plan, back)]
    (folder / f"{key}.json").write_text(
        json.dumps(packets, separators=(",", ":")) + "\n"
    )
    print(key, "solids", len(parts), "pairs", len(parts) * (len(parts) - 1) // 2)


if __name__ == "__main__":
    export(Path(sys.argv[1]))
    for key, gap in [("medium", 2.0), ("near", 1.0), ("thin", 0.4)]:
        export(Path(sys.argv[1]), gap, "reader-" + key)
