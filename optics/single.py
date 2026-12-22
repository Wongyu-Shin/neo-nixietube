"""Open single prism on a black card, backed by a passive paper print.
1 BU per mm. Optical origin at the centre of the sloped face.
"""

from math import asin, sin, tan, radians, sqrt
import bpy
import numpy as np


def wet_face(api, radius):
    m = bpy.data.materials.new("PMMA with one water contact")
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    join = t.links.new
    point = t.nodes.new("ShaderNodeNewGeometry").outputs["Position"]
    dist = t.nodes.new("ShaderNodeVectorMath")
    dist.operation = "LENGTH"
    join(point, dist.inputs[0])
    wet = t.nodes.new("ShaderNodeMath")
    wet.operation = "LESS_THAN"
    join(dist.outputs["Value"], wet.inputs[0])
    wet.inputs[1].default_value = radius
    index = t.nodes.new("ShaderNodeMath")
    index.operation = "MULTIPLY_ADD"
    join(wet.outputs[0], index.inputs[0])
    index.inputs[1].default_value = 1.49 / 1.333 - 1.49
    index.inputs[2].default_value = 1.49
    medium = t.nodes.new("ShaderNodeBsdfGlass")
    medium.inputs["Roughness"].default_value = 0.0025
    join(index.outputs[0], medium.inputs["IOR"])
    join(medium.outputs[0], t.nodes.new("ShaderNodeOutputMaterial").inputs["Surface"])
    return m


def print_surface(api):
    m = api.surface("A4 print", (0.91, 0.93, 0.95), rough=0.82, grain=0.008)
    if api.view == "plain":
        return m
    t = m.node_tree
    uv = t.nodes.new("ShaderNodeCombineXYZ")
    point = t.nodes.new("ShaderNodeNewGeometry").outputs["Position"]
    split = t.nodes.new("ShaderNodeSeparateXYZ")
    t.links.new(point, split.inputs[0])
    for i, (name, scale, offset) in enumerate([("X", 84, 0.5), ("Z", 64, 25 / 64)]):
        v = t.nodes.new("ShaderNodeMath")
        v.operation = "MULTIPLY_ADD"
        t.links.new(split.outputs[name], v.inputs[0])
        v.inputs[1].default_value = 1 / scale
        v.inputs[2].default_value = offset
        t.links.new(v.outputs[0], uv.inputs[i])
    image = t.nodes.new("ShaderNodeTexImage")
    image.image = bpy.data.images.load(str(api.folder / "stripes.png"))
    image.image.colorspace_settings.name = "Non-Color"
    if api.view != "glb":
        t.links.new(uv.outputs[0], image.inputs[0])
    t.links.new(image.outputs[0], t.nodes["Principled BSDF"].inputs["Base Color"])
    return m


def make(api):
    with np.load(api.folder / "single.npz") as data:
        xyz = data["coordinates"]
        triangles = data["faces"]
        n = int(data["rim"])
    water = api.surface("Water", (0.999, 1.0, 1.0), 0, 0.002, 1.333)
    v = [(x, y, z) for x in [-25, 25] for y, z in [(-25, -25), (25, -25), (-25, 25)]]
    prism = api.mesh(
        "50 mm acrylic",
        v,
        [(0, 2, 1), (3, 4, 5), (0, 1, 4, 3), (0, 3, 5, 2), (1, 2, 5, 4)],
        api.pmma,
        "window",
        0.16,
    )
    # The slightly rough PMMA on the two orthogonal faces is used both
    # along the direct line of sight and on the downward reflected path.
    if api.view not in ("glb", "dry"):
        prism.data.materials.append(wet_face(api, float(xyz[-n, 0])))
        prism.data.polygons[-1].material_index = 1
    s, t, h = xyz.T
    if api.view != "dry":
        pts = np.column_stack([t, (s + h) / sqrt(2), (h - s) / sqrt(2)])
        faces = triangles[:, ::-1].tolist()
        if api.view == "glb":
            faces.append(list(range(len(pts) - n, len(pts))))
        drop = api.mesh("4 uL", pts.tolist(), faces, water, "drop")
        for p in drop.data.polygons:
            p.use_smooth = len(p.vertices) == 3
    card = api.box(
        "Pattern A" if api.view != "plain" else "Card B",
        (0, 30.12, 7),
        (84, 0.24, 64),
        print_surface(api),
        "card",
        0.03,
    )
    if api.view == "glb":
        layer = card.data.uv_layers.active
        for loop in card.data.loops:
            p = card.data.vertices[loop.vertex_index].co
            layer.data[loop.index].uv = (0.5 + p.x / 84, 0.5 + p.z / 64)
    api.box("Base C", (0, 0, -25.12), (60, 55, 0.24), api.black, "case", 0.024)
    api.box("Fold", (0, 38, -25.12), (84, 16, 0.24), api.porcelain, "card", 0.024)
    api.box("Tray", (0, 5, -26), (142, 119, 1.5), api.dark, "case", 0.5)
    api.panel((-72, -73, 130), 39, 62, 77000, (1.0, 0.96, 0.89), where=(0, 30, 0))
    api.panel((74, -40, 46), 12, 61, 10500, (0.76, 0.88, 1.0))
    api.panel((-110, 50, 70), 30, 85, 20000, (1, 0.81, 0.65))
    api.panel((48, 25, 106), 20, 108, 14700, (1, 0.95, 0.91))
    api.panel((0, -6, 75), 83, 16, 24000, (1.0, 1.0, 0.98), where=(0, 30, 0))
    if api.view in ("side", "glb"):
        api.camera((166, -141, 86), (0, 2, 2), 102, 1.6)
    elif api.view == "front":
        api.camera((0, -212, 26), (0, 0, 1), 84, 1.48)
    else:
        a = radians(api.state)
        z = 25 * tan(asin(sin(a) / 1.49))
        api.camera((0, -505, z + 480 * tan(a)), (0, -25, z), 3.17, 1.58)
    api.scene.render.film_transparent = False
    api.scene.render.image_settings.color_mode = "RGB"
    api.scene.cycles.adaptive_threshold = 0.009
