"""Cycles stills and browser meshes from the engineering files, 1 unit = 1 mm.

blender -b --factory-startup --python-exit-code 1 -P workshop/studio.py -- \
    /tmp/output bank:hero:8:1024:48 bank:glb:-1:900:0
"""

from pathlib import Path
import json
from math import pi, cos, sin, radians
import os
import sys
import bpy
from mathutils import Vector, Matrix

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
WEB = ROOT / "web/workshop"
PUBLIC = WEB / "public"
DATA = WEB / "app/data"
sys.path.insert(0, str(HERE))


def bake():
    rotation = Matrix.Rotation(-pi / 2, 4, "X")
    for o in list(scene.objects):
        o.data.transform(rotation @ o.matrix_basis)
        o.matrix_basis = Matrix.Identity(4)


def init():
    global scene
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    cycles = scene.cycles
    prefs = bpy.context.preferences.addons["cycles"].preferences
    if not os.getenv("NX_CPU") and any(d.type == "METAL" for d in prefs.get_devices_for_type("METAL")):
        prefs.compute_device_type = "METAL"
        for d in prefs.devices:
            d.use = d.type == "METAL"
        cycles.device = "GPU"
    cycles.samples = max(1, samples)
    cycles.max_bounces = 28
    cycles.glossy_bounces = 12
    cycles.transmission_bounces = 24
    cycles.transparent_max_bounces = 24
    cycles.use_denoising = True
    cycles.sample_clamp_indirect = 18
    cycles.adaptive_threshold = 0.012
    scene.render.resolution_percentage = 100
    scene.render.resolution_x = height
    scene.render.resolution_y = height
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    scene.world = bpy.data.worlds.new("Studio")
    scene.world.use_nodes = True
    room()
    catalog()


def read(name):
    return json.loads((DATA / (name + ".json")).read_text())


def room(strength=0.15):
    tree = scene.world.node_tree
    bg = tree.nodes["Background"]
    bg.inputs["Color"].default_value = (0.27, 0.32, 0.4, 1)
    bg.inputs["Strength"].default_value = strength
    path = ROOT / "web/public/optics/artist_workshop_2k.hdr"
    if path.exists() and view != "glb":
        environment = tree.nodes.new("ShaderNodeTexEnvironment")
        environment.image = bpy.data.images.load(str(path), check_existing=True)
        tree.links.new(environment.outputs["Color"], bg.inputs["Color"])


def mat(name, color, rough=0.35, metal=0, ior=0, grain=0, scale=12):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    tree = m.node_tree
    shader = tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = (*color, 1)
    shader.inputs["Roughness"].default_value = rough
    shader.inputs["Metallic"].default_value = metal
    if ior:
        shader.inputs["IOR"].default_value = ior
        shader.inputs["Transmission Weight"].default_value = 1
    if grain and view != "glb":
        coords = tree.nodes.new("ShaderNodeTexCoord")
        noise = tree.nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = scale
        noise.inputs["Detail"].default_value = 3
        tree.links.new(coords.outputs["Object"], noise.inputs["Vector"])
        bump = tree.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.38
        bump.inputs["Distance"].default_value = grain
        tree.links.new(noise.outputs["Fac"], bump.inputs["Height"])
        tree.links.new(bump.outputs["Normal"], shader.inputs["Normal"])
    return m


def volume(name, color, strength):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    v = t.nodes.new("ShaderNodeVolumePrincipled")
    v.inputs["Density"].default_value = 0
    v.inputs["Emission Color"].default_value = (*color, 1)
    v.inputs["Emission Strength"].default_value = strength * 1000
    t.links.new(v.outputs[0], t.nodes.new("ShaderNodeOutputMaterial").inputs["Volume"])
    return m


def luminous(name, color, power):
    m = mat(name, color)
    s = m.node_tree.nodes["Principled BSDF"]
    s.inputs["Emission Color"].default_value = (*color, 1)
    s.inputs["Emission Strength"].default_value = power
    return m


def catalog():
    global black, iron, brass, steel, amber, glass, ceramic, card, copper, linen, red, matte
    black = mat("Soot", (0.003, 0.0035, 0.004), 0.72, grain=0.007)
    iron = mat("Graphite anodized case", (0.032, 0.037, 0.043), 0.36, 0.62, grain=0.008, scale=19)
    brass = mat("Brass", (0.8, 0.49, 0.185), 0.27, 0.96, grain=0.002)
    steel = mat("304 wire", (0.53, 0.56, 0.575), 0.275, 1, grain=0.0015)
    copper = mat("Copper wire", (0.955, 0.434, 0.252), 0.25, 1, grain=0.001)
    amber = mat("Orange paint", (0.82, 0.14, 0.027), 0.38, grain=0.002)
    glass = mat("Soda lime", (0.989, 0.999, 0.995), 0.023, ior=1.517)
    ceramic = mat("Alumina", (0.64, 0.61, 0.545), 0.38, grain=0.0028)
    card = mat("Book board", (0.39, 0.302, 0.211), 0.82, grain=0.047, scale=7)
    linen = mat("Paper", (0.795, 0.756, 0.688), 0.88, grain=0.017)
    red = mat("Red fibre", (0.33, 0.034, 0.018), 0.62, grain=0.026)
    matte = mat("Work surface", (0.055, 0.055, 0.053), 0.69, grain=0.032, scale=5)


def part(o, name, m, b=0.0, group="case", digit=None):
    o.name = name
    o.data.materials.append(m)
    o["group"] = group
    if digit is not None:
        o["digit"] = int(digit)
    if b:
        edge = o.modifiers.new("Edge", "BEVEL")
        edge.width = b
        edge.segments = 2 if view == "glb" else 4
        edge.harden_normals = True
        modifier = o.modifiers.new("Surface", "WEIGHTED_NORMAL")
        modifier.keep_sharp = True
    return o


def mesh(name, verts, faces, m, b=0, group="case", digit=None):
    q = bpy.data.meshes.new(name)
    q.from_pydata(verts, [], faces)
    q.update()
    o = bpy.data.objects.new(name, q)
    scene.collection.objects.link(o)
    return part(o, name, m, b, group, digit)


def box(name, c, d, m, b=0.12, group="case", digit=None):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=c)
    o = bpy.context.object
    o.scale = d
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return part(o, name, m, b, group, digit)


def pin(name, c, r, h, m, b=0.06, group="case", digit=None, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=48 if view == "glb" else 80, radius=r, depth=h, location=c, rotation=rot
    )
    return part(bpy.context.object, name, m, b, group, digit)


def turn(name, points, m, center=(0, 0, 0), steps=128, close=True, group="case", smooth=True):
    # Radial section given in (r, z). Walk outward along the bottom.
    n = len(points)
    verts = []
    for j in range(steps):
        a = j * 2 * pi / steps
        verts.extend([(r * cos(a), r * sin(a), z) for r, z in points])
    faces = []
    for j in range(steps):
        for i in range(n - int(not close)):
            k = (i + 1) % n
            a = j * n
            b = (j + 1) % steps * n
            faces.append((a + i, b + i, b + k, a + k))
    o = mesh(name, verts, faces, m, group=group)
    o.location = center
    if smooth:
        for face in o.data.polygons:
            face.use_smooth = True
    return o


def stroke(name, points, z, r, m, group="wire", digit=None):
    sides = 12 if view == "glb" else 24
    v = []
    for p in points:
        a = Vector((p[0], p[1], z))
        if not v or (v[-1] - a).length > 1e-5:
            v.append(a)
    v0 = Vector((0, 0, 1))
    verts = []
    for i, p in enumerate(v):
        t = Vector((0, 0, 0))
        if i > 0:
            t += (p - v[i - 1]).normalized()
        if i + 1 < len(v):
            t += (v[i + 1] - p).normalized()
        u = v0.cross(t).normalized()
        for j in range(sides):
            a = j * 2 * pi / sides
            verts.append(p + u * (r * cos(a)) + v0 * (r * sin(a)))
    faces = []
    for j in range(len(v) - 1):
        for k in range(sides):
            a = j * sides + k
            b = j * sides + (k + 1) % sides
            faces.append((a, b, b + sides, a + sides))
    faces.extend([tuple(reversed(range(sides))), tuple(range(len(verts) - sides, len(verts)))])
    o = mesh(name, verts, faces, m, 0, group, digit)
    for p in o.data.polygons:
        p.use_smooth = len(p.vertices) == 4
    return o


def ring(name, c, outside, inside, depth, m, b=0.12, group="case"):
    o = box(name, c, (*outside, depth), m, 0, group)
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=c)
    cut = bpy.context.object
    cut.scale = (*inside, depth + 3)
    mod = o.modifiers.new("Opening", "BOOLEAN")
    mod.object = cut
    mod.operation = "DIFFERENCE"
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.data.objects.remove(cut, do_unlink=True)
    if b:
        mod = o.modifiers.new("Bevel", "BEVEL")
        mod.width = b
        mod.segments = 4
        mod.harden_normals = True
        o.modifiers.new("Normals", "WEIGHTED_NORMAL")
    return o


def look(o, target):
    o.rotation_euler = (Vector(target) - o.location).to_track_quat("-Z", "Y").to_euler()


def panel(c, w, h, energy, color=(1, 1, 1), target=(0, 0, 0), glossy=True):
    bpy.ops.object.light_add(type="AREA", location=c)
    o = bpy.context.object
    o.data.shape = "RECTANGLE"
    o.data.size = w
    o.data.size_y = h
    o.data.color = color
    o.data.energy = energy
    o.visible_camera = False
    o.visible_glossy = glossy
    look(o, target)
    return o


def camera(c, t, vertical, ratio=1.4, roll=0, stop=0):
    bpy.ops.object.camera_add(location=c)
    o = bpy.context.object
    back = (Vector(c) - Vector(t)).normalized()
    right = Vector((0, 1, 0)).cross(back).normalized()
    up = back.cross(right).normalized()
    o.rotation_euler = Matrix((right, up, back)).transposed().to_euler()
    o.rotation_euler.rotate_axis("Z", radians(roll))
    o.data.sensor_fit = "VERTICAL"
    o.data.lens = (Vector(c) - Vector(t)).length * o.data.sensor_height / vertical
    scene.render.resolution_x = 2 * round(ratio * height / 2)
    scene.camera = o
    if stop:
        o.data.dof.use_dof = True
        o.data.dof.focus_distance = (Vector(c) - Vector(t)).length
        # Blender's thin lens uses metres even if the CAD mesh is in mm.
        o.data.dof.aperture_fstop = stop
        o.data.dof.aperture_blades = 9
    return o


def studio(power=1):
    panel((-82, -36, 124), 52, 136, 55000 * power, (1, 0.903, 0.79))
    panel((69, 28, 60), 11, 150, 26000 * power, (0.77, 0.883, 1))
    panel((92, 35, 45), 4, 148, 14000 * power, (0.78, 0.86, 1))
    panel((-72, 58, 36), 36, 84, 36000 * power, (0.73, 0.86, 1))
    panel((8, 84, 50), 115, 5, 20000 * power, (1, 0.87, 0.729))
    panel((-7, -99, 34), 164, 6, 22000 * power, (1, 0.76, 0.6))
    panel((-40, -26, 176), 112, 102, 23000 * power, (1, 0.93, 0.86), glossy=False)


def halo(strength=0.19):
    tree = bpy.data.node_groups.new("Lens", "CompositorNodeTree")
    scene.compositing_node_group = tree
    tree.interface.new_socket(name="Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    glare = tree.nodes.new("CompositorNodeGlare")
    glare.inputs["Type"].default_value = "Fog Glow"
    glare.inputs["Threshold"].default_value = 1.0
    glare.inputs["Strength"].default_value = strength
    glare.inputs["Size"].default_value = 0.42
    tree.links.new(tree.nodes.new("CompositorNodeRLayers").outputs["Image"], glare.inputs["Image"])
    tree.links.new(glare.outputs["Image"], tree.nodes.new("NodeGroupOutput").inputs[0])


def build():
    if kind in ["cards", "bank", "pair", "three", "rim", "jig", "scan"]:
        import setwire

        setwire.build(sys.modules[__name__])
    elif kind in ("rock", "orbit"):
        import setrock

        setrock.build(sys.modules[__name__])
    elif kind in ("rod", "lateral"):
        import setrod

        setrod.build(sys.modules[__name__])
    elif kind == "gauge":
        import setgauge

        setgauge.build(sys.modules[__name__])
    elif kind == "sole":
        import setsole

        setsole.build(sys.modules[__name__])
    elif kind == "pail":
        import setpail

        setpail.build(sys.modules[__name__])
    elif kind == "coupon":
        import setcoupon

        setcoupon.build(sys.modules[__name__])
    elif kind == "fiber":
        import setstem

        setstem.build(sys.modules[__name__])
    elif kind in ("single", "sectors", "cup"):
        import setsingle

        setsingle.build(sys.modules[__name__])
    elif kind in ("probe", "coin"):
        import setprobe

        setprobe.build(sys.modules[__name__])
    elif kind == "bottle":
        import setbottle

        setbottle.build(sys.modules[__name__])
    elif kind == "liner":
        import setliner

        setliner.build(sys.modules[__name__])
    elif kind == "scope":
        import setscope

        setscope.build(sys.modules[__name__])
    elif kind == "swing":
        import setswing

        setswing.build(sys.modules[__name__])
    elif kind == "mock":
        import setmock

        setmock.build(sys.modules[__name__])
    elif kind == "paper":
        import setpaper

        setpaper.build(sys.modules[__name__])
    elif kind == "matrix":
        import setmatrix

        setmatrix.build(sys.modules[__name__])
    elif kind in ("column", "rig", "relay", "wave", "beat"):
        import setcolumn

        setcolumn.build(sys.modules[__name__])
    else:
        raise ValueError(kind)


def run(job):
    global kind, view, state, height, samples
    kind, view, a, b, c = job.split(":")
    state, height, samples = int(a), int(b), int(c)
    init()
    build()
    stem = f"{kind}-{view}-{state}"
    if view == "glb":
        root = bpy.data.objects.new("Built in mm", None)
        scene.collection.objects.link(root)
        root.scale = (0.001, 0.001, 0.001)
        for o in list(scene.objects):
            if o != root and not o.parent:
                o.parent = root
        bpy.ops.export_scene.gltf(
            filepath=str(out / (kind + ".glb")),
            export_format="GLB",
            export_apply=True,
            export_extras=True,
            export_yup=False,
            export_cameras=False,
            export_lights=False,
            export_animations=False,
        )
    else:
        root = bpy.data.objects.new("Millimetres", None)
        scene.collection.objects.link(root)
        root.scale = (0.001, 0.001, 0.001)
        for o in list(scene.objects):
            if o.type == "LIGHT":
                o.location *= 0.001
                o.data.size *= 0.001
                o.data.size_y *= 0.001
                o.data.energy *= 1.0e-6
            elif o.type == "CAMERA":
                o.location *= 0.001
                o.data.dof.focus_distance *= 0.001
                o.data.clip_start = 0.001
                o.data.clip_end = 10.0
            elif o != root and not o.parent:
                o.parent = root
        if kind == "fiber" and view == "film":
            import setstem

            setstem.movie(sys.modules[__name__])
            return
        if kind in ("single", "sectors") and view.startswith("film"):
            import setsingle

            setsingle.movie(sys.modules[__name__])
            return
        if view == "film" and kind in ("rock", "orbit"):
            import setrock

            setrock.movie(sys.modules[__name__])
            return
        if view == "film" and kind in ("column", "relay"):
            import setcolumn

            setcolumn.movie(sys.modules[__name__])
            return
        if view == "studio":
            import setsingle

            setsingle.panorama(sys.modules[__name__])
            return
        scene.render.filepath = str(out / (stem + ".png"))
        bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1 :]
    out = Path(args[0]).resolve()
    out.mkdir(exist_ok=True, parents=True)
    for task in args[1:]:
        run(task)
