"""Two-rail optical study. Actual mm per scene unit, fixed mass assumption."""

from math import radians, pi
from pathlib import Path
from mathutils import Vector, Matrix
import numpy as np
from flare import conductor
from wheel import light
from room import walnut


def finish(o):
    o.data.polygons.foreach_set("use_smooth", np.ones(len(o.data.polygons), dtype=bool))
    o.data.set_sharp_from_angle(angle=radians(25))
    return o


def drop(api, label):
    mesh = np.load(api.folder / ("rail-" + label + ".npz"))
    if label == "water":
        m = api.surface("Water", (0.998, 0.999, 1.0), 0, 0.007, 1.333)
    else:
        m = api.metal
        conductor(api, 1.0)
        for node in m.node_tree.nodes:
            if node.type == "BSDF_METALLIC":
                node.inputs["Thin Film Thickness"].default_value = 0.0
    return finish(api.mesh("Liquid", mesh["v"].tolist(), mesh["t"].tolist(), m, "drop"))


def bench(api):
    for s in (-1.0, 1.0):
        api.bpy.ops.mesh.primitive_cylinder_add(
            vertices=240,
            radius=1.0,
            depth=65.0,
            location=(0, 1.35 * s, 0.0),
            rotation=(0, pi / 2, 0),
        )
        o = api.part(
            api.bpy.context.object,
            "Round track",
            api.surface("PTFE", (0.78, 0.795, 0.79), 0, 0.41, grain=0.005),
            "tube",
        )
        finish(o)
    api.box("Card", (0, 16, 0), (180, 0.2, 140), api.black)
    api.box("Tray", (0, 0, -11), (210, 46, 2), api.dark)
    api.panel((0, 5.0, 14.0), 24.0, 5.0, 1900.0, (0.74, 0.86, 1.0))
    api.panel((8.0, -7.0, 8.0), 4.0, 12.0, 310.0, (1.0, 0.93, 0.85))
    api.panel((-12.0, -8.0, 6.0), 4.0, 16.0, 320.0, (1.0, 0.94, 0.8))
    drop(api, "water")
    api.camera((0, -110, 1.0), (0, 0, 1.0), 7.0, 1.6)
    # Side projection calibration, independent of distance.
    api.scene.camera.data.type = "ORTHO"
    api.scene.camera.data.ortho_scale = 7.0


def hardware(api, assets):
    s = api.surface
    colors = {
        "base": s("Deep navy", (0.017, 0.026, 0.04), 0.54, 0.34, grain=0.004),
        "end": s("Anodised blue", (0.022, 0.049, 0.065), 0.71, 0.265, grain=0.002),
        "wood": walnut(api, assets),
        "gold": s("Brushed brass", (0.92, 0.55, 0.19), 0.97, 0.235, grain=0.002),
        "mark": s("Etched brass", (0.86, 0.6, 0.28), 0.65, 0.26),
        "core": s("Bronze wire", (0.17, 0.105, 0.08), 0.92, 0.285, grain=0.001),
        "tube": s("Capillary", (0.993, 0.998, 1.0), 0, 0.009, 1.51),
        "window": s("Glass", (0.995, 0.999, 1.0), 0, 0.005, 1.51),
        "black": api.black,
        "guard": api.black,
        "blade": api.black,
        "fin": s("Lamella", (0.007, 0.009, 0.011), 0.05, 0.62, grain=0.005),
        "sky": api.source("Dusk", (0.012, 0.25, 1.0), 5.0),
        "amber": api.source("Ember", (1.0, 0.105, 0.008), 6.0),
        "jade": api.source("Sea", (0.008, 1.0, 0.45), 2.45),
    }
    for node in colors["wood"].node_tree.nodes:
        if node.type == "MAPPING":
            node.inputs["Rotation"].default_value = (radians(81), 0, radians(87))
            node.inputs["Scale"].default_value = (0.003, 0.003, 0.003)
    if api.view == "probe":
        for k in ("sky", "amber", "jade"):
            colors[k] = api.source("White panel", (1.0, 1.0, 1.0), 1.0)
    objects = []
    for row in api.cad("rail-cell"):
        g, k = row["group"], row["name"]
        opened = api.view == "open"
        if (opened or api.view == "lightonly") and k in ("lensHood", "lid"):
            continue
        if (
            api.view in ("clear", "unshielded")
            or (api.view == "probe" and api.state % 2 == 0)
        ) and g in ("blade", "guard"):
            continue
        if api.view == "clear" and g == "fin":
            continue
        if api.view == "lightonly" and g not in (
            "blade",
            "guard",
            "fin",
            "sky",
            "jade",
            "amber",
            "rear",
            "black",
        ):
            continue
        if api.view == "section" and (g not in ("tube", "core")):
            continue
        d = dict(
            wood=0.37,
            end=0.17,
            gold=0.048,
            base=0.146,
            core=0.012,
            fin=0.012,
            black=0.045,
            window=0.037,
        ).get(g, 0.0)
        obj = finish(api.mesh(k, row["v"], row["t"], colors[g], g, d))
        if opened and g in ("window", "tube", "core"):
            obj.location.z += 31
            obj.location.y -= 8.0
        if g == "wood":
            center = Vector((0, 7, -9))
            for vertex in obj.data.vertices:
                vertex.co -= center
            obj.location = center
        objects.append(obj)
    return objects


def probe(api, assets):
    # One unit panel radiance. No room or studio light. Keep unfiltered,
    # linear output for the separate integration of two detector regions.
    scene = api.scene
    for obj in scene.objects:
        if obj.type == "LIGHT":
            obj.hide_render = True
    api.background.inputs["Strength"].default_value = 0.0
    scene.cycles.use_denoising = False
    scene.cycles.use_adaptive_sampling = False
    scene.cycles.sample_clamp_indirect = 0.0
    scene.cycles.seed = api.state // 2
    hardware(api, assets)
    if api.state < 4:
        drop(api, "level")
    a = radians(20)
    api.camera((0, -140 * np.cos(a), 1 + 140 * np.sin(a)), (0, 0, 1), 8, 2)
    camera = scene.camera
    camera.data.type = "ORTHO"
    camera.data.ortho_scale = 8.0
    cfg = scene.render.image_settings
    cfg.file_format = "OPEN_EXR"
    cfg.color_depth = "32"
    out = api.folder / ("white%d.exr" % api.state)
    api.render(out)
    rgb = api.bpy.data.images.load(str(out))
    buf = np.empty(len(rgb.pixels), dtype=np.float32)
    rgb.pixels.foreach_get(buf)
    a = buf.reshape((rgb.size[1], rgb.size[0], 4))
    np.save(api.folder / ("sample%d.npy" % api.state), a[:, :, 1])
    cfg.file_format = "PNG"
    cfg.color_depth = "8"
    scene.view_settings.exposure = 2.5


def scanning(api, parts, bead, movie):
    """Equally spaced positions. Time playback does not determine velocity.
    The arc contact rolls without slip on the table at the selected tilt.
    """
    from json import loads

    a = radians(loads(Path("web/app/gallium/rail/strip.json").read_text())["tilt"])
    o = Vector((0.0, 0.0, 294.0))
    rot = Matrix.Rotation(a, 3, "Y")
    move = Vector((312.5 * a, 0.0, 0.0)) + o - rot @ o
    for part in parts:
        part.rotation_euler.y = a
        part.location = rot @ part.location + move
    bead.rotation_euler.y = a
    api.camera((4, -72, 27.7), (0.0, 0.0, 1.9), 8.42, 1.78)
    cam = api.scene.camera

    def place(x):
        d = rot @ Vector((x, 0.0, 0.0)) + move
        bead.location = d
        cam.location = d + Vector((4.0, -72.0, 27.7))

    if not movie:
        place(api.state)
        return
    api.scene.render.use_persistent_data = True
    dst = api.folder / "rail-stroke"
    dst.mkdir(exist_ok=True, parents=True)
    for frame, pos in enumerate(np.linspace(-30.0, 30.0, 121)):
        place(float(pos))
        api.render(dst / f"{frame:03d}.png")


def make(api):
    scene = api.scene
    assets = Path(api.args[6])
    view = api.view
    if view == "water":
        scene.render.film_transparent = False
        scene.view_settings.exposure = -0.29
        bench(api)
        return
    light(api, assets, False, panels=False)
    api.background.inputs["Strength"].default_value = 0.28
    scene.view_settings.exposure = (
        1.1 if view in ("whole", "open", "lightonly") else 0.1
    )
    night = view in ("stroke", "movie")
    scene.cycles.sample_clamp_indirect = 12
    tray = api.surface("Slate", (0.03, 0.04, 0.055), 0.07, 0.53, grain=0.04)
    api.box("Table", (0, 0, -20.5), (2040, 2040, 4), tray, bevel=0)
    api.panel((-79, -42, 83), 29, 95, 14000, (1.0, 0.83, 0.66))
    api.panel((61, 68, 55), 24, 91, 24000, (0.51, 0.75, 1.0))
    api.panel((106, -59, 26), 6, 108, 8100, (0.95, 0.88, 0.74))
    api.panel((0, -86, 76), 113, 7, 7300, (0.83, 0.92, 1.0))
    api.panel((2, -112, 12), 90, 69, 2600, (0.95, 0.99, 1.0), glossy=False)
    api.panel((-114, 26, 40), 28, 80, 8100, (0.37, 0.72, 1.0))
    api.panel((2, 84, 108), 136, 44, 20400, (0.48, 0.68, 1.0))
    if view in ("whole", "open", "lightonly"):
        api.panel((-65, -65, 32), 35, 63, 8100, (1.0, 0.78, 0.56), glossy=False)
        api.panel((4, 52, 129), 28, 123, 24000, (0.85, 0.92, 1.0))
    if view == "probe":
        probe(api, assets)
        return
    if night:
        api.background.inputs["Strength"].default_value = 0.119
        scene.view_settings.exposure = 1.08
        for obj in scene.objects:
            if obj.type == "LIGHT":
                obj.data.energy *= 0.18
        api.panel((-37, -52, 62), 73, 3.1, 1800, (0.73, 0.86, 1.0))
        api.panel((14, -96, -5), 104, 1.45, 1160, (0.77, 0.90, 1.0))
        api.panel((-38, -83, 1), 18, 3.8, 760, (1.0, 0.6, 0.40))
        api.panel((75, -106, -6), 8, 67, 1660, (0.95, 0.66, 0.36))
        api.panel((-98, -56, 8), 12, 92, 2250, (0.57, 0.76, 1.0))
    parts = hardware(api, assets)

    bead = drop(api, "moving" if view in ("movie", "stroke") else "level")
    pos = float(api.state)
    bead.location.x = pos
    if view == "open":
        bead.location.z += 31
        bead.location.y -= 8.0
    if view == "lightonly":
        bead.hide_render = True
        api.camera((45, -84, 84), (0, 16, 9), 68, 1.88, -3)
        return
    if view in ("movie", "stroke"):
        scanning(api, parts, bead, view == "movie")
        return
    if view == "whole":
        api.camera((82, -218, 67), (0, 4, 1), 80, 1.88, 0)
    elif view == "open":
        api.camera((58, -177, 73), (0, 4, 14.2), 96, 1.8)
    elif view == "section":
        api.camera((56, -13, 11), (0, 0, 1.6), 8.4, 1.6)
    elif view == "eye":
        api.camera((0, -150, 50), (0, 0, 2), 26.0, 1.86)
    else:
        api.camera((pos + 4, -68, 26.0), (pos, 0, 1.91), 8.45, 1.67, -4)
