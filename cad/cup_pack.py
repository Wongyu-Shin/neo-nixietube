"""Opposed pass-through pickup, drive and sample envelopes.

z is vertical. All parts have millimetre coordinates. The teeth, small
fasteners, joints, preload and fine positioning before detachment are
interfaces to be specified, not asserted to have been manufactured.
"""

import argparse
from dataclasses import dataclass
import json
from math import pi
from pathlib import Path
from itertools import combinations

import cadquery as cq
import trimesh

from sim.cup_shape import LAB, Tubes, profile, volume
from sim.cup_files import save, table
from .rail_pack import Body, box, roundbox, convert, export, entry, verify_step

T = Tubes(exposed=26.0)
TRACK = 32.0
R = 20.0 / pi
AX = 190.0
W = 6.0
TH = 1.4
LENGTH = 4 * AX + 2 * pi * R
Y = 23.0
GUIDE = 25.5
FREE = 90.0
EDGE = 100.0
BEARING = 3.004
PAL = dict(
    base=0x253549,
    foot=0x3D475A,
    guide=0xFFC878,
    holder=0x248F88,
    tube=0xB3EEFF,
    drop=0xECF4FF,
    channelB=0xFB8850,
    channelA=0x60BFF8,
    wire=0xFBC25A,
    shield=0xA4ADBE,
    spacer=0xECEADB,
    belt=0x3E393F,
    gold=0xBE8540,
    clamp=0xD9A55E,
    hub=0x899194,
    shank=0x677C8D,
    film=0xFEBC79,
)
P = profile() + [0.0, T.offset]
START = {-1: T.thickness - T.offset, 1: P[-1, 1] + T.tape + T.thickness}


@dataclass
class Part(Body):
    side: int = 0  # ±1 for translating bodies, 0 for fixed or revolving parts


def barrel(r, z0, z1, ri=0.0, x=0.0, y=0.0):
    a, b = sorted((z0, z1))
    obj = cq.Solid.makeCylinder(r, b - a, (x, y, a))
    return (
        obj.cut(cq.Solid.makeCylinder(ri, b - a + 2.0, (x, y, a - 1)))
        if ri > 0
        else obj
    )


def head():
    metal = (
        cq.Workplane("XZ")
        .polyline([tuple(q) for q in P] + [(0.0, P[-1, 1])])
        .close()
        .revolve(360, (0, 0), (0, 1))
        .val()
    )
    yield Part("lake", "drop", metal, 1)
    top = P[-1, 1]
    yield Part("adhesive", "film", barrel(T.holder, top, top + T.tape), 1)
    yield Part("crown", "tube", barrel(T.holder, top + T.tape, START[1]), 1)
    yield Part("disc", "tube", barrel(T.glass, -START[-1], T.offset), -1)


def pickup(s):
    tag = "G" if s == -1 else "M"

    def ring(name, group, r0, r1, a, b):
        return Part(tag + name, group, barrel(r1, a * s, b * s, r0))

    yield ring("Front", "shield", T.bore, T.body, T.start, T.collar)
    yield ring("Back", "shield", T.bore, T.body, T.rear, T.end)
    yield ring("Cap", "shield", T.body, T.shield, T.start, T.start + 1)
    yield ring("End", "shield", T.body, T.shield, T.end - 1, T.end)
    yield ring(
        "Sense",
        "channelA" if s == -1 else "channelB",
        T.bore,
        T.body,
        T.pickup,
        T.pickup + T.width,
    )
    for i, (a, b) in enumerate(T.seats):
        yield ring("Seat" + str(i), "spacer", T.body, T.shield, a, b)

    # A grounded coaxial feedthrough into the cavity. The inner wire
    # contacts the pickup's outer radius, the shield stops clear of it.
    def toward(r, b):
        return cq.Solid.makeCylinder(r, b + 17.0, (-17, 0, s * T.center), (1, 0, 0))

    shell = ring("Outer", "shield", T.shield, T.outer, T.start, T.end)
    shell.shape = shell.shape.cut(toward(1.15, -5.5))
    yield shell
    yield Part(tag + "Sheath", "shield", toward(1.15, -5.8).cut(toward(0.70, -4.5)))
    yield Part(tag + "Liner", "spacer", toward(0.70, -5.2).cut(toward(0.15, -4.5)))
    yield Part(tag + "Lead", "wire", toward(0.15, -3.5).cut(barrel(T.body, -90, 90)))
    for i, a in enumerate((15, 85)):
        bracket = roundbox(0, 12.75, s * a - 3, 21.0, 45.5, 6.0, 1.65)
        yield Part(
            tag + "Support" + str(i), "base", bracket.cut(barrel(T.outer, -105, 105))
        )


def column(s):
    tag = "G" if s == -1 else "M"
    a = START[s] * s
    b = a + T.exposed * s
    face = b + FREE * s
    mid = face + 5 * s
    floor = mid - 10
    yield Part(tag + "Silica", "tube", barrel(T.post, a, b), s)
    yield Part(tag + "Chuck", "shank", barrel(T.chuck, b, b + 100 * s), s)
    rail = roundbox(0, GUIDE, floor, 32.0, 13.0, 20.0, 1.5)
    for i, x in enumerate((-11.0, 11.0)):
        yield Part(
            tag + "Track" + str(i), "hub", barrel(3, EDGE * s, 188 * s, x=x, y=GUIDE)
        )
        rail = rail.cut(barrel(4.0, floor - 2.0, floor + 22.0, x=x, y=GUIDE))
        yield Part(
            tag + "Bush" + str(i),
            "gold",
            barrel(4.0, floor, floor + 20.0, BEARING, x, GUIDE),
            s,
        )
    for i, z in enumerate((EDGE, 183.0)):
        end = roundbox(0, 28.25, s * (z + 2.5) - 2.5, 34.0, 14.5, 5.0, 1.0)
        for x in (-11.0, 11.0):
            end = end.cut(barrel(3, -192, 192, x=x, y=GUIDE))
        yield Part(tag + "Endblock" + str(i), "holder", end)
    yield Part(tag + "Saddle", "holder", rail, s)
    fork = roundbox(0, 7.5, mid - 5.0, 10.0, 23.0, 10.0, 1.4).cut(
        barrel(T.chuck, -190.0, 190.0)
    )
    yield Part(tag + "Fork", "clamp", fork, s)
    lane = TRACK - R * s
    arm = box((5.0 + lane + 2.0) / 2.0, 16.0, mid - 4.0, lane - 3.0, 6.0, 8.0)
    grip = box(lane, 24.5, mid - 4.0, 4.0, 11.0, 8.0).cut(
        box(lane, Y, mid - 6, TH, W, 12.0)
    )
    yield Part(tag + "Arm", "holder", arm, s)
    yield Part(tag + "Grip", "clamp", grip, s)


def wheel(r, x, y, z, d):
    return cq.Solid.makeCylinder(r, d, (x, y, z), (0, 1, 0))


def frame():
    yield Part("foot", "foot", roundbox(10, 15, -218, 110, 100, 12.0, 7.0))
    yield Part("sole", "base", roundbox(10, 15, -206, 106, 96, 2.0, 7.0))
    yield Part("web", "base", roundbox(11.5, 38.75, -204, 73.0, 6.5, 408.0, 1.0))
    outer = R + TH / 2
    inner = R - TH / 2
    sides = []
    for s in (-1, 1):
        tag = "G" if s == -1 else "M"
        z = s * AX

        def rim(r, y=Y - W / 2, d=W):
            return wheel(r, TRACK, y, z, d)

        shaft = rim(2.5, 14.0, 21.5)
        yield Part(tag + "Axle", "hub", shaft)
        for i, y in enumerate((19.0, 26.0)):
            yield Part(tag + "Flange" + str(i), "gold", rim(7.9, y, 1.0).cut(shaft))
        yield Part(tag + "Wheel", "hub", rim(inner).cut(shaft))
        half = (
            rim(outer)
            .cut(rim(inner))
            .intersect(box(TRACK, Y, z + (s - 1) * 6.0, 20.0, 9.0, 12.0))
        )
        sides.extend([half, box(TRACK + s * R, Y, -AX, TH, W, 2 * AX)])
    yield Part("loop", "belt", sides[0].fuse(*sides[1:]).clean())


def all_parts():
    yield from frame()
    yield from head()
    for s in (-1, 1):
        yield from pickup(s)
        yield from column(s)


def sweep(p):
    """Keep an outer envelope for the non-prismatic drop. Each other
    translated body has a constant section along its entire travel."""
    z = p.side * T.stroke
    sh = p.shape
    if p.key == "lake":
        return barrel(T.holder, P[0, 1], P[-1, 1] + z)
    bb = sh.BoundingBox()
    start = bb.zmin if p.side > 0 else bb.zmax
    bottom = [
        f
        for f in sh.Faces()
        if f.BoundingBox().zlen < 1.0e-5 and abs(f.Center().z - start) < 1.0e-5
    ]
    assert len(bottom) == 1, p.key
    end = bottom[0]
    assert abs(end.Area() * bb.zlen / sh.Volume() - 1.0) < 1.0e-6, p.key
    return cq.Solid.extrudeLinear(
        end.outerWire(), end.innerWires(), (0.0, 0.0, p.side * bb.zlen + z)
    )


def swept_tests(parts):
    solids = {p.key: sweep(p) if p.side else p.shape for p in parts}
    bounds = {k: v.BoundingBox() for k, v in solids.items()}
    total, check = 0, 0
    for a, b in combinations(parts, 2):
        # Same rigid subassembly or fixed envelopes were already checked.
        if a.side == b.side:
            continue
        total += 1
        x, y = bounds[a.key], bounds[b.key]
        if all(
            min(getattr(p, dim + "max") for p in (x, y))
            - max(getattr(p, dim + "min") for p in (x, y))
            > 1.0e-6
            for dim in "xyz"
        ):
            check += 1
            overlap = solids[a.key].intersect(solids[b.key]).Solids()
            assert sum(abs(o.Volume()) for o in overlap) < 1.0e-8, (a.key, b.key)
    return total, check, solids


def inspect(parts):
    cnt, tests, solids = verify_step(parts, LAB / "metal-cups-cell.step")
    assert abs(solids["lake"].Volume() / volume(P) - 1.0) < 1.0e-7
    assert abs(solids["loop"].Volume() / (LENGTH * W * TH) - 1) < 1.0e-7
    pairs, checks, bounds = swept_tests(parts)
    gaps = {}
    for k, a, b, dim in [
        ("separation", "lake", "disc", P[0, 1] - T.offset),
        ("upper", "crown", "MSense", T.bore - T.holder),
        ("lower", "disc", "GSense", T.bore - T.glass),
        ("shank", "MChuck", "MBack", T.bore - T.chuck),
        ("back", "GSaddle", "GEndblock1", 1.5),
        ("guide", "MBush0", "MTrack0", BEARING - 3.0),
        ("arm", "GArm", "loop", 1.0),
        ("gap", "GFront", "GSense", 0.5),
    ]:
        value = bounds[a].distance(bounds[b])
        assert abs(value - dim) < 1.0e-5, (a, b, value, dim)
        gaps[k] = round(value, 6)
    return dict(
        pairs=cnt,
        tests=tests,
        swept=pairs,
        checks=checks,
        gaps=gaps,
        length=LENGTH,
        radius=R,
        belt=TRACK,
        z=AX,
        stroke=T.stroke,
        movers={p.key: p.side for p in parts if p.side},
    )


def main(work):
    parts = list(all_parts())
    LAB.mkdir(exist_ok=True, parents=True)
    stats = inspect(parts)
    print("Solids", len(parts), stats, flush=True)
    bodies = []
    split = []
    scene = trimesh.Scene()
    slices = trimesh.Scene()
    subset = {}
    mapping = {}
    cols = []
    for p in parts:
        v = convert(p)
        export(scene, mapping, v, p.key, p.group, PAL)
        bodies.append(entry(p.key, p.group, v))
        a, b = v.bounds
        cols.append(
            dict(
                part=p.key,
                group=p.group,
                direction=p.side,
                xmin_mm=a[0],
                xmax_mm=b[0],
                ymin_mm=a[1],
                ymax_mm=b[1],
                zmin_mm=a[2],
                zmax_mm=b[2],
                volume_mm3=p.shape.Volume(),
                relative_error=v.volume / p.shape.Volume() - 1,
            )
        )
        if p.key[1:] in {
            "Outer",
            "Cap",
            "Front",
            "Back",
            "End",
            "Sense",
            "Seat0",
            "Seat1",
            "Support0",
            "Support1",
        }:
            sub = p.shape.intersect(box(0, 28, -120, 40, 56, 240))
            sliced = convert(Part(p.key, p.group, sub))
            split.append(entry(p.key, p.group, sliced))
            export(slices, subset, sliced, p.key, p.group, PAL)
    dest = LAB.parent / "optics/cups-cell.glb"
    dest.parent.mkdir(parents=True, exist_ok=True)
    for model, path, groups in [
        (scene, dest, mapping),
        (slices, dest.with_name("cups-cuts.glb"), subset),
    ]:
        model.export(str(path))
        check = trimesh.load_scene(path)
        assert set(groups) == set(check.geometry)
        assert all(obj.is_volume for obj in check.geometry.values())
        print(path, path.stat().st_size, flush=True)
    if work:
        work.mkdir(parents=True, exist_ok=True)
        for kind, records in [("cell", bodies), ("cuts", split)]:
            (work / ("cups-" + kind + ".json")).write_text(json.dumps(records))
        (work / "movers.json").write_text(json.dumps(stats["movers"]))
    save("pack", dict(**stats, parts=mapping, colors=PAL))
    table("parts", cols)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("dir", nargs="?", type=Path)
    main(parser.parse_args().dir)
