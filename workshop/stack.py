"""Bent round wire and a comb of ten open support cards.

Right-handed axes. +x right, +y up, +z toward viewer. Lengths in mm.
All rigid parts use the same centre-line geometry as the printed sheets.
Tape is treated as a fastening allowance and is not a structural solid.
"""

from itertools import combinations
import math
import csv
import json
import cadquery as cq
import numpy as np
import ezdxf
from . import PLANS, DATA, save
from .wire import geometry, D, standard
from .choose import rotate


def box(x, y, z, w, h, d):
    return cq.Workplane("XY").box(w, h, d).val().translate((x, y, z))


def sweep(v, z=0):
    p, b, L, items = geometry(v, tol=0.00025)

    def vector(x):
        return cq.Vector(float(x[0]), float(x[1]), z)

    edges = []
    for name, *pts in items:
        args = list(map(vector, pts))
        edges.append(cq.Edge.makeLine(*args) if name == "line" else cq.Edge.makeThreePointArc(*args))
    spine = cq.Wire.assembleEdges(edges)
    ring = cq.Wire.makeCircle(D / 2, vector(p[0]), vector(p[1]) - vector(p[0]))
    wire = cq.Solid.sweep(ring, [], spine, True, False)
    assert wire.isValid() and len(wire.Solids()) == 1
    assert abs(wire.Volume() - L * math.pi * D * D / 4) < 1e-5
    return wire


def design():
    return json.loads((DATA / "wire.json").read_text())


C = [(-23, -34), (23, -34), (23, -20), (-15, -20), (-15, 20), (23, 20), (23, 34), (-23, 34)]


def components():
    spec = design()
    for layer, i in enumerate(spec["order"]):
        r = spec["rows"][i]
        z = -layer * 2.0
        v = rotate(np.array(r["outline"]), r["tilt"])
        yield f"wire-{i}", sweep(v, z)
        yield (
            f"card-{i}",
            cq.Workplane("XY").polyline(C).close().extrude(1).val().translate((0, 0, z - 1.2)),
        )
        yield f"strip-L-{i}", box(-20, 0, z + 0.3, 6, 68, 1)
        yield f"strip-R-{i}", box(20, 0, z + 0.3, 6, 68, 1)
    yield "window", box(0, 0, 0.9, 46, 68, 0.2).cut(box(0, 0, 0.9, 30, 40, 1))


def overlaps(a, b):
    return all(
        getattr(a, axis + "min") < getattr(b, axis + "max") - 1e-6
        and getattr(a, axis + "max") > getattr(b, axis + "min") + 1e-6
        for axis in "xyz"
    )


def export(name, parts, verify_pairs=True):
    step = PLANS / (name + ".step")
    body = cq.Compound.makeCompound([shape for _, shape in parts])
    cq.exporters.export(body, str(step))
    solids = cq.importers.importStep(str(step)).solids().vals()
    assert len(solids) == len(parts) and all(o.isValid() for o in solids)
    bbs = [o.BoundingBox() for o in solids]
    for (key, raw), part in zip(parts, solids):
        assert (raw.Center() - part.Center()).Length < 1e-4 and abs(
            raw.Volume() - part.Volume()
        ) < 1e-4, key
    measured = []
    checks = 0
    if verify_pairs:
        for i, j in combinations(range(len(parts)), 2):
            a, b = solids[i], solids[j]
            keys = parts[i][0], parts[j][0]
            if overlaps(bbs[i], bbs[j]):
                checks += 1
                assert a.intersect(b).Volume() < 1e-6, keys
            if all(q.startswith("wire-") for q in keys):
                measured.append([*keys, a.distance(b)])
    if measured:
        with (PLANS / (name + "-gaps.csv")).open("w", newline="") as f:
            w = csv.writer(f)
            w.writerow(["part_a", "part_b", "minimum_mm"])
            w.writerows(standard(measured))
    return dict(
        count=len(parts),
        pairs=len(parts) * (len(parts) - 1) // 2 if verify_pairs else 0,
        boxCandidates=checks,
        gap=min((q[2] for q in measured), default=None),
        volume=sum(x.Volume() for x in solids),
        names=[k for k, _ in parts],
    )


def outlines():
    # Ten shims can be cut consecutively from a 60 mm wide offcut strip.
    for i in range(10):
        x = 25 + 48 * (i % 4)
        y = 36 + 70 * (i // 4)
        yield "C", np.array(C) + [x, y]
    for i in range(20):
        x = 194 + 8 * (i % 10)
        y = 2 + 70 * (i // 10)
        yield "STRIP", np.array([[0, 0], [6, 0], [6, 68], [0, 68]]) + [x, y]


def dxf():
    from shapely import Polygon

    path = PLANS / "cards.dxf"
    ezdxf.options.write_fixed_meta_data_for_testing = True
    doc = ezdxf.new("R2010")
    doc.units = ezdxf.units.MM
    model = doc.modelspace()
    doc.layers.add("C")
    doc.layers.add("STRIP")
    for layer, p in outlines():
        model.add_lwpolyline(p.tolist(), dxfattribs={"layer": layer}, close=True)
    doc.saveas(path)
    new = ezdxf.readfile(path)
    entities = list(new.modelspace())
    assert new.units == ezdxf.units.MM and len(entities) == 30 and all(x.closed for x in entities)
    shapes = [Polygon(p.get_points("xy")) for p in entities]
    assert all(p.is_valid and p.bounds[2] <= 275 and p.bounds[3] <= 210 for p in shapes)
    return dict(
        count=len(entities),
        area=sum(g.area for g in shapes),
        margin=min(a.distance(b) for a, b in combinations(shapes, 2)),
    )


def build():
    data = export("stack", list(components()))
    data["cut"] = dxf()
    print(data)
    save("stack", standard(data))


if __name__ == "__main__":
    build()
