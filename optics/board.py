"""Two copies of the same dry PCB, STEP import and rear legend at 1 BU/mm."""

from math import radians
from pathlib import Path
import bpy
from rings import gold
from bridge import plug, interface
from flare import conductor
from room import walnut


def finish(api, name, r):
    m = gold(api, name, r)
    if api.view != "glb":
        t = m.node_tree
        node = next(n for n in t.nodes if n.type == "BSDF_METALLIC")
        p = t.nodes.new("ShaderNodeTexNoise")
        p.inputs["Scale"].default_value = 11
        t.links.new(
            t.nodes.new("ShaderNodeTexCoord").outputs["Object"], p.inputs["Vector"]
        )
        bump = t.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.32
        bump.inputs["Distance"].default_value = 0.009
        t.links.new(p.outputs["Fac"], bump.inputs["Height"])
        t.links.new(bump.outputs["Normal"], node.inputs["Normal"])
    return m


def ink(api, data, side, m, group):
    c = bpy.data.curves.new(group + " print", type="CURVE")
    c.dimensions = "3D"
    c.resolution_u = 1
    c.bevel_depth = data["ink"] / 2
    c.bevel_resolution = 2
    c.fill_mode = "FULL"
    c.use_fill_caps = True
    for a, b in data["legend"]:
        s = c.splines.new("POLY")
        s.points.add(1)
        for node, (x, y) in zip(s.points, [a, b]):
            node.co = ((-1 if side else 1) * x, y, 0, 1)
    obj = bpy.data.objects.new(group + " print", c)
    api.scene.collection.objects.link(obj)
    obj.scale.z = 0.16
    obj.location.z = data["h"] + data["rear"] if side else -data["rear"]
    return api.part(obj, group + " legend", m, group)


def foil_relief(api, side, paths=((0, -12), (4.88, 12)), branches=()):
    # Height lost above the isolation routed into the rear 35 micrometre copper.
    # Smooth over 60 µm for the assumed partially filling liquid photo-mask.
    import numpy as np

    m = api.surface(
        "Resist " + str(side), (0.006, 0.062, 0.043), 0.12, 0.30, grain=0.005
    )
    if api.view == "glb":
        return m
    t = m.node_tree
    n = 1536
    grid = (np.arange(n, dtype=np.float32) + 0.5) * 30 / n - 15
    x, y = np.meshgrid(-grid if side else grid, grid)
    copper = np.ones_like(x)
    for left, right in paths:
        d = np.minimum.reduce(
            [
                np.hypot(x - left, y) - 0.35,
                *(np.hypot(x - pad, y) - 0.35 for start,pad in branches if start==left),
                np.hypot(x - right, y) - 0.9,
                np.hypot(x - np.clip(x, min(left, right), max(left, right)), y) - 0.15,
            ]
        )
        copper *= np.clip((abs(d - 0.125) - 0.085) / 0.08, 0.0, 1.0)
    outside = np.maximum(abs(x), abs(y))
    holes = np.hypot(abs(x) - 12.5, abs(y) - 12.5)
    copper *= np.clip((holes - 1.61) / 0.08, 0.0, 1.0) * np.clip(
        (14.59 - outside) / 0.08, 0.0, 1.0
    )
    im = bpy.data.images.new(
        "Rear relief " + str(side), width=n, height=n, float_buffer=True
    )
    im.colorspace_settings.name = "Non-Color"
    im.pixels.foreach_set(
        np.stack((copper, copper, copper, np.ones_like(x)), axis=-1).ravel()
    )
    tex = t.nodes.new("ShaderNodeTexImage")
    tex.image = im
    t.links.new(
        t.nodes.new("ShaderNodeTexCoord").outputs["Generated"], tex.inputs["Vector"]
    )
    bump = t.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.84
    bump.inputs["Distance"].default_value = 0.024
    b = t.nodes["Principled BSDF"]
    t.links.new(tex.outputs["Color"], bump.inputs["Height"])
    t.links.new(t.nodes["Bump"].outputs[0], bump.inputs["Normal"])
    t.links.new(bump.outputs[0], b.inputs["Normal"])
    mix = t.nodes.new("ShaderNodeMixRGB")
    mix.inputs[1].default_value = (0.003, 0.025, 0.014, 1.0)
    mix.inputs[2].default_value = (0.009, 0.066, 0.048, 1.0)
    t.links.new(tex.outputs["Color"], mix.inputs[0])
    t.links.new(mix.outputs[0], b.inputs["Base Color"])
    return m


def laminate(m):
    # Woven glass cloth behind epoxy. The exact laminate grade is a fit parameter.
    t = m.node_tree
    pos = t.nodes.new("ShaderNodeTexCoord").outputs["Object"]
    axis = t.nodes.new("ShaderNodeSeparateXYZ")
    t.links.new(pos, axis.inputs[0])
    waves = []
    for vec, k in zip(
        axis.outputs, [2 * 3.14159 / 0.31, 2 * 3.14159 / 0.30, 2 * 3.14159 / 0.19]
    ):
        freq = t.nodes.new("ShaderNodeMath")
        freq.operation = "MULTIPLY"
        freq.inputs[1].default_value = k
        t.links.new(vec, freq.inputs[0])
        wave = t.nodes.new("ShaderNodeMath")
        wave.operation = "SINE"
        t.links.new(freq.outputs[0], wave.inputs[0])
        waves.append(wave.outputs[0])
    grid = t.nodes.new("ShaderNodeMath")
    grid.operation = "MULTIPLY"
    for i in range(2):
        t.links.new(waves[i], grid.inputs[i])
    mix = t.nodes.new("ShaderNodeMath")
    mix.operation = "MULTIPLY_ADD"
    mix.inputs[1].default_value = 0.23
    t.links.new(grid.outputs[0], mix.inputs[0])
    t.links.new(waves[2], mix.inputs[2])
    node = t.nodes.new("ShaderNodeMapRange")
    node.inputs["From Min"].default_value = -1.23
    node.inputs["From Max"].default_value = 1.23
    t.links.new(mix.outputs[0], node.inputs["Value"])
    color = t.nodes.new("ShaderNodeMixRGB")
    color.inputs[1].default_value = (0.148, 0.12, 0.055, 1.0)
    color.inputs[2].default_value = (0.231, 0.16, 0.072, 1.0)
    t.links.new(node.outputs[0], color.inputs[0])
    t.links.new(color.outputs[0], t.nodes["Principled BSDF"].inputs["Base Color"])


def make(api):
    view = api.view
    model = view == "glb"
    open_view = view == "open"
    flat = view in ["front", "macro", "rear"]
    data = api.cad("board")
    h = data["h"]
    n = 1.5255
    close = view == "rim"
    shift = 0.0
    if close:
        import json

        entry = json.loads(Path("web/app/gallium/ratio-shapes.json").read_text())[
            api.state
        ]
        shift = -0.001 * entry["z"]
        h += shift
        data["form"] = entry["points"]
        assert abs(data["form"][-1][1] - h) < 1.0e-7
    else:
        assert abs(h - api.state / 100) < 1e-6
    covers = [
        api.surface(k, (0.988, 0.996, 1.0), 0, 0.016, n)
        for k in ("Cover lower", "Cover upper")
    ]
    pads = finish(api, "Immersion Au", 0.205)
    film = [foil_relief(api, i) for i in range(2)]
    screen = api.surface("Forest green", (0.008, 0.053, 0.04), 0.08, 0.31, grain=0.006)
    slab = api.surface(
        "Glass filled epoxy", (0.382, 0.225, 0.065), 0, 0.495, grain=0.013
    )
    silk = api.surface("Silkscreen", (0.87, 0.91, 0.89), 0, 0.56, grain=0.007)
    washer = api.surface("Dielectric shim", (0.90, 0.94, 0.955), 0, 0.13, 1.57)
    if not model:
        laminate(slab)
        m = slab.node_tree
        node = m.nodes.new("ShaderNodeBevel")
        node.inputs["Radius"].default_value = 0.027
        node.samples = 5
        m.links.new(m.nodes["Bump"].outputs["Normal"], node.inputs["Normal"])
        m.links.new(node.outputs["Normal"], m.nodes["Principled BSDF"].inputs["Normal"])
    for (side, key), v, f in data["parts"]:
        if flat and key in ("glass", "spacer"):
            continue
        s = 1 if side else -1
        board = "top-" if side else "bottom-"
        group = board + key
        if key == "barrel" and max(abs(y) for _, y, _ in v) < 1:
            group = board + ("R" if abs(v[0][0]) < 1 else "Q") + "-barrel"
        mt = (
            {
                "glass": covers[side],
                "core": slab,
                "mask": screen,
                "rear": film[side],
                "spacer": washer,
                "barrel": api.brass,
            }
        ).get(key, pads)
        obj = api.mesh(group, v, f, mt, group, 0.0)
        printed = [ink(api, data, side, silk, group)] if key == "rear" else []
        for o in [obj, *printed]:
            if side:
                o.location.z += shift
            if flat:
                o.rotation_euler.z = radians(-5 if side else 6)
                o.location.x += s * 17.65
                o.location.y += s * 1.05
                if side:
                    o.location.z -= h + 0.18 + data["rear"]
            elif open_view:
                o.location.z += s * {"glass": 2.6, "spacer": 5.2}.get(key, 8.5)
            if not model and key in ("Q", "I", "R", "O"):
                o.location.z -= s * 0.0002
    if not flat:
        liquid = plug(api, data["form"], 128 if model else 960 if close else 320)
        liquid.scale.z = 1.0 - 0.002 / h
        liquid.location.z = 0.001
        if model:
            return
        conductor(api)
        if not open_view:
            for side, m in enumerate(covers):
                interface(m, (0, 0, h * side), data["form"][-side][0], n)
    path = Path(api.args[6])
    world = api.scene.world.node_tree
    env = world.nodes.new("ShaderNodeTexEnvironment")
    env.image = bpy.data.images.load(str(path / "artist_workshop_2k.hdr"))
    mode = world.nodes.new("ShaderNodeMapping")
    mode.inputs["Rotation"].default_value = (0, 0, radians(63))
    world.links.new(
        world.nodes.new("ShaderNodeTexCoord").outputs["Generated"], mode.inputs[0]
    )
    world.links.new(mode.outputs[0], env.inputs[0])
    world.links.new(env.outputs[0], api.background.inputs["Color"])
    api.scene.render.film_transparent = False
    api.scene.render.image_settings.color_mode = "RGB"
    api.background.inputs["Strength"].default_value = 0.21
    api.scene.view_settings.exposure = 1.18
    api.box(
        "Optical bench",
        (0, 0, -53.8 if open_view else -11.817),
        (810, 850, 20),
        api.black if open_view else walnut(api, path),
        bevel=1,
    )
    api.panel((-22, -38, 54), 60, 82, 3250, (0.88, 0.95, 1))
    api.panel((40, 5, 14), 4, 76, 2400, (1, 0.84, 0.68))
    api.panel((-34, 21, 23), 6, 56, 1055, (0.73, 0.89, 1))
    api.panel((0, 60, 27), 104, 5, 1100, (0.83, 0.93, 1))
    if flat:
        api.panel((15, 39, 66), 47, 36, 4300, (1, 0.94, 0.87))
        api.panel((-42, 7, 35), 15, 68, 1750, (1, 0.88, 0.76))
        api.panel((14, -15, 40), 34, 19, 1050, (0.8, 0.92, 1))
        if view == "macro":
            api.camera((7, -46, 39), (-17.3, -1.8, 0), 13.4, 1.7, -18)
        elif view == "rear":
            api.camera((43, -61, 100), (17.65, 0.9, -0.4), 41.8, 1.39, 13)
        else:
            api.camera((12, -69, 127), (0, 0.0, -0.6), 48, 1.79, 0)
        from mathutils import Vector

        cam = api.scene.camera
        focus = {
            "macro": (-17.3, -1.8, 0),
            "front": (0, 0, -0.6),
            "rear": (17.65, 0.9, -0.4),
        }
        cam.data.dof.use_dof = True
        cam.data.dof.focus_distance = (cam.location - Vector(focus[view])).length
        cam.data.dof.aperture_fstop = 29 if view == "macro" else 15
        cam.data.dof.aperture_blades = 9
    else:
        for x, w, tint, energy in [
            (-30, 16, (0.86, 0.87, 1), 420),
            (-17, 2, (1, 0.85, 0.66), 148),
            (-7, 1, (0.84, 0.91, 1), 79),
            (13, 9, (0.88, 0.96, 1), 610),
            (22, 1, (1, 0.91, 0.77), 105),
        ]:
            api.panel((x, -32, 0.45), w, 18, energy, tint)
        api.panel((38, -2, 0.49), 3, 21, 112, (1, 0.96, 0.82))
        api.panel((-39, 15, 0.49), 11, 21, 252, (0.81, 0.87, 1))
        api.panel((0, 33, 0.44), 70, 3.1, 545, (0.79, 0.92, 1))
        if close:
            api.scene.view_settings.exposure = 2.12
            api.panel((30, 20, 0.5), 4, 24, 470, (0.89, 0.98, 1))
            api.panel((31, -16, 0.5), 7, 27, 520, (1, 0.75, 0.43))
            api.camera((4.17, -102, 0.53), (4.17, 0, 0.53), 1.83, 1.75, 0)
        elif open_view:
            api.panel((-19, 22, -16), 74, 9, 2140, (1, 0.86, 0.68))
            api.panel((10, -30, -8), 46, 9, 1750, (0.74, 0.93, 1))
            api.camera((32, -116, 44), (0, 0, 0.54), 42, 1.42, -9)
        else:
            api.scene.view_settings.exposure = 2.5
            api.camera((0, -240, 0.54), (0, 0, 0.54), 6.5, 2.15, 0)
