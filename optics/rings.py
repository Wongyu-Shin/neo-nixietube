"""Rear annuli at nominal scale. Cycles stills use complex metal indices.
The exploded view translates parts along the normal without stretching them.
"""

import json
from math import radians
from pathlib import Path

import bpy
import numpy as np
from bridge import interface, plug
from flare import conductor


def gold(api, name, roughness):
    m = api.surface(name, (0.975, 0.72, 0.345), 1.0, roughness)
    if api.view == "glb":
        return m
    t = m.node_tree
    metal = t.nodes.new("ShaderNodeBsdfMetallic")
    metal.fresnel_type = "PHYSICAL_CONDUCTOR"
    # P.B. Johnson and R.W. Christy, Phys Rev B 6, 4370 (1972). Au, nm.
    rgb = [630.0, 550.0, 460.0]
    x = [450.9, 471.4, 548.6, 582.1, 616.8, 659.5]
    for key, v in [
        ("IOR", [1.38, 1.31, 0.43, 0.29, 0.21, 0.14]),
        ("Extinction", [1.914, 1.849, 2.455, 2.863, 3.272, 3.697]),
    ]:
        for j, val in enumerate(np.interp(rgb, x, v)):
            metal.inputs[key].default_value[j] = float(val)
    metal.inputs["Roughness"].default_value = roughness
    t.links.new(metal.outputs[0], t.nodes["Material Output"].inputs["Surface"])
    return m


def make(api):
    h = api.state * 0.1
    data = json.loads(Path("web/app/gallium/rings.json").read_text())
    form = next(row for row in data["shapes"] if abs(row["h"] - h) < 1.0e-6)
    view = api.view
    open_view = view == "open"
    n = 1.5255
    covers = [
        api.surface(k, (0.992, 0.997, 0.999), 0, 0.014, n)
        for k in ("Lower window", "Upper window")
    ]
    film = gold(api, "Au | pickup", 0.145)
    common = gold(api, "Au | guard", 0.25)
    ref = gold(api, "Au | reference", 0.17)
    block = api.surface(
        "Carbon ceramic", (0.043, 0.053, 0.064), 0.24, 0.305, grain=0.004
    )
    glue = api.surface(
        "Insulating bond", (0.046, 0.033, 0.026), 0.02, 0.414, grain=0.001
    )
    if view != "glb":
        tr = block.node_tree
        b = tr.nodes["Principled BSDF"]
        bn = tr.nodes.new("ShaderNodeBevel")
        bn.samples = 5
        bn.inputs["Radius"].default_value = 0.073
        tr.links.new(tr.nodes.get("Bump").outputs["Normal"], bn.inputs["Normal"])
        tr.links.new(bn.outputs["Normal"], b.inputs["Normal"])
    mat = dict(
        reference=ref, sense=film, inner=common, outer=common, adhesive=glue, seat=block
    )
    for p, v, f in api.cad("rings"):
        i = p["side"]
        kind = p["group"]
        up = 1 if i else -1
        g = (
            ("window" if i else "floor")
            if kind == "glass"
            else ("top-" if i else "bottom-") + kind
        )
        m = covers[i] if kind == "glass" else mat[kind]
        bevel = 0.0
        o = api.mesh(g, v, f, m, g, bevel)
        if i:
            o.location.z += h - 3.0
        if open_view:
            amount = dict(
                glass=1.45,
                sense=3.6,
                reference=4.3,
                inner=3.0,
                outer=3.0,
                adhesive=5.35,
                seat=6.6,
            )
            o.location.z += up * amount[kind]
        elif view not in ("glb", "open") and kind in (
            "reference",
            "sense",
            "inner",
            "outer",
        ):
            # Avoid coincident triangles on the gold/glass interface.
            o.location.z += up * 0.00015
    metal = plug(api, form["profile"], 144 if view == "glb" else 256)
    metal.scale.z = 1.0 - 0.002 / h
    metal.location.z = 0.001
    if view == "glb":
        return
    if open_view:
        metal.location.z = 0.0
    conductor(api)
    if not open_view:
        for i, k in enumerate(covers):
            interface(k, (0, 0, h * i), np.sqrt(form["area"][i] / np.pi), n)
    world = api.scene.world.node_tree
    env = world.nodes.new("ShaderNodeTexEnvironment")
    env.image = bpy.data.images.load(str(Path(api.args[6]) / "artist_workshop_2k.hdr"))
    mode = world.nodes.new("ShaderNodeMapping")
    mode.inputs["Rotation"].default_value = (0, 0, radians(63))
    world.links.new(
        world.nodes.new("ShaderNodeTexCoord").outputs["Generated"], mode.inputs[0]
    )
    world.links.new(mode.outputs[0], env.inputs[0])
    world.links.new(env.outputs[0], api.background.inputs["Color"])
    api.scene.render.film_transparent = False
    api.scene.render.image_settings.color_mode = "RGB"
    api.background.inputs["Strength"].default_value = 0.19
    api.scene.view_settings.exposure = 1.5
    if open_view:
        api.box("Mat", (0, 0, -35), (940, 900, 3), api.black, bevel=0.0)
    else:
        from room import walnut

        surface = walnut(api, Path(api.args[6]))
        api.box("Surface", (0, 0, -13.6002), (410, 420, 24), surface, bevel=1.0)
    api.box("Flag", (0, 39, 2), (250, 1, 210), api.black, bevel=0.0)
    api.panel((24, 21, 0.0), 3.1, 16.2, 194, (1.0, 0.93, 0.87))
    api.panel((26, -21, 4.0), 1.8, 28.0, 129, (0.78, 0.91, 1.0))
    api.panel((-21, 3, 3.0), 0.86, 18.0, 75, (0.78, 0.87, 1.0))
    api.panel((-26, 4.2, 3.0), 1.62, 18.0, 119, (0.82, 0.94, 1.0))
    api.panel((-14, -8, 30), 2.0, 42.0, 445, (0.77, 0.89, 1.0))
    api.panel((25, 0, 30), 4.0, 45.0, 920, (1.0, 0.87, 0.68))
    api.panel((0, 35, 4), 27, 1.0, 295, (0.86, 0.93, 1.0))
    api.panel((0, -26, 18), 19, 1.8, 128, (0.86, 0.95, 1.0))
    api.panel((14, 22, 26), 16, 4, 460, (0.8, 0.9, 1))
    api.panel((15, -17, 2), 0.62, 8, 62, (1, 0.69, 0.4))
    api.panel((-4, -26, 2), 0.94, 18, 110, (0.78, 0.89, 1.0))
    # Broad front flag and strip boxes control the specular horizon.
    flag = api.box("Camera drape", (0, -54, 2), (180, 1, 166), api.black, bevel=0.0)
    flag.visible_camera = False
    api.panel((-17, -26, 5), 6.3, 20, 275, (0.77, 0.91, 1))
    api.panel((8, -21, 2), 2.9, 26, 248, (1.0, 0.98, 0.93))
    api.panel((11, -21, 2), 0.7, 26, 69, (1.0, 0.92, 0.86))
    api.panel((-9, -24, 29), 36, 16, 1950, (0.89, 0.95, 1.0))
    if open_view:
        api.scene.view_settings.exposure = 2.25
        api.panel((12, 10, -0.2), 9, 30, 440, (0.82, 0.94, 1.0))
        api.panel((5, 23, 9), 25, 5.2, 820, (1, 0.9, 0.83))
        api.panel((-15, 19, -22), 28, 22, 3100, (0.73, 0.81, 1.0))
    if view == "macro":
        api.panel((-9, 14, 30), 21, 32, 440, (1.0, 0.94, 0.84))
        api.panel((4, 16, 30), 1.8, 30, 320, (0.8, 0.9, 1.0))
        api.scene.view_settings.exposure = 2.0
    if open_view:
        api.camera((27, -84, 28), (0, 0, 1.5), 32, 1.32, -9)
    elif view == "side":
        api.camera((-14, -119, h * 0.5), (0, 0, h * 0.5), 6.6, 1.95, 0)
    elif view == "macro":
        api.camera((6, -28, 61), (0, 0, h), 9.0, 1.48, 8)
    else:
        api.scene.view_settings.exposure = 1.92
        api.panel((-5, -15, 26), 85, 21, 3000, (0.72, 0.87, 1.0))
        api.panel((6, -7, 28), 34, 12, 930, (1.0, 0.85, 0.7))
        api.camera((25, -100, 12), (0, 0, h * 0.49), 14.9, 1.68, -5)
