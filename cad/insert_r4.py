"""Fuse the R3 mask paths to leads on the R2 split pinout. Shapely 2 and CadQuery 2.7.
Keep digit faces separate from their support tabs for optical accounting.
"""

import json
from math import hypot
from shapely import LineString, union_all, set_precision, box, Point
from shapely.ops import nearest_points
from electrodes import ROOT, save, wire, cq, _cylinder_between, evidence, public

lab = ROOT / "web/app/lab"
sequence = json.loads((lab / "strokes.json").read_text())["config"]
glyphs = json.loads((lab / "glyphs.json").read_text())
layers = [0, 1, "A1", 2, 3, 4, 5, 6, 7, 8, "A2", 9]
order = [sequence[i][0] if isinstance(i, int) else i for i in layers]


def grid(dx, dz, sparse=False):
    # Keep the outer rails and weld line fixed while shifting the aperture pattern.
    xs = [-7, *(x + dx for x in range(-5, 6, 2)), 7]
    zs = [-8, *(z + dz for z in range(-6, 7, 2)), 8]
    if sparse:
        zs = [-8, 0, 8]
    return union_all(
        [box(x - 0.15, -8.15, x + 0.15, 8.15) for x in xs]
        + [box(-7.15, z - 0.15, 7.15, z + 0.15) for z in zs]
    )


def plates(shifts=((0.0, 0.0), (0.0, 0.0))):
    for idx, key in enumerate(layers):
        y = (idx - 5.5) * 1.5
        if isinstance(key, str):
            # 14.3 mm wide at either anode. The rear plate sets the width.
            face = grid(*shifts[0 if key == "A1" else 1])
            plate = face
        else:
            curves = [LineString(p) for p in glyphs[key]]
            face = union_all(
                [c.buffer(0.15, quad_segs=4, join_style="bevel") for c in curves]
            )
            target = nearest_points(Point(0, -8), union_all(curves))[1]
            connector = LineString([(0, -8), (0, -7.2), target.coords[0]]).buffer(
                0.28, quad_segs=4
            )
            plate = face.union(connector)
        plate = set_precision(plate, 0.001).simplify(0.003)
        assert (
            face.geom_type == "Polygon"
            and plate.geom_type == "Polygon"
            and plate.is_valid
        )
        yield y, face, plate


def extrude(poly, y):
    def outline(ring):
        return cq.Wire.makePolygon(
            [(x, y - 0.1, z + 30) for x, z in list(ring.coords)[:-1]], close=True
        )

    return cq.Solid.extrudeLinear(
        outline(poly.exterior), [outline(r) for r in poly.interiors], (0, 0.2, 0)
    )


def build(revision="r4", shifts=((0.0, 0.0), (0.0, 0.0))):
    bodies = []
    for i, (y, _, plate) in enumerate(plates(shifts)):
        start, end = wire(i - 1, evidence["split"]["pins"][i], 12).tolist()
        assert start[1] == y
        stem = _cylinder_between(tuple(start), (0, y, 22.1), 0.4)
        lead = _cylinder_between(tuple(start), tuple(end), 0.4)
        metal = extrude(plate, y)
        solid = lead.union(stem).union(metal).val()
        assert solid.isValid() and len(solid.Solids()) == 1, order[i]
        bodies.append(solid)
    save(revision, "split", order, bodies)
    solids = (
        cq.importers.importStep(str(public / f"electrodes-{revision}.step"))
        .solids()
        .vals()
    )
    # Distance from each to the cylindrical wall of a long, nominal 22 mm bore.
    sleeve = cq.Workplane("XY").circle(12.5).circle(11).extrude(60).val()
    wall = min(sleeve.distance(s) for s in solids)
    assert wall > 1
    print("Nearest nominal wall, mm:", wall)
    print("Width-limited bound, mm:", 11 - hypot(7.15, 6.85))


SPARSE = ((0.0, 0.0, True), (0.0, 0.0, True))
if __name__ == "__main__":
    build()
    build("r4c", SPARSE)
