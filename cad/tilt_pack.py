"""Dry two-colour calibration bench. All CAD dimensions are millimetres.

+z towards the moving plate, −y out of the mounting panel. Optical
elements are mounting envelopes. Lens powers and principal planes are
specified separately. No liquid-metal cartridge or high-voltage hardware.
"""

import argparse
import json
from dataclasses import dataclass
from itertools import combinations
from math import atan2, degrees, sqrt
from pathlib import Path

import cadquery as cq
import numpy as np
import trimesh
from sim.tilt_bench import LEG, View
from sim.tilt_runs import LAB, write, store

GROUND = -0.700
BOND = 0.020
ITO = 0.000020
PI = 0.000050
LC = 0.010
FRONT = 0.155
HOIST = 0.100
ROOT = 2 * PI + LC + FRONT
YBACK = 28.0

PAINT = {
    "slide": (0xBDE9F5, 0.07, 0.26),
    "prism": (0x83DDF4, 0.04, 0.28),
    "seat": (0x2D3B4C, 0.68, 1.0),
    "clear": (0x87BEE7, 0.14, 0.17),
    "pi": (0xB1DABA, 0.25, 0.32),
    "liquid": (0x7F85FA, 0.2, 0.42),
    "plus": (0xFB904B, 0.48, 1.0),
    "minus": (0x55C6D6, 0.48, 1.0),
    "chip": (0x8D4BAC, 0.24, 1.0),
    "substrate": (0x0D6262, 0.21, 1.0),
    "board": (0x212931, 0.45, 1.0),
    "rim": (0xA5B1BB, 0.92, 1.0),
    "cal": (0xDDB46D, 0.65, 1.0),
    "lens": (0x78CDFF, 0.10, 0.47),
    "A": (0xFF8837, 0.65, 1.0),
    "B": (0xEACA50, 0.55, 1.0),
    "shade": (0x1B2430, 0.1, 0.7),
    "emit": (0xFFF5C4, 0.25, 1.0),
    "wax": (0x795344, 0.05, 1.0),
    "frame": (0x384957, 0.51, 1.0),
}


@dataclass
class Body:
    key: str
    group: str
    shape: cq.Shape
    level: int


def block(x, y, z, w, d, h):
    return cq.Solid.makeBox(w, d, h, (x - w / 2, y - d / 2, z))


def align(shape, at, axis):
    theta = -degrees(atan2(axis[0], -axis[1]))
    return shape.rotate((0, 0, 0), (0, 1, 0), theta).translate((at[0], 0, at[1]))


def lens(radius, f, thickness):
    # Symmetric biconvex placeholder, spherical sag consistent with
    # nominal power in air. A thin lens is used in the chief-ray model.
    n = 1.52
    r = (n - 1) * f * (1 + sqrt(1 - thickness / (n * f)))
    z = r - thickness / 2
    base = cq.Solid.makeCylinder(radius, thickness, (0, 0, -thickness / 2))
    for sign in (-1, 1):
        s = cq.Solid.makeSphere(r, (0, 0, sign * z), (0, 0, 1), -90, 90)
        base = base.intersect(s)
    return base.clean()


def coupon():
    a = LEG / sqrt(2)
    z = GROUND - BOND
    wedge = (
        cq.Workplane("XZ")
        .polyline([(-a, z), (0, z - a), (a, z)])
        .close()
        .extrude(LEG)
        .val()
    )
    yield Body("prism", "prism", wedge.translate((0, LEG / 2, 0)), -3)
    yield Body("coupling", "clear", block(0, 0, z, 16, 16, BOND - ITO), -2)
    yield Body("rearGround", "clear", block(0, 0, GROUND - ITO, 16, 16, ITO), -1)
    yield Body("rear", "slide", block(0, 0, GROUND, 16, 16, -GROUND - ITO), 0)
    # Facing combs. x=0 is a positive pilot. No crossover.
    for sign, name in [(1, "plus"), (-1, "minus")]:
        bus = block(0, sign * 5.85, -ITO, 11.0, 0.9, ITO)
        teeth = []
        for i in range(-49, 50):
            if (-1) ** i != sign:
                continue
            teeth.append(block(0.1 * i, sign * 0.15, -ITO, 0.05, 10.6, ITO))
        finger = bus.fuse(*teeth).clean()
        yield Body(name, name, finger, 1)
    yield Body("lowerPI", "pi", block(0, 0, 0, 12, 11, PI), 2)
    yield Body("liquid", "liquid", block(0, 0, PI, 10, 9, LC), 3)
    seal = block(0, 0, PI, 12, 11, LC).cut(block(0, 0, 0, 10, 9, 0.1))
    yield Body("border", "wax", seal, 3)
    yield Body("upperPI", "pi", block(0, 0, PI + LC, 12, 11, PI), 4)
    yield Body("sample", "slide", block(0, 0, 2 * PI + LC, 12, 11, FRONT), 5)
    # 90 lines. One independent bank of 18, plus two repeated periods
    # either side to keep the field of interest away from the edges.
    for i in range(90):
        yield Body(
            "cal%02d" % i,
            "cal",
            block((i - 44.5) * 0.1, 0, ROOT + HOIST, 0.05, 14, ITO),
            6,
        )
    yield Body("plate", "slide", block(0, 0, ROOT + HOIST + ITO, 13, 14, 0.700), 7)
    yield Body(
        "plateGround", "clear", block(0, 0, ROOT + HOIST + ITO + 0.700, 13, 14, ITO), 8
    )


def carrier(parts, at, axis, tag, side, depth, clear, ring, band, level):
    def setpart(key, group, shape):
        parts.append(Body(tag + key, group, align(shape, at, axis), level))

    base = block(0, 0, -depth / 2, side, side, depth)
    base = base.cut(cq.Solid.makeCylinder(ring, depth + 2, (0, 0, -depth / 2 - 1)))
    setpart("box", "seat", base)

    def tube(key, r1, r0, z, t, group):
        shape = cq.Solid.makeCylinder(r1, t, (0, 0, z)).cut(
            cq.Solid.makeCylinder(r0, t + 0.2, (0, 0, z - 0.1))
        )
        setpart(key, group, shape)

    tube("sleeve", ring, clear, -depth / 2, depth, "board")
    tube("lip", ring, clear, depth / 2, 1.0, "rim")
    tube("band", ring + 0.15, clear, depth / 2 + 1, 1.4, band)
    tube("back", ring, clear, -depth / 2 - 1, 1.0, "rim")
    setpart(
        "mount",
        "frame",
        block(
            0,
            (side / 2 + YBACK) / 2,
            -0.375 * depth,
            side * 0.65,
            YBACK - side / 2,
            0.75 * depth,
        ),
    )
    return setpart


def cameras(index):
    v = View(index)
    tag = "AB"[index]
    parts = []
    c = carrier(
        parts, v.lens, v.axis, tag + "cam", 27.0, 12.0, 10.5, 12.3, tag, 10 + index
    )
    c("lens", "lens", lens(10.5, v.focal, 5.0))
    c("analyzer", "shade", cq.Solid.makeCylinder(10.5, 0.6, (0, 0, 5.0)))
    at = v.lens + v.focal * v.axis
    b = carrier(parts, at, v.axis, tag + "stop", 21.0, 5.0, 8.0, 9.3, tag, 10 + index)
    iris = cq.Solid.makeCylinder(8, 0.3, (0, 0, -0.15)).cut(
        cq.Solid.makeCylinder(v.stop, 0.5, (v.ecc, 0, -0.25))
    )
    b("iris", "board", iris)

    def sensor(key, group, shape):
        parts.append(
            Body(tag + key, group, align(shape, v.sensor, v.chip_axis), 10 + index)
        )

    sensor("active", "chip", block(0, 0, -0.45, 5.0232, 3.7536, 0.45))
    sensor("die", "board", block(0, 0, -1.8, 10.5, 10.0, 1.35))
    sensor("pcb", "substrate", block(0, 0, -3.4, 38, 38, 1.6))
    sensor("rear", "seat", block(0, 0, -12, 38, 38, 8.6))
    sensor("mount", "frame", block(0, (19 + YBACK) / 2, -11.0, 25, YBACK - 19, 6.0))
    for i in range(4):
        x = 16 if i % 2 else -16
        y = 16 if i // 2 else -16
        sensor("cap" + str(i), "rim", cq.Solid.makeCylinder(1.3, 1.5, (x, y, -1.8)))
    # The LED and collimator centres are on the reciprocal illumination leg.
    axis = v.axis * np.array([-1, 1])
    source = v.source_exit + 92.0 * axis
    d = carrier(parts, source, axis, tag + "src", 18.0, 9.0, 6.8, 8.0, tag, 12 + index)
    d("lens", "lens", lens(6.8, 45.0, 4.0))
    d("polarizer", "shade", cq.Solid.makeCylinder(6.8, 0.6, (0, 0, 3.7)))
    e = carrier(
        parts,
        source + 45.0 * axis,
        axis,
        tag + "led",
        18.0,
        8.0,
        6.0,
        7.7,
        tag,
        12 + index,
    )
    e("board", "substrate", cq.Solid.makeCylinder(6.0, 1.0, (0, 0, -1.75)))
    e("light", "emit", block(0, 0, -0.75, 1.6, 0.8, 0.75))
    return parts


def mounting():
    yield Body("vertical", "board", block(66, YBACK + 4, -265, 452, 8, 309), 14)
    yield Body("foot", "seat", block(66, 2, -273, 452, 100, 8), 14)
    yield Body(
        "pedestal", "rim", block(0, (12.5 + YBACK) / 2, -9, 15, YBACK - 12.5, 7), 15
    )
    # Interface for the actuator. Guide and drive are outside the envelope model.
    z = ROOT + HOIST + 2 * ITO + 0.700
    yield Body("lift", "seat", block(0, 0, z, 10, 9, 4), 9)
    yield Body("shaft", "rim", cq.Solid.makeCylinder(2.2, 16, (0, 0, z + 4)), 9)
    guide = block(0, 0, 14, 10, 10, 12).cut(cq.Solid.makeCylinder(2.3, 14, (0, 0, 13)))
    yield Body("guide", "frame", guide, 15)
    yield Body("top", "frame", block(0, (5 + YBACK) / 2, 15, 10, YBACK - 5, 10), 15)


def export(parts):
    dst = LAB / "metal-tilt-bench.step"
    solids = [p.shape.Solids()[0] for p in parts]
    assert all(x.isValid() and len(x.Solids()) == 1 for x in solids)
    cq.exporters.export(cq.Compound.makeCompound(solids), str(dst))
    actual = cq.importers.importStep(str(dst)).solids().vals()
    assert len(solids) == len(actual)
    for a, b, p in zip(solids, actual, parts):
        assert b.isValid() and abs(a.Volume() - b.Volume()) < max(
            1e-9, a.Volume() * 1e-7
        ), p.key
        p.shape = b


def audit(parts):
    bounds = {p.key: p.shape.BoundingBox() for p in parts}
    labels = {p.key: p for p in parts}
    count = tested = 0
    for a, b in combinations(parts, 2):
        count += 1
        x, y = bounds[a.key], bounds[b.key]
        for dim in "xyz":
            lo = max(getattr(p, dim + "min") for p in (x, y))
            hi = min(getattr(p, dim + "max") for p in (x, y))
            if hi - lo < 1.0e-6:
                break
        else:
            tested += 1
            vol = sum(abs(v.Volume()) for v in a.shape.intersect(b.shape).Solids())
            assert vol < 1e-8, (a.key, b.key, vol)

    def gap(a, b):
        return labels[a].shape.distance(labels[b].shape)

    info = {
        k: gap(a, b)
        for k, a, b in [
            ("lift", "sample", "cal44"),
            ("pitchGap", "plus", "minus"),
            ("stripGap", "cal43", "cal44"),
            ("thick", "upperPI", "lowerPI"),
            ("iris", "Astopbox", "Bstopbox"),
            ("lens", "Acambox", "Bcambox"),
            ("sensor", "Arear", "Brear"),
            ("slide", "guide", "shaft"),
        ]
    }
    assert all(v > 0 for v in info.values())
    assert (
        max(
            abs(info[k] - v)
            for k, v in [
                ("lift", HOIST),
                ("pitchGap", 0.05),
                ("stripGap", 0.05),
                ("thick", LC),
                ("slide", 0.1),
            ]
        )
        < 1.0e-6
    )
    return dict(pairs=count, tests=tested, gaps=info)


def triangulate(p):
    v, f = p.shape.tessellate(0.0015 if p.group == "lens" else 0.005, 0.065)
    obj = trimesh.Trimesh([a.toTuple() for a in v], f, process=True)
    # OpenCascade duplicates the polar vertex of spherical caps.
    obj.update_faces(obj.nondegenerate_faces(height=1.0e-9))
    obj.remove_unreferenced_vertices()
    assert obj.is_volume and obj.euler_number <= 2, p.key
    return obj


def package(parts, work):
    model = trimesh.Scene()
    manifest = {}
    sources = []
    logs = []
    for p in parts:
        obj = triangulate(p)
        sources.append(
            dict(
                name=p.key,
                group=p.group,
                level=p.level,
                v=obj.vertices.tolist(),
                t=obj.faces.tolist(),
            )
        )
        err = abs(obj.volume / p.shape.Volume() - 1.0)
        assert err < 0.006, (p.key, err)
        obj.apply_transform(
            [[0.001, 0, 0, 0], [0, 0, 0.001, 0], [0, -0.001, 0, 0], [0, 0, 0, 1]]
        )
        color, metal, alpha = PAINT[p.group]
        rgb = [
            round(255 * ((((color >> j) % 256) / 255 + 0.055) / 1.055) ** 2.4)
            for j in [16, 8, 0]
        ]
        mat = trimesh.visual.material.PBRMaterial(
            name=p.group,
            baseColorFactor=rgb + [round(255 * alpha)],
            roughnessFactor=0.32,
            metallicFactor=metal,
            alphaMode="BLEND" if alpha < 1 else "OPAQUE",
        )
        obj.visual = trimesh.visual.TextureVisuals(material=mat)
        model.add_geometry(obj, node_name=p.key, geom_name=p.key)
        manifest[p.key] = [p.group, p.level]
        s = p.shape.BoundingBox()
        bank = (
            int(np.floor(p.shape.Center().x / 0.1)) % 18 if p.group == "cal" else None
        )
        logs.append(
            dict(
                name=p.key,
                part=p.group,
                level=p.level,
                volume=p.shape.Volume(),
                bank=bank,
                xmin=s.xmin,
                xmax=s.xmax,
                ymin=s.ymin,
                ymax=s.ymax,
                zmin=s.zmin,
                zmax=s.zmax,
                mesh_error=err,
            )
        )
    target = LAB.parent / "optics" / "tilt-bench.glb"
    model.export(str(target))
    check = trimesh.load_scene(target)
    assert set(check.geometry) == set(manifest)
    for k, obj in check.geometry.items():
        assert obj.is_watertight and obj.volume > 0, k
    if work:
        work.mkdir(parents=True, exist_ok=True)
        (work / "tilt-bench.json").write_text(json.dumps(sources))
    write("parts", logs)
    return manifest


def main(work):
    items = list(coupon()) + cameras(0) + cameras(1) + list(mounting())
    export(items)
    stats = audit(items)
    print(len(items), stats, flush=True)
    manifest = package(items, work)
    store("pack", dict(**stats, paint=PAINT, parts=manifest))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("work", nargs="?", type=Path)
    main(parser.parse_args().work)
