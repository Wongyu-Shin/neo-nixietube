"""Blender 5.0+ / Cycles. One scene unit = 1 mm. Run from repository root.
blender -b --factory-startup -P optics/studio.py -- nixie 1000 96 8
blender -b --factory-startup -P optics/studio.py -- baro 1000 96
After digit (-1 for off) and azimuth, pass glb or orbit to export the web viewer.
"""

import sys
import json
from pathlib import Path
from math import sin, cos, sqrt, pi, radians
import bpy
from mathutils import Vector

args = sys.argv[sys.argv.index("--") + 1 :]
kind, height, samples = args[0], int(args[1]), int(args[2])
digit = int(args[3]) if len(args) > 3 else 8
azimuth = int(args[4]) if len(args) > 4 else 8
mode = args[5] if len(args) > 5 else "still"
nix = kind == "nixie"
out = Path("web/public/optics").resolve()
out.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
scene.unit_settings.scale_length = 0.001
scene.render.engine = "CYCLES"
cycles = scene.cycles
prefs = bpy.context.preferences.addons["cycles"].preferences
if any(d.type == "METAL" for d in prefs.get_devices_for_type("METAL")):
    prefs.compute_device_type = "METAL"
    for d in prefs.devices:
        d.use = d.type == "METAL"
    cycles.device = "GPU"
cycles.samples = samples
cycles.use_denoising = True
cycles.max_bounces = 18
cycles.transmission_bounces = 14
cycles.glossy_bounces = 7
cycles.transparent_max_bounces = 12
cycles.sample_clamp_indirect = 25
cycles.adaptive_threshold = 0.012
scene.render.resolution_percentage = 100
scene.render.resolution_y = height
scene.render.resolution_x = int(0.82 * height)
scene.render.image_settings.file_format = "PNG"
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.world = bpy.data.worlds.new("Studio")
scene.world.use_nodes = True
scene.world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.0001
# Finite lens spread. The source is the integrated radiance behind the glass.
tree = bpy.data.node_groups.new("Lens", "CompositorNodeTree")
scene.compositing_node_group = tree
tree.interface.new_socket(name="Image", in_out="OUTPUT", socket_type="NodeSocketColor")
layers = tree.nodes.new("CompositorNodeRLayers")
bloom = tree.nodes.new("CompositorNodeGlare")
bloom.inputs["Type"].default_value = "Fog Glow"
bloom.inputs["Quality"].default_value = "High"
bloom.inputs["Strength"].default_value = 0.82
bloom.inputs["Size"].default_value = 0.59
tree.links.new(layers.outputs["Image"], bloom.inputs["Image"])
tree.links.new(
    bloom.outputs["Image"], tree.nodes.new("NodeGroupOutput").inputs["Image"]
)


def place(obj, material):
    obj.data.materials.append(material)
    for p in getattr(obj.data, "polygons", []):
        p.use_smooth = True
    return obj


def surface(name, color, metal, rough):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Metallic"].default_value = metal
    b.inputs["Roughness"].default_value = rough
    return m


def emission(name, col, intensity):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    v = t.nodes.new("ShaderNodeVolumePrincipled")
    v.inputs["Density"].default_value = 0
    v.inputs["Emission Color"].default_value = (*col, 1)
    v.inputs["Emission Strength"].default_value = intensity
    t.links.new(v.outputs[0], t.nodes.new("ShaderNodeOutputMaterial").inputs["Volume"])
    return m


glass = surface("Borosilicate reference", (0.985, 0.993, 1), 0, 0.023)
bs = glass.node_tree.nodes["Principled BSDF"]
bs.inputs["Transmission Weight"].default_value = 1
bs.inputs["IOR"].default_value = 1.4714 if nix or kind in ("r4", "r4c") else 1.48015
metal = surface("Etched nickel", (0.405, 0.37, 0.32), 1, 0.31)
ink = surface("Oxidized cage", (0.092, 0.081, 0.072), 0.91, 0.37)
brass = surface("Contact plating", (0.79, 0.43, 0.166), 1, 0.22)
ceramic = surface("Ceramic insulator", (0.032, 0.024, 0.018), 0.12, 0.27)
copper = surface("Copper", (0.94, 0.40, 0.21), 1, 0.205)
mica = surface("Mica", (0.24, 0.203, 0.14), 0.42, 0.39)
neon = emission("Ne negative glow", (1, 0.088, 0.001), 19)


def field_light(pairs):
    # Local opposing point charges. Map |E| to emissivity with a soft knee.
    m = emission("Contact field", (0.14, 0.105, 1), 1)
    tree = m.node_tree

    def op(kind, a, b):
        n = tree.nodes.new("ShaderNodeVectorMath")
        n.operation = kind
        for i, v in [(0, a), (3 if kind == "SCALE" else 1, b)]:
            if isinstance(v, bpy.types.NodeSocket):
                tree.links.new(v, n.inputs[i])
            else:
                n.inputs[i].default_value = v
        return n.outputs[1 if kind in ("DISTANCE", "DOT_PRODUCT") else 0]

    def scalar(kind, a, b):
        n = tree.nodes.new("ShaderNodeMath")
        n.operation = kind
        for i, v in enumerate([a, b]):
            if isinstance(v, bpy.types.NodeSocket):
                tree.links.new(v, n.inputs[i])
            else:
                n.inputs[i].default_value = v
        return n.outputs[0]

    position = tree.nodes.new("ShaderNodeNewGeometry").outputs["Position"]

    def field(q, soft):
        r = op("SUBTRACT", position, q)
        d2 = scalar("ADD", op("DOT_PRODUCT", r, r), soft)
        return op("SCALE", r, scalar("POWER", d2, -1.5))

    strength = 0.0
    for bead, patch in pairs:
        f = op("SUBTRACT", field(bead, 0.52), field(patch, 1.5))
        e2 = op("DOT_PRODUCT", f, f)
        light = scalar("MULTIPLY", scalar("POWER", e2, 1.14), 19)
        mask = scalar("GREATER_THAN", op("DISTANCE", position, bead), 1.4)
        strength = scalar("ADD", strength, scalar("MULTIPLY", mask, light))
    vol = next(n for n in tree.nodes if n.type == "PRINCIPLED_VOLUME")
    tree.links.new(strength, vol.inputs["Emission Strength"])
    return m


def lathe(name, profile, mat, n=192):
    verts = [
        (r * cos(i * 2 * pi / n), r * sin(i * 2 * pi / n), z)
        for r, z in profile
        for i in range(n)
    ]
    faces = []
    for j in range(len(profile)):
        a, b = j * n, ((j + 1) % len(profile)) * n
        for i in range(n):
            k = (i + 1) % n
            faces.append((a + i, a + k, b + k, b + i))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    return place(obj, mat)


def ring(z, r, t, h, m):
    return lathe(
        "Rim",
        [
            (r - t, z),
            (r - 0.04, z),
            (r, z + 0.04),
            (r, z + h - 0.04),
            (r - 0.04, z + h),
            (r - t, z + h),
        ],
        m,
    )


def pipe(points, r, m, loop=False):
    data = bpy.data.curves.new("Profile", "CURVE")
    data.dimensions = "3D"
    data.bevel_depth = r
    data.bevel_resolution = 3
    data.use_fill_caps = True
    spl = data.splines.new("POLY")
    spl.points.add(len(points) - 1)
    for p, v in zip(spl.points, points):
        p.co = (*v, 1)
    spl.use_cyclic_u = loop
    obj = bpy.data.objects.new(m.name, data)
    scene.collection.objects.link(obj)
    return place(obj, m)


def ball(loc, r, m, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(
        segments=64, ring_count=32, radius=r, location=loc
    )
    obj = place(bpy.context.object, m)
    obj.scale = scale
    return obj


def arc(x, z, rx, rz, start=0, end=360):
    return [
        (x + rx * cos(radians(a)), z + rz * sin(radians(a)))
        for a in range(start, end + 1, 2)
    ]


def glyph(i):
    if i == 8:
        return [arc(0, 5, 5, 5), arc(0, -5.6, 5.7, 5.6)]
    if i == 0:
        return [arc(0, 0, 6, 10.8)]
    if i == 1:
        return [[(-4, 7), (0, 10), (0, -10)], [(-4, -10), (4, -10)]]
    if i == 2:
        return [arc(0, 5, 5.5, 5.5, -34, 180)[::-1] + [(-5.5, -10), (5.5, -10)]]
    if i == 3:
        return [arc(0, 5, 5.5, 5, -90, 144)[::-1] + arc(0, -5, 5.5, 5, -150, 90)[::-1]]
    if i == 4:
        return [[(3, -10), (3, 10), (-6, -4), (6, -4)]]
    if i == 5:
        return [[(5, 10), (-5, 10), (-5, 0)] + arc(0, -4, 5.8, 6, -154, 132)[::-1]]
    if i == 6:
        return [arc(0, -5, 5.4, 5.6), arc(0, 0, 5.4, 10, 44, 208)]
    if i == 7:
        return [[(-6, 10), (6, 10), (-3, -10)]]
    return [arc(0, 5, 5.4, 5.6), arc(0, 0, 5.4, 10, -136, 28)]


def envelope():
    # Revolve both sides of the actual wall. Rounded shoulder and drawn tip.
    top = [(12.5, 36)] + [
        (4.5 + 8 * cos(i * pi / 64), 36 + 8 * sin(i * pi / 64)) for i in range(1, 33)
    ]
    tip = [
        (3.1, 44.1),
        (2.5, 44.25),
        (2, 44.6),
        (1.46, 45.1),
        (1, 46),
        (0.8, 46.8),
        (0.53, 47.15),
        (0.2, 47.35),
        (0.001, 47.36),
    ]
    inner = [
        (4.5 + 6.5 * cos(i * pi / 64), 36 + 6.5 * sin(i * pi / 64))
        for i in range(32, -1, -1)
    ]
    lathe(
        "Glass wall 1.5 mm",
        [(11.9, 1), (12.45, 1.45), (12.5, 2)]
        + top
        + tip
        + [(0.001, 43.3), (1, 43), (2, 42.6)]
        + inner
        + [(11, 2), (10.7, 1.6), (10.7, 1)],
        glass,
    )


def tube():
    envelope()
    ring(0.3, 12.1, 11.999, 1.15, ceramic)
    ring(0.23, 12.18, 0.42, 0.52, metal)
    ring(0.84, 12.18, 0.3, 0.14, brass)
    ring(1.5, 10.64, 10.55, 1.3, ceramic)
    ring(2.8, 10.55, 1, 0.35, brass)
    for i in range(12):
        a = i * pi / 6
        x, y = 7 * cos(a), 7 * sin(a)
        pipe([(x, y, -7.5), (x, y, 4.7)], 0.34, brass)
        ball((x, y, 0.15), 0.76, metal, (1, 1, 0.46))
        ball((x, y, 3), 0.74, ceramic, (1, 1, 0.7))
    for z in (8, 34):
        ring(z, 10.52, 10.45, 0.44, mica)
        ring(z - 0.09, 10.55, 0.26, 0.23, ink)
        for x in (-8, 8):
            pipe([(x, 0, z - 0.67), (x, 0, z + 0.83)], 0.89, metal)
    for x in (-8, 8):
        pipe([(x, 0, 3.5), (x, 0, 36.5)], 0.44, metal)
        for z in (4, 6.6, 9, 32.6, 35):
            pipe([(x, 0, z), (x, 0, z + 1.1)], 0.78, ceramic)
        for z in (7.86, 8.46, 33.78, 34.62):
            ball((x, 0, z), 0.83, brass, (1, 1, 0.28))
    for layer, i in enumerate((8, 1, 0, 4, 7, 2, 5, 6, 9, 3)):
        y = -4.5 + layer
        for curve in glyph(i):
            path = [(x, y, z + 21.5) for x, z in curve]
            pipe(path, 0.145, metal)["cathode"] = i
            if i == digit or mode == "glb":
                pipe(path, 0.415, neon)["glow"] = i
        anchor = min((pt for path in glyph(i) for pt in path), key=lambda pt: pt[1])
        x, z = anchor
        pipe([(x, y, z + 21.5), (x, y, 7.75)], 0.15, ink)
        a = (layer + 2) * pi / 6
        pipe([(x, y, 7.75), (7 * cos(a), 7 * sin(a), 4.7)], 0.15, metal)
    # Hexagonal screen, each edge built once.
    a = 1.15
    edges = set()
    for j in range(-9, 10):
        for i in range(-4, 5):
            x = (i + 0.5 * (j % 2)) * sqrt(3) * a
            z = j * 1.5 * a + 21.5
            pts = [
                (
                    round(x + a * sin(k * pi / 3), 5),
                    -6.1,
                    round(z + a * cos(k * pi / 3), 5),
                )
                for k in range(6)
            ]
            for p, q in zip(pts, pts[1:] + pts[:1]):
                if (
                    max(abs(p[0]), abs(q[0])) < 7.3
                    and min(p[2], q[2]) > 8.4
                    and max(p[2], q[2]) < 34
                ):
                    edges.add(tuple(sorted((p, q))))
    for p, q in sorted(edges):
        pipe([p, q], 0.051, ink)["screen"] = True
    for x in (-7.05, 7.05):
        pipe([(x, -6.1, 8), (x, -6.1, 34.2)], 0.19, metal)
        for z in (9.1, 33.1):
            ball((x, -6.1, z), 0.45, brass)
    for z in (8.94, 33.87):
        pipe([(-7.1, -6.1, z), (7.1, -6.1, z)], 0.2, metal)
    for a in (-1, 1):
        for z in (10, 32):
            pipe([(7.05 * a, -6.1, z), (8 * a, -4, z), (8 * a, 0, z)], 0.13, metal)


def ampoule():
    # Tangent rows in a flat-bottomed ampoule, at rest plus a transient flight.
    bottom = [(0.001, -3), (7.5, -3)] + [
        (7.5 + 5 * sin(i * pi / 64), 2 - 5 * cos(i * pi / 64)) for i in range(1, 33)
    ]
    top = [(12.5, 35)] + [
        (2.5 + 10 * cos(i * pi / 64), 35 + 10 * sin(i * pi / 64)) for i in range(1, 33)
    ]
    tip = [
        (1.7, 45.2),
        (1.1, 45.8),
        (0.58, 47.1),
        (0.24, 47.37),
        (0.001, 47.4),
        (0.001, 44),
        (1.2, 43.6),
    ]
    inner = [
        (2.5 + 8.5 * cos(i * pi / 64), 35 + 8.5 * sin(i * pi / 64))
        for i in range(32, -1, -1)
    ]
    foot = [
        (7.5 + 3.5 * sin(i * pi / 64), 2 - 3.5 * cos(i * pi / 64))
        for i in range(32, -1, -1)
    ]
    lathe("Sealed cell", bottom + top + tip + inner + foot + [(0.001, -1.5)], glass)
    for j in range(-3, 4):
        for i in range(-3, 4):
            x, y = (i + 0.5 * (j % 2)) * 2.8, j * sqrt(3) * 1.4
            if x * x + y * y < 7.5**2:
                ball((x, y, -0.1), 1.4, copper)
    pairs = [
        ((8.0, -4.0, 12.0), (9.1, -6.1, 15.0)),
        ((-6.0, -6.0, 18.0), (-8.7, -6.7, 24.0)),
        ((7.0, 5.0, 32.0), (6.6, 8.8, 39.0)),
    ]
    for bead in [(-6.0, 4.0, 4.0), (2.0, -4.0, 6.0), (2.0, 6.0, 25.0)] + [
        p for p, _ in pairs
    ]:
        ball(bead, 1.4, copper)
    if digit >= 0:
        profile = (
            [(0.001, -1.5)]
            + [(r - 0.04, z) for r, z in reversed(inner + foot)]
            + [(0.001, 43.5)]
        )
        gas = lathe("Gas", profile, field_light(pairs))
        gas["pairs"] = [v for pair in pairs for point in pair for v in point]


def mask_stack():
    folder = Path("web/app/lab")
    glyphs = json.loads((folder / "glyphs.json").read_text())
    sequence = json.loads((folder / "strokes.json").read_text())["config"]
    for slot, idx in enumerate([0, 1, None, 2, 3, 4, 5, 6, 7, 8, None, 9]):
        y = (slot - 5.5) * 1.5
        if idx is None:
            for x in range(-9, 10, 2):
                pipe([(x, y, 16), (x, y, 32)], 0.15, ink)
            for z in range(16, 33, 2):
                pipe([(-9, y, z), (9, y, z)], 0.15, ink)
        else:
            for path in glyphs[idx]:
                points = [(x, y, z + 24) for x, z in path]
                pipe(points, 0.15, metal)
                if digit == sequence[idx][0]:
                    pipe(points, 0.39, neon)


if kind in ("s0", "s1"):
    bpy.ops.wm.stl_import(filepath=str(out.parent / f"lab/electrodes-{kind}.stl"))
    mesh = bpy.context.object.data
    for m in (ink, metal, brass, copper):
        mesh.materials.append(m)
    # Classify the four disjoint metals by their nonoverlapping envelopes.
    for face in mesh.polygons:
        x, y, z = face.center
        face.material_index = 0 if y < -2 else 3 if x > 7 else 2 if y > 0 else 1
elif kind in ("r4", "r4c"):
    bpy.ops.wm.stl_import(filepath=str(out.parent / f"lab/electrodes-{kind}.stl"))
    bpy.context.object.data.materials.append(metal)
    # A nominal clearance sleeve. Open at the ends to expose the insert.
    lathe(
        "Inspection sleeve",
        [(11, 4), (12.45, 4), (12.5, 4.05), (12.5, 43.95), (12.45, 44), (11, 44)],
        glass,
    )
    folder = Path("web/app/lab")
    glyphs = json.loads((folder / "glyphs.json").read_text())
    sequence = json.loads((folder / "strokes.json").read_text())["config"]
    for slot, idx in enumerate([0, 1, None, 2, 3, 4, 5, 6, 7, 8, None, 9]):
        if idx is not None and digit == sequence[idx][0]:
            for path in glyphs[idx]:
                pipe([(x, (slot - 5.5) * 1.5, z + 30) for x, z in path], 0.39, neon)
elif kind == "mask":
    mask_stack()
elif kind in ("insert", "split"):
    bpy.ops.wm.stl_import(
        filepath=str(
            out.parent
            / ("lab/electrodes-r1.stl" if kind == "insert" else "lab/electrodes-r2.stl")
        )
    )
    insert = bpy.context.object
    insert.data.materials.append(metal)
elif nix:
    tube()
else:
    ampoule()
target = Vector(
    (
        0,
        0,
        19.85
        if nix
        else (
            29
            if kind in ("s0", "s1")
            else 24
            if kind in ("insert", "split", "mask", "r4", "r4c")
            else 22
        ),
    )
)


def aim(obj):
    obj.rotation_euler = (target - obj.location).to_track_quat("-Z", "Y").to_euler()


lights = []


def softbox(x, y, z, w, h, energy, col):
    lights.extend([float(v) for v in (x, z, -y, w, h, energy, *col)])
    bpy.ops.object.light_add(type="AREA", location=(x, y, z))
    lamp = bpy.context.object
    aim(lamp)
    lamp.data.shape = "RECTANGLE"
    lamp.data.size = w
    lamp.data.size_y = h
    lamp.data.color = col
    lamp.data.energy = energy
    lamp.visible_camera = False
    lamp.visible_transmission = False


softbox(-37, -14, 39, 4, 77, 8800, (0.82, 0.9, 1))
softbox(-34, -20, 43, 1, 46, 2200, (1, 0.87, 0.73))
softbox(40, 18, 28, 8, 69, 11500, (0.65, 0.78, 1))
softbox(16, -34, 51, 16, 2, 2000, (1, 0.87, 0.76))
softbox(-12, 22, 2, 9, 42, 5500, (1, 0.42, 0.19) if nix else (0.3, 0.48, 1))
softbox(17, -15, -16, 19, 2, 3000, (1, 0.71, 0.48))
softbox(34, -22, 19, 2.4, 60, 1900, (0.96, 0.98, 1))
softbox(-7, 9, 68, 19, 6, 6100, (0.93, 0.93, 1))
softbox(10, 45, 20, 4, 85, 8200, (0.85, 0.92, 1))
softbox(-11, 44, 25, 5, 81, 5100, (0.72, 0.79, 1))
softbox(-22, 20, 61, 28, 10, 3500, (0.75, 0.85, 1))
softbox(34, 7, 67, 17, 10, 3400, (0.95, 0.94, 1))
# Broad fill reflected by the metal parts inside the glass.
softbox(-5, -72, 32, 52, 64, 4400, (1, 0.86, 0.74))
bpy.context.object.visible_transmission = nix
bpy.context.object.visible_glossy = False
if kind in ("s0", "s1"):
    softbox(-12, 68, 43, 80, 45, 12000, (0.9, 0.95, 1))
    softbox(46, 25, 44, 14, 49, 4800, (1, 0.81, 0.6))
bpy.ops.object.camera_add(
    location=(160 * sin(radians(azimuth)), -160 * cos(radians(azimuth)), 29)
)
camera = bpy.context.object
aim(camera)
camera.data.lens = 59 if nix else 64
camera.data.sensor_fit = "VERTICAL"
if kind in ("insert", "split"):
    camera.data.lens = 91
    camera.location.z = 57
    aim(camera)
if kind == "mask":
    camera.data.lens = 128
    camera.location.z = 34
    aim(camera)
if kind in ("r4", "r4c"):
    camera.data.lens = 81
    camera.location.z = 41
    aim(camera)
if kind in ("s0", "s1"):
    camera.data.lens = 149
    camera.location.z = 72
    aim(camera)
scene.camera = camera
name = f"{kind}-{digit}-{azimuth}"


def export_scene():
    # Volumes in the web viewer are evaluated by the shader using node extras.
    unlit = surface("Volume boundary", (0, 0, 0), 0, 1)
    unlit.node_tree.nodes["Principled BSDF"].inputs["Alpha"].default_value = 0
    lit = surface("Active cathode", (1, 0.1, 0.001), 0, 0.3)
    shader = lit.node_tree.nodes["Principled BSDF"]
    shader.inputs["Emission Color"].default_value = (1, 0.088, 0.001, 1)
    shader.inputs["Emission Strength"].default_value = 6
    bpy.ops.object.select_all(action="DESELECT")
    parts = [o for o in scene.objects if o.type in {"MESH", "CURVE"}]
    for o in parts:
        o.select_set(True)
        if "glow" in o or "pairs" in o:
            o.data.materials[0] = lit if o.get("glow") == digit else unlit
        if o.data.materials[0] == glass:
            o["wall"] = True
            o["lights"] = lights
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.convert(target="MESH")
    # Batch the wire screen. Reuse identical meshes for repeated parts.
    wires = [o for o in scene.objects if o.get("screen")]
    if wires:
        bpy.ops.object.select_all(action="DESELECT")
        for o in wires:
            o.select_set(True)
        bpy.context.view_layer.objects.active = wires[0]
        bpy.ops.object.join()
    spheres = {}
    for o in scene.objects:
        if o.type != "MESH":
            continue
        o.select_set(True)
        if o.name.startswith("Sphere"):
            key = (o.data.materials[0].name, round(o.data.vertices[0].co.length, 4))
            o.data = spheres.setdefault(key, o.data)
        o.scale *= 0.001
        o.location *= 0.001
    bpy.ops.export_scene.gltf(
        filepath=str(out / (kind + ".glb")),
        export_format="GLB",
        use_selection=True,
        export_extras=True,
        export_yup=True,
    )


def orbit():
    import subprocess
    from tempfile import TemporaryDirectory

    frames = out / "orbit"
    frames.mkdir(exist_ok=True)
    scene.render.use_persistent_data = True
    with TemporaryDirectory() as tmp:
        scene.render.filepath = str(Path(tmp) / "frame.png")
        for index in range(36):
            angle = radians(azimuth + 10 * index)
            camera.location = (160 * sin(angle), -160 * cos(angle), 29)
            aim(camera)
            bpy.ops.render.render(write_still=True)
            subprocess.run(
                [
                    "cwebp",
                    "-quiet",
                    "-q",
                    "92",
                    scene.render.filepath,
                    "-o",
                    str(frames / f"{kind}-{index}.webp"),
                ],
                check=True,
            )


if mode == "glb":
    export_scene()
elif mode == "orbit":
    orbit()
else:
    scene.render.filepath = str(out / (name + ".png"))
    bpy.ops.render.render(write_still=True)
