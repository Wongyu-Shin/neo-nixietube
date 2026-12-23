"""Nominal dry detector, two interchangeable fronts and their air domains.

Y is measured in millimetres from the continuous grounded foil toward
the electronics. STEP export is read back before interference testing,
meshing and the comparisons to the mechanical/field solvers.
"""

from itertools import combinations
from pathlib import Path
from math import cos, sin, pi
import argparse
import json

import cadquery as cq
import trimesh
from cad.loupe_pack import post, tube, Body, block
from sim.force_map import LAB
from sim.head_ports import Ports, VENTED
from sim.head_cell import REAR, DEPTH, POCKET
from sim.force_report import sheet, store


def drill(n, r, rad, phase=0, y=0.415, h=1.6):
    for i in range(n):
        angle = (i + phase) * 2 * pi / n
        yield post(rad, y, h, r * cos(angle), r * sin(angle))


def front(dummy=False, h=0.065):
    r = 10
    face = -h - 0.1
    d, p = (DEPTH * 1000, POCKET * 1000)
    rear = face - d
    b = REAR.b * 1000
    a = REAR.a * 1000
    if dummy:
        yield Body("base", "slate", post(13, face - 1.6, 1.6), -2)
        yield Body("test", "test", post(13, face, 0.1), -1)
    else:
        yield Body("back", "steel", post(a, rear - 0.33, 0.3), -5)
        yield Body("adhesive", "bond", post(a, rear - 0.03, 0.02), -5)
        yield Body("diaphragm", "foil", post(19, rear - 0.01, 0.01), -4)
        yield Body("joint", "bond", tube(19, b, rear, 0.02), -3)
        body = (
            tube(20, b, rear + 0.02, p - 0.02)
            .fuse(
                tube(20, r, rear + p, d - p - 2),
                tube(13, r, face - 2, 1.98),
            )
            .clean()
        )
        yield Body("wall", "housing", body, -3)
        yield Body("seat", "bond", tube(13, r, face - 0.02, 0.02), -3)
        yield Body("window", "glass", post(13, face, 0.1), -1)
        gas = post(b, rear, p).fuse(post(r, rear + p, d - p)).clean()
        yield Body("chamber", "gas", gas, -3, True)
    yield Body("front", "air", post(13, -h, h), 0, True)


def head():
    d, vents = VENTED, Ports()
    a, b = d.a * 1000, d.b * 1000
    foil = 1000 * d.t
    bond = foil + d.glue * 1000
    read = bond + (d.plate + d.gap) * 1000
    pcb = read + 0.035
    assert abs(pcb - 0.415) < 1e-9
    yield Body("skin", "foil", post(16, 0, foil), 0)
    yield Body("annulus", "bond", tube(16, b, foil, bond - foil), 1)
    yield Body("center", "bond", post(a, foil, bond - foil), 1)
    yield Body("piston", "steel", post(a, bond, 1000 * d.plate), 1)
    yield Body("spacer", "shim", tube(16, b, bond, read - bond), 2)
    disk = post(d.read * 1000, read, 0.035)
    outer = tube(d.cal_b * 1000, d.cal_a * 1000, read, 0.035)
    edge = tube(16.5, 11.7, read, 0.035)
    yield Body("detect", "pickup", disk, 3)
    yield Body("drive", "pad", outer, 3)
    yield Body("land", "pad", edge, 3)
    small = list(drill(vents.count, vents.r * 1000, vents.half * 1000, 0))
    holes = small + list(drill(8, 10, 0.8, 0.5))
    bulk = post(20, pcb, vents.body * 1000)
    board = bulk.cut(*holes, *drill(4, 18.5, 0.9, 0)).clean()
    yield Body("board", "pcb", board, 4)
    volume = (
        post(b, foil, pcb - foil)
        .cut(post(a, foil, bond + 1000 * d.plate - foil), disk, outer, edge)
        .fuse(*holes)
        .clean()
    )
    yield Body("plenum", "vent", volume, 2, True)


def export(stem, items):
    parts = [b.shape for b in items]
    assert all(p.isValid() and len(p.Solids()) == 1 for p in parts)
    dst = LAB / ("metal-force-head-" + stem + ".step")
    cq.exporters.export(cq.Compound.makeCompound(parts), str(dst))
    back = cq.importers.importStep(str(dst)).solids().vals()
    assert len(back) == len(parts)
    for orig, obj in zip(items, back):
        assert obj.isValid() and abs(orig.shape.Volume() - obj.Volume()) < 1e-5
        orig.shape = obj


def audit(items):
    checked = 0
    gap = {}
    for x, y in combinations(items, 2):
        a, b = x.shape.BoundingBox(), y.shape.BoundingBox()
        if min(a.ymax, b.ymax) - max(a.ymin, b.ymin) > 1e-6:
            common = x.shape.intersect(y.shape)
            assert sum(abs(q.Volume()) for q in common.Solids()) < 1e-6, (x.key, y.key)
        checked += 1
    q = {p.key: p.shape for p in items}
    for n, a, b, target in [
        ("air", "window" if "window" in q else "test", "skin", 0.065),
        ("rear", "piston", "detect", 0.05),
        ("guard", "piston", "drive", 0.05),
    ]:
        gap[n] = q[a].distance(q[b])
        assert abs(gap[n] - target) < 1e-7
    gas = q["chamber"].Volume() if "chamber" in q else 0.0
    assert not gas or abs(gas - pi * (100 * 5.6 + 289 * 0.4)) < 1e-5
    outlet = q["plenum"].intersect(block(0, 0.46, 0, 40, 1.5, 40))
    exits = [p.Volume() / 1.5 for p in outlet.Solids()]
    assert sum(abs(p - pi * 0.275**2) < 1e-6 for p in exits) == 12
    assert sum(abs(p - pi * 0.8**2) < 1e-6 for p in exits) == 8
    assert len(exits) == 20
    return dict(
        parts=sum(not b.is_space for b in items),
        pairs=checked,
        gas=gas,
        area=sum(exits),
        vents=len(exits),
        plenum=q["plenum"].Volume(),
        **gap,
    )


def mesh(body, clip=None):
    solid = body.shape if clip is None else body.shape.intersect(clip)
    v, t = solid.tessellate(0.005, 0.065)
    # Merge duplicated CAD seams for the bevel and normal interpolation.
    out = trimesh.Trimesh([p.toTuple() for p in v], t, process=True)
    assert out.is_watertight and out.volume > 0, body.key
    return out


FINISH = {
    "steel": (0xB7C5D1, 0.86, 255),
    "bond": (0x643E2E, 0.4, 255),
    "foil": (0xADC9DB, 0.85, 255),
    "housing": (0x8096A4, 0.74, 255),
    "glass": (0x8FF2F7, 0.15, 115),
    "gas": (0xF18F3A, 0.16, 166),
    "air": (0x6D9BFF, 0.12, 140),
    "vent": (0x48EBCC, 0.17, 255),
    "shim": (0x7B919C, 0.65, 255),
    "pad": (0xDFAB46, 0.73, 255),
    "pickup": (0xFFC25A, 0.65, 255),
    "pcb": (0x146353, 0.14, 255),
    "slate": (0x1F3D68, 0.12, 255),
    "test": (0xF19A68, 0.72, 255),
}


def package(kind, items, work):
    scene = trimesh.Scene()
    cut = trimesh.Scene()
    clip = block(-11, -10, 0, 22, 20, 46)
    source = []
    for part in items:
        full = mesh(part)
        half = mesh(part, clip)
        if not part.is_space and work:
            source.append(
                dict(
                    key=part.key,
                    group=part.group,
                    level=part.level,
                    full=[full.vertices.tolist(), full.faces.tolist()],
                    half=[half.vertices.tolist(), half.faces.tolist()],
                )
            )
        for model, obj in [(scene, full), (cut, half)]:
            obj.apply_transform(
                [[0.001, 0, 0, 0], [0, 0, 0.001, 0], [0, -0.001, 0, 0], [0, 0, 0, 1]]
            )
            color, metallic, alpha = FINISH[part.group]
            encoded = [(color >> shift) % 256 for shift in [16, 8, 0]]
            channels = [
                round(255 * ((q / 255 + 0.055) / 1.055) ** 2.4) for q in encoded
            ]
            material = trimesh.visual.material.PBRMaterial(
                name=part.group,
                baseColorFactor=channels + [alpha],
                roughnessFactor=0.32,
                metallicFactor=metallic,
                alphaMode="BLEND" if alpha < 255 else "OPAQUE",
            )
            obj.visual = trimesh.visual.TextureVisuals(material=material)
            model.add_geometry(obj, node_name=part.key, geom_name=part.key)
    for suffix, model in [("", scene), ("-cut", cut)]:
        out = LAB.parent / "optics" / ("head-" + kind + suffix + ".glb")
        model.export(str(out))
        check = trimesh.load_scene(str(out))
        assert set(check.geometry) == {b.key for b in items}
    if work:
        work.mkdir(parents=True, exist_ok=True)
        (work / ("head-" + kind + ".json")).write_text(json.dumps(source))


def main(work):
    table = {}
    records = []
    for key in ("cell", "reference"):
        items = list(front(key == "reference")) + list(head())
        export(key, [p for p in items if not p.is_space])
        export(key + "-air", [p for p in items if p.is_space])
        data = audit(items)
        package(key, items, work)
        table[key] = dict(**data, order={p.key: [p.group, p.level] for p in items})
        for b in items:
            a = b.shape.BoundingBox()
            records.append(
                dict(
                    config=key,
                    name=b.key,
                    material=b.group,
                    void=b.is_space,
                    y_min=a.ymin,
                    y_max=a.ymax,
                    volume=b.shape.Volume(),
                )
            )
        print(key, data)
    sheet("head-parts", records)
    store("head-pack", table)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("work", type=Path, nargs="?")
    main(parser.parse_args().work)
