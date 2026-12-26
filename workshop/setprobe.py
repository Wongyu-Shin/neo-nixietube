"""Measured deck spacing, two dry formers and their actual printed pattern.

Each pair is a single centre line from pancake.py. The lead pairs show
the run to the marked clamps. Remote terminals are outside this drawing.
"""

from pathlib import Path
import csv
import json
import bpy
from math import pi
from setrod import materials
from setcolumn import circuit


def mount(s, base, m):
    # Smooth blanks for the outer dimensions only. The field solver uses
    # the mass-equivalent thickness instead of the full rim thickness.
    surface = s.mat("Cupronickel blank", (0.63, 0.60, 0.52), 0.235, metal=1.0, grain=0.007, scale=57)
    ivory = s.mat("Backing board", (0.72, 0.59, 0.38), 0.63, grain=0.035, scale=8.0)
    for n in range(4):
        s.turn(
            "Card lip",
            [
                (12.7, 0.04),
                (12.76, 0),
                (15.94, 0),
                (16, 0.06),
                (16, 0.94),
                (15.94, 1),
                (12.76, 1),
                (12.7, 0.94),
            ],
            ivory,
            center=(0, 0, base + n),
            group="lip",
            smooth=False,
        )
    if s.view != "empty":
        for i in range(2):
            s.pin(
                "Blank " + str(i),
                (0, 0, base + 0.8 + 1.6 * i + (4.0 + 5.0 * i if s.view == "mark" else 0.0)),
                12.0,
                1.6,
                surface,
                0.105,
                "blank",
                i,
            )
    # In the assembly view the user can remove the marked cap.
    if s.view in ("glb", "raised", "closed"):
        s.pin("Insulating lid", (0, 0, base + 4.42), 16.0, 0.84, m["mark"], 0.10, "lid")
        for j in (-1, 1):
            s.box("Tape", (j * 12, 0, base + 4.905), (7.8, 6.0, 0.13), ivory, 0.04, "lid")
            s.box("Tape", (j * 16, 0, base + 2.49), (0.18, 6.0, 4.9), ivory, 0.04, "lid")
            s.box("Tape", (j * 19, 0, base + 0.07), (6.0, 6.0, 0.14), ivory, 0.04, "lid")


def build(s):
    coin = s.kind == "coin"
    m = materials(s)
    solid = json.loads((Path(s.out) / "probeform.json").read_text())
    parts = s.read("probeForm")
    lines = {24: [], 72: []}
    with (s.PUBLIC / "plans" / "double-spiral.csv").open() as f:
        data = csv.reader(f)
        next(data)
        for i, _, x, y, z in data:
            lines[int(i)].append((float(x), float(y), float(z)))
    paper = s.mat("Paper template", (0.79, 0.77, 0.74), 0.79, grain=0.015, scale=13.0)
    ink = paper.node_tree.nodes.new("ShaderNodeTexImage")
    ink.image = bpy.data.images.load(
        str(s.out / ("sheet-coin.png" if coin else "sheet-probe.png")), check_existing=True
    )
    paper.node_tree.links.new(
        ink.outputs["Color"], paper.node_tree.nodes["Principled BSDF"].inputs["Base Color"]
    )
    light = s.mat("Warm board", (0.50, 0.408, 0.309), 0.72, grain=0.058, scale=8.0)
    green = s.mat("Blue grey core", (0.047, 0.193, 0.184), 0.48, grain=0.005, scale=8.0)
    cream = s.mat("Translucent ivory", (0.69, 0.63, 0.514), 0.42, grain=0.006, scale=15.0)
    tape = s.mat("Cloth tape", (0.118, 0.205, 0.191), 0.67, grain=0.017, scale=12.0)
    up = s.view == "raised"
    solo = s.view == "solo"
    bare = s.view in ("former", "spiral", "turns")
    spread = s.view == "apart"
    deck = parts["height"] + (1.0 if coin else 0.0) + (30.0 if up else 0.0)
    extra = 16.0 if spread else 0.0
    for x, y in parts["legs"]:
        if bare:
            break
        z = deck - 1.0
        s.box("Riser", (x, y, 0.5 * z), (10.0, 10.0, z), light, 0.18, "risers")
        if up:
            for h in [16.2] if coin else [15.2, 30.2]:
                s.box("Packing line", (x, y, h), (10.002, 10.002, 0.15), m["mark"], 0.02, "risers")
    for i, count in enumerate((72, 24)):
        if (solo or bare) and i:
            continue
        axis = 0.0 if coin else 10.0 if not i or s.view != "apart" else -10.0
        base = (deck + extra) * i
        label = "pair" + str(count)
        if not bare:
            key = "board" + str(i)
            s.box("Mounting board", (0, 0, base - 0.545), (134, 78, 0.91), light, 0.09, key)
            points = [(-67, -39), (67, -39), (67, 39), (-67, 39)]
            obj = s.mesh(
                "Printed jig", [(x, y, base) for x, y in points], [[0, 1, 2, 3]], paper, group=key
            )
            tex = obj.data.uv_layers.new(name="Paper")
            for loop in obj.data.loops:
                x, y = points[loop.vertex_index]
                tex.data[loop.index].uv = ((81 + x) / 210, 1 - ((174 if i else 81) - y) / 297)
            obj.data.materials.append(light)
            t = obj.modifiers.new("Paper", "SOLIDIFY")
            t.offset = -1
            t.thickness = 0.09
            t.material_offset = 1
            if coin and i:
                mount(s, base, m)
                continue
            sign = 1 if i else -1
            s.box("Pair restraint", (axis, sign * 32.0, base + 7.7), (4.4, 4.0, 0.2), tape, 0.05, label)
            for side in (-1, 1):
                s.box(
                    "Anchor",
                    (axis + 2.2 * side, sign * 32.0, base + 3.84),
                    (0.18, 4.0, 7.68),
                    tape,
                    0.035,
                    label,
                )
                s.box(
                    "Foot",
                    (axis + 3.0 * side, sign * 32.0, base + 0.1),
                    (1.6, 4.0, 0.2),
                    tape,
                    0.045,
                    label,
                )
        for name in ("cap", "base"):
            if s.view == "spiral" or s.view == "turns" and name == "cap":
                continue
            v, f = solid[name + str(count)]
            ob = s.mesh(label + name, v, f, green if not i else cream, group=label)
            ob.rotation_euler.z = i * pi
            if name == "cap":
                ob["digit"] = 3
            ob.location = (
                (axis + 46.0, 0, -7.6) if s.view == "former" and name == "cap" else (axis, 0, base)
            )
        if s.view == "former":
            continue
        for j in range(1 if s.view == "spiral" else 3):
            h = 3.4 * j if s.view == "turns" else 0.0
            q = [(x + axis, y, z + base + 2.2 * j + h) for x, y, z in lines[count]]
            circuit(
                s,
                "Double spiral",
                [(q, False)],
                0.535,
                m["winding"],
                label,
                j,
                sides=6 if s.view == "glb" else 10,
            )
    s.bake()
    if s.view == "glb":
        return
    s.box(
        "Bench",
        (0, -5.01 if not bare else -5.535 if s.view == "spiral" else -4.01, 0),
        (920, 8, 920),
        s.mat("Smoked oak", (0.135, 0.108, 0.087), 0.67, grain=0.059, scale=6),
    )
    for pos, w, h, p, c in [
        ((-103, 132, 15), 95, 155, 88000, (1.0, 0.85, 0.69)),
        ((31, 162, 73), 90, 65, 39000, (0.85, 0.90, 1.0)),
        ((99, 128, -79), 36, 178, 86000, (0.77, 0.89, 1.0)),
        ((-89, 31, -76), 8, 146, 22800, (1.0, 0.65, 0.35)),
        ((-49, 10, 116), 68, 70, 55300, (1.0, 0.91, 0.82)),
    ]:
        s.panel(pos, w, h, 1.3 * p, c, target=(0, 9, 0))
    if coin and s.view == "mark":
        s.camera((26.0, 85.0, 127.0), (0.0, 23.0, 1.0), 51.0, 1.50, stop=38)
    elif coin and s.view == "main":
        s.camera((81.0, 89.0, 165.0), (0.0, 9.0, 0.0), 126.0, 1.50, stop=30)
    elif s.view == "solo":
        s.camera((17.0, 174.0, 92.0), (0.0, 3.0, 0.0), 105.0, 1.39, stop=29)
    elif s.view == "former":
        s.camera((64.0, 84.0, 98.0), (33.0, 3.6, 0.0), 67.0, 1.58, stop=36)
    elif s.view == "spiral":
        s.camera((12.0, 123.0, 40.0), (10.0, 1.95, 6.0), 56.0, 1.27, stop=41)
    elif s.view == "turns":
        s.camera((-23.0, 66.0, 75.0), (10.0, 5.8, 0.0), 47.0, 1.37, stop=36)
    elif s.view == "edge":
        s.camera((-6.0, 41.0, 201.0), (6.0, 11.0, 0.0), 49.0, 1.76, stop=38)
    elif up:
        s.camera((-88.0, 99.0, 168.0), (0.0, 21.0, 0.0), 126.0, 1.42, stop=24)
    elif spread:
        s.camera((105.0, 91.0, 180.0), (0.0, 15.0, 0.0), 122.0, 1.42, stop=26)
    else:
        s.camera((98.0, 60.0, 186.0), (0.0, 11.0, 0.0), 109.0, 1.54, stop=28)
