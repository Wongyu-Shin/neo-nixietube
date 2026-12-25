"""Unpowered grid and target display from the 64 mm punch pattern."""

from math import pi
import bpy

HAN = [0x72, 0xFA, 0x02, 0x73, 0x8A, 0x72, 0x40, 0x7E]


def strip(a, y, i, material):
    o = a.box("Row strip", (0, y, 0), (64, 7.996, 1), material, 0, "strip", i)
    holes = bpy.data.collections.new("Tool")
    a.scene.collection.children.link(holes)
    for x in range(-28, 29, 8):
        bpy.ops.mesh.primitive_cylinder_add(
            vertices=32 if a.view == "glb" else 64, radius=3, depth=4, location=(x, y, 0)
        )
        holes.objects.link(bpy.context.object)
    cut = o.modifiers.new("Eight apertures", "BOOLEAN")
    cut.operand_type = "COLLECTION"
    cut.collection = holes
    cut.operation = "DIFFERENCE"
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_apply(modifier=cut.name)
    for obj in list(holes.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    bpy.data.collections.remove(holes)
    bevel = o.modifiers.new("Cut surface", "BEVEL")
    bevel.width = 0.075
    bevel.segments = 3
    bevel.harden_normals = True
    o.modifiers.new("Smooth", "WEIGHTED_NORMAL")


def build(a):
    raw = a.view in ("sheet", "glb", "layers")
    offset = 9 if a.view == "layers" else 0
    black = a.mat("Dark glass ceramic", (0.036, 0.032, 0.03), 0.44, grain=0.006)
    if not raw:
        core = a.volume("Neon", (1, 0.086, 0.003), 13.0)
        aura = a.volume("Neon edge", (1, 0.083, 0.008), 0.94)
    for i, y in enumerate(range(28, -29, -8)):
        strip(a, y, i, a.card if raw else black)
        line = a.pin(
            "Horizontal", (0, y, -0.7 - offset), 0.2, 84, a.steel, 0.008, "bus", i, (0, pi / 2, 0)
        )
        line["shift"] = -14
        line = a.pin(
            "Vertical", (-y, 0, 0.7 + offset), 0.2, 84, a.steel, 0.008, "bus", 8 + i, (pi / 2, 0, 0)
        )
        line["shift"] = 14
        for j, x in enumerate(range(-28, 29, 8)):
            if a.view == "glb":
                o = a.pin("Pixel", (x, y, -0.08), 2.58, 0.23, a.amber, 0.09, "spot", 8 * i + j)
                o["shift"] = -14
            if not raw and HAN[i] & (128 >> j):
                # The light distribution represents the desired full-frame
                # response, averaged over eight row slots.
                a.pin(
                    "Selected crossing",
                    (x, y, -0.7),
                    0.76,
                    4.8,
                    core,
                    0,
                    "glow",
                    i * 8 + j,
                    (0, pi / 2, 0),
                )
                a.pin("Wider emission", (x, y, -0.26), 2.8, 1.48, aura, 0, "glow", i * 8 + j)
    if a.view == "glb":
        return
    if raw:
        a.box("Table", (0, 0, -2 - offset), (380, 380, 2), a.matte)
        a.studio(1.6)
        if offset:
            a.camera((95, -157, 132), (0, 0, 0), 100, 1.37, roll=5, stop=32)
        else:
            a.camera((37, -46, 198), (0, 0, 0), 109, 1.28, roll=8, stop=23)
    else:
        a.box("Backing", (0, 0, -5), (94, 94, 7.5), a.black, 1.7)
        a.ring("Front", (0, 0, 0.7), (96, 96), (64, 64), 4, a.iron, 0.5)
        a.ring("Trim", (0, 0, 2.92), (70, 70), (67.9, 67.9), 0.5, a.steel, 0.17)
        a.box("Cover", (0, 0, 3.93), (85, 85, 1.44), a.glass, 0.2)
        a.box("Work desk", (0, 0, -10.1), (550, 550, 3), a.matte)
        for x in [-40, 40]:
            for y in [-40, 40]:
                a.pin("Screw", (x, y, 3.03), 1.85, 0.84, a.steel, 0.14)
                a.box("Slot", (x, y, 3.46), (2.58, 0.49, 0.09), a.black, 0.02).rotation_euler.z = (
                    x * 0.007
                )
        a.studio(0.144)
        a.halo(0.29)
        a.camera((46, -66, 245), (0, 0, 0.65), 90, 1.6, roll=-4, stop=26)
