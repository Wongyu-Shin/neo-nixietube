"""Two-electrode neon display, native mm. Structural meshes come from STEP."""

from pathlib import Path
from math import radians
import bpy
import numpy as np
import emitter
from wheel import light
from room import walnut


def hot_wire(api, profile):
    # One continuous emitter with an axial black-body radiance lookup.
    m = api.surface("Thermionic wire", (0.36, 0.30, 0.23), 0.22, 0.62)
    tree = m.node_tree
    bs = tree.nodes["Principled BSDF"]
    coord = tree.nodes.new("ShaderNodeTexCoord")
    sep = tree.nodes.new("ShaderNodeSeparateXYZ")
    tree.links.new(coord.outputs["Generated"], sep.inputs[0])
    tex = bpy.data.images.new(
        "Temperature gradient", len(profile), 1, float_buffer=True
    )
    tex.colorspace_settings.name = "Non-Color"
    tex.pixels.foreach_set(np.c_[profile, np.ones(len(profile))].astype("f").ravel())
    tex.update()
    line = tree.nodes.new("ShaderNodeTexImage")
    line.image = tex
    line.extension = "EXTEND"
    uv = tree.nodes.new("ShaderNodeCombineXYZ")
    uv.inputs[1].default_value = 0.5
    tree.links.new(sep.outputs[2], uv.inputs[0])
    tree.links.new(uv.outputs[0], line.inputs[0])
    tree.links.new(line.outputs[0], bs.inputs["Emission Color"])
    bs.inputs["Emission Strength"].default_value = 1.0
    return m


def furniture(api, assets):
    # A visual enclosure around the insert. It carries no seal rating.
    walnut_mat = walnut(api, assets)
    for node in walnut_mat.node_tree.nodes:
        if node.type == "TEX_IMAGE":
            node.projection = "BOX"
            node.projection_blend = 0.09
        elif node.type == "MAPPING":
            node.inputs["Scale"].default_value = (1 / 205, 1 / 205, 1 / 205)
            node.inputs["Rotation"].default_value[2] = radians(74)
        elif node.type == "MIX_RGB":
            node.inputs[2].default_value = (0.51, 0.34, 0.25, 1.0)
    ceramic = api.surface(
        "Black ceramic", (0.009, 0.012, 0.018), 0.35, 0.42, grain=0.009
    )
    body = api.surface(
        "Anodised aluminium", (0.075, 0.078, 0.084), 0.88, 0.32, grain=0.002
    )
    ring = api.surface("Bronze chamfer", (0.425, 0.224, 0.132), 0.91, 0.29, grain=0.002)
    case = api.surface("Outer glass", (0.998, 0.999, 1.0), 0, 0.009, 1.4714)
    api.box("Outer pane", (0, -5.2, 0), (63.0, 2.2, 57.6), case, bevel=0.65)
    api.box("Housing", (0, 15.6, 0), (67, 6.2, 67), body, bevel=2.1)
    for s in (-1, 1):
        api.box("Side rail", (33.5 * s, 5.1, 0), (3.8, 26.2, 67.0), body, bevel=1.1)
        api.box("End rail", (0, 5.1, s * 31.5), (63.2, 26.2, 4.0), body, bevel=0.7)
        api.box("Edge", (31.58 * s, -7.25, 0), (1.25, 1.16, 58.4), ring, bevel=0.28)
        api.box("End", (0, -7.25, 28.96 * s), (62.0, 1.16, 1.18), ring, bevel=0.22)
        api.box(
            "Inner trim", (0, -3.3, 23.2 * s), (61.9, 1.05, 9.2), ceramic, bevel=0.175
        )
        api.box(
            "Inner trim", (28.65 * s, -3.3, 0), (5.1, 1.05, 37.19), ceramic, bevel=0.12
        )
        for top in (-1, 1):
            api.pin(
                (27.9 * s, -3.93, 23.8 * top),
                1.0,
                0.33,
                api.satin,
                (np.pi / 2, 0.0, 0.0),
            )
            api.box(
                "Slot",
                (27.9 * s, -4.111, 23.8 * top),
                (1.18, 0.06, 0.21),
                api.black,
                bevel=0.024,
            )
    api.box("Foot", (0, 5.6, -34.15), (58, 20, 1.4), body, bevel=0.54)
    api.box("Base", (0, 5.4, -41.2), (95, 49, 13), walnut_mat, bevel=2.0)
    # A soft, out-of-focus reference for the physical size.
    linen = api.surface("Cloth cover", (0.05, 0.075, 0.067), rough=0.65, grain=0.028)
    paper = api.surface("Paper edges", (0.61, 0.52, 0.41), rough=0.77, grain=0.018)
    for i in range(3):
        for depth, t, m in [
            (0.72, 1.44, linen),
            (9.0, 15.3, paper),
            (17.25, 1.4, linen),
        ]:
            size = 138.0 if m is paper else 142.0
            o = api.box(
                "Book",
                (-198 + 7 * i, 170 + 7 * i, -49.65 + 18 * i + depth),
                (size, 187, t),
                m,
                bevel=0.57,
            )
            o.rotation_euler.z = radians(9 - 7 * i)
    for x in (-33, 33):
        api.box("Pad", (x, 5.4, -48.675), (9, 39, 1.95), ceramic, bevel=0.55)


def make(api):
    view = api.view
    glb = view == "glb"
    opened = view == "open"
    digit = api.state
    volume = (
        None
        if opened or glb or digit < 0
        else np.load(api.folder / f"comb-{digit}.npz")
    )
    emitter.finish(api, fill=False)
    surface = {
        "glass": api.surface("Conductive glass", (0.962, 0.986, 0.987), 0, 0.015, 1.52),
        "alumina": api.pearl,
        "dark": api.metal_wire,
        "pattern": api.steel,
        "spring": api.satin,
        "oxide": api.surface("Cold filament", (0.25, 0.24, 0.23), 0.29, 0.61),
    }
    if volume is not None:
        active = hot_wire(api, volume["wire"])
    for data in api.cad("comb"):
        group = data["group"]
        verts, faces = data["tri"]
        finish = surface[data["finish"]]
        if (
            volume is not None
            and group == "wire"
            and int(data["net"][1:]) // 2 == digit % 5
        ):
            finish = active
        radius = {
            "glass": 0.095,
            "alumina": 0.035,
            "pattern": 0.019,
            "spring": 0.006,
            "dark": 0.011,
            "oxide": 0,
        }[data["finish"]]
        obj = api.mesh(
            data["name"], api.rotate(verts), faces, finish, group, 0 if glb else radius
        )
        obj["net"] = data["net"]
        if opened:
            dist = dict(
                back=-23.0, row=-10.0, mask=1.0, cathode=13.0, wire=13.0, window=26.0
            )[group]
            obj.location.y = -dist
    if glb:
        return
    if volume is not None:
        x, y = volume["position"]
        emitter.cloud(api, volume["rgb"], (x, -0.35, y), (28.8, 1.9, 18.0), 1.0)
    assets = Path(api.args[6])
    light(api, assets, opened, panels=False)
    if opened:
        sky = api.scene.world.node_tree.nodes.get("Mapping")
        if sky:
            sky.inputs["Rotation"].default_value[2] = radians(-47)
        api.camera((148, -108, 71), (0, 0, 0), 86.0, 1.46)
        return
    dim = view in ("desk", "night", "detail")
    if view in ("desk", "night"):
        furniture(api, assets)
    if view == "desk":
        api.camera((83, -244, 43), (-3, 0, -6), 106.0, 1.48)
    elif view == "night":
        api.camera((-57, -139, 26), (0, 0, -4), 68.0, 1.45)
    elif view == "detail":
        api.camera((x + 24, -79, y + 9), (x, -0.2, y), 19.8, 1.45)
    elif view == "spring":
        api.camera((-47, -49, -46), (-11, 3, -21.7), 22, 1.52)
    else:
        api.camera((12, -172, 16), (0, 0, 0), 66.0, 1.32)
    sky = api.scene.world.node_tree.nodes.get("Mapping")
    if sky:
        sky.inputs["Rotation"].default_value[2] = radians(-43)
    scale = (
        1.14 if view == "desk" else 0.56 if view == "night" else 1.04 if dim else 1.08
    )
    api.background.inputs["Strength"].default_value = 0.22 * scale
    api.scene.view_settings.exposure = (
        -0.12 if view == "detail" else 0.48 if dim else 1.3
    )
    api.panel((-108, -57, 114), 105, 44, 34000 * scale, (1.0, 0.875, 0.76))
    api.panel((44, 54, 78), 62, 26, 35200 * scale, (0.78, 0.87, 1.0))
    api.panel((84, -21, 14), 7, 77, 12500 * scale, (0.60, 0.77, 0.98))
    api.panel((-29, -95, 49), 117, 8, 7500 * scale, (1.0, 0.9, 0.83), glossy=False)
    api.panel((-102, -58, -29), 19, 54, 5800 * scale, (0.85, 0.93, 1.0), glossy=False)
    if view in ("desk", "night"):
        api.panel(
            (-141, -132, 83), 106, 96, 111000 * scale, (1.0, 0.90, 0.78), glossy=False
        )
        api.panel((-99, 48, 72), 84, 104, 177000 * scale, (1.0, 0.87, 0.71))
        api.panel((125, -70, 43), 27, 105, 54300 * scale, (0.82, 0.88, 1.0))
        api.panel((0, -65, 103), 85, 34, 37400 * scale, (1.0, 0.88, 0.79))
        camera = api.scene.camera
        camera.data.dof.use_dof = True
        camera.data.dof.focus_distance = camera.location.length - 4.0
        # Blender converts lens mm to metres. Here a scene unit is 1 mm.
        camera.data.dof.aperture_fstop = 0.013 if view == "desk" else 0.015
        camera.data.dof.aperture_blades = 9
    if view != "spring":
        panel = api.panel((-86, -318, 93), 420, 140, 52000 * scale, (0.76, 0.853, 1.0))
        panel.rotation_euler.rotate_axis("Z", radians(-27))
    if view == "spring":
        api.panel((-23, 17, -46), 62, 21, 10500, (1.0, 0.9, 0.79), where=(-10, 4, -22))
        api.panel((35, 12, -38), 13, 26, 4200, (0.72, 0.88, 1.0), where=(-10, 4, -22))
    if view not in ("desk", "night"):
        api.box("Backdrop", (0, 68, -2), (340.0, 4.0, 225.0), api.porcelain, bevel=0.0)
