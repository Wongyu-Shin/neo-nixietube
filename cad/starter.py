"""S0/S1 starter coupon. Free-ended metal test pieces, mm, no envelope or feedthrough.
Compare coplanar tab heights with staggered ends. Run from the repository root.
"""

import csv
import json
import struct
from itertools import combinations
from pathlib import Path
from tempfile import TemporaryDirectory

import cadquery as cq
from shapely import Point, box, union_all

from insert_r4 import extrude, grid, public, lab


def build(rise):
    # A1, one digit and its tab, one dummy terminal, and a shared bifurcated starter.
    screen = extrude(grid(0, 0).union(box(-0.25, -13, 0.25, -7.9)), -3.75)
    loops = [
        Point(0, z).buffer(3.1, quad_segs=24) - Point(0, z).buffer(2.7, quad_segs=24)
        for z in (-3, 3)
    ]
    eight = extrude(
        union_all([*loops, box(-0.25, -13, 0.25, -5.9), box(2.9, 2.7, 5.6, 3.3)]),
        -0.75,
    )
    top = 3.0 + rise
    dummy = extrude(
        union_all([box(4.6, top - 0.3, 5.6, top + 0.3), box(4.6, top, 5.1, 11)]),
        0.75,
    )
    spine = cq.Solid.makeBox(0.5, 1.7, 17 + rise, (8.3, -0.85, 17))
    for y, z in [(-0.75, 33.0), (0.75, 33.0 + rise)]:
        tooth = cq.Solid.makeBox(1.4, 0.2, 0.6, (7.1, y - 0.1, z - 0.3))
        spine = spine.fuse(tooth).clean()
    return [screen, eight, dummy, spine]


def generate(name, rise):
    parts = build(rise)
    for part in parts:
        assert part.isValid() and len(part.Solids()) == 1
    stem = public / f"electrodes-{name}"
    cq.exporters.export(cq.Compound.makeCompound(parts), str(stem.with_suffix(".step")))
    reread = cq.importers.importStep(str(stem.with_suffix(".step"))).solids().vals()
    assert len(reread) == 4 and all(x.isValid() for x in reread)
    # Match by mass and location even if STEP reader changes the ordering.
    solids = [
        min(reread, key=lambda x: (x.Center() - p.Center()).Length) for p in parts
    ]
    assert all((x.Center() - p.Center()).Length < 1e-6 for x, p in zip(solids, parts))
    names = ["A1", "8", "K", "A2"]
    gaps = [a.distance(b) for a, b in combinations(solids, 2)]
    assert abs(gaps[4] - 1.5) < 1e-6 and abs(gaps[5] - 1.5) < 1e-6
    assert abs(gaps[3] - (1.3**2 + max(0, rise - 0.6) ** 2) ** 0.5) < 1e-6
    bore = cq.Workplane("XY").circle(12.5).circle(11).extrude(60).val()
    wall = min(bore.distance(s) for s in solids)
    assert wall > 2
    print(name, "all gaps", gaps, "wall", wall)
    with stem.with_suffix(".csv").open("w", newline="") as f:
        writer = csv.writer(f, lineterminator="\n")
        writer.writerow(["a", "b", "min_gap_mm"])
        for (a, b), gap in zip(combinations(names, 2), gaps):
            writer.writerow([a, b, round(gap, 6)])
    chunks, groups = [], []
    with TemporaryDirectory() as tmp:
        for index, (key, solid) in enumerate(zip(names, solids)):
            path = Path(tmp) / "part.stl"
            solid.exportStl(str(path), tolerance=0.01, angularTolerance=0.14)
            data = path.read_bytes()[84:]
            assert len(data) % 50 == 0
            groups.append(
                dict(
                    name=key,
                    slot=index,
                    pin=0,
                    first=sum(map(len, chunks)) // 50 * 3,
                    count=len(data) // 50 * 3,
                )
            )
            chunks.append(data)
    body = b"".join(chunks)
    stem.with_suffix(".stl").write_bytes(
        bytes(80) + struct.pack("<I", len(body) // 50) + body
    )
    (lab / f"{name}.json").write_text(
        json.dumps(
            dict(
                rise=rise,
                groups=groups,
                gaps=[round(d, 6) for d in gaps],
                wall=round(wall, 6),
            ),
            indent=2,
        )
        + "\n"
    )


if __name__ == "__main__":
    generate("s0", 0.0)
    generate("s1", 2.5)
