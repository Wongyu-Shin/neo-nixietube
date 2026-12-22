"""Tabletop Cycles scene. Material maps and world are CC0 from Poly Haven.
See REPRODUCE for the asset IDs and checksums. Models keep 1 BU per mm.
"""

from math import radians
import os
import bpy
from mathutils import Vector


def walnut(api, folder):
    m = api.surface("Black walnut", (0.19, 0.12, 0.07))
    t = m.node_tree
    b = t.nodes["Principled BSDF"]
    uv = t.nodes.new("ShaderNodeTexCoord").outputs["Object"]
    coords = t.nodes.new("ShaderNodeMapping")
    coords.inputs["Scale"].default_value = (1 / 510, 1 / 510, 1 / 510)
    coords.inputs["Rotation"].default_value[2] = radians(23)
    coords.inputs["Location"].default_value = (0.52, 0.43, 0.0)
    t.links.new(uv, coords.inputs["Vector"])
    for kind, title in [
        ("diff", "Base Color"),
        ("nor_gl", "Normal"),
        ("rough", "Roughness"),
    ]:
        tex = t.nodes.new("ShaderNodeTexImage")
        tex.image = bpy.data.images.load(
            str(folder / f"american_walnut_veneer_{kind}_2k.jpg"), check_existing=True
        )
        if kind != "diff":
            tex.image.colorspace_settings.name = "Non-Color"
        t.links.new(coords.outputs[0], tex.inputs[0])
        node = tex
        if kind == "nor_gl":
            node = t.nodes.new("ShaderNodeNormalMap")
            node.inputs["Strength"].default_value = 0.58
            t.links.new(tex.outputs[0], node.inputs["Color"])
        elif kind == "rough":
            node = t.nodes.new("ShaderNodeMath")
            node.operation = "MULTIPLY_ADD"
            node.inputs[1].default_value = 0.68
            node.inputs[2].default_value = 0.065
            t.links.new(tex.outputs[0], node.inputs[0])
        elif kind == "diff":
            node = t.nodes.new("ShaderNodeMixRGB")
            node.blend_type = "MULTIPLY"
            node.inputs[0].default_value = 1.0
            node.inputs[2].default_value = (0.62, 0.46, 0.34, 1.0)
            t.links.new(tex.outputs[0], node.inputs[1])
        t.links.new(node.outputs[0], b.inputs[title])
    return m


def place(api, folder):
    scene = api.scene
    for obj in list(scene.objects):
        if obj.type in ("LIGHT", "CAMERA"):
            bpy.data.objects.remove(obj, do_unlink=True)
    scene.render.film_transparent = False
    scene.render.image_settings.color_mode = "RGB"
    world = scene.world.node_tree
    env = world.nodes.new("ShaderNodeTexEnvironment")
    env.image = bpy.data.images.load(str(folder / "artist_workshop_2k.hdr"))
    coords = world.nodes.new("ShaderNodeMapping")
    coords.inputs["Rotation"].default_value = (0, 0, radians(87))
    world.links.new(
        world.nodes.new("ShaderNodeTexCoord").outputs["Generated"], coords.inputs[0]
    )
    world.links.new(coords.outputs[0], env.inputs[0])
    world.links.new(env.outputs[0], api.background.inputs["Color"])
    api.background.inputs["Strength"].default_value = 0.64
    wood = walnut(api, folder)
    is_panel = api.kind in ("p10", "emitter")
    is_tank = api.kind == "gallium"
    if is_panel:
        bottom = -36.2
        api.box("Cradle", (0, 2, -33.0), (88, 24.0, 6), api.dark, bevel=1.6)
        api.box("Plinth", (0, 2, -36.1), (84, 21, 0.2), api.black, bevel=0.08)
        api.box(
            "Veneer inlay", (0, -10.025, -32.1), (78, 0.08, 0.24), api.brass, bevel=0.03
        )
        for sign in (-1, 1):
            api.box(
                "Bezel",
                (sign * 38.55, -2.84, 0),
                (3.1, 5.75, 57.8),
                api.dark,
                bevel=0.69,
            )
        c = (80, -255, 59)
        aim = (-4, 0, -1)
        field = 88
    elif api.kind == "bubble":
        bottom = -3.20
        c = (104, -353, 128)
        aim = (0, 0, 55)
        field = 169.0
    elif api.kind == "bench":
        bottom = -79.02
        c = (-197, -582, 181)
        aim = (7.0, 0, -24.0)
        field = 219.0
    elif is_tank:
        bottom = -6.54
        for x in (-31, 31):
            api.box("Foot", (x, 0, -6.24), (8.0, 25.0, 0.6), api.black, bevel=0.24)
        c = (-57, -100, 150)
        aim = (2.0, 0, 3.0)
        field = 62.0
    else:
        bottom = -28.275
        api.box("Foot", (0, 0, -27.975), (50, 52, 0.6), api.black, bevel=0.22)
        c = (31, -196, 39)
        aim = (-1, 0, -1.5)
        field = 82.0
    api.box("Desk", (0, 0, bottom - 16), (1140, 800, 32), wood, bevel=4.0)
    # A stack in the distance gives the reflections real scale.
    papers = api.surface("Pulp", (0.46, 0.38, 0.28), rough=0.73, grain=0.04)
    binding = api.surface("Cloth", (0.038, 0.047, 0.038), rough=0.76, grain=0.03)
    for i, (x, y, theta) in enumerate([(-82, 146, 7), (-70, 144, -4)]):
        z = bottom + i * 15
        for dz, d, m in [
            (0.65, 1.3, binding),
            (7.5, 12.4, papers),
            (14.35, 1.3, binding),
        ]:
            w = 158 if m == papers else 162
            o = api.box("Folio", (x, y, z + dz), (w, w * 0.685, d), m, bevel=0.45)
            o.rotation_euler.z = radians(theta)
    api.panel((-220, 62, 162), 138, 110, 52000, (0.89, 0.94, 1), where=(0, 0, 1))
    api.panel((148, -42, 86), 30, 115, 22100, (1, 0.77, 0.53))
    api.panel((-65, -66, 151), 108, 10, 9000, (1, 0.95, 0.89))
    api.panel((10, -175, 89), 40, 84, 9400, (0.75, 0.85, 1), glossy=False)
    api.panel((30, 50, 185), 110, 22, 22000, (1, 0.92, 0.81))
    if api.kind == "bench":
        api.panel(
            (25, -164, 102), 73, 34, 122000, (0.83, 0.91, 1.0), where=(10, 0, -27)
        )
        api.panel((196, 5, 140), 116, 22, 135000, (1.0, 0.86, 0.72), where=(62, 0, -11))
    if is_panel:
        api.panel((-75, -180, 61), 5, 120, 3600, (1.0, 0.96, 0.91))
        api.panel((-15, -200, 166), 129, 77, 42000, (1, 0.98, 0.96))
    if is_tank:
        api.panel((-108, 4, 38), 22, 175, 13900, (0.75, 0.9, 1.0))
        api.panel((28, 73, 56), 68, 16, 17700, (1.0, 0.94, 0.77))
    if api.view == "close":
        if is_tank:
            c = (-31, -40, 89)
            aim = (0, 0, 2.3)
            field = 13.0
        elif is_panel:
            c = (34, -112, 26)
            aim = (12, 0, -8.6)
            field = 35.0
        else:
            c = (35, -180, -4)
            aim = (1, 0, -10)
            field = 43.0
    api.camera(c, aim, field, 1.72)
    camera = scene.camera.data
    camera.dof.use_dof = True
    camera.dof.focus_distance = (Vector(c) - Vector(aim)).length
    # The aperture in Blender's kernel uses the lens in metres while a
    # model unit here is a millimetre. Scale the f-number accordingly.
    camera.dof.aperture_fstop = float(
        os.getenv("NX_APERTURE", "0.020" if api.view == "close" else "0.013")
    )
    camera.dof.aperture_blades = 9
    scene.cycles.adaptive_threshold = 0.008
