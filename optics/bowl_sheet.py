"""Trace the actual printed PDF on two separate physical pieces of paper."""

import json
from math import pi, cos, sin, radians
from pathlib import Path
from tempfile import TemporaryDirectory
import subprocess

from wheel import light
from room import walnut


def face(api, name, stock, top, points, pixels):
    obj = api.mesh(
        name,
        [(x - 105, 104.5 - y, top) for x, y in points],
        [list(range(len(points)))],
        stock,
        "board",
    )
    uv = obj.data.uv_layers.new(name="print")
    for loop in obj.data.loops:
        x, y = pixels[loop.vertex_index]
        uv.data[loop.index].uv = x / 210, 1 - y / 297
    return obj


def make(api):
    root = Path("web")
    sheet = json.loads((root / "app/gallium/bowl/sheet.json").read_text())
    path = root / "public/lab/metal-bowl-shutter.pdf"
    number = api.state
    folder = Path(api.args[6])
    light(api, folder, False, False)
    api.bpy.data.objects["Desk"].location.z = -2.15
    api.bpy.data.objects["Desk"].data.materials[0] = walnut(api, folder)
    api.scene.view_settings.exposure = 0.37
    api.background.inputs["Strength"].default_value = 0.12
    api.scene.cycles.adaptive_threshold = 0.006
    paper = api.surface("Printed board", (0.9, 0.9, 0.9), rough=0.80, grain=0.004)
    t = paper.node_tree
    tex = t.nodes.new("ShaderNodeTexImage")
    with TemporaryDirectory() as tmp:
        output = Path(tmp) / "page"
        subprocess.run(
            ["pdftocairo", "-singlefile", "-png", "-r", "254", path, output], check=True
        )
        tex.image = api.bpy.data.images.load(str(output) + ".png")
        tex.image.pack()
    t.links.new(tex.outputs["Color"], t.nodes["Principled BSDF"].inputs["Base Color"])
    stock = api.surface("Paper edge", (0.725, 0.696, 0.664), rough=0.85)
    edges = [(0, 172), (210, 172), (210, 0), (0, 0)]
    api.box("Stock", (0, 18.5, -0.075), (210, 172, 0.15), stock, bevel=0.035)
    face(api, "Sheet", paper, 0.001, edges, edges)
    # A ring at the actual cutting line. The artwork is not projected
    # through the camera. Both papers use their own original PDF coordinates.
    if number:
        a = radians(number)
        ox, oy = sheet["origin"]
        x = ox + sheet["arm"] * sin(a)
        y = oy + sheet["arm"] * cos(a)
        r = sheet["radius"] - 0.04
        source = []
        at = []
        for k in range(256):
            phi = k * 2 * pi / 256
            source.append(
                (sheet["center"][0] + r * cos(phi), sheet["center"][1] - r * sin(phi))
            )
            at.append((x + r * cos(phi + a), y - r * sin(phi + a)))
        api.bpy.ops.mesh.primitive_cylinder_add(
            vertices=256, radius=r, depth=0.22, location=(x - 105, 104.5 - y, 0.114)
        )
        api.bpy.context.object.data.materials.append(stock)
        face(api, "Disk", paper, 0.226, at, source)
    x, y, roll, warm = {
        0: (-6, -45, -4, (1, 0.88, 0.75)),
        15: (15, -74, 6, (1, 0.78, 0.57)),
        -15: (-11, -90, -8, (1, 0.83, 0.63)),
        30: (-12, -72, -4, (1, 0.93, 0.8)),
        -30: (10, -98, 8, (1, 0.81, 0.6)),
    }[number]
    api.camera((x, y, 316), (0, 0, 0), 196, 1.43, roll)
    api.panel((-170, 54, 243), 175, 168, 308000, warm, (0, 0, 0))
    api.panel((187, -46, 252), 155, 265, 197000, (0.8, 0.89, 1), (0, 0, 0))
