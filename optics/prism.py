"""Optical wet/dry projection setup used by objects.py (millimetres)."""

import json
from math import pi, sqrt
import os

import bpy


def make(api):
    cad, mesh, box, pin = api.cad, api.mesh, api.box, api.pin
    panel, camera, render, source = api.panel, api.camera, api.render, api.source
    pmma, black, fluid = api.pmma, api.black, api.fluid
    dark, brass, satin, porcelain = api.dark, api.brass, api.satin, api.porcelain
    folder, view, scene, state = api.folder, api.view, api.scene, api.state

    def contact_material():
        # The two objects share physical boundaries with the liquid. Use the
        # index ratio at those facets, not two air/glass surfaces in series.
        m = bpy.data.materials.new("Prism contact")
        m.use_nodes = True
        tree = m.node_tree
        tree.nodes.clear()
        nodes = tree.nodes
        connect = tree.links.new
        pos = nodes.new("ShaderNodeNewGeometry").outputs["Position"]
        uv = nodes.new("ShaderNodeCombineXYZ")
        for i, v in enumerate(((0.01, -0.01, 0), (0, 0, 0.02))):
            dot = nodes.new("ShaderNodeVectorMath")
            dot.operation = "DOT_PRODUCT"
            connect(pos, dot.inputs[0])
            dot.inputs[1].default_value = v
            shift = nodes.new("ShaderNodeMath")
            shift.operation = "ADD"
            connect(dot.outputs["Value"], shift.inputs[0])
            shift.inputs[1].default_value = 0.5
            connect(shift.outputs[0], uv.inputs[i])
        image = nodes.new("ShaderNodeTexImage")
        image.extension = "CLIP"
        image.interpolation = "Closest"
        connect(uv.outputs[0], image.inputs[0])
        index = nodes.new("ShaderNodeMath")
        index.operation = "MULTIPLY_ADD"
        connect(image.outputs["Color"], index.inputs[0])
        index.inputs[1].default_value = 1.49 / 1.4746 - 1.49
        index.inputs[2].default_value = 1.49
        boundary = nodes.new("ShaderNodeBsdfGlass")
        connect(index.outputs[0], boundary.inputs["IOR"])
        boundary.inputs["Roughness"].default_value = 0.003
        connect(
            boundary.outputs[0], nodes.new("ShaderNodeOutputMaterial").inputs["Surface"]
        )
        return m, image

    def patterned_back():
        # A physical, backlit monochrome stripe card. No metallic shader on liquid.
        m = source("Diffuser", (0.55, 0.64, 0.72), 3)
        if view == "glb":
            return m
        t = m.node_tree
        dot = t.nodes.new("ShaderNodeVectorMath")
        dot.operation = "DOT_PRODUCT"
        t.links.new(
            t.nodes.new("ShaderNodeNewGeometry").outputs["Position"], dot.inputs[0]
        )
        dot.inputs[1].default_value = (0.012, 0, -0.008)
        shift = t.nodes.new("ShaderNodeMath")
        shift.operation = "ADD"
        shift.inputs[1].default_value = 0.48
        t.links.new(dot.outputs["Value"], shift.inputs[0])
        gradient = t.nodes.new("ShaderNodeValToRGB")
        t.links.new(shift.outputs[0], gradient.inputs[0])
        steps = [
            (0, 0.02),
            (0.18, 0.77),
            (0.24, 1),
            (0.28, 0.10),
            (0.43, 0.009),
            (0.47, 1.15),
            (0.68, 0.12),
            (0.81, 0.86),
            (1, 0.02),
        ]
        ramp = gradient.color_ramp
        for index, (pos, val) in enumerate(steps):
            e = (
                ramp.elements[index]
                if index == 0
                else ramp.elements[-1]
                if index == len(steps) - 1
                else ramp.elements.new(pos)
            )
            e.position = pos
            e.color = (val * 0.78, val * 0.88, val, 1)
        b = t.nodes["Principled BSDF"]
        t.links.new(gradient.outputs[0], b.inputs["Base Color"])
        t.links.new(gradient.outputs[0], b.inputs["Emission Color"])
        return m

    def to_room(u, v, h):
        return ((u + h) / sqrt(2), (h - u) / sqrt(2), -v)

    def meniscus(index):
        definition = json.loads((folder / f"interface-{index:03d}.json").read_text())
        verts, faces = [], []
        for ring in definition["rings"]:
            n = len(ring)
            for j, (u, v) in enumerate(ring):
                a = len(verts)
                b = a + 2 if j < n - 1 else a - 2 * n + 2
                verts.extend([to_room(u, v, -1), to_room(u, v, 1)])
                faces.append((a, b, b + 1, a + 1))
        if view == "glb":
            for tri in definition["tris"]:
                for h in (-1, 1):
                    n = len(verts)
                    verts.extend([to_room(u, v, h) for u, v in tri])
                    faces.append((n, n + 1, n + 2) if h == -1 else (n + 2, n + 1, n))
        wall = mesh("Bridge", verts, faces, fluid, "drop")
        for f in wall.data.polygons:
            f.use_smooth = len(f.vertices) == 4
        return wall

    contact, texture = contact_material()
    for i, (v, f) in enumerate(cad("prism")):
        m = pmma if i < 2 else black
        o = mesh(
            ["Prism A", "Prism B", "Gasket", "Post"][i],
            v,
            f,
            m,
            ["window", "floor", "clamp", "post"][i],
            0.18 if i < 2 else 0.045,
        )
        if i < 2 and view != "glb":
            o.data.materials.append(contact)
            for face in o.data.polygons:
                if abs(face.normal.x + face.normal.y) > 1.4:
                    face.material_index = 1
    box("Side flag", (-27.3, -0.8, 0), (0.9, 50, 50), black, "case", 0.22)
    box("Diffuser", (1.0, 27.2, 0), (49.9, 0.8, 50), patterned_back(), "light", 0.2)
    for sign in (-1, 1):
        box("Edge shoe", (0, 0, sign * 26.4), (55.8, 56, 2.55), dark, "case", 0.74)
        box(
            "Knife edge",
            (0, -27.95, sign * 26.4),
            (43, 0.23, 0.25),
            satin,
            "case",
            0.07,
        )
        for x in (-24, 24):
            pin((x, -27.72, 26.4 * sign), 0.76, 0.8, brass, (pi / 2, 0, 0))
    for x in (-26.9, 26.7):
        box("Stay", (x, -26, 0), (1.4, 2.2, 50.5), porcelain, bevel=0.34)
    panel((-64, -42, 38), 7, 88, 4100, (0.76, 0.87, 1.0))
    panel((33, 31, 52), 40, 11, 6400, (1, 0.78, 0.56))
    panel((46, -71, -34), 4, 98, 4800, (0.83, 0.9, 1))
    panel((-7, -55, 65), 60, 4, 10800, (0.92, 0.92, 1))
    if view in ("film", "macro"):
        camera((32, -314, 3), (0, 0, 0), 51, 1.22)
    elif view == "side":
        camera((132, -192, 66), (0, 0, 0), 88, 1.35)
    else:
        camera((38, -245, 24), (0, 0, 0), 76, 1.15)
    if view == "film":
        frames = folder / "frames"
        frames.mkdir(exist_ok=True)
        start = int(os.environ.get("START_FRAME", 0))
        stop = int(os.environ.get("END_FRAME", 169))
        scene.render.use_persistent_data = True
        scene.render.film_transparent = False
        scene.render.image_settings.color_mode = "RGB"
        for n in range(start, stop):
            bitmap = bpy.data.images.load(str(folder / f"wet-{n:03d}.png"))
            bitmap.colorspace_settings.name = "Non-Color"
            texture.image = bitmap
            wall = meniscus(n)
            render(frames / f"{n:03d}.png")
            bpy.data.images.remove(bitmap)
            geo = wall.data
            bpy.data.objects.remove(wall, do_unlink=True)
            bpy.data.meshes.remove(geo)
    elif state >= 0:
        texture.image = bpy.data.images.load(str(folder / f"wet-{state:03d}.png"))
        texture.image.colorspace_settings.name = "Non-Color"
        meniscus(state)
    else:
        texture.image = bpy.data.images.new("Air gap", width=2, height=2)
