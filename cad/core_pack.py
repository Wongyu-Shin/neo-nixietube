"""Glass, insulating guides, backplate and three independent pickup pairs.
Geometric envelopes at zero deflection. Coordinates in mm, tube axes parallel X.
"""

import argparse
import json
from pathlib import Path
import cadquery as cq
import numpy as np
import trimesh

from .rail_pack import (
    Body,
    rod,
    roundbox,
    vessel,
    verify_step,
    export,
    bead,
    convert,
    entry,
)
from sim.core_mesh import state
from sim.core_report import save, table, LAB

COLORS = dict(
    base=0x253646,
    foot=0x333844,
    guide=0xEED6AF,
    holder=0x297280,
    window=0xDBFBFF,
    tube=0xB5E4FA,
    left=0x49BBF4,
    right=0xEC7543,
    wire=0xFBC25A,
    drop=0xE0E9FE,
)


def carriage():
    for part in vessel():
        if part.group != "core":
            yield part
    yield Body("bench", "base", roundbox(0, 0, -7.5, 125, 23, 3, 2))
    for hand in (-1, 1):
        along = str(hand)
        y = hand * 1.5
        yield Body("wire" + along, "wire", rod(y, 0.15, 128))
        for other in (-1, 1):
            yield Body(
                "foot" + along + "y" + str(other),
                "foot",
                cq.Solid.makeCylinder(2.3, 1.45, (54 * hand, 7.7 * other, -8.95)),
            )
        for group, x, width, rad, length in (
            ("holder", 51.5, 3.0, 0.40, 13.0),
            ("guide", 58.5, 3.0, 0.15, 10.0),
        ):
            plate = roundbox(x * hand, 0, -4.5, width, length, 8.25, 0.55)
            for pos in (-1, 1):
                plate = plate.cut(rod(1.5 * pos, rad, 132))
            yield Body(group + along, group, plate)
        group = "left" if hand < 0 else "right"
        for pos in (-1, 1):
            arm = cq.Solid.makeCylinder(
                0.4, 45.0, (10.0 * hand, 1.5 * pos, 0), (hand, 0, 0)
            )
            arm = arm.cut(rod(1.5 * pos, 0.30, 132))
            yield Body(group + str(pos), group, arm)


def inspect(parts):
    cnt, tests, solids = verify_step(parts, LAB / "metal-core-cell.step")
    gaps = {}
    for hand, sgn in [("left", -1), ("right", 1)]:
        for i in ("-1", "1"):
            for k, other, nom in [
                ("bore", "tube" + i, 0.10),
                ("wire", "wire" + i, 0.15),
                ("clip", "guide" + str(sgn), 2.0),
            ]:
                d = solids[hand + i].distance(solids[other])
                assert abs(d - nom) < 1e-6, (hand, i, other, d)
                gaps[k] = round(float(d), 4)
    w = solids["left1"].distance(solids["right1"])
    assert abs(w - 20) < 1e-6
    gaps["span"] = round(float(w), 4)
    return dict(pairs=cnt, tests=tests, gaps=gaps)


def main(work):
    parts = list(carriage())
    LAB.mkdir(exist_ok=True, parents=True)
    stats = inspect(parts)
    scene = trimesh.Scene()
    names = {}
    data = []
    logs = []
    for part in parts:
        v = convert(part)
        export(scene, names, v, part.key, part.group, COLORS)
        data.append(entry(part.key, part.group, v))
        a, b = v.bounds
        logs.append(
            dict(
                part=part.key,
                group=part.group,
                xmin_mm=a[0],
                xmax_mm=b[0],
                ymin_mm=a[1],
                ymax_mm=b[1],
                zmin_mm=a[2],
                zmax_mm=b[2],
                volume_mm3=part.shape.Volume(),
                delta=v.volume / part.shape.Volume() - 1,
            )
        )
    if work:
        work.mkdir(exist_ok=True, parents=True)
        (work / "core-cell.json").write_text(json.dumps(data))
    for kind in ("soda", "af"):
        g, z = state(kind, True)
        view = bead(g, z, 40, 160, 18)
        if work:
            m = bead(g, z, 72, 288, 24)
            np.savez(work / ("core-" + kind + ".npz"), v=m.vertices, t=m.faces)
        current = scene.copy()
        manifest = dict(names)
        export(current, manifest, view, "bead", "drop", COLORS)
        dst = LAB.parent / ("optics/core-" + kind + ".glb")
        dst.parent.mkdir(parents=True, exist_ok=True)
        current.export(str(dst))
        check = trimesh.load_scene(dst)
        assert set(manifest) == set(check.geometry)
        assert all(obj.is_volume for obj in check.geometry.values())
        print(kind, stats, view.volume, flush=True)
    save("pack", dict(**stats, parts=manifest, colors=COLORS))
    table("parts", logs)


if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("dir", nargs="?", type=Path)
    main(args.parse_args().dir)
