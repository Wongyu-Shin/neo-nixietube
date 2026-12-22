"""Dry P10 inspection fixture. No electrical or pressure functions.
Run after the STEP release from cad.folio, from the repository root.
"""

from itertools import combinations
from pathlib import Path
import json
import csv

import cadquery as cq
from shapely import box, Point, union_all
from shapely.affinity import scale

from .folio import OUT, DATA, prism
from .for_render import mesh


def pieces():
    # The short shoulders constrain vertical slip, with 0.3 mm nominal
    # lateral clearance from the two hold-down bars.
    foot = union_all(
        [box(30.7, -17.6, 40, 17.6), box(31.3, -19, 40, 19), box(32, -26, 40, 26)]
    )
    holes = union_all([Point(36, y).buffer(1.2, quad_segs=16) for y in (-21, 21)])
    pocket = box(-32.1, -18.1, 32.1, 18.1).union(box(-36.15, -1.60, 0, 1.60))
    # Positive clearances for the hold-down screw heads at (±29.4,±21).
    for sign in (-1, 1):
        outline = scale(foot.difference(holes), sign, 1, origin=(0, 0))
        seat = prism(outline, 0, 1.70)
        wall = prism(outline.difference(pocket), 1.70, 0.20)
        rail = seat.fuse(wall).clean()
        lid = prism(outline.difference(box(-31, -18, 31, 18)), 1.90, 1.0)
        assert len(rail.Solids()) == 1 and rail.isValid() and lid.isValid()
        yield rail.Solids()[0], lid


def calculate(directory):
    def read(file):
        return cq.importers.importStep(str(OUT / (file + ".step"))).val().Solids()

    root = read("p10-jig")
    conductors = read("p10")
    l, r = pieces()
    new = [l[0], r[0], l[1], r[1]]
    before = root + conductors[:-1] + new[:2] + [conductors[-1]] + new[2:]
    names = (
        ["base", "shoe lower", "shoe upper"]
        + [f"K{i}" for i in range(10)]
        + ["seat left", "seat right", "anode", "lid left", "lid right"]
    )
    assert len(before) == len(names)
    for file, parts in (("p10-rails", new), ("p10-fit", before)):
        cq.exporters.export(
            cq.Compound.makeCompound(parts), str(OUT / (file + ".step"))
        )
    solids = read("p10-fit")
    assert len(solids) == len(before)
    assert all(
        s.isValid() and abs(s.Volume() - ref.Volume()) < 0.0002
        for s, ref in zip(solids, before)
    )
    tests = []
    for i, j in combinations(range(len(solids)), 2):
        a, b = solids[i], solids[j]
        gap = a.distance(b)
        overlap = a.intersect(b).Volume() if gap < 1e-6 else 0.0
        if overlap > 1e-6:
            raise RuntimeError((i, j, overlap))
        tests.append(
            dict(
                a=names[i],
                b=names[j],
                distance_mm=round(gap, 6),
                intersection_mm3=overlap,
            )
        )

    def pair(a, b):
        return next(r for r in tests if r["a"] == a and r["b"] == b)["distance_mm"]

    for j in range(10):
        assert pair("K" + str(j), "anode") == 1.5
        assert pair("base", "K" + str(j)) == 0
        assert pair("shoe upper" if j < 5 else "shoe lower", "K" + str(j)) == 0
    for side in ("left", "right"):
        assert pair("seat " + side, "anode") == 0
        assert pair("anode", "lid " + side) == 0
    (DATA / "fit.json").write_text(
        json.dumps(
            dict(
                names=names,
                pairs=len(tests),
                contacts=[(r["a"], r["b"]) for r in tests if r["distance_mm"] == 0],
                volumes=[round(s.Volume(), 5) for s in solids],
            ),
            separators=(",", ":"),
        )
        + "\n"
    )
    with (OUT / "p10-fit.csv").open("w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=list(tests[0]))
        writer.writeheader()
        writer.writerows(tests)
    directory.mkdir(parents=True, exist_ok=True)
    (directory / "p10-fit.json").write_text(
        json.dumps([mesh(s) for s in solids], separators=(",", ":"))
    )
    print(
        "solids, pairs, touching",
        len(solids),
        len(tests),
        sum(not t["distance_mm"] for t in tests),
    )


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser()
    parser.add_argument("directory", type=Path)
    calculate(parser.parse_args().directory)
