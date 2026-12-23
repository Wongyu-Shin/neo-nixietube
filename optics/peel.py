"""Liquid bridge in mm from a measured radius profile, with an offset spine."""

import json
from pathlib import Path
from mathutils import Vector
from math import pi
import numpy as np
from rail import finish
from flare import conductor
from wheel import light


def ring(api, label, x, y, z0, z1, ri, ro, material, group, bevel=0.0):
    if not 0 <= ri < ro or not z1 > z0:
        raise ValueError("Bad solid of revolution")
    n = 144
    q = np.arange(n) * 2 * pi / n
    co, si = np.cos(q), np.sin(q)
    points = []
    faces = []
    profile = [(ro, z0), (ro, z1)]
    if ri > 0:
        profile.extend(((ri, z1), (ri, z0)))
    for r, z in profile:
        points.extend(zip(x + r * co, y + r * si, np.full(n, z)))
    for j in range(4 if ri > 0 else 1):
        k = (j + 1) % 4
        for i in range(n):
            a = (i + 1) % n
            faces.append((n * j + i, n * j + a, n * k + a, n * k + i))
    if ri == 0:
        faces.extend([tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))])
    o = api.mesh(label, points, faces, material, group, bevel)
    return finish(o)


def liquid(api, p, x, y):
    n = 192
    a = np.arange(n) * 2 * pi / n
    zz = np.linspace(p["base"], p["height"], len(p["x"]))
    axis = np.array(p["x"]) * 0.001
    rad = np.array(p["r"]) * 0.001

    # Blur the digitisation steps vertically for the reflection only.
    # Keep actual contacts and restore the initial frustum volume.
    def polish(q):
        kernel = np.array([1, 4, 6, 4, 1], dtype=float) / 16
        a = q.copy()
        for _ in range(4):
            a[1:-1] = np.convolve(np.pad(a, 2, mode="edge"), kernel, mode="valid")[1:-1]
        return a

    def volume(a):
        return np.sum(a[1:] ** 2 + a[:-1] ** 2 + a[1:] * a[:-1])

    old = volume(rad)
    axis = polish(axis)
    rad = polish(rad)
    for _ in range(5):
        rad[1:-1] *= np.sqrt(old / volume(rad))
    floor = 1 if rad[0] == 0 else 0
    pts = []
    faces = []
    for j in range(floor, len(zz)):
        pts.extend(
            zip(
                x + axis[j] + rad[j] * np.cos(a),
                y + rad[j] * np.sin(a),
                np.full(n, zz[j] + 0.0002),
            )
        )
        if j == floor:
            continue
        bottom = n * (j - floor - 1)
        for i in range(n):
            t = bottom + i
            u = bottom + (i + 1) % n
            faces.append((t, u, u + n, t + n))
    if floor:
        last = len(pts)
        pts.append((x + axis[0], y, zz[0] + 0.0002))
        faces.extend((last, (i + 1) % n, i) for i in range(n))
    else:
        faces.append(tuple(range(n - 1, -1, -1)))
    top = (len(zz) - 1 - floor) * n
    faces.append(tuple(range(top, top + n)))
    o = api.mesh("EGaIn", pts, faces, api.metal, "drop")
    o.data.polygons.foreach_set("use_smooth", np.ones(len(o.data.polygons), dtype=bool))
    o.data.polygons[-1].use_smooth = False
    if not floor:
        o.data.polygons[-2].use_smooth = False
    return x + axis[-1], rad[-1], zz[-1] + 0.0002


def make(api):
    v = api.view
    light(api, Path(api.args[6]), False, False)
    api.background.inputs["Strength"].default_value = 0.19
    api.scene.view_settings.exposure = 0.24
    api.scene.cycles.sample_clamp_indirect = 20
    api.scene.cycles.adaptive_threshold = 0.009
    conductor(api)
    m = api.surface
    base = m("Black oxide", (0.038, 0.051, 0.062), 0.57, 0.51, grain=0.0011)
    gold = m("Gold finish", (0.97, 0.578, 0.182), 0.975, 0.198, grain=0.00018)
    cu = m("Copper", (0.83, 0.339, 0.138), 1.0, 0.239, grain=0.00013)
    pcb = m("Dark ceramic", (0.016, 0.064, 0.067), 0.1, 0.344, grain=0.0006)
    mat = m("Microscope glass", (0.985, 0.998, 0.999), 0, 0.016, 1.52)
    steel = m("Nickel", (0.48, 0.503, 0.52), 0.92, 0.285, grain=0.0014)
    ins = m("Grip pad", (0.079, 0.068, 0.054), 0.12, 0.423, grain=0.0004)
    satin = m("Substrate back", (0.111, 0.185, 0.195), 0.38, 0.47, grain=0.0018)
    api.box("Plinth", (0, 0, -1.44), (265, 255, 1.0), base, "desk", 0.2)
    api.box(
        "Sweep",
        (0, 80, 22),
        (380, 1.0, 115),
        m("Backdrop", (0.034, 0.067, 0.091), 0, 0.69),
        "desk",
        0.2,
    )
    data = json.loads(Path("web/app/gallium/peel/shapes.json").read_text())

    def stage(x0, movie, frame):
        p = data["bright" if movie == 3 else str(movie)][str(frame)]
        x = x0 + p["mid"] - (data["2"]["80"]["mid"] + 0.05 if movie == 2 else 0.0)
        middle = 1.82 if v == "layers" else 0.0
        bottom = 0.0
        if v == "duet" or v == "neck":
            api.box(
                "Glass slide", (x0, 0, -0.245), (5.24, 19, 0.49), mat, "slide", 0.03
            )
            api.box("Slide nest", (x0, 0, -0.717), (5.2, 19, 0.45), base, "base", 0.034)
            for j in range(-14, 15):
                api.box(
                    "Scale",
                    (x0 + j * 0.17, -1.86, -0.492),
                    (0.008, 0.055 if j % 5 else 0.14, 0.002),
                    gold,
                    "scale",
                    0.0,
                )
        else:
            z = -0.17 + middle
            api.box(
                "Cover", (x0, 0, z + 0.085), (10.2, 10.2, 0.17), mat, "glass", 0.014
            )
            api.box(
                "Sensor carrier",
                (x0, 0, -0.38 + bottom),
                (10.4, 10.4, 0.4),
                pcb,
                "board",
                0.014,
            )
            api.box(
                "Ground",
                (x0, 0, -0.592 + bottom),
                (10.4, 10.4, 0.023),
                cu,
                "ground",
                0.002,
            )
            api.box(
                "Base", (x0, 0, -0.772 + bottom), (12, 11, 0.335), satin, "base", 0.06
            )
            for i, (a, b) in enumerate(
                ((0, 0.45), (0.55, 1.05), (1.15, 1.85), (1.95, 4.91))
            ):
                metal = [gold, cu, gold, base][i]
                ring(
                    api,
                    f"Pad {i}",
                    x0,
                    0,
                    -0.179 + bottom,
                    -0.171 + bottom,
                    a,
                    b,
                    metal,
                    "ring",
                    0.0015,
                )
            for j in range(-20, 21):
                api.box(
                    "Pitch",
                    (x0 + j * 0.2, -2.41, -0.169 + bottom),
                    (0.008, 0.08 if j % 5 else 0.16, 0.003),
                    gold,
                    "scale",
                    0.0,
                )
        if v == "pads":
            return
        x, r, z = liquid(api, p, x, 0)
        if middle:
            api.scene.objects["EGaIn"].location.z += middle
        z += middle
        ring(api, "Adhesive disk", x, 0, z, z + 0.051, 0.0, r, ins, "holder", 0.009)
        ring(
            api,
            "Flat tip",
            x,
            0,
            z + 0.051,
            z + 0.186,
            0.0,
            r * 0.996,
            steel,
            "holder",
            0.015,
        )
        ring(
            api,
            "Tip edge",
            x,
            0,
            z + 0.186,
            z + 0.195,
            0.0,
            r * 0.987,
            gold,
            "holder",
            0.001,
        )
        ring(
            api,
            "Shaft",
            x,
            0,
            z + 0.195,
            z + 11.0,
            0.0,
            r * 0.996,
            steel,
            "holder",
            0.016,
        )
        for k in range(7):
            h = z + 0.353 + k * 0.019
            ring(
                api,
                "Tool mark",
                x,
                0,
                h,
                h + 0.004,
                r * 0.992,
                r * 0.997,
                base,
                "holder",
                0.0005,
            )

    if v == "duet":
        stage(-2.68, 2, 245)
        stage(2.68, 3, 1025)
    elif v == "neck":
        stage(0.0, 3, api.state)
    else:
        stage(0.0, 2, api.state)
    for x, y, z, w, h, e, col in [
        (-63, -48, 16, 11, 127, 15900, (1.0, 0.77, 0.49)),
        (-48, -62, 29, 2, 86, 2400, (1.0, 0.84, 0.68)),
        (68, 24, 19, 29, 89, 28800, (0.51, 0.76, 1.0)),
        (92, -31, 5, 6, 107, 12100, (0.74, 0.87, 1.0)),
        (24, -75, 40, 87, 6, 11200, (1.0, 0.86, 0.7)),
        (-23, 63, 58, 23, 58, 17600, (0.46, 0.72, 0.88)),
        (-21, 46, 10, 18, 47, 6800, (0.24, 0.69, 1.0)),
        (28, 54, 16, 13, 40, 7040, (1.0, 0.48, 0.21)),
        (1.0, 61, 14, 128, 29, 7280, (0.68, 0.88, 1.0)),
        (0, 12, 82, 62, 39, 10800, (0.66, 0.85, 1.0)),
    ]:
        api.panel((x, y, z), w, h, e, col)
    api.panel((0, -95, 12), 67, 53, 3800, (0.96, 0.94, 0.92), glossy=False)
    if v == "layers":
        api.scene.view_settings.exposure = 0.15
        api.panel((-13, 26, 6), 20, 14, 1130, (1.0, 0.76, 0.45))
        api.panel((4, 32, 10), 7.5, 16, 1570, (0.35, 0.73, 1.0))
    cameras = {
        "duet": ((1, -45, 8.3), (0, 0, 1.03), 4.86, 2.06),
        "neck": ((5, -33, 3.0), (0, 0, 1.36), 3.86, 1.46),
        "pads": ((6, -9, 29), (0.0, 0, -0.17), 5.3, 1.36),
        "layers": ((13, -26, 9.0), (0, 0, 1.8), 7.48, 1.59),
        "wide": ((-3.3, -32, 8.1), (0, 0, 0.79), 3.44, 1.65),
        "tip": ((9.0, -35, 3.5), (0.08, -0.34, 0.33), 1.9, 1.63),
        "rise": ((2.0, -34, 8.4), (0.0, 0, 0.95), 3.52, 1.6),
    }
    api.camera(*cameras[v])
    # Depth of field. CYCLES represents one numerical unit as one metre.
    # Scale the f-number down by 1000 when modelling a mm as one unit.
    cam = api.scene.camera.data
    cam.dof.use_dof = True
    cam.dof.focus_distance = (api.scene.camera.location - Vector(cameras[v][1])).length
    cam.dof.aperture_fstop = {
        "layers": 0.38,
        "pads": 0.21,
        "tip": 0.32,
        "wide": 0.18,
        "duet": 0.145,
    }.get(v, 0.124)
    cam.dof.aperture_blades = 8
