"""Nominal dry stack at h=1.08 mm. Bring both boards in from the outside.

Solder mask is represented by two flat films; no plated finish thickness,
adhesive, printed legend, external motion fixture or leads in the STEP.
The silkscreen strokes and liquid profile are separate optical meshes.
"""

import sys
import csv
import json
from itertools import combinations
from pathlib import Path

import cadquery as cq
import ezdxf
import numpy as np
from . import board_cam as cam
from sim.rim_board import Board, pattern

HEIGHT = 1.080
P = Board()
T = pattern().thickness
MASK = 0.020
CORE_BORE = cam.PTH + 2 * 0.020


def plate(d, t):
    return cq.Workplane("XY").rect(d, d).extrude(t).val()


def ring(inner, outer, t, x=0.0, y=0.0):
    wp = cq.Workplane("XY").center(x, y).circle(outer)
    if inner > 0:
        wp = wp.circle(inner)
    return wp.extrude(t).val()


def bore(part, xy, d):
    return part.cut(
        *[ring(0.0, d / 2, 3.0, x, y).translate((0, 0, -1)) for x, y in xy]
    ).clean()


def line(name, d=0.0, lines=cam.LINES):
    (x, y), (a, b) = lines[name]
    body = (
        cq.Workplane("XY")
        .center((x + a) / 2, 0.0)
        .rect(abs(x - a), cam.TRACE + 2 * d)
        .extrude(P.copper)
        .val()
    )
    via = ring(0.0, cam.VIA_PAD / 2 + d, P.copper, x, y)
    pad = ring(0.0, cam.PAD / 2 + d, P.copper, a, b)
    return body.fuse(via, pad).clean()


def sheet():
    """PCB sensor face at -T-PET. Front and rear conductors point away from glass."""
    top = -T - cam.PET
    core = top - P.copper - P.fr
    back = core - P.copper
    yield "glass", -T, plate(cam.GLASS, T)
    yield "spacer", top, ring(cam.BORE, cam.RIM, cam.PET)
    for name, r, R in cam.rings():
        xy = (
            cam.VIAS[name]
            if name in cam.LINES
            else cam.GUARD[:2]
            if name == "I"
            else cam.GUARD[2:]
        )
        yield name, top - P.copper, bore(ring(r, R, P.copper), xy, cam.PTH)
    face = plate(cam.PCB, MASK).cut(plate(cam.FRONT, MASK))
    yield "mask", top - P.copper, bore(face, cam.HOLES, cam.NPTH)
    slab = bore(plate(cam.PCB, P.fr), cam.HOLES, cam.NPTH)
    yield "core", core, bore(slab, cam.BARRELS, CORE_BORE)
    for x, y in cam.BARRELS:
        yield "barrel", core, ring(cam.PTH / 2, CORE_BORE / 2, P.fr, x, y)
    ground = bore(plate(cam.PLANE, P.copper), cam.HOLES, cam.VOID)
    for k, (a, b) in cam.LINES.items():
        ground = ground.cut(line(k, cam.MOAT)).clean()
        yield k + "-trace", back, bore(line(k), [a], cam.PTH)
    yield "plane", back, bore(ground, cam.GUARD, cam.PTH)
    rear = bore(plate(cam.PCB, MASK), cam.HOLES, cam.NPTH)
    yield (
        "rear",
        back - MASK,
        bore(rear, [p for v in cam.PADS.values() for p in v], cam.PAD_MASK),
    )


def sections():
    for name, z, shape in sheet():
        (sol,) = shape.Solids()
        assert sol.isValid() and abs(sol.BoundingBox().zmin) < 1e-6
        low = sol.translate((0, 0, z))
        yield 0, name, low
        yield 1, name, low.rotate((0, 0, 0), (0, 1, 0), 180).translate((0, 0, HEIGHT))


def dxf():
    doc = ezdxf.new("R2010", setup=False)
    doc.units = ezdxf.units.MM
    doc.layers.add("SPACER", color=4)
    for radius in [cam.BORE, cam.RIM]:
        doc.modelspace().add_circle((0.0, 0.0), radius, dxfattribs={"layer": "SPACER"})
    file = cam.OUT / "metal-board-spacer.dxf"
    doc.saveas(file)
    loaded = ezdxf.readfile(file)
    assert [e.dxf.radius for e in loaded.modelspace()] == [cam.BORE, cam.RIM]
    assert loaded.units == ezdxf.units.MM


def export(folder):
    cam.OUT.mkdir(exist_ok=True, parents=True)
    dxf()
    items = list(sections())
    name = cam.OUT / "metal-board.step"
    cq.exporters.export(cq.Compound.makeCompound([a for _, _, a in items]), str(name))
    solids = cq.importers.importStep(str(name)).val().Solids()
    assert len(items) == len(solids)
    payload = []
    with (cam.OUT / "metal-board-parts.csv").open("w", newline="") as f:
        w = csv.writer(f)
        w.writerow(
            ["n", "side", "part", "volume_mm3", "z_min_mm", "z_max_mm", "triangles"]
        )
        for i, ((side, key, src), obj) in enumerate(zip(items, solids)):
            assert obj.isValid() and abs(src.Volume() - obj.Volume()) < 1e-6
            bound = obj.BoundingBox()
            assert abs(src.BoundingBox().zmin - bound.zmin) < 1e-6
            v, faces = obj.tessellate(0.002, 0.07)
            verts, idx = np.unique(
                np.round([tuple(p) for p in v], 7), axis=0, return_inverse=True
            )
            payload.append(
                [[side, key], verts.tolist(), idx.flatten()[np.array(faces)].tolist()]
            )
            w.writerow(
                [
                    i,
                    side,
                    key,
                    round(obj.Volume(), 8),
                    round(bound.zmin, 6),
                    round(bound.zmax, 6),
                    len(faces),
                ]
            )
    count = 0
    with (cam.OUT / "metal-board-fit.csv").open("w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["i", "j", "gap_mm", "overlap_mm3"])
        for i, j in combinations(range(len(items)), 2):
            a, b = solids[i], solids[j]
            dist = a.distance(b)
            u = a.intersect(b).Volume() if dist < 1e-7 else 0.0
            assert u < 1e-8, (i, j, u)
            if items[i][0] != items[j][0]:
                assert dist >= HEIGHT - 1e-7
            if {items[i][1], items[j][1]} in [{"glass", k} for k in "QIRO"] and items[
                i
            ][0] == items[j][0]:
                assert abs(dist - cam.PET) < 1e-7
            count += 1
            w.writerow([i, j, round(dist, 7), round(u, 10)])
    folder.mkdir(exist_ok=True, parents=True)
    state = pattern().state(HEIGHT)
    profile = state["points"]
    y = np.linspace(0.0, 1.0, 101) * (len(profile) - 1)
    data = dict(
        parts=payload,
        legend=list(cam.legend()),
        rear=T + cam.PET + P.fr + P.copper * 2 + MASK,
        ink=cam.INK,
        h=HEIGHT,
        form=profile[np.rint(y).astype(int)].tolist(),
    )
    (folder / "board.json").write_text(json.dumps(data, separators=(",", ":")) + "\n")
    print(name, len(items), count)


if __name__ == "__main__":
    export(Path(sys.argv[1]))
