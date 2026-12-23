"""Independently read the zipped CAM. Check the planar geometry, then join nets.

Requires Gerbonara and Shapely. No dependency on the writer or its net list.
All points below use the output file datum (bottom left of the board, mm).
"""

from __future__ import annotations

import json
from pathlib import Path
from zipfile import ZipFile
from itertools import combinations, product
from math import pi
from gerbonara import GerberFile, ExcellonFile, MM
from gerbonara.graphic_primitives import Circle, Line, Rectangle
from shapely import box, Point, LineString, Polygon

ROOT = Path(__file__).resolve().parents[1] / "web"
MAP = {
    "gtl": "Copper,L1,Top",
    "gbl": "Copper,L2,Bot",
    "gts": "Soldermask,Top",
    "gbs": "Soldermask,Bot",
    "gbo": "Legend,Bot",
    "gko": "Profile,NP",
}


def shape(p):
    if isinstance(p, Circle):
        return Point(p.x, p.y).buffer(p.r, quad_segs=512)
    if isinstance(p, Line):
        return LineString([(p.x1, p.y1), (p.x2, p.y2)]).buffer(
            p.width / 2, quad_segs=128
        )
    if isinstance(p, Rectangle) and not p.rotation:
        return box(p.x - p.w * 0.5, p.y - p.h * 0.5, p.x + p.w * 0.5, p.y + p.h * 0.5)
    raise ValueError("unexpected primitive")


def read(zipfile):
    layers = {}
    for file in zipfile.namelist():
        data = zipfile.read(file).decode("ascii")
        ext = file.split(".")[-1]
        if ext == "drl":
            f = ExcellonFile.from_string(data)
            ext = file.split("-")[-1].split(".")[0]
            assert (ext == "PTH" and ",PTH" in data) or (
                ext == "NPTH" and ",NPTH" in data
            )
        else:
            f = GerberFile.from_string(data)
            assert "%TF.FileFunction," + MAP[ext] + "*%" in data
            assert ("Negative" in data) == (ext in ["gts", "gbs"])
        assert ext not in layers
        region = Polygon()
        for item in f.objects:
            for p in item.to_primitives(unit=MM):
                g = shape(p)
                region = region.union(g) if p.polarity_dark else region.difference(g)
        assert region.is_valid and region.area > 0
        layers[ext] = region
    assert set(layers) == set(MAP) | {"PTH", "NPTH"}
    return layers


def min_gap(shapes):
    return min(a.distance(b) for a, b in combinations(shapes, 2))


def number(net):
    return round(net, 5)


def check(layers, economy=False, *, annular=False, shutter=False, coin=False):
    bore = 0.15 if economy or annular or shutter or coin else 0.10
    minimum = 0.169 if economy else 0.199
    ref = box(0, 0, 30, 30)
    assert (
        layers["gko"]
        .symmetric_difference(ref.boundary.buffer(0.05, quad_segs=128))
        .area
        < 1e-6
    )
    front, back = layers["gtl"], layers["gbl"]
    mask = layers["gts"]
    pads = list(layers["gbs"].geoms)
    silk = layers["gbo"]
    via = list(layers["PTH"].geoms)
    holes = list(layers["NPTH"].geoms)
    assert len(via) == (9 if shutter else 8) and len(holes) == 4 and len(pads) == 6
    opening = Point(15,15).buffer(14.3,quad_segs=512) if (shutter or coin) else box(3.6, 3.6, 26.4, 26.4)
    assert mask.symmetric_difference(opening).area < 1e-7
    assert mask.contains(front) and mask.distance(layers["NPTH"]) > 0.4
    assert silk.distance(layers["gbs"]) > 0.25 and ref.contains(silk)
    assert layers["gbs"].distance(layers["PTH"]) > 1.0
    assert all(abs(h.area - pi * bore**2) < 1e-6 for h in via)
    for x, y in product((2.5, 27.5), repeat=2):
        h = min(holes, key=lambda z: z.distance(Point(x, y)))
        assert (
            h.centroid.distance(Point(x, y)) < 1e-6 and abs(h.area - pi * 1.1**2) < 1e-5
        )
    assert layers["NPTH"].distance(front.union(back)) > 0.54
    assert ref.contains(front.union(back)) and ref.boundary.distance(back) > 0.44
    a = sorted(front.geoms, key=lambda s: s.bounds[2])
    b = list(back.geoms)
    assert len(a) == (3 if annular or coin else 4) and len(b) == 3
    assert min_gap(a) > minimum and min_gap(b) > 0.249
    cuts = (
        [(0, 2.30), (2.5, 4.65), (4.85, 10.5)]
        if annular
        else [(0, 3.6), (3.8, 4.38), (4.58, 5.18), (5.38, 10.5)]
    )
    if coin:
        cuts=[(0,2.5),(2.70,9.5),(9.7,14.)]
    if shutter:
        cuts=[(0,3.08),(3.28,8.60),(8.80,9.50),(9.70,14.)]
    for ring, (r, R) in zip(a, cuts):
        disk = (
            Point(15, 15)
            .buffer(R, quad_segs=512)
            .difference(Point(15, 15).buffer(r, quad_segs=512))
        )
        if economy:
            for h in via:
                if disk.contains(h.centroid):
                    disk = disk.union(h.centroid.buffer(0.32, quad_segs=512))
        assert disk.symmetric_difference(ring).area < 1e-6
    # Label only the three backside islands from independent connector locations.
    rear = {}
    for tag, x, y in [
        ("R", 3.0, 15.0),
        ("Q", 27.0, 15.0),
        *(("G", x, y) for x, y in product((3.0, 27.0), (12.0, 18.0))),
    ]:
        pin = Point(x, y)
        (pad,) = [p for p in pads if p.contains(pin)]
        assert pin.distance(pad.centroid) < 1e-7 and abs(pad.area - pi * 0.8**2) < 1e-5
        (i,) = [j for j, island in enumerate(b) if island.contains(pad)]
        assert b[i].boundary.distance(pad) > 0.099
        assert rear.setdefault(i, tag) == tag
    assert set(rear.values()) == set("RQG")
    # Flood connectivity through drilled barrels. Check connectivity after drilling with 0.08 mm per-side planar
    # erosion and separately on the bare lands with 0.12 mm removed.
    nets = [[] for _ in a]
    margin = []
    points = []
    for hole in via:
        (i,) = [i for i, face in enumerate(a) if face.contains(hole)]
        (j,) = [j for j, face in enumerate(b) if face.contains(hole)]
        nets[i].append(rear[j])
        margin.extend([face.boundary.distance(hole) for face in [a[i], b[j]]])
        points.append(
            [rear[j], number(hole.centroid.x - 15), number(hole.centroid.y - 15)]
        )
    expected = (
        [["R"], ["Q"], ["G"] * 6] if annular or coin else [["R"], ["G"] * 2, ["Q"], ["G"] * 4]
    )
    if shutter:
        expected=[["R"],["Q"],["R"],["G"]*6]
    if annular:
        support = (
            Point(15, 15)
            .buffer(4, quad_segs=512)
            .difference(Point(15, 15).buffer(2.5, quad_segs=512))
        )
        assert support.distance(layers["PTH"]) > 0.149
    assert nets == expected and min(margin) > (0.169 if economy else 0.189)
    for metal in a + b:
        assert metal.difference(layers["PTH"]).geom_type == "Polygon"
        assert metal.difference(layers["PTH"]).buffer(-0.08).geom_type == "Polygon"
        assert metal.buffer(-0.12).geom_type == "Polygon"
    return dict(
        front_gap=number(min_gap(a)),
        rear_gap=number(min_gap(b)),
        annular=number(min(margin)),
        npth_gap=number(layers["NPTH"].distance(front.union(back))),
        edge=number(ref.boundary.distance(front.union(back))),
        silk=number(silk.distance(layers["gbs"])),
        holes=len(holes),
        mask=len(pads),
        through=sorted(points),
        nets=nets,
        front_area=number(front.area),
        rear_area=number(back.area),
    )


def verify(economy=False):
    suffix = "-a2" if economy else ""
    with ZipFile(ROOT / ("public/lab/metal-board" + suffix + "-fab.zip")) as f:
        report = check(read(f), economy)
    path = ROOT / ("app/gallium/rim-board" + suffix + "-drc.json")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(report, sort_keys=True, separators=(",", ":")) + "\n")
    print(report)


if __name__ == "__main__":
    verify()
    verify(True)
