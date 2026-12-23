"""Glass, insulating guides, backplate and straight or offset coaxial pickups.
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
from sim.core_report import LAB
from sim import core_report, stagger_files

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


def carriage(stagger=False):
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
            # A (y positive) exposes [-10,0], B exposes [0,10]. Keep
            # the two shoulders at ±55 to reuse the guides and tension.
            edge = 0.0 if stagger and pos == hand else hand * 10.0
            arm = cq.Solid.makeCylinder(
                0.4, 55.0 - abs(edge), (edge, 1.5 * pos, 0), (hand, 0, 0)
            )
            arm = arm.cut(rod(1.5 * pos, 0.30, 132))
            yield Body(group + str(pos), group, arm)


def inspect(parts, stagger=False):
    name = "stagger" if stagger else "core"
    cnt, tests, solids = verify_step(parts, LAB / f"metal-{name}-cell.step")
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
    for pos in (-1, 1):
        left, right = solids["left" + str(pos)], solids["right" + str(pos)]
        w = left.distance(right)
        assert abs(w - (10 if stagger else 20)) < 1e-6
        assert (
            abs(left.BoundingBox().xmax - (-10.0 if not stagger or pos == 1 else 0.0))
            < 1e-6
        )
        assert (
            abs(right.BoundingBox().xmin - (10.0 if not stagger or pos == -1 else 0.0))
            < 1e-6
        )
    gaps["span"] = round(float(w), 4)
    return dict(pairs=cnt, tests=tests, gaps=gaps)


def main(work, stagger=False):
    name = "stagger" if stagger else "core"
    files = stagger_files if stagger else core_report
    colors = (
        dict(COLORS, channelA=COLORS["left"], channelB=COLORS["right"], shield=0x979FAE)
        if stagger
        else COLORS
    )
    parts = list(carriage(stagger))
    LAB.mkdir(exist_ok=True, parents=True)
    stats = inspect(parts, stagger)
    scene = trimesh.Scene()
    names = {}
    data = []
    logs = []
    for part in parts:
        v = convert(part)
        group = part.group
        if stagger:
            group = {
                "left": "shield",
                "right": "shield",
                "wire": "channelA" if part.key == "wire1" else "channelB",
            }.get(group, group)
        export(scene, names, v, part.key, group, colors)
        data.append(entry(part.key, part.group, v))
        a, b = v.bounds
        logs.append(
            dict(
                part=part.key,
                group=group,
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
        (work / f"{name}-cell.json").write_text(json.dumps(data))
    for kind in ("soda", "af"):
        g, z = state(kind, True)
        view = bead(g, z, 40, 160, 18)
        if work:
            m = bead(g, z, 72, 288, 24)
            np.savez(work / (name + "-" + kind + ".npz"), v=m.vertices, t=m.faces)
        current = scene.copy()
        manifest = dict(names)
        export(current, manifest, view, "bead", "drop", COLORS)
        dst = LAB.parent / ("optics/" + name + "-" + kind + ".glb")
        dst.parent.mkdir(parents=True, exist_ok=True)
        current.export(str(dst))
        check = trimesh.load_scene(dst)
        assert set(manifest) == set(check.geometry)
        assert all(obj.is_volume for obj in check.geometry.values())
        print(kind, stats, view.volume, flush=True)
    files.save("pack", dict(**stats, parts=manifest, colors=colors))
    files.table("parts", logs)


if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("dir", nargs="?", type=Path)
    args.add_argument("--stagger", action="store_true")
    cli = args.parse_args()
    main(cli.dir, cli.stagger)
