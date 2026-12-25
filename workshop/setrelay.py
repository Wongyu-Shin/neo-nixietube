"""Projector in the rear post and an atmospheric front receiver.
The screen source term comes from a forward ray estimate, in lux per lumen.
This is not a model of plasma emission or of human visual sensitivity.
"""

from math import pi, sin, cos, radians
import bpy
from mathutils import Matrix


def port(s, m):
    a = radians(20.3)
    exit = (0.0, 23.4, 75.0)

    def blank(name, x, y, z, w, h, depth, mat, group="lightpath"):
        c = (x, exit[1] + y * cos(a) + z * sin(a), exit[2] - y * sin(a) + z * cos(a))
        o = s.box(name, c, (w, h, depth), m[mat], 0.018, group)
        o.rotation_euler.x = -a
        return o

    for distance in (0.0, 26.0):
        for sign in (-1, 1):
            blank("Slot", 0.0, sign * 1.1, distance, 4.0, 1.8, 0.13, "carbon")
            blank("Slot", sign * 1.3, 0.0, distance, 1.4, 0.4, 0.13, "carbon")
    blank("White package", 0.0, 0.0, 26.75, 3.5, 2.8, 1.36, "linen")
    for sign in (-1, 1):
        blank("Baffle", sign * 2.26, 0.0, 13.0, 0.5, 4.6, 26.2, "resin")
        blank("Baffle", 0.0, sign * 2.27, 13.0, 4.0, 0.52, 26.2, "resin")
        s.box("Slotted upright", (sign * 4.95, 30.0, 64.25), (4.8, 13.0, 93.5), m["resin"], 0.5, "back")
        s.box(
            "Upright pinstripe", (sign * 4.95, 23.33, 57.0), (0.45, 0.3, 72.0), m["ochre"], 0.1, "back"
        )
    s.box("Rear shield", (0.0, 36.45, 64.0), (9.9, 1.2, 92.5), m["carbon"], 0.21, "back")
    s.box("Diffuser", (0.0, -12.86, 57.0), (10.0, 0.24, 60.0), m["carbon"], 0.08, "pupil")
    for sign in (-1, 1):
        s.box("Screen edge", (sign * 5.17, -12.9, 55.0), (0.32, 0.5, 74.45), m["resin"], 0.078, "pupil")
        for z in (26.6, 87.4):
            s.box("Stop", (sign * 5.17, -12.91, z), (0.48, 0.53, 1.4), m["ochre"], 0.051, "pupil")
    for z in (26.85, 87.15):
        s.box("Shoulder", (0.0, -12.8, z), (10.16, 0.4, 0.3), m["resin"], 0.05, "pupil")
    receiver(s)


def receiver(s):
    screen = s.mat("Transmitted illumination", (0.098, 0.076, 0.054), 0.68)
    o = s.mesh(
        "Front screen",
        [(-5.0, -13.0, 27.0), (5.0, -13.0, 27.0), (5.0, -13.0, 87.0), (-5.0, -13.0, 87.0)],
        [(0, 1, 2, 3)],
        screen,
        group="screen",
    )
    uv = o.data.uv_layers.new()
    for item, coord in zip(uv.data, ((0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0))):
        item.uv = coord
    if s.kind == "paper":
        o.data.transform(Matrix.Rotation(-pi / 2, 4, "X"))
        screen.diffuse_color = (0.55, 0.483, 0.416, 1.0)
        screen.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (
            0.55,
            0.483,
            0.416,
            1.0,
        )
    if s.view == "glb":
        return
    graph = screen.node_tree
    bsdf = graph.nodes["Principled BSDF"]
    tex = graph.nodes.new("ShaderNodeTexImage")
    tex.name = "Irradiance"
    tex.image = illumination(s, s.state)
    tex.extension = "EXTEND"
    power = graph.nodes.new("ShaderNodeMath")
    power.operation = "MULTIPLY"
    for i in (0, 1):
        graph.links.new(tex.outputs["Color"], power.inputs[i])
    # Half of incident luminous flux leaves the front as a Lambertian field.
    # Normalize linear RGB by its luminance, single fixed viewing exposure.
    clr = (1.0, 0.287, 0.046)
    gain = 100.0 * 0.50 / (pi * 683.0 * (0.2126 * clr[0] + 0.7152 * clr[1] + 0.0722 * clr[2]))
    scale = graph.nodes.new("ShaderNodeMath")
    scale.operation = "MULTIPLY"
    scale.inputs[1].default_value = gain
    graph.links.new(power.outputs[0], scale.inputs[0])
    bsdf.inputs["Emission Color"].default_value = (*clr, 1.0)
    graph.links.new(scale.outputs[0], bsdf.inputs["Emission Strength"])


def illumination(s, frame):
    filename = "dry" if s.kind == "paper" else "light"
    im = bpy.data.images.load(str(s.out / f"{filename}-{frame}.png"), check_existing=True)
    im.colorspace_settings.name = "Non-Color"
    return im


def set_screen(s, frame):
    t = bpy.data.materials["Transmitted illumination"].node_tree.nodes["Irradiance"]
    t.image = illumination(s, frame)


def room(s):
    dark = 0.000107
    for o in list(s.scene.objects):
        if o.type == "LIGHT":
            o.data.energy *= dark
    s.scene.world.node_tree.nodes["Background"].inputs["Strength"].default_value *= dark
    s.scene.view_settings.exposure = 12.35
    if s.view == "portrait":
        s.camera((91.0, 158.0, 423.0), (0.0, 69.0, -3.0), 224.0, 0.8, stop=13.0)
    elif s.view == "film":
        s.camera((49.0, 100.0, 223.0), (0.0, 55.0, 6.0), 102.0, 1.1)
    else:
        s.camera((49.0, 100.0, 223.0), (0.0, 55.0, 6.0), 102.0, 1.1)
