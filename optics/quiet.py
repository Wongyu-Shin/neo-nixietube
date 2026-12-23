"""Fixed-gap pickup and cartridge with dry standoffs."""

from pathlib import Path
from math import pi
from mathutils import Matrix, Vector
from bounce import circuit
from flare import conductor
from room import walnut
from settled import outline, profile_mesh
from through import cylinder
from wheel import light


def make(api):
    view = api.view
    glb = view == "glb"
    bare = view == "bare"
    open_parts = view == "open"
    only = view in ("copper", "rear")
    merged = not (glb or bare or only or open_parts)
    data = api.cad(api.kind)
    circuit(api, data)
    glass = api.surface("Clear glass", (0.996, 0.998, 0.999), 0, 0.005, 1.515)
    bath = api.surface("Bath", (1.0, 1.0, 1.0), 0, 0.005, 1.515 / 1.403)
    crown = api.surface("Blacked steel", (0.054, 0.079, 0.097), 0.88, 0.29, grain=0.014)
    brown = api.surface("Bakelite", (0.088, 0.042, 0.022), 0.12, 0.31, grain=0.008)
    roots = api.surface("Phenolic spacer", (0.033, 0.041, 0.049), 0, 0.31, grain=0.004)
    if merged:
        cylinder(api, "Outside", 12.0, 0.3005, 12.2995, glass)
        cylinder(api, "Inside", 10.0, 1.30, 10.30, bath, True)
    for group, k, v, f in data["parts"]:
        if group == "pcb" or only:
            continue
        if merged and group == "window":
            continue
        if k == "coat" and not glb:
            continue
        if bare and (
            group in ("cap", "upper", "window", "fastener", "post")
            or k.startswith("nut")
        ):
            continue
        mats = {
            "upper": api.brass,
            "cap": crown,
            "post": roots,
            "shim": api.brass,
            "seat": api.steel,
            "bottom": brown if k == "base" else api.steel,
            "fastener": api.steel,
            "window": glass,
        }
        bevel = {
            "bottom": 0.095 if k == "base" else 0.037,
            "fastener": 0.035,
            "seat": 0.019,
            "shim": 0.011,
            "cap": 0.16,
            "upper": 0.002,
        }.get(group, 0.018)
        o = api.mesh(k, v, f, mats[group], group, 0.0 if glb else bevel)
        if open_parts:
            o.location.z = {
                "seat": 11.0,
                "post": 16.0,
                "fastener": 32.0,
                "cap": 25.0,
                "upper": 22.0,
                "window": 16.0,
                "shim": 5.0,
                "bottom": -6.0,
            }[group]
            if k == "bottom":
                o.location.z = 14.0
            if k == "lid":
                o.location.z = 19.0
            if group == "fastener":
                o.location.x = 0
                o.location.z = 29
    if merged or glb:
        if not glb:
            conductor(api, 1.403)
        ob = api.mesh(
            "Liquid",
            *profile_mesh(outline(0), 120 if glb else 280, 4 if glb else 1),
            api.metal,
            "drop",
        )
        ob.rotation_euler.x = pi
        ob.location.z = 10.3
        for p in ob.data.polygons:
            p.use_smooth = True
    if glb:
        return
    if merged:
        # During observation the heavier droplet is in the lower end.
        # Rotate the complete instrument; the bolt heads rest on the table.
        flip = Matrix.Translation((0, 0, 10.618)) @ Matrix.Rotation(pi, 4, "X")
        api.bpy.context.view_layer.update()
        for part in list(api.scene.objects):
            if part.type in ("MESH", "CURVE", "FONT") and part.parent is None:
                part.matrix_world = flip @ part.matrix_world
    path = Path(api.args[6])
    light(api, path, open_parts, panels=False)
    if not open_parts:
        z = -4.88 if view == "rear" else -0.875 if only else -3.002 if bare else -4.603
        api.box("Table", (0, 0, z - 8), (1120, 1120, 16), walnut(api, path), bevel=0)
        api.scene.view_settings.exposure = 0.70
        api.background.inputs["Strength"].default_value = 0.33
        for x, d, w, p, rgb in (
            ((-26, -24, 42), 28, 46, 6010, (1.0, 0.88, 0.729)),
            ((28, 4, 40), 12, 56, 4500, (0.64, 0.76, 1.0)),
            ((10, 19, 32), 36, 6, 1900, (0.99, 0.91, 0.74)),
            ((-25, 6, 19), 4, 32, 970, (0.78, 0.932, 1.0)),
            ((16, -29, 12), 3, 55, 1190, (0.97, 0.78, 0.52)),
        ):
            api.panel(x, d, w, p, rgb, (0, 0, 4))
        if merged:
            api.panel((-9, -22, 10), 3, 46, 1290, (1.0, 0.89, 0.81), (0, 0, 8.0))
            api.panel((8, -18, 8), 1.5, 36, 970, (0.57, 0.78, 1.0), (0, 0, 6.0))
            api.box("Black card", (0, 39, 15), (98, 0.12, 40), api.black, bevel=0)
    eye, look, span, ratio, roll, fstop = {
        "whole": ((32, -116, 29), (0, 0, 5.5), 37.5, 1.62, -7, 45),
        "bare": ((-24, -57, 105), (0, 0, 0), 48.5, 1.32, 12, 42),
        "open": ((59, -135, 55), (0, 0, 17), 80, 1.04, -5, 65),
        "macro": ((-1, -80, 5), (0, 0, 2.4), 13.0, 1.95, 4, 30),
        "copper": ((20, -34, 100), (0, 0, 0), 46, 1.32, -11, 51),
        "rear": ((-4, -7, 96), (0, 0, -4), 40, 1.36, 26, 46),
    }[view]
    api.camera(eye, look, span, ratio, roll)
    lens = api.scene.camera.data.dof
    lens.use_dof = True
    lens.focus_distance = (Vector(eye) - Vector(look)).length
    lens.aperture_fstop = fstop
    lens.aperture_blades = 9
