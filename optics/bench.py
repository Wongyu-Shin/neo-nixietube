"""Folded prism optical bench. Dimensions from cad/porro.py, no polarimetric
values are read from Blender. Transparent edge polish, scale and support
hardware are illustrations. Only the GLB contains an axis tracer.
"""

from math import radians, sin, cos, pi, atan2
from pathlib import Path
import json
from mathutils import Vector


def make(api):
    data = json.loads(Path("web/app/gallium/beam.json").read_text())
    get = lambda p: Vector((p[0], 0.0, p[1]))
    chart = json.loads(Path("web/app/gallium/profiles.json").read_text())
    droplet = api.drop(chart["shapes"][1]["points"])
    droplet.name = "Reflective sample"
    silver = api.surface("Anodized alloy", (0.29, 0.33, 0.38), 0.92, 0.21, grain=0.006)
    bronze = api.surface("Oxide bronze", (0.52, 0.22, 0.08), 0.94, 0.3, grain=0.005)
    body = api.surface("Camera coating", (0.033, 0.039, 0.047), 0.34, 0.29, grain=0.028)
    filterglass = api.surface("Polarizer", (0.068, 0.087, 0.098), 0.37, 0.085)
    violet = api.surface("Objective surface", (0.029, 0.018, 0.047), 0.32, 0.077)
    glass = api.surface("Optical glass", (0.993, 0.997, 1), 0, 0.006, 1.515)
    red = api.source("Exposed LED", (1.0, 0.007, 0.002), 2.5)
    box = api.box

    def triangular(section, name, surface):
        vertices = [(x, y, z) for y in (-25.0, 25.0) for x, z in section]
        faces = [(0, 1, 2), (5, 4, 3), (1, 0, 3, 4), (2, 1, 4, 5), (0, 2, 5, 3)]
        api.mesh(name, vertices, faces, surface, "floor", 0.20)

    triangular(data["glass"], "N-BK7", glass)
    triangular(data["fold"], "PMMA · double reflection", api.pmma)
    # The clear top is a boundary placeholder, not a seal detail.
    box("Observation window", (0, 0, 9), (58, 48, 2), glass, "window", 0.19)
    for k in (-1, 1):
        box("Side wall", (25 * k, 0, 4), (8, 48, 8), api.porcelain, "lid", 0.27)
        box("Cross wall", (0, 20.5 * k, 4), (42, 7, 8), silver, "lid", 0.32)
        for j in (-1, 1):
            api.pin((25 * k, 19 * j, 8.08), 1.9, 0.22, api.steel, group="lid")
            api.pin((25 * k, 19 * j, 8.20), 0.75, 0.05, api.black, group="lid")
    # Base and lateral cradles leave the ray plane clear.
    box("Bed", (12, 0, -74), (332, 90, 10), body, bevel=2.8)
    for j in (-1, 1):
        box("Bench rail", (12, 36 * j, -68.45), (312, 7, 1.1), silver, bevel=0.39)
        box("Backer", (12, 45.01 * j, -73.1), (319, 0.15, 0.48), bronze, bevel=0.07)
        for x in [-136, -84, -33, 18, 70, 121, 159]:
            api.pin((x, 36 * j, -67.66), 2.24, 0.66, api.steel)
            api.pin((x, 36 * j, -67.3), 1.03, 0.10, api.black)
        for x, z, w in [(0.0, -17, 26), (142.0, -38, 22)]:
            box(
                "End grip",
                (x, 28 * j, (z - 69) / 2),
                (w, 6, 69 + z),
                api.dark,
                bevel=1.0,
            )
            box(
                "Clamp pad",
                (x, 25.1 * j, z - 4),
                (w - 3, 0.25, 9),
                api.black,
                bevel=0.1,
            )
            for f in [-1, 1]:
                api.pin(
                    (x + f * (w / 2 - 4), 31.5 * j, z - 4),
                    1.8,
                    1.27,
                    silver,
                    (pi / 2, 0, 0),
                )
                api.pin(
                    (x + f * (w / 2 - 4), 32.18 * j, z - 4),
                    0.8,
                    0.23,
                    api.black,
                    (pi / 2, 0, 0),
                )
    # Cover posts and graticule to show the optical scale on the front edge.
    for i in range(61):
        h = 1.5 if i % 5 else 3.1
        box(
            "5 mm scale",
            (-138 + 5 * i, -45.03, -74.5 - h / 2),
            (0.107, 0.072, h),
            silver,
            bevel=0.01,
        )
    for key, (c, normal, h, r) in data["mounts"].items():
        v = get(normal)
        o = get(c)
        center = o - h / 2 * v
        length = center.z - r + 1 + 69
        box("Carriage", (center.x, 0, -67), (19, 20, 4), api.porcelain, bevel=0.6)
        for k in (-1, 1):
            api.pin((center.x + 6 * k, 6 * k, -64.7), 1.6, 0.72, silver)
            api.pin((center.x + 6 * k, 6 * k, -64.32), 0.72, 0.06, api.black)
        api.pin((center.x, -7, -61), 2.27, 5.0, bronze, (pi / 2, 0, 0))
        api.pin((center.x, -9.5, -61), 1.0, 0.33, api.black, (pi / 2, 0, 0))
        api.pin((center.x, 0, -69 + length / 2), 3.85, length, silver)
        api.pin((center.x, 0, -63), 6, 11, api.dark)

        def disk(z, rad, deep, m, group="lens"):
            return api.pin(o + z * v, rad, deep, m, (0, atan2(v.x, v.z), 0), group)

        if key in ("lamp", "camera"):
            disk(-h / 2, r, h - 0.36, body)
            disk(-h - 1.5, 3.75, 3.2, api.dark)
            disk(-h - 2.65, 3.97, 1.4, bronze)
            disk(-h - 5.0, 2.65, 4.4, api.black)
            end = o - (h + 7.0) * v
            lead = [tuple(end)]
            for j in range(1, 25):
                turn = pi * j / 48
                lead.append(
                    tuple(
                        end - 9 * sin(turn) * v + Vector((0, 0, -9 * (1 - cos(turn))))
                    )
                )
            x = lead[-1][0]
            lead.append((x, 0, -68))
            api.path(lead, 1.45, body, "case")
            api.pin((x, 0, -68.4), 3.1, 1.5, api.black)
            disk(-h + 0.35, r - 0.35, 0.57, silver)
            disk(-h + 0.26, r - 0.9, 0.64, api.black)
            disk(-1.9, r + 0.06, 1.2, bronze)
            disk(-0.20, r - 0.68, 0.28, silver)
            disk(-0.132, r - 1.44, 0.22, api.black)
            disk(-0.064, r - 2.5, 0.12, red if key == "lamp" else violet)
            if key == "camera":
                for i in range(13):
                    disk(-4.0 - i * 0.74, r + 0.33, 0.34, api.dark)
            else:
                for i in range(7):
                    disk(-6 - i * 1.73, r + 0.35, 0.53, body)
        else:
            disk(-2, r, 3.82, body)
            disk(-0.21, r - 0.71, 0.25, bronze)
            disk(-0.1, r - 1.1, 0.13, api.black)
            disk(-0.068, r - 1.45, 0.11, filterglass)
            disk(-3.9, r - 0.32, 0.18, filterglass)
            for deg in range(0, 360, 10):
                u = Vector((-v.z, 0, v.x)) * cos(radians(deg)) + Vector(
                    (0, 1, 0)
                ) * sin(radians(deg))
                p = o - 1.5 * v + (r - 0.05) * u
                api.pin(
                    p,
                    0.13 if deg % 30 else 0.23,
                    1.65 if deg % 30 else 2.44,
                    silver if deg else bronze,
                    (0, atan2(v.x, v.z), 0),
                    "lens",
                )
    if api.view == "glb":
        trace = api.source("Ray overlay", (1, 0.12, 0.012), 3.0)
        api.path([tuple(get(p)) for p in data["axis"]], 0.48, trace, "trace")
        return
    api.studio()
    api.panel((-25, 80, 119), 177, 19, 112000, (0.83, 0.91, 1), where=(10, 0, -10))
    api.panel((68, -155, 67), 11, 110, 76000, (0.92, 0.81, 0.69), where=(86, 0, -24))
    api.panel((233, -65, 13), 44, 180, 57000, (0.85, 0.9, 1.0), where=(120, 0, -24))
    if api.view == "side":
        api.camera((5, -932, 3), (11, 0, -32), 178, 2.0)
    elif api.view == "macro":
        api.camera((182, -176, 23), (96, 0, -26), 82, 1.58)
    else:
        api.camera((-139, -512, 198), (10, 0, -28), 198, 1.80)
