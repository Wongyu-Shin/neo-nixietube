"""Atmospheric coil and witness jig only. X front coil axis; Z up.
No glass, vacuum parts or pressure rating are represented by these files.
"""

from itertools import combinations
from math import pi, hypot
import cadquery as cq
import trimesh
from .column import C
from .witness import Loop
from .swirlcheck import sheet as csv
from .stack import export, box
from .wire import standard
from . import PLANS, save


def round_block(x, depth, w, h, r):
    return (
        cq.Workplane("YZ").rect(w, h).extrude(depth).edges("|X").fillet(r).val().translate((x, 0, 4.5))
    )


def bobbin():
    # Pack inner section 10 x 11, outer 22 x 23. Opening allows a removable key.
    head = round_block(12.0, 0.5, 23.2, 24.2, 4.4)
    bore = round_block(11.0, 14.0, 7.0, 8.0, 1.0)
    core = round_block(12.0, 11.8, 10.0, 11.0, 1.8)
    shell = core.fuse(head).cut(bore).clean()
    cap = round_block(23.3, 0.5, 23.2, 24.2, 4.4).cut(round_block(23.0, 1.0, 10.3, 11.3, 1.95))
    # First and last turns both exit through the outboard flange.
    cap = cap.cut(box(23.55, 0.0, 14.5, 1.1, 3.5, 11.0))
    pack = round_block(12.5, 10.8, 22.0, 23.0, 7.8).cut(core)
    return shell, cap.clean(), pack.clean()


def pin():
    # One removable radial key with an anti-rotation flat foot, outside the outer cheek.
    a = round_block(12.5, 15.5, 6.6, 7.6, 0.8)
    return a.fuse(box(27.0, 0.0, -0.3, 5.0, 10.0, 14.6)).clean()


def base():
    return cq.Workplane("XY").circle(34.0).circle(11.7).extrude(3.0).val().translate((0, 0, -10.6))


def platform(spacer=False):
    h = 4.0 if spacer else 6.0
    z = -10.6 + h / 2
    s = box(0.0, 55.0, z, 32.0, 40.0, h)
    for x in (-10.0, 10.0):
        s = s.cut(cq.Solid.makeCylinder(1.8, h + 2, (x, 65.0, -11.6)))
    if not spacer:
        s = s.cut(box(0.0, 41.0, z, 6.4, 8.4, h + 2))
    return s.clean()


# The outline is also the 1:1 pattern if the arm is cut from a sheet.
OUTLINE = [
    (-3.0, 45.0),
    (29.0, 45.0),
    (37.0, 37.0),
    (37.0, -10.6),
    (45.0, -10.6),
    (45.0, 49.0),
    (-3.0, 49.0),
]


def arm():
    a = cq.Workplane("YZ").polyline(OUTLINE).close().extrude(6.0).val().translate((-3.0, 0.0, 0.0))
    return a.cut(cq.Solid.makeCylinder(0.8, 6.0, (0.0, 0.0, 44.0))).clean()


def support(steps=0):
    assert steps in range(4)
    offset = (0.0, 0.0, steps * 4.0)
    return [("foot", platform().translate(offset)), ("arm", arm().translate(offset))] + [
        ("shim-" + str(i + 1), platform(True).translate((0.0, 0.0, i * 4.0))) for i in range(steps)
    ]


def form():
    # Open form, slides out of six in-hand turns. Corner radius on the form
    # is 1.75 rather than the 2.0 mm radius measured at the wire centre.
    return round_block(0.0, 4.0, 13.5, 15.5, 1.75).translate((0, 0, -4.5))


def loop():
    # Conservative envelope includes tape and a small winding placement allowance.
    return round_block(-2.0, 4.0, 15.0, 17.0, 2.5).cut(round_block(-3.0, 6.0, 13.0, 15.0, 1.5))


def rotate(x, n):
    return x.rotate((0, 0, 0), (0, 0, 1), 90 * n)


def objects():
    pieces = []
    for i, key in enumerate(("east", "north", "west", "south")):
        for name, shape in zip(["former", "flange", "pack", "peg"], [*bobbin(), pin()]):
            pieces.append((key + "-" + name, rotate(shape, i)))
    return [*pieces, ("seat", base()), ("rotor-envelope", loop())]


def write_stls():
    # Print each separate former flat on its flange. The key is flat along Y.
    for name, s in [
        ("former", bobbin()[0]),
        ("lid", bobbin()[1]),
        ("post", pin()),
        ("wind-loop", form()),
        ("arm", arm()),
        ("foot", platform()),
        ("shim", platform(True)),
        ("seat", base()),
    ]:
        if name not in ("seat", "post", "foot", "shim"):
            s = s.rotate((0, 0, 0), (0, 1, 0), -90.0)
        if name == "post":
            s = s.rotate((0, 0, 0), (1, 0, 0), 90.0)
        s = s.translate((0, 0, -s.BoundingBox().zmin))
        loc = PLANS / f"spin-{name}.stl"
        cq.exporters.export(s, str(loc), tolerance=0.015, angularTolerance=0.09)
        a = trimesh.load(loc)
        assert a.is_watertight and a.is_volume and abs(a.volume / s.Volume() - 1.0) < 0.001, (
            name,
            a.volume,
            s.Volume(),
        )


def build():
    parts = objects()
    d = export("spin", parts)
    body = [s for _, s in parts[:-1]]
    # Check an entire turn with a swept *cylinder*, independent of angular samples.
    radius = hypot(2.0, 7.5)
    swept = cq.Workplane("XY").circle(radius).extrude(17).val().translate((0, 0, -4.0))
    gap = min(s.distance(swept) for s in body)
    rows = [[a, c, b.distance(d)] for (a, b), (c, d) in combinations(parts, 2)]
    csv("spin-gaps", "from to gap_mm", rows)
    assert gap > 4.0 and d["pairs"] == 153
    write_stls()
    levels = []
    for k in range(4):
        more = support(k)
        raised = parts[:-1] + [("rotor-envelope", loop().translate((0, 0, k * 4)))] + more
        if k == 3:
            info = export("spin-lift", raised)
            assert info["count"] == 23 and info["pairs"] == 253
        env = swept.translate((0, 0, k * 4))
        sweep_gap = min(s.distance(env) for s in body + [v for _, v in more])
        fixed_gap = min(s.distance(v) for s in body for _, v in more)
        assert sweep_gap > 4 and fixed_gap > 0.99
        # Static downward load on the hook, uniform SOLID support. Not a safety rating.
        bearing = 35.0
        plastic_moment = sum((v.Center().y - bearing) * v.Volume() for _, v in more[:2])
        tip_g = plastic_moment * 1.2e-3 / bearing
        levels.append([k, 12.1 + k * 4, sweep_gap, fixed_gap, tip_g])
    csv("spin-lift", "shims center_mm sweep_gap_mm fixed_gap_mm tipping_g_at_1p2g_cm3", levels)
    extra = dict(
        gap=gap,
        levels=levels,
        radius=radius,
        copper=C.length * 4 + Loop().length,
        packvol=bobbin()[2].Volume(),
        wirevol=pi * 0.25**2 * C.length * 1000,
    )
    print(d["count"], d["pairs"], extra, flush=True)
    save("rig", standard(dict(**d, **{k: v for k, v in extra.items() if k != "gap"}, sweep=gap)))


if __name__ == "__main__":
    build()


def mesh(path):
    # Keep the rounded bore, key and through slot identical to the STEP solids.
    import json
    from pathlib import Path

    data = {}
    for key, s in [
        ("former", bobbin()[0]),
        ("lid", bobbin()[1]),
        ("pack", bobbin()[2]),
        ("post", pin()),
        ("seat", base()),
        ("loop", loop()),
        ("arm", arm()),
        ("foot", platform()),
        ("shim", platform(True)),
    ]:
        vertices, faces = s.tessellate(0.01, 0.09)
        data[key] = [standard([[p.x, p.y, p.z] for p in vertices]), faces]
    (Path(path) / "cradle.json").write_text(json.dumps(data))
