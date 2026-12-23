"""CAD-based optical layouts. Polarization contrast is computed in sim.tilt_wave."""

from math import radians
from mathutils import Vector
import numpy as np


def print_plate(api):
    bpy = api.bpy
    colors = [
        (0.49, 0.61, 0.70),
        (0.99, 0.25, 0.026),
        (0.98, 0.66, 0.10),
        (0.22, 0.28, 0.34),
        (0.79, 0.87, 0.93),
    ]
    graphic = api.cad("tilt-lines")
    for i, tint in enumerate(colors):
        mat = api.surface("Scale %d" % i, tint, 0.13, 0.41)
        v, f = [], []
        for c, w, x, z, a, b in graphic["lines"]:
            if c != i:
                continue
            n = len(v)
            u = (a - x, b - z)
            h = w / 2 / (u[0] ** 2 + u[1] ** 2) ** 0.5
            for q, r, k in [(x, z, -1), (a, b, -1), (a, b, 1), (x, z, 1)]:
                v.append((q - u[1] * h * k, 27.976 - 0.002 * c, r + u[0] * h * k))
            f.append((n, n + 1, n + 2, n + 3))
        api.mesh("Printed scale", v, f, mat, "ink")
        for c, h, x, z, s in graphic["notes"]:
            if c != i:
                continue
            font = bpy.data.curves.new("Mark", "FONT")
            font.body = s
            font.size = h
            font.materials.append(mat)
            obj = bpy.data.objects.new("Mark", font)
            api.scene.collection.objects.link(obj)
            obj.location = (x, 27.96, z)
            obj.rotation_euler[0] = radians(90)


def make(api):
    s = api.surface
    metal = s("Machined steel", (0.55, 0.58, 0.62), 1, 0.24, grain=0.0012)
    glass = s("Window", (0.984, 0.995, 1.0), 0, 0.012, 1.52)
    acrylic = s("Polished prism", (0.988, 0.996, 1.0), 0, 0.014, 1.49)
    film = s("Transparent contact", (0.81, 0.923, 0.938), 0.12, 0.099, 1.89)
    gold = s("Yellow ring", (0.96, 0.71, 0.156), 0.94, 0.26, grain=0.0009)
    edge = s("Amber ring", (0.93, 0.351, 0.031), 0.88, 0.23, grain=0.001)
    graphite = s("Oxidized frame", (0.033, 0.042, 0.056), 0.67, 0.39, grain=0.006)
    base = s("Support", (0.029, 0.034, 0.043), 0.48, 0.38, grain=0.006)
    finish = {
        "seat": graphite,
        "board": base,
        "rim": metal,
        "A": edge,
        "B": gold,
        "prism": acrylic,
        "slide": glass,
        "clear": film,
        "pi": s("Alignment", (0.878, 0.969, 0.973), 0, 0.042, 1.65),
        "liquid": s("E7", (0.993, 0.996, 0.997), 0, 0.011, 1.62),
        "cal": film,
        "plus": film,
        "minus": film,
        "lens": s("Lens", (0.90, 0.957, 0.983), 0, 0.008, 1.52),
        "shade": s("Analyzer", (0.13, 0.18, 0.23), 0.01, 0.022, 1.50),
        "frame": s("Bracket", (0.19, 0.235, 0.25), 0.83, 0.316, grain=0.003),
        "substrate": s("PCB", (0.005, 0.161, 0.112), 0.12, 0.34, grain=0.0016),
        "chip": s("Pixel array", (0.181, 0.064, 0.197), 0.74, 0.118),
        "emit": s("LED", (0.973, 0.764, 0.32), 0.03, 0.21),
        "wax": s("Edge seal", (0.22, 0.124, 0.072), 0.12, 0.27),
    }
    if api.view == "sandwich":
        finish.update(plus=gold, minus=metal, cal=metal)
    if api.view == "comb":
        # Opaque replicas to reveal the photomask geometry.
        finish.update(plus=gold, minus=metal)
    for row in api.cad("tilt-bench"):
        g, k, n = row["group"], row["name"], row["level"]
        if api.view == "comb" and n not in (0, 1):
            continue
        if api.view == "prism" and (n > 8 or g in {"pi", "clear"}):
            continue
        if api.view == "sandwich" and (n < 0 or n > 7):
            continue
        edge_width = dict(
            seat=0.30,
            board=0.055 if k != "vertical" else 1.0,
            substrate=0.06,
            frame=0.23,
            rim=0.045,
            prism=0.04,
            slide=0.009,
            lens=0.009,
            chip=0.018,
            wax=0.001,
        ).get(g, 0.0)
        if "iris" in k:
            edge_width = 0.016
        obj = api.mesh(k, row["v"], row["t"], finish[g], g, edge_width)
        obj.data.polygons.foreach_set("use_smooth", np.ones(len(row["t"]), dtype=bool))
        obj.data.set_sharp_from_angle(angle=radians(28))
        if api.view == "prism":
            obj.location.z += {
                -3: -1.6,
                0: 1.3,
                1: 1.3,
                3: 1.3,
                5: 1.4,
                6: 5.4,
                7: 5.4,
            }.get(n, 0.0)
        if api.view == "sandwich":
            obj.location.z += n * 1.24
    macro = api.view in ("comb", "prism", "sandwich")
    eye, aim, span, aspect, roll = {
        "bench": ((360, -1120, 125), (65, 0, -114), 360.0, 1.64, -4),
        "focus": ((-68, -474, -231), (182, 0, -151), 235.0, 1.6, 2),
        "prism": ((74, -142, 62), (0, 0, -5.5), 39.5, 1.66, -5),
        "sandwich": ((46, -102, 29), (0, 0, 4.0), 17.8, 1.63, -5),
        "comb": ((-24, -62, 98), (0, 0, 0.1), 17.9, 1.57, 7),
    }[api.view]
    black = s("Low-gloss table", (0.009, 0.015, 0.018), 0.25, 0.49, grain=0.014)
    if macro:
        api.box(
            "Ground",
            (0, 0, -23.0 if api.view == "prism" else -2.0),
            (2200, 2200, 2.0),
            black,
        )
        api.studio()
        api.panel((14, -51, 67), 35, 103, 42000, (1, 0.75, 0.46), (0, 0, 0))
        api.panel((-40, -21, 53), 5, 114, 26500, (0.89, 0.93, 1))
        api.panel((21, 29, -2), 9, 42, 12000, (0.3, 0.67, 1))
        api.panel((-30, 16, -6), 10, 70, 14200, (1.0, 0.53, 0.19))
        api.panel((-40, 26, 82), 4, 68, 34000, (0.36, 0.61, 0.94))
    else:
        print_plate(api)
        api.box("Ground", (0, 0, -280.0), (6000, 6000, 14.0), black)
        api.box("Rear", (15, 142, 0), (6000, 2, 4000), base)
        api.panel((394, -221, 120), 78, 540, 1.17e6, (1.0, 0.91, 0.77), aim)
        api.panel((14, -346, 131), 327, 410, 1.38e6, (0.70, 0.84, 1.0), aim)
        api.panel((-456, -180, -123), 36, 410, 1.15e6, (0.64, 0.82, 1.0), aim)
        api.panel((507, -26, -148), 40, 670, 2.15e6, (0.28, 0.65, 1.0), aim)
        api.panel((32, -75, 362), 22, 679, 2.24e6, (1.0, 0.71, 0.46), aim)
        api.panel((-182, -154, 69), 45, 285, 7.0e5, (1.0, 0.54, 0.25), aim)
        api.panel((81, -62, -256), 17, 148, 98000, (0.9, 0.75, 0.5), aim)
    api.camera(eye, aim, span, aspect, roll)
    lens = api.scene.camera.data
    lens.clip_end = 8000.0
    lens.dof.use_dof = True
    lens.dof.focus_distance = (Vector(eye) - Vector(aim)).length
    lens.dof.aperture_blades = 11
    lens.dof.aperture_fstop = lens.lens * 0.001 / (0.78 if macro else 2.2)
