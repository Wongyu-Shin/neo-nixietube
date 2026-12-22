"""Model the two printed masks, an open PET bottle, and a single gas/liquid interface.
State is the bubble centre height in mm. 1 Blender unit = 1 mm.
"""

from math import pi, sin, cos
from pathlib import Path
import sys
import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from cad.bubble import polygons


def ring(z, a, r, n):
    # Rounded squares share the same topology up to the circular neck.
    r = min(r, a - 1.0e-4)
    for i in range(4):
        ax, ay = [(1, 1), (-1, 1), (-1, -1), (1, -1)][i]
        for t in range(n):
            v = (i + t / (n - 1)) * pi * 0.5
            yield ((a - r) * ax + r * cos(v), (a - r) * ay + r * sin(v), z)


def shell(api, name, curve, material, group, cap=0):
    n = 9 if api.view == "glb" else 25
    vertices = [p for z, a, r in curve for p in ring(z, a, r, n)]
    m = n * 4
    faces = [
        (
            j,
            j + (1 if (j + 1) % m else 1 - m),
            j + (1 if (j + 1) % m else 1 - m) + m,
            j + m,
        )
        for j in range(len(vertices) - m)
    ]
    if cap < 0:
        faces.append(list(range(m - 1, -1, -1)))
    if cap > 0:
        faces.append(list(range(len(vertices) - m, len(vertices))))
    obj = api.mesh(name, vertices, faces, material, group)
    for p in obj.data.polygons:
        # Keep every flat wall optically flat.
        if len(p.vertices) == 4 and sum(abs(x) > 1.0e-5 for x in p.normal) > 1:
            p.use_smooth = True
    return obj


def vessel(api):
    pet = api.surface("PET exterior", (0.997, 0.999, 1.0), 0, 0.0035, 1.57)
    wet = api.surface("PET to glycerol", (1.0, 1.0, 1.0), 0, 0.003, 1.57 / 1.4746)
    top = api.surface("Open surface", (1.0, 1.0, 1.0), 0, 0.003, 1.4746)
    # Disjoint optical boundaries. The inner wall below the meniscus
    # uses the ratio of the two indices on that interface.
    a = [
        (0.0, 14.5, 2.4),
        (0.16, 15.38, 2.5),
        (0.7, 16.42, 2.7),
        (1.52, 17.16, 2.9),
        (2.25, 17.44, 3.14),
        (3.2, 17.5, 3.21),
        (99.0, 17.5, 3.21),
        (101.0, 17.35, 3.4),
        (102.5, 16.95, 3.9),
        (104.0, 16.3, 4.7),
        (105.0, 15.56, 5.77),
        (106.0, 14.3, 7.2),
        (107.0, 12.5, 8.45),
        (107.8, 10.8, 9.6),
        (108.5, 10.2, 10.2),
        (109.2, 10, 10),
        (110.1, 10, 10),
        (110.16, 11.72, 11.72),
        (110.27, 11.9, 11.9),
        (110.99, 11.9, 11.9),
        (111.14, 11.7, 11.7),
        (111.2, 10, 10),
        (125.72, 10, 10),
        (125.93, 9.94, 9.94),
        (126, 9.76, 9.76),
        (126, 8.98, 8.98),
        (125.95, 8.81, 8.81),
        (125.8, 8.78, 8.78),
        (109.2, 8.78, 8.78),
        (108.2, 9.1, 9.1),
        (107.3, 9.93, 9.52),
        (106.4, 11.88, 8.18),
        (105.4, 13.75, 6.95),
        (104.4, 14.99, 5.23),
        (103.4, 15.84, 4.02),
        (102.0, 16.31, 3.3),
        (100.8, 16.65, 2.86),
        (99.0, 16.75, 2.46),
        (81.15, 16.75, 2.46),
    ]
    shell(api, "Open 35 mm PET bottle", a, pet, "window", -1)
    b = [
        (81.15, 16.75, 2.46),
        (3.36, 16.75, 2.46),
        (2.55, 16.67, 2.51),
        (1.85, 16.29, 2.53),
        (1.4, 15.53, 2.4),
        (1.23, 14.72, 2.1),
    ]
    shell(api, "Contact between bottle and liquid", b, wet, "liquid", 1)
    shell(
        api,
        "Meniscus",
        [
            (81.15, 16.75, 2.46),
            (80.8, 16.6, 2.4),
            (80.46, 16.25, 2.3),
            (80.21, 15.8, 2.23),
            (80.07, 15.15, 2.13),
            (80, 13.3, 2.0),
        ],
        top,
        "liquid",
        1,
    )
    # The downward-facing solid boundary of the cavity points up into the liquid.
    for i in range(3):
        steps = 48 if api.view == "glb" else 120
        points = []
        for j in range(steps + 1):
            u = j / steps
            v = (i + u * 0.977) * 2 * pi
            r = 10.27
            points.append((r * cos(v), r * sin(v), 113 + (i + u) * 3.50))
        api.path(points, 0.52, pet, "window")


def paper(api, name, v):
    value = 0.035 + 0.885 * v
    m = api.surface(name, (value, value * 0.997, value * 0.99), rough=0.88, grain=0.009)
    m.node_tree.nodes["Principled BSDF"].inputs[
        "Specular IOR Level"
    ].default_value = 0.05
    return m


def backlit(api, name, v):
    # The open-sided comparison uses the front of a transmission diffuser
    # as boundary illumination. Relative luminance, not a specified LED flux.
    a = (0.035 + 0.885 * v) * 3.2
    m = api.source(name, (1.0, 0.985, 0.945), a)
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (0.035, 0.035, 0.035, 1.0)
    b.inputs["Specular IOR Level"].default_value = 0.01
    return m


def sleeve(api, mode):
    off = api.view == "open"
    ink = paper(api, "Printed black", 0)
    pulp = api.surface("Outside paper", (0.74, 0.703, 0.62), 0, 0.86, grain=0.016)
    xx = 46.0 if off else 25.0
    illuminated = api.view in (
        "macro",
        "metal",
        "white",
        "bands",
        "film",
        "slot",
        "glb",
        "edge",
        "room",
        "front",
    )
    api.box("Back ink", (0, 25.036, 45), (50, 0.068, 90), ink, "card", 0.015)
    api.box("Back paper", (0, 25.127, 45), (50.37, 0.112, 90), pulp, "card", 0.014)
    for side in (-1, 1):
        group = "left" if side < 0 else "right"
        api.box(
            "Side ink",
            (side * (xx + 0.036), 0, 45),
            (0.068, 50, 90),
            backlit(api, "Shade", 0) if illuminated else ink,
            group,
            0.013,
        )
        api.box(
            "Side paper",
            (side * (xx + 0.127), 0, 45),
            (0.112, 50.3, 90),
            pulp,
            group,
            0.012,
        )
        api.box(
            "Front flap ink",
            (side * (xx - 6.5), -25.036, 45),
            (13, 0.068, 90),
            ink,
            group,
            0.012,
        )
        api.box(
            "Front flap paper",
            (side * (xx - 6.5), -25.127, 45),
            (13, 0.112, 90),
            pulp,
            group,
            0.012,
        )
    for side, i, v, poly in polygons(mode):
        m = (backlit if illuminated else paper)(api, "Band %02d" % i, v)
        pts = [(side * (xx - 0.004), y, z) for y, z in poly]
        api.mesh(
            "Reflector",
            pts,
            [list(range(len(pts)))[::-side]],
            m,
            "left" if side < 0 else "right",
        )


def gas(api):
    metal = api.view == "metal"
    m = api.surface("Air in glycerol", (1.0, 1.0, 1.0), 0, 0.001, 1.4746)
    if metal:
        m = api.metal
        t = m.node_tree
        c = t.nodes.new("ShaderNodeBsdfMetallic")
        c.fresnel_type = "PHYSICAL_CONDUCTOR"
        e = 1239.841984332 / np.array([630.0, 550.0, 460.0])
        nk = np.sqrt(1.08 - 13.5**2 / (e * (e + 1j * 1.05))) / 1.4746
        for prop, v in [("IOR", nk.real), ("Extinction", nk.imag)]:
            for i, x in enumerate(v):
                c.inputs[prop].default_value[i] = float(x)
        c.inputs["Roughness"].default_value = 0.001
        t.links.new(c.outputs[0], t.nodes["Material Output"].inputs[0])
    n = 64 if api.view == "glb" else 384
    bpy.ops.mesh.primitive_uv_sphere_add(
        segments=n, ring_count=n // 2, radius=1.65, location=(0, 0, api.state)
    )
    o = bpy.context.object
    if not metal:
        o.data.flip_normals()
    for p in o.data.polygons:
        p.use_smooth = True
    return api.part(o, "Sphere", m, "drop")


def make(api):
    z = api.state
    vessel(api)
    sleeve(
        api,
        "bands"
        if api.view in ("bands", "metal")
        else "white"
        if api.view == "white"
        else "fit",
    )
    particle = gas(api)
    api.box("Tray", (0, 0, -1.6), (115, 100, 3.2), api.dark, "case", 1.02)
    for i in (-1, 1):
        api.box("Lip", (i * 56.5, 0, 1.85), (2, 100, 5.4), api.dark, "case", 0.68)
        api.box("Lip", (0, i * 49, 1.85), (112, 2, 5.4), api.dark, "case", 0.68)
    api.scene.render.film_transparent = False
    api.scene.render.image_settings.color_mode = "RGB"
    api.scene.cycles.adaptive_threshold = 0.008
    api.scene.cycles.transmission_bounces = 30
    api.scene.cycles.max_bounces = 32
    api.background.inputs["Strength"].default_value = 0.35
    if api.view in ("macro", "metal", "white", "bands", "film", "slot", "edge"):
        api.background.inputs["Color"].default_value = (1.0, 0.99, 0.98, 1.0)
        api.background.inputs["Strength"].default_value = 0.34
        api.panel((35, 18, 161), 27, 66, 11200, (0.92, 0.97, 1.0), where=(0, 0, 37))
        api.panel((-68, -168, 30), 14, 91, 4000, (0.98, 0.93, 0.81), where=(0, 0, 36))
    else:
        api.panel((-123, 4, 130), 32, 120, 58000, (0.86, 0.92, 1.0), where=(0, 0, 57))
        api.panel((87, 52, 90), 9, 120, 18000, (1, 0.89, 0.7), where=(0, 0, 57))
        api.panel((-12, 9, 191), 81, 74, 216000, (1.0, 0.97, 0.92), where=(0, 0, 36))
        api.panel((85, -178, 43), 43, 74, 112400, (0.88, 0.94, 1.0), where=(-25, 5, 40))
        api.panel((-85, -178, 44), 43, 74, 77500, (1.0, 0.96, 0.83), where=(25, 5, 40))
    if api.view == "open":
        api.camera((-164, -214, 278), (0, 0, 53), 171, 1.38)
    elif api.view == "glb":
        api.camera((-112, -315, 193), (0, 0, 53), 166, 1.38)
    elif api.view == "front":
        api.camera((20, -387, 114), (0, 0, 60), 153, 1.32)
    elif api.view == "slot":
        api.camera((7.2, -247, 53), (0, 0, 38), 40, 1.50)
    else:
        api.camera((43 if api.view == "edge" else 0, -377, z), (0, 0, z), 5.22, 1.66)
    if api.view == "film":
        out = api.folder / "rise"
        out.mkdir(exist_ok=True)
        camera = api.scene.camera
        for j in range(91):
            h = 20.0 + 40.0 * j / 90.0
            particle.location.z = camera.location.z = h
            api.render(out / ("%03d.png" % j))
