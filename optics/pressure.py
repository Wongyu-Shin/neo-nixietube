"""Opposed dry surfaces on an axisymmetric membrane, in mm.
The static open view has the loaded shapes. The pore views are unloaded.
"""

import json
from math import cos, sin, pi
from pathlib import Path
import numpy as np
from flare import conductor


def spin(api, name, profile, surface, group):
    # Start on the axis below and work outward and up around the surface.
    n = 80 if api.view == "glb" else 240
    start, *rows, end = profile
    ring = [(cos(2 * pi * i / n), sin(2 * pi * i / n)) for i in range(n)]
    verts = [(0, 0, float(start[1]))] + [
        (float(r * x), float(r * y), float(z)) for r, z in rows for x, y in ring
    ]
    tip = len(verts)
    verts.append((0, 0, float(end[1])))
    faces = []
    for i in range(n):
        j = (i + 1) % n
        faces.append((0, 1 + j, 1 + i))
        for k in range(len(rows) - 1):
            g = 1 + k * n
            faces.append((g + i, g + j, g + j + n, g + i + n))
        g = tip - n
        faces.append((g + i, g + j, tip))
    item = api.mesh(name, verts, faces, surface, group)
    for f in item.data.polygons:
        f.use_smooth = True
    return item


def make(api):
    view = api.view
    cut = view in ("open", "macro", "slot")
    board = (
        "dry"
        if view not in ("macro", "slot")
        else ("pin" if view == "macro" else "pore")
    )
    data = json.loads(Path("web/app/gallium/pressure/analysis.json").read_text())
    block = next(v for v in data["cases"] if v["row"]["key"] == 220)
    r = block["row"]
    assert r["thickness"] == 12.5 and r["gap"] == 50 and r["radius"] == 4
    fep = api.surface("FEP", (0.985, 0.993, 1), 0, 0.036, 1.341)
    shim = api.surface("Amber spacer", (0.65, 0.202, 0.033), 0.72, 0.25, grain=0.0002)
    brushed = api.surface("Clamp", (0.28, 0.31, 0.36), 0.92, 0.22, grain=0.0016)
    cap = api.surface("Ground ceramic", (0.82, 0.8, 0.77), 0.06, 0.36, grain=0.001)
    high = api.view != "glb"
    if high:
        conductor(api)
        if len(api.args) > 6:
            world = api.scene.world.node_tree
            env = world.nodes.new("ShaderNodeTexEnvironment")
            env.image = api.bpy.data.images.load(
                str(Path(api.args[6]) / "artist_workshop_2k.hdr")
            )
            coords = world.nodes.new("ShaderNodeMapping")
            coords.inputs["Rotation"].default_value = (0, 0, 1.52)
            world.links.new(
                world.nodes.new("ShaderNodeTexCoord").outputs["Generated"],
                coords.inputs[0],
            )
            world.links.new(coords.outputs[0], env.inputs[0])
            world.links.new(env.outputs[0], api.background.inputs["Color"])
            api.background.inputs["Strength"].default_value = 0.65
    for g, v, f in api.cad(board):
        if g == "film" or (view in ("macro", "slot") and g != "floor"):
            continue
        item = api.mesh(
            g,
            v,
            f,
            api.glass if g == "floor" else shim if g == "rail" else brushed,
            g,
            0.003
            if g == "rail"
            else (0.003 if view in ("macro", "slot") else 0.026)
            if g == "floor"
            else 0.046,
        )
        if cut:
            item.location.z = (
                {"floor": -3.02, "rail": -1.72, "lid": 1.62}[g]
                if view == "open"
                else {"floor": 0.0, "rail": 0.6, "lid": 3.1}[g]
            )
    if view in ("macro", "slot"):
        api.box("Ground", (0, 0, -1.28), (8, 8, 0.1), api.dark, bevel=0.02)
        for i in range(-12, 13):
            api.box(
                "Tick",
                (0.1 * i, 0.35, -1.222),
                (0.006, 0.14 if i % 5 == 0 else 0.066, 0.003),
                cap if i % 5 else shim,
                bevel=0.0008,
            )
        api.box("Scale", (0, 0.45, -1.222), (3, 0.005, 0.003), cap, bevel=0.0008)
        api.panel((1.0, -12.0, 13.0), 11, 17, 120, (0.9, 0.94, 1.0))
        api.panel((-13, 24, 17), 14, 8, 220, (1, 0.95, 0.81))
        api.panel((-8, -24, -21), 18, 4, 250, (0.67, 0.79, 1.0))
        api.panel((11, 11, -12), 2, 4, 90, (0.8, 0.9, 1))
        api.camera((1.0, -2.0, 9.0), (0, 0, -0.03), 0.89, 1.53)
        return
    x = np.linspace(0, 4, len(block["loaded"]))
    gap = np.maximum(0.0, 0.05 - 0.001 * np.asarray(block["loaded"]))
    pos = np.r_[x, 5.95, 6.0]
    z = np.r_[gap, 0.05, 0.05]
    if not high:
        pos = np.r_[x[::4], 5.95, 6.0]
        z = np.r_[gap[::4], 0.05, 0.05]
    face = spin(
        api,
        "Pressed membrane",
        list(zip(pos, z)) + list(zip(pos[::-1], z[::-1] + 0.0125)),
        fep,
        "membrane",
    )
    if high and not cut:
        face.location.z = 0.00015
    line = block["liquid"]
    step = 1 if high else 3
    base = np.linspace(0, line[-1][0], 101 if high else 28, endpoint=False)
    b = list(zip(base, np.interp(base, x, gap) + 0.0125))
    b += [(a, h + 0.0625) for a, h in line[::-step]]
    if b[-1][0] != 0:
        b.append((0.0, line[0][1] + 0.0625))
    item = spin(api, "Ga-In-Sn", b, api.metal, "drop")
    if high:
        item.location.z = 3.7 if cut else 0.00037
    if high:
        for i in range(64):
            a = i * pi / 32.0
            p = 5.75 if i % 4 else 5.58
            tic = api.box(
                "Registration",
                (p * cos(a), p * sin(a), 0.463 + (1.62 if cut else 0)),
                (0.18 if i % 4 else 0.5, 0.022, 0.003),
                cap if i % 8 else shim,
                "lid",
                0.0007,
            )
            tic.rotation_euler.z = a
        api.panel((-15, 14, 38), 1.8, 33, 730, (0.64, 0.8, 1.0))
        api.panel((21, 19, 24), 3, 34, 680, (1.0, 0.82, 0.64))
        api.panel((-14, -23, 8), 2, 26, 360, (0.77, 0.85, 1.0))
        api.panel((23, -17, 6), 1.4, 26, 250, (0.91, 0.93, 1.0))
        if view == "open":
            api.camera((21, -51, 23), (0, 0, 0.9), 17.6, 1.26)
        elif view == "side":
            api.camera((13, -24, 4.6), (0, 0, 1.3), 5.86, 1.9)
        elif view == "front":
            api.camera((-17, -36, 30), (0, 0, 0.4), 10.8, 1.55)
        else:
            raise ValueError(view)
