"""Open dry test fixture. X is the horizontal axis, Z up, metres in dynamics
and millimetres here. The former and the hanging object are never joined.
This fixture has no accommodation for a pressure vessel.
"""

from itertools import combinations
from pathlib import Path
import json
import cadquery as cq
import trimesh
from .stack import box, export
from . import PLANS
from .wire import standard

H = 40.0
GAPS = (6, 8, 10, 12)


def disk(x, t, r, hole=0):
    plate = cq.Workplane("YZ").circle(r)
    if hole:
        plate = plate.circle(hole)
    return plate.extrude(t).val().translate((x, 0, H))


def cheeks(inner, outer, primary):
    # The free end of the sleeve registers the separate cheek. Leave a
    # radial notch in the rear cheek for the inside turn and its lead.
    root = disk(-3.1, 1.6, outer, inner - 1.6)
    if primary:
        root = root.fuse(box(-2.3, 0, 13.25, 1.6, 22, 26.5))
    root = root.cut(box(-2.3, 0, H + inner + 9, 2, 1.8, 18.3))
    sleeve = disk(-1.5, 4.2, inner, inner - 1.6)
    root = root.fuse(sleeve).clean()
    lid = disk(1.5, 1.2, outer, inner + 0.20)
    if not primary:
        # Two opposing through-notches on each cheek allow ties to pass.
        for sign in (-1, 1):
            notch = box(0, sign * (inner + 4.5), H, 8, 9, 3)
            root = root.cut(notch).clean()
            lid = lid.cut(notch).clean()
    return root, lid


def foot():
    # Acrylic/wood block equivalent. Slide upright into the slot from above.
    return box(-17, 0, 4, 34, 25.4, 8).cut(box(-2.3, 0, 4, 2.0, 22.4, 10)).clean()


def drive():
    back, front = cheeks(12, 24.3, True)
    return dict(back=back, cheek=front, foot=foot(), coil=disk(-1.5, 3, 22.2, 12))


def target():
    # Endpoints of the 150 mm suspension lines share an x coordinate.
    return dict(ring=disk(-1.5, 3, 17.4, 15), flag=box(0, -17.46, H, 4, 0.12, 9))


def frame():
    block = box(0, 39, 6, 72, 26, 12)
    arm = box(0, 39, 107, 11, 11, 190)
    over = box(0, 14, 205.5, 11, 61, 7)
    stand = block.fuse(arm, over).clean()
    for y in (-8.1, 8.1):
        port = cq.Workplane("XY").circle(0.75).extrude(10).val().translate((0, y, 201))
        stand = stand.cut(port)
    ans = {"support": stand.clean()}
    for sign, i in [(-1, "left"), (1, "right")]:
        x = 20 * sign
        stand = box(x, -19.02, 2, 10, 9, 4).fuse(box(x, -17.0, 25, 7.5, 0.8, 42)).clean()
        ans[i] = stand
        ans[i + "-ink"] = box(x, -17.46, H, 7, 0.12, 9)
    return ans


def offset(d, flip=False):
    fixed = frame()
    for key, o in drive().items():
        obj = o.translate((-d, 0, 0))
        if flip:
            obj = obj.rotate((0, 0, 0), (0, 0, 1), 180)
        fixed[key] = obj
    return fixed


def screen():
    passing = []
    for gap in GAPS:
        for flip in (False, True):
            stat = offset(gap, flip)
            witness = target()
            near = min(q.distance(t) for q in stat.values() for t in witness.values())
            assert near > 1.2 and abs(near - (gap - 2.7 - 2.0)) < 0.03
            clash = 0
            parts = {**stat, **witness}
            for a, b in combinations(parts, 2):
                if parts[a].distance(parts[b]) < 0.0001:
                    assert parts[a].intersect(parts[b]).Volume() < 1e-7, (a, b, gap)
                    clash += 1
            passing.append((gap, int(flip), near, len(parts), clash))
    return passing


def stl(label, solid, flat=True):
    printed = solid.rotate((0, 0, 0), (0, 1, 0), -90) if flat else solid
    center = printed.Center()
    printed = printed.translate((-center.x, -center.y, -printed.BoundingBox().zmin))
    filename = PLANS / f"swing-{label}.stl"
    cq.exporters.export(printed, str(filename), tolerance=0.01, angularTolerance=0.07)
    mesh = trimesh.load(filename)
    assert mesh.is_volume and mesh.is_watertight and abs(mesh.volume / solid.Volume() - 1) < 0.001
    return filename


def run(path):
    from .swirlcheck import sheet

    placed = {**offset(8), **target()}
    assert all(len(q.Solids()) == 1 for q in placed.values())
    summary = export("swing", list(placed.items()))
    assert summary["count"] == 11
    results = screen()
    sheet(
        "swing-clearance", "separation_mm right min_clearance_at_rest_mm parts touching_pairs", results
    )
    print(summary, results)
    pieces = drive()
    for name in ("back", "cheek", "foot"):
        stl(name, pieces[name], name != "foot")
    former = cheeks(15, 20, False)
    for name, q in zip(("form", "cap"), former):
        stl(name, q)
    data = {}
    for key, shape in {**frame(), **drive(), **target(), "form": former[0], "cap": former[1]}.items():
        vertices, faces = shape.tessellate(0.012, 0.075)
        data[key] = [standard([[p.x, p.y, p.z] for p in vertices]), faces]
    (path / "stand.json").write_text(json.dumps(data, separators=(",", ":")))


if __name__ == "__main__":
    import sys

    run(Path(sys.argv[1]))
