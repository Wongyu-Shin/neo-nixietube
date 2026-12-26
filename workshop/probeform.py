"""Alignment fixture for the unpowered winding pair. Non-metallic parts only.

XY in mm. Z=0 is the marked surface of the lower sheet. Solids representing
the wire packs are clearance envelopes. Wiring, tape, flex and build
tolerances are not included in the collision check.
"""

from itertools import combinations
import json
from pathlib import Path
import sys
import cadquery as cq
import trimesh

from . import PLANS, save
from .pancake import FORM, SKIN, END
from .probereport import DRY, PICK, LOCATIONS, EXTRA
from .stack import export, box, overlaps
from .wire import standard
from .swirlcheck import sheet

LENGTH = 134.0
DEPTH = 78.0
LEG = 10.0
FEET = [(x, y) for x in (-55.0, 55.0) for y in (-28.0, 28.0)]
BOARD = 1.0
GAP = DRY.setback + PICK.above
BUILD = DRY.pitch * DRY.layers
HEIGHT = GAP + BUILD
FLANGE = 1.0
FIT = 0.20


def outer(c):
    return c.bore + c.pitch * c.rows + (2.2 if c.rows == 12 else 2.0)


def disc(r, z, w, hole=0.0):
    section = cq.Workplane("XY").circle(r)
    if hole:
        section = section.circle(hole)
    return section.extrude(w).val().translate((0, 0, z))


def spool(c):
    assert c.pitch * c.layers == BUILD
    r = outer(c)
    a = FLANGE + BUILD
    base = (
        disc(r, 0.0, FLANGE)
        .fuse(disc(FORM, FLANGE, BUILD + FLANGE))
        .cut(disc(3.6, -1.0, a + 3.0))
        .clean()
    )
    # Slide the loose retaining ring over the tube after winding.
    cap = disc(r, a, FLANGE, FORM + FIT)
    winding = disc(c.bore + c.pitch * c.rows + SKIN / 2.0, FLANGE, BUILD, FORM + 0.01)
    return {"base": base, "cap": cap, "pack": winding}


def at(source, q, z):
    r = list(source.items())
    for label, part in r:
        if z > 0:
            part = part.rotate((0, 0, 0), (0, 0, 1), 180)
        yield ("upper-" if z else "lower-") + label, part.translate((q, 0, z))


def deck(z):
    return box(0, 0, z - BOARD / 2, LENGTH, DEPTH, BOARD)


def assembly(items, x, y, extra):
    h = HEIGHT + extra
    yield "lower", deck(0)
    yield from at(items[0], x, 0.0)
    for i, (u, v) in enumerate(FEET):
        yield "spacer-" + str(i), box(u, v, (h - BOARD) / 2, LEG, LEG, h - BOARD)
    yield "upper", deck(h)
    yield from at(items[1], y, h)


def check(items):
    checks = []
    for x, extra in zip(LOCATIONS, EXTRA):
        for y in (10.0, -10.0):
            data = list(assembly(items, x, y, extra))
            if not checks:
                export("probe", data)
            pairs = 0
            for (a, p), (b, q) in combinations(data, 2):
                pairs += 1
                if overlaps(p.BoundingBox(), q.BoundingBox()):
                    assert p.intersect(q).Volume() < 1e-7, (a, b)
            sol = dict(data)
            height = sol["upper-pack"].BoundingBox().zmin - sol["lower-pack"].BoundingBox().zmax
            assert abs(height - (GAP + extra)) < 1e-6
            clearance = sol["upper"].distance(sol["lower-base"])
            assert abs(clearance - (height - FLANGE - BOARD - FLANGE)) < 1e-6
            checks.append([x, y, extra, height, len(data), pairs, clearance])
    sheet(
        "probe-fit",
        "lower_x_mm upper_x_mm raised_mm gap_mm parts pairs above_former_mm",
        standard(checks),
    )
    return checks


def main(path):
    items = spool(DRY), spool(PICK)
    checks = check(items)
    meshes = {}
    volumes = []
    for c, src in zip((DRY, PICK), items):
        parts = []
        for key in ("base", "cap"):
            item = src[key]
            verts, faces = item.tessellate(0.008, 0.075)
            meshes[key + str(c.turns)] = [standard([[p.x, p.y, p.z] for p in verts]), faces]
            # Put both pieces face down on the print bed.
            part = item.translate(
                (0 if key == "base" else 2 * outer(c) + 4, 0, -item.BoundingBox().zmin)
            )
            parts.append(part)
        group = cq.Compound.makeCompound(parts)
        target = PLANS / f"probe-{c.turns}.stl"
        cq.exporters.export(group, str(target), tolerance=0.01, angularTolerance=0.07)
        mesh = trimesh.load(target)
        assert mesh.is_volume and mesh.is_watertight
        assert len(mesh.split()) == 2
        assert abs(mesh.volume / group.Volume() - 1.0) < 0.001
        volumes.append(mesh.volume / 1000)
    (path / "probeform.json").write_text(json.dumps(meshes))
    summary = dict(
        height=HEIGHT,
        board=BOARD,
        flange=FLANGE,
        build=BUILD,
        legs=FEET,
        width=LENGTH,
        depth=DEPTH,
        checks=checks,
        volumes=volumes,
        fit=FIT,
        former=2 * FORM,
        retainer=2 * (FORM + FIT),
        exit=END,
        diameters=[2 * outer(c) for c in (DRY, PICK)],
    )
    save("probeForm", standard(summary))
    print(standard(summary))


if __name__ == "__main__":
    main(Path(sys.argv[1]))
