"""Blender 5 / Cycles one unit per mm, from STEP and the liquid solvers.
blender -b --factory-startup --python-exit-code 1 -P optics/objects.py -- FOLDER p10 800 48 8 front
Kinds shell, bowl, cups, peel, stagger, core, rail, tilt, head, loupe, comb, transit, turn, quiet, coin, vane, through, memory, settled, oildrum, orbitpair, orbit, annular, sleeve, bounce, split, board, rings, pulse, bridge, reader, pressure, mirror, bench, p10, emitter, fixture, gallium, flare, patch, prism, single, bubble. Views front, side, macro, open, glb, film,
room, close. Supply a CC0 map directory after room or close.
"""

import json
import os
from math import cos, sin, pi, radians
from pathlib import Path
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
args = sys.argv[sys.argv.index("--") + 1 :]
folder = Path(args[0]).resolve()
kind = args[1]
height, samples, state = map(int, args[2:5])
view = args[5]
output = Path("web/public/optics").resolve()
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
scene.unit_settings.scale_length = 0.001
scene.render.engine = "CYCLES"
cycles = scene.cycles
prefs = bpy.context.preferences.addons["cycles"].preferences
if not os.getenv("NX_CPU") and any(
    d.type == "METAL" for d in prefs.get_devices_for_type("METAL")
):
    prefs.compute_device_type = "METAL"
    for d in prefs.devices:
        d.use = d.type == "METAL"
    cycles.device = "GPU"
cycles.samples = samples
cycles.use_denoising = True
cycles.max_bounces = 20
cycles.transmission_bounces = 16
cycles.glossy_bounces = 12
cycles.transparent_max_bounces = 20
cycles.sample_clamp_indirect = 16
cycles.adaptive_threshold = 0.012
scene.render.resolution_percentage = 100
scene.render.resolution_y = height
scene.render.resolution_x = int(height * 1.48)
scene.render.image_settings.file_format = "PNG"
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.world = bpy.data.worlds.new("Soft reflections")
scene.world.use_nodes = True
background = scene.world.node_tree.nodes["Background"]
background.inputs["Color"].default_value = (0.18, 0.205, 0.24, 1)
background.inputs["Strength"].default_value = 0.7
scene.render.film_transparent = True
scene.render.image_settings.color_mode = "RGBA"
if kind in ("p10", "emitter", "flare", "patch", "pulse", "comb"):
    tree = bpy.data.node_groups.new("Lens", "CompositorNodeTree")
    scene.compositing_node_group = tree
    tree.interface.new_socket(
        name="Image", in_out="OUTPUT", socket_type="NodeSocketColor"
    )
    bloom = tree.nodes.new("CompositorNodeGlare")
    bloom.inputs["Type"].default_value = "Fog Glow"
    bloom.inputs["Quality"].default_value = "High"
    bloom.inputs["Strength"].default_value = 0.48
    bloom.inputs["Size"].default_value = 0.57
    tree.links.new(
        tree.nodes.new("CompositorNodeRLayers").outputs["Image"], bloom.inputs["Image"]
    )
    tree.links.new(
        bloom.outputs["Image"], tree.nodes.new("NodeGroupOutput").inputs["Image"]
    )


def surface(name, color, metal=0, rough=0.35, ior=None, grain=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Metallic"].default_value = metal
    b.inputs["Roughness"].default_value = rough
    if ior:
        b.inputs["IOR"].default_value = ior
        b.inputs["Transmission Weight"].default_value = 1
    if grain and view != "glb":
        t = m.node_tree
        n = t.nodes.new("ShaderNodeTexNoise")
        n.inputs["Scale"].default_value = 21
        n.inputs["Detail"].default_value = 3
        t.links.new(
            t.nodes.new("ShaderNodeTexCoord").outputs["Object"], n.inputs["Vector"]
        )
        bump = t.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.36
        bump.inputs["Distance"].default_value = grain
        t.links.new(n.outputs["Fac"], bump.inputs["Height"])
        t.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    return m


def source(name, color, strength):
    m = surface(name, color)
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Emission Color"].default_value = (*color, 1)
    b.inputs["Emission Strength"].default_value = strength
    return m


def volume(name, color, power):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    v = t.nodes.new("ShaderNodeVolumePrincipled")
    v.inputs["Density"].default_value = 0
    v.inputs["Emission Color"].default_value = (*color, 1)
    v.inputs["Emission Strength"].default_value = power
    t.links.new(v.outputs[0], t.nodes.new("ShaderNodeOutputMaterial").inputs["Volume"])
    return m


porcelain = surface("Graphite ceramic", (0.035, 0.043, 0.055), 0.1, 0.33, grain=0.006)
black = surface("Black light trap", (0.004, 0.005, 0.007), 0, 0.74, grain=0.01)
steel = surface("Laser cut stainless", (0.40, 0.43, 0.46), 1, 0.28, grain=0.003)
brass = surface("Copper pad", (0.88, 0.41, 0.18), 1, 0.22, grain=0.001)
satin = surface("Satin nickel", (0.54, 0.58, 0.62), 0.92, 0.36, grain=0.006)
pearl = surface("Insulator", (0.33, 0.32, 0.29), 0, 0.46, grain=0.008)
glass = surface("Window", (0.98, 0.993, 1), 0, 0.016, 1.4714)
pmma = surface("Acrylic", (0.996, 0.999, 1), 0, 0.011, 1.49)
fluid = surface("Glycerol", (1.0, 1.0, 1.0), 0, 0.014, 1.4746)
metal = surface("Ga In Sn", (0.80, 0.83, 0.88), 1, 0.036)
ice = source("White strip", (0.73, 0.875, 1.0), 16 if state >= 0 else 0)
amber = source("Warm strip", (1.0, 0.43, 0.19), 13 if state >= 0 else 0)
neon = volume("Inner negative glow", (1, 0.125, 0.004), 12.5)
aura = volume("Outer negative glow", (1, 0.052, 0.001), 1.65)
metal_wire = surface("Screen", (0.18, 0.21, 0.245), 1, 0.37)
dark = surface("Smoked ceramic", (0.025, 0.03, 0.04), 0.18, 0.32, grain=0.005)


def part(o, name, m, group, bevel=0):
    o.name = name
    o["group"] = group
    o.data.materials.append(m)
    if bevel:
        edge = o.modifiers.new("Machined edge", "BEVEL")
        edge.width = bevel
        edge.segments = 1 if kind == "bench" and view == "glb" else 4
        edge.harden_normals = True
        edge.limit_method = "ANGLE"
        edge.angle_limit = 0.44
        normal = o.modifiers.new("Normals", "WEIGHTED_NORMAL")
        normal.keep_sharp = True
    return o


def mesh(name, verts, faces, m, group, bevel=0):
    geo = bpy.data.meshes.new(name)
    geo.from_pydata(verts, [], faces)
    geo.update()
    o = bpy.data.objects.new(name, geo)
    scene.collection.objects.link(o)
    return part(o, name, m, group, bevel)


def box(name, c, d, m, group="case", bevel=0.15):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=c)
    o = bpy.context.object
    o.scale = d
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return part(o, name, m, group, bevel)


def pin(c, r, h, m, axis=(0, 0, 0), group="case"):
    vertices = (12 if r < 0.6 else 26) if kind == "bench" and view == "glb" else 40
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=vertices, radius=r, depth=h, location=c, rotation=axis
    )
    return part(bpy.context.object, "Peg", m, group, min(r / 6, h / 6))


def path(points, radius, m, group):
    c = bpy.data.curves.new(m.name, "CURVE")
    c.dimensions = "3D"
    c.bevel_depth = radius
    c.bevel_resolution = 3
    c.use_fill_caps = True
    line = c.splines.new("POLY")
    line.points.add(len(points) - 1)
    for v, p in zip(line.points, points):
        v.co = (*p, 1)
    o = bpy.data.objects.new(m.name, c)
    scene.collection.objects.link(o)
    return part(o, m.name, m, group)


def point(o, where):
    o.rotation_euler = (Vector(where) - o.location).to_track_quat("-Z", "Y").to_euler()


def panel(c, w, h, energy, color, where=(0, 0, 0), glossy=True):
    bpy.ops.object.light_add(type="AREA", location=c)
    light = bpy.context.object
    point(light, where)
    light.data.shape = "RECTANGLE"
    light.data.size = w
    light.data.size_y = h
    light.data.color = color
    light.data.energy = energy
    light.visible_camera = False
    light.visible_transmission = True
    light.visible_glossy = glossy
    return light


def camera(c, target, span, ratio=1.48, roll=0):
    bpy.ops.object.camera_add(location=c)
    o = bpy.context.object
    point(o, target)
    o.rotation_euler.rotate_axis("Z", radians(roll))
    o.data.sensor_fit = "VERTICAL"
    o.data.lens = (Vector(c) - Vector(target)).length * o.data.sensor_height / span
    scene.render.resolution_x = round(height * ratio / 2) * 2
    scene.camera = o


def studio():
    panel((-65, -46, 57), 6, 115, 30000, (0.87, 0.9, 1))
    panel((-56, -51, 64), 2, 98, 8600, (1, 0.93, 0.82))
    panel((58, 8, 53), 13, 76, 23000, (0.70, 0.80, 1.0))
    panel((23, -66, 69), 54, 4, 6500, (1, 0.83, 0.61))
    panel((78, -72, 4), 8, 85, 8000, (1, 0.88, 0.78))
    panel((-27, 39, 69), 74, 16, 14000, (0.95, 0.98, 1))
    panel((0, -86, 16), 100, 75, 5600, (0.88, 0.89, 0.98), glossy=False)
    panel((2, 24, -58), 16, 55, 8500, (0.68, 0.8, 1.0))


def cad(name):
    return json.loads((folder / (name + ".json")).read_text())


def rotate(verts):
    return [(x, -z, y) for x, y, z in verts]


def numbers():
    spec = json.loads(Path("web/app/planar/p10.json").read_text())
    data = cad("p10")
    if view == "open":
        body = cad("p10-carrier")
        mesh("Stamped carrier", rotate(body[0][0]), body[0][1], steel, "frame", 0.038)
    else:
        for i, (verts, faces) in enumerate(data[:-1]):
            o = mesh("K" + str(i), rotate(verts), faces, steel, "digit", 0.042)
            o["digit"] = i
        if kind == "emitter":
            import emitter

            emitter.emit(sys.modules[__name__])
        else:
            mesh("A", rotate(data[-1][0]), data[-1][1], metal_wire, "screen", 0.025)
        if state >= 0 and view != "glb" and kind == "p10":
            for line in spec["curves"][state]:
                for material, rad in [(neon, 0.62), (aura, 0.94)]:
                    path([(x, -0.15, y) for x, y in line], rad, material, "glow")
    jig = cad("p10-jig")
    for i, (v, f) in enumerate(jig):
        mesh(
            "Holding shoe" if i else "Registration plate",
            rotate(v),
            f,
            porcelain if i else dark,
            "clamp" if i else "case",
            0.1,
        )
    box("Backplate", (0, 3.9, 0), (80, 2.9, 60), black, "case", 1)
    for z in (-21, 21):
        for x in (-29.4, 29.4):
            pin((x, -1.8, z), 1.7, 0.8, satin, (pi / 2, 0, 0), "clamp")
            box(
                "Counterbore", (x, -2.204, z), (1.9, 0.02, 0.34), black, "clamp", 0.009
            ).rotation_euler.y = x * 0.025
        for x in (-36, 36):
            pin((x, -0.66, z), 1.14, 1.8, brass, (pi / 2, 0, 0))
        if view != "open":
            for i in range(5):
                x = (i - 2) * 12
                box(
                    "Contact",
                    (x, -0.35, z * 27.2 / 21),
                    (1.12, 0.3, 5.6),
                    brass,
                    bevel=0.06,
                )
            box(
                "Lead mask",
                (0, -0.9, z * 16.66 / 21),
                (61, 1.4, 2.22),
                porcelain,
                "clamp",
                0.07,
            )
    if view != "open":
        for x in (-32.3, 32.3):
            box(
                "Grid support",
                (x, -0.85, 0),
                (1.1, 1.7, 35.0),
                porcelain,
                "clamp",
                0.05,
            )
        box("Optical cover", (0, -4.7, 0), (74, 1.7, 46), glass, "window", 0.48)
        for z in (24.4, -24.4):
            box("Brow", (0, -3.64, z), (74.5, 4.0, 2.8), dark, bevel=0.45)
            box("Brow inlay", (0, -5.656, z), (64, 0.15, 0.18), brass, bevel=0.055)
    if kind == "emitter":
        emitter.finish(sys.modules[__name__])
    if view == "macro":
        number = 8 if kind == "emitter" else state
        x = 12 * (number % 5 - 2)
        z = 8.6 if number < 5 else -8.6
        camera((x - 14, -79, z + 11), (x, 0, z), 24, 1.65, -7)
    elif view == "side":
        camera((136, -98, 43), (0, 0, 0), 77, 1.1, -5)
    elif view == "open":
        camera((-69, -154, 98), (0, 0, 0), 73, 1.48, -6)
    else:
        camera((-45, -208, 53), (0, 0, 0), 86, 1.18, -5)
    studio()
    for lamp in bpy.data.lights:
        lamp.energy *= 0.48
    panel((0, -120, 0), 110, 105, 8500, (1, 0.88, 0.77), glossy=False)
    panel((89, -115, -15), 14, 95, 2700, (0.69, 0.83, 1.0))
    panel((5, -110, -72), 63, 6, 2100, (1.0, 0.77, 0.52))


def drop(profile):
    rings = list(reversed(profile))[0:-1:2]
    n = 144
    verts = [(0, 0, 0)] + [
        (r * cos(i * 2 * pi / n), r * sin(i * 2 * pi / n), z)
        for r, z in rings
        for i in range(n)
    ]
    tip = len(verts)
    verts.append((0, 0, profile[0][1]))
    faces = []
    for i in range(n):
        j = (i + 1) % n
        faces.append((0, 1 + j, 1 + i))
        for k in range(len(rings) - 1):
            a = 1 + k * n
            faces.append((a + i, a + j, a + j + n, a + i + n))
        base = tip - n
        faces.append((base + i, base + j, tip))
    o = mesh("Galinstan · 0.50 g", verts, faces, metal, "drop")
    for p in o.data.polygons:
        p.use_smooth = 0 not in p.vertices
    o.location = (0, 0, 0.001)
    return o


def gallium():
    shape = json.loads(Path("web/app/gallium/profiles.json").read_text())["shapes"][1]
    for i, (vs, fs) in enumerate(cad("metal-cell")):
        m, g = [
            (glass, "floor"),
            (porcelain, "clamp"),
            (glass, "window"),
            (brass, "pad"),
            (brass, "pad"),
        ][i]
        mesh(
            ["Glass base", "Track", "Cover", "Pickup A", "Pickup B"][i],
            vs,
            fs,
            m,
            g,
            [0.13, 0.26, 0.22, 0.004, 0.004][i],
        )
    if view not in ("film", "join"):
        drop(shape["points"])
    box("Base", (0, 0, -3.54), (82, 31, 4.8), dark, bevel=1.16)
    box("Inlay", (0, 0, -1.1), (76, 26, 0.1), black, bevel=0.02)
    for sign in (-1, 1):
        box("End buffer", (39.3 * sign, 0, 4.2), (2.45, 27.0, 10.7), satin, bevel=0.56)
        box(
            "Side diffuser",
            (0, sign * 9.65, 10.81),
            (55, 0.65, 0.6),
            ice if sign > 0 else amber,
            "light",
            0.16,
        )
        box("Shade", (0, sign * 11.9, 10.85), (76, 2.8, 0.85), dark, bevel=0.31)
        for x in (-35, 35):
            pin((x, sign * 11.8, 11.32), 0.86, 0.24, brass)
            pin((x, sign * 11.8, 11.45), 0.39, 0.025, black)
        # Dry wires end at the underside of the sealed cassette.
        box(
            "Trace", (sign * 3.0, -6.85, -1.02), (0.18, 7.7, 0.018), brass, "pad", 0.006
        )
    for i in range(-10, 11):
        box(
            "Travel scale",
            (2 * i, -7.4, -1.036),
            (0.075, 1.0 if i % 5 == 0 else 0.42, 0.02),
            satin,
            "pad",
            0.005,
        )
    if view in ("film", "join"):
        camera((-5, -17, 50), (0, 0, 1.8), 7.25, 1.7, -3)
    elif view == "macro":
        camera((-7, -13, 48), (0, 0, 1.8), 9.15, 1.62, -6)
    elif view == "front":
        camera((-26, -74, 162), (0, 0, 3), 75, 1.31, -10)
    elif view == "side":
        camera((126, -97, 88), (0, 0, 3), 72, 1.24, 4)
    elif view == "open":
        for obj in scene.objects:
            group = obj.get("group")
            if group == "window":
                obj.location.z += 15
            elif group == "clamp":
                obj.location.z += 6
        camera((64, -153, 135), (0, 0, 8), 71, 1.5)
    else:
        camera((0, -72, 72), (0, 0, 3), 44)
    studio()
    if state >= 0:
        panel((-7, 6, 20), 12, 2.8, 49, (0.62, 0.8, 1), (0, 0, 1))
        panel((10, -6, 20), 1.4, 10, 24, (1, 0.41, 0.18), (0, 0, 1))
    panel((0, 56, 65), 104, 9, 24000, (1, 0.96, 0.89))
    panel((-48, 24, 10), 4, 70, 7200, (0.74, 0.86, 1))
    panel((46, 32, 4), 16, 72, 4000, (0.77, 0.85, 1))
    if view in ("film", "join"):
        import numpy as np

        records = json.loads(Path("web/app/gallium/fusion.json").read_text())["frames"]
        sequence = folder / "motion"
        sequence.mkdir(exist_ok=True)
        scene.render.use_persistent_data = True
        scene.render.film_transparent = False
        scene.render.image_settings.color_mode = "RGB"
        start = int(os.environ.get("START_FRAME", 0))
        stop = int(os.environ.get("END_FRAME", len(records)))
        for n in [state] if view == "join" else range(start, stop):
            vs = np.load(folder / f"vertices-{n:03d}.npy")
            fs = np.load(folder / f"faces-{n:03d}.npy")
            wall = mesh("Free boundary", vs.tolist(), fs.tolist(), metal, "drop")
            wall.location.z = 0.001
            geo = wall.data
            geo.polygons.foreach_set(
                "use_smooth", np.asarray(np.max(vs[:, 2][fs], axis=1) > 0, dtype=bool)
            )
            if view == "film":
                render(sequence / f"{n:03d}.png")
                bpy.data.objects.remove(wall, do_unlink=True)
                bpy.data.meshes.remove(geo)


def export():
    bpy.ops.object.select_all(action="DESELECT")
    items = [o for o in scene.objects if o.type in {"MESH", "CURVE"}]
    for o in items:
        o.select_set(True)
    bpy.context.view_layer.objects.active = items[0]
    bpy.ops.object.convert(target="MESH")
    for o in items:
        o.location *= 0.001
        o.scale *= 0.001
    bpy.ops.export_scene.gltf(
        filepath=str(output / (kind + ".glb")),
        export_format="GLB",
        use_selection=True,
        export_extras=True,
        export_yup=True,
    )


def render(path):
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


if kind in ("p10", "emitter"):
    numbers()
elif kind == "comb":
    import comb

    comb.make(sys.modules[__name__])
elif kind in ("core","stagger"):
    import core_cell

    core_cell.make(sys.modules[__name__])
elif kind == "shell":
    import shell_cell

    shell_cell.make(sys.modules[__name__])
elif kind == "bowl":
    import bowl

    bowl.make(sys.modules[__name__])
elif kind == "cups":
    import cups

    cups.make(sys.modules[__name__])
elif kind == "peel":
    import peel

    peel.make(sys.modules[__name__])
elif kind == "rail":
    import rail

    rail.make(sys.modules[__name__])
elif kind == "tilt":
    import tilt

    tilt.make(sys.modules[__name__])
elif kind == "head":
    import head

    head.make(sys.modules[__name__])
elif kind == "loupe":
    import loupe

    loupe.make(sys.modules[__name__])
elif kind in ("turn","transit"):
    import turn

    turn.make(sys.modules[__name__])
elif kind in ("quiet","coin"):
    import quiet

    quiet.make(sys.modules[__name__])
elif kind == "vane":
    import vane

    vane.make(sys.modules[__name__])
elif kind in ("through","memory"):
    import through

    through.make(sys.modules[__name__])
elif kind == "settled":
    import settled

    settled.make(sys.modules[__name__])
elif kind in ("orbit", "orbitpair", "oildrum"):
    import wheel

    wheel.make(sys.modules[__name__])
elif kind == "pressure":
    import pressure

    pressure.make(sys.modules[__name__])
elif kind in ("bounce", "sleeve", "annular"):
    import bounce

    bounce.make(sys.modules[__name__])
elif kind == "split":
    import split

    split.make(sys.modules[__name__])
elif kind == "board":
    import board

    board.make(sys.modules[__name__])
elif kind == "rings":
    import rings

    rings.make(sys.modules[__name__])
elif kind == "bridge":
    import bridge

    bridge.make(sys.modules[__name__])
elif kind == "reader":
    import reader

    reader.make(sys.modules[__name__])
elif kind == "mirror":
    import mirror

    mirror.make(sys.modules[__name__])
elif kind == "bench":
    import bench

    bench.make(sys.modules[__name__])
elif kind == "fixture":
    import fixture

    fixture.make(sys.modules[__name__])
elif kind == "gallium":
    gallium()
elif kind in ("patch", "pulse"):
    import patch

    patch.make(sys.modules[__name__])
elif kind == "flare":
    import flare

    flare.make(sys.modules[__name__])
elif kind == "bubble":
    import bubble

    bubble.make(sys.modules[__name__])
elif kind == "single":
    import single

    single.make(sys.modules[__name__])
elif kind == "prism":
    import prism

    prism.make(sys.modules[__name__])
else:
    raise ValueError(kind)
if view in ("room", "close"):
    import room

    room.place(sys.modules[__name__], Path(args[6]))
if view == "glb":
    export()
elif view not in ("film","movie","probe"):
    render(folder / f"{kind}-{state}-{view}.png")
