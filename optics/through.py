"""Closed transparent cylinder with mirrored or annular pickups.

The assembled path-traced view fuses the three glass pieces, with one
glass-to-oil boundary. The transparent electrode's absorption and the
bond lines are omitted. Only the exploded/GLB views use separate pieces.
"""

from pathlib import Path

import bpy

from flare import conductor
from settled import outline, profile_mesh
from wheel import light


def cylinder(api, name, r, low, high, mat, invert=False):
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=512, radius=r, depth=high - low, location=(0, 0, 0.5 * (high + low))
    )
    o = bpy.context.object
    if invert:
        o.data.flip_normals()
    for poly in o.data.polygons:
        poly.use_smooth = abs(poly.normal.z) < 0.1
    return api.part(o, name, mat, "window", 0.014)


def make(api):
    glb = api.view == "glb"
    opened = api.view == "open"
    split = api.kind == "memory"
    if not glb:
        light(api, Path(api.args[6]), opened, panels=False)
        if not opened:
            api.background.inputs["Strength"].default_value = 0.43
            api.scene.view_settings.exposure = 1.44
            conductor(api, 1.403)
            api.box("Stone", (0, 0, -4.028), (450, 450, 4.0), api.porcelain, bevel=0.0)
            api.box("Black velvet", (0, 38, 8), (88, 0.35, 46), api.dark, bevel=0.0)
            api.panel((-18, -8, 12), 4, 42, 1480, (1, 0.72, 0.47), (0, 0, 4))
            api.panel((16, 2, 7), 2.9, 37, 1300, (0.36, 0.72, 1), (0, 0, 4))
            api.panel((-4, -42, 16), 34, 12, 380, (0.92, 0.94, 1), (0, 0, 4))
            api.panel((2, 15, 29), 27, 15, 1590, (1.0, 0.93, 0.79), (0, 0, 4))
    glass = api.surface("Borosilicate", (0.991, 0.996, 1.0), 0, 0.006, 1.515)
    bath = api.surface("Inner surface", (0.999, 1, 1), 0, 0.006, 1.515 / 1.403)
    gold = api.surface("Copper", (0.89, 0.42, 0.194), 1, 0.235, grain=0.0015)
    merged = not (glb or opened)
    if merged:
        # Leave metal facing glass. The two planes are recessed 1 micron
        # against coincident dielectric faces for ray tracing.
        cylinder(api, "Outside", 12, -2.001, 11.001, glass)
        cylinder(api, "Inside", 10, 0, 9, bath, True)
    for group, k, vertices, ix in api.cad(api.kind)["parts"]:
        if k == "film" or (group == "window" and merged):
            continue
        mat = glass if group == "window" else api.steel if k.startswith("rim") else gold
        ob = api.mesh(
            k, vertices, ix, mat, group, 0.024 if group == "window" else 0.0026
        )
        if opened:
            ob.location.z = {"floor": -6, "lid": 6, "wall": 0}.get(
                k, 12 if group == "upper" else -12
            )
    if not opened:
        if split:
            ob = api.mesh(
                "Alloy",
                *profile_mesh(outline(28800), 112 if glb else 256, 4 if glb else 2),
                api.metal,
                "drop",
            )
            for p in ob.data.polygons:
                p.use_smooth = True
        else:
            bpy.ops.mesh.primitive_uv_sphere_add(
                segments=96 if glb else 256,
                ring_count=48 if glb else 128,
                radius=2,
                location=(0, 0, 0.1 * api.state),
            )
            api.part(bpy.context.object, "Tracer", api.metal, "drop")
            bpy.ops.object.shade_smooth()
    if glb:
        return
    if opened:
        api.camera((118, -166, 100 if not split else -99), (0, 0, 4.5), 45, 1.15)
    elif api.view == "face":
        api.camera((0, -109, 4.5), (0, 0, 4.5), 16, 1.72)
    elif api.view == "profile":
        api.camera((0, -103, 4.5), (0, 0, 4.5), 11.9, 1.52)
    elif api.view == "whole":
        api.camera((52, -121, 45), (0, 0, 4.5), 23, 1.535)
    elif api.view == "rear":
        api.camera((7, -42, -120), (0, 0, 2), 28, 1.18)
    else:
        raise ValueError(api.view)
