"""Readout tray with a sliding electrostatic shutter. Dimensions are in mm."""

from pathlib import Path
from math import pi
from mathutils import Vector
from bounce import circuit
from flare import conductor
from room import walnut
from settled import outline, profile_mesh
from through import cylinder
from wheel import light


def make(api):
    view = api.view
    glb = view == "glb"
    spread = view == "open"
    bare = view == "bare"
    flat = view in ("rear", "copper")
    data = api.cad("vane")
    circuit(api, data)
    glass = api.surface("Glass wall", (0.992, 0.998, 1.0), 0, 0.006, 1.515)
    bath = api.surface("Glass to oil", (0.999, 1.0, 1.0), 0, 0.006, 1.515 / 1.403)
    grip = api.surface("Acetal", (0.85, 0.195, 0.052), 0.025, 0.32, grain=0.005)
    coat = api.surface("Transparent conductor", (0.946, 0.990, 0.994), 0, 0.023, 1.65)
    case = api.surface("Recess", (0.018, 0.029, 0.036), 0.32, 0.42, grain=0.014)
    roof = api.surface(
        "Machined bezel", (0.088, 0.102, 0.127), 0.92, 0.295, grain=0.012
    )
    merged = not (glb or spread or bare or flat)
    if merged:
        # Differential IOR at a single glass/oil interface. Merge the
        # transparent rim film into the lossless outer glass optically.
        cylinder(api, "Outside", 12.0, 1.0, 12.9995, glass)
        cylinder(api, "Oil bore", 10.0, 2.0, 11.0, bath, True)
    for group, key, v, f in data["parts"]:
        if group == "pcb" or flat:
            continue
        if group == "window" and merged:
            continue
        if bare and (group in ("window", "upper") or key == "bezel"):
            continue
        if key == "coat" and not glb:
            continue
        material = {
            "window": glass,
            "upper": api.brass,
            "slide": api.steel,
            "support": case,
        }[group]
        material = {"bezel": roof, "grip": grip, "coat": coat, "limit": roof}.get(
            key, material
        )
        bevel = {
            "blade": 0.008,
            "top": 0.003,
            "grip": 0.29,
            "base": 0.12,
            "bezel": 0.07,
            "limit": 0.11,
        }.get(key, 0.016)
        ob = api.mesh(key, v, f, material, group, 0 if glb else bevel)
        if group == "slide":
            ob.location.x = api.state
        if spread:
            dz = {"window": 23, "slide": 10, "support": -12, "upper": 34}[group]
            ob.location.z = {"bezel": 18, "lid": 28, "bottom": 20}.get(key, dz)
            if group == "slide":
                ob.location.x = 15
    if not (bare or flat or spread):
        if not glb:
            conductor(api, 1.403)
        v, f = profile_mesh(outline(0), 120 if glb else 260, 4 if glb else 1)
        ob = api.mesh("Metal", v, f, api.metal, "drop")
        ob.rotation_euler.x = pi
        ob.location.z = 11.0
        for p in ob.data.polygons:
            p.use_smooth = True
    if glb:
        return
    folder = Path(api.args[6])
    light(api, folder, spread, panels=False)
    if spread:
        api.panel((-50, -20, 14), 13, 45, 2400, (0.56, 0.82, 1.0), (1, 0, 0))
    if not spread:
        z = -4.881 if view == "rear" else (-0.883 if flat else -4.002)
        api.box(
            "Board", (2, 0, z - 8), (2300, 2300, 16), walnut(api, folder), bevel=0.0
        )
        for pos, w, h, p, color in (
            ((-20, -30, 57), 28, 52, 7400, (1.0, 0.914, 0.825)),
            ((51, 23, 46), 34, 70, 6350, (0.57, 0.74, 1.0)),
            ((-37, 24, 39), 15, 57, 4700, (0.83, 0.89, 1.0)),
            ((11, 45, 18), 37, 16, 3700, (1.0, 0.73, 0.49)),
            ((31, -31, 21), 4, 52, 1650, (1.0, 0.94, 0.83)),
            ((-31, 1, 15), 2, 40, 1870, (0.41, 0.76, 1.0)),
        ):
            api.panel(pos, w, h, p, color, (6, 0, 3))
        api.scene.view_settings.exposure = 0.92
        if view == "macro":
            api.panel((12, -10, 8), 1.4, 25, 510, (0.51, 0.8, 1.0), (0, 0, 9))
            api.panel((-7, -15, 11), 2.8, 20, 240, (1.0, 0.895, 0.732), (0, 0, 9))
            api.box("Black card", (0, 34, 12), (112, 0.1, 36), api.black, bevel=0)
            api.scene.view_settings.exposure = 0.46
    eye, look, span, ratio, roll, fstop = {
        "whole": ((-29, -157, 89), (19, 0, 0.3), 55.5, 1.82, -8, 60),
        "bare": ((45, -68, 159), (19, 0, -1), 59, 1.73, -12, 67),
        "open": ((-45, -134, 63), (17, 0, 12), 100, 1.36, -6, 66),
        "copper": ((20, -34, 100), (0, 0, 0), 46, 1.32, -11, 51),
        "rear": ((-4, -7, 96), (0, 0, -4), 40, 1.36, 26, 46),
        "macro": ((4, -80, 9.7), (0, 0, 8), 12.9, 1.89, -3, 43),
    }[view]
    api.camera(eye, look, span, ratio, roll)
    lens = api.scene.camera.data.dof
    lens.use_dof = True
    lens.focus_distance = (Vector(eye) - Vector(look)).length
    lens.aperture_fstop = fstop
    lens.aperture_blades = 9
