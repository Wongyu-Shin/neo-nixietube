"""Atmospheric witness only. Z up, origin at the nominal ferrite tips.

A dummy post replaces each rod for the air-core reference. The lower slot
in the washer and the free space below it are for both leads. The decorative
sleeve is a separate paper model, never a load-bearing part.
"""

from itertools import combinations
from math import hypot
import json
from pathlib import Path
import cadquery as cq
import trimesh
from . import PLANS, save
from .stack import box, export
from .cradle import rotate, loop, form
from .wire import standard
from .witness import Loop
from .poleprobe import COIL, GAPS
from .swirlcheck import sheet

BASE = -28.0
CENTER = COIL.offset
STEPS = (2.0, 3.0, 4.0)
PROFILE = [
    (-3.0, 49.0),
    (30.0, 49.0),
    (37.0, 42.0),
    (37.0, BASE),
    (45.0, BASE),
    (45.0, 53.0),
    (-3.0, 53.0),
]


def disk(r, lo, hi, bore=0.0, x=CENTER, y=0.0):
    p = cq.Workplane("XY").circle(r)
    if bore:
        p = p.circle(bore)
    return p.extrude(hi - lo).val().translate((x, y, lo))


def station():
    spool = disk(8.5, -1.6, 0.8).fuse(disk(5.6, -13.0, -1.6)).cut(disk(5.1, -14.0, 0.0)).clean()
    cheek = disk(8.5, -12.15, -11.35, 5.75).cut(box(CENTER + 7.1, 0.0, -11.75, 4.0, 2.3, 2.0)).clean()
    return {
        "spool": spool,
        "washer": cheek,
        "turns": disk(8.0, -11.2, -1.6, 5.6),
        "rod": disk(COIL.radius, -COIL.length, 0.0),
    }


def seat():
    plate = disk(30.0, BASE, -25.4, x=0.0)
    boss = disk(6.5, -25.4, -15.4, 5.1)
    for k in range(4):
        plate = plate.fuse(rotate(boss, k))
    return plate.clean()


def platform(h, foot=False):
    p = box(0.0, 54.0, BASE + h / 2.0, 32.0, 42.0, h)
    for i in (-10.0, 10.0):
        p = p.cut(disk(1.8, BASE - 1, BASE + h + 1, x=i, y=65.0))
    if foot:
        p = p.cut(box(0.0, 41.0, BASE + 3.0, 6.4, 8.4, 8.0))
    return p.clean()


def upright():
    p = cq.Workplane("YZ").polyline(PROFILE).close().extrude(6.0).val().translate((-3.0, 0.0, 0.0))
    return p.cut(disk(0.8, 48.0, 54.0, x=0.0)).clean()


def parts():
    return dict(
        **station(),
        seat=seat(),
        arm=upright(),
        foot=platform(6.0, True),
        **{f"plate{j}": platform(s) for j, s in enumerate(STEPS)},
    )


def assembly(p, step):
    items = [("seat", p["seat"])]
    for k, pos in enumerate(("east", "north", "west", "south")):
        items.extend((pos + "-" + key, rotate(p[key], k)) for key in station_names())
    height = 0.0
    for j in range(step):
        key = f"plate{j}"
        items.append((key, p[key].translate((0.0, 0.0, height))))
        height += STEPS[j]
    items.extend((key, p[key].translate((0.0, 0.0, height))) for key in ("foot", "arm"))
    assert 3.0 + height == GAPS[step]
    # A 17 mm envelope around a 16 mm centre-line height.
    items.append(("rotor-envelope", loop().translate((0.0, 0.0, GAPS[step] + 8.0 - 4.5))))
    return items


def station_names():
    return ("rod", "spool", "turns", "washer")


def meshes(p, path):
    data = {}
    for key, solid in p.items():
        verts, faces = solid.tessellate(0.008, 0.075)
        data[key] = [standard([[v.x, v.y, v.z] for v in verts]), faces]
    (Path(path) / "poleparts.json").write_text(json.dumps(data))


def prints(p):
    volumes = {}
    for key, solid in p.items():
        if key == "turns":
            continue
        if key == "spool":
            solid = solid.rotate((0, 0, 0), (1, 0, 0), 180.0)
        elif key == "arm":
            solid = solid.rotate((0, 0, 0), (0, 1, 0), -90.0)
        bb = solid.BoundingBox()
        solid = solid.translate((-solid.Center().x, -solid.Center().y, -bb.zmin))
        filename = PLANS / ("rod-" + ("dummy" if key == "rod" else key) + ".stl")
        cq.exporters.export(solid, str(filename), tolerance=0.01, angularTolerance=0.07)
        mesh = trimesh.load(filename)
        assert mesh.is_watertight and mesh.is_volume
        assert abs(mesh.volume / solid.Volume() - 1.0) < 0.001, key
        volumes[key] = float(mesh.volume)
    return volumes


def run(path):
    p = parts()
    meshes(p, path)
    volumes = prints(p)
    rows = []
    checks = []
    for k, d in enumerate(GAPS):
        items = assembly(p, k)
        if k == 3:
            info = export("rod-witness", items)
        radius = hypot(2.0, 7.5)
        envelope = disk(radius, d - 0.5, d + 16.5, x=0.0)
        clearance = min(q.distance(envelope) for _, q in items[:-1])
        assert abs(clearance - (d - 1.3)) < 1.0e-5
        collisions = 0
        for (a, s), (b, t) in combinations(items, 2):
            distance = s.distance(t)
            if distance < 1.0e-6:
                volume = s.intersect(t).Volume()
                assert volume < 1.0e-6, (a, b)
                collisions += 1
            rows.append([d, a, b, distance])
        checks.append([d, len(items), len(items) * (len(items) - 1) // 2, collisions, clearance])
    # Equal to the previous dry rig's winding mandrel.
    assert abs(form().BoundingBox().ylen - 13.5) < 1.0e-5
    sheet("rod-gaps", "tip_to_bottom_turn_mm part_a part_b clearance_mm", rows)
    sheet("rod-solid", "tip_to_bottom_turn_mm items pairs touching swept_clearance_mm", checks)
    default = sum((4 if k in station_names() else 1) * v for k, v in volumes.items() if k != "rod")
    print(checks, "wire m", 4 * COIL.copper + Loop().length, flush=True)
    save(
        "rodParts",
        standard(
            dict(
                parts=info["count"],
                offset=CENTER,
                wire=COIL.copper * 4 + Loop().length,
                perCoil=COIL.copper,
                check=checks,
                volumes=volumes,
                plastic=default * 0.001,
            )
        ),
    )


if __name__ == "__main__":
    import sys

    run(Path(sys.argv[1]))
