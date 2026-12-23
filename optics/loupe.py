"""Small tabletop singlet and independent sealed rotating cartridge.

Blender length 1 = 1 mm. Front lens vertex y=0, z=40. The rotor axis
is at z=42. Only the optical surfaces and metal profile enter the
independent ray and viscous solvers. The metal cassette is a design
study with a sealed reference gas volume, not a released pressure part.
"""

from math import cos, pi, sin, radians
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

from flare import conductor
from room import walnut
from settled import profile_mesh
from turn import transit, sample
from wheel import light

T = 8.30
RG = 1.515
N = 1.5168
F = 100.0
R = (N - 1) * F * (1 + np.sqrt(1 - T / (N * F)))
FRONT = T + 44.0 + 1.5 * (1.0 - 1.0 / RG)
TOP = 40.0
ROT = 42.0


def revolve(
    api,
    name,
    section,
    material,
    group,
    z=TOP,
    closed=True,
    soft=False,
    event=0.0,
    cycles=0,
    x=0.0,
):
    count = 96 if api.view == "glb" else (576 if soft else 224)
    if cycles:
        count = cycles * (3 if api.view == "glb" else 8)
    a = np.arange(count) * 2 * pi / count
    rr = 1.0 - np.cos(a * cycles)
    points = []
    faces = []
    loops = []
    for r, y in section:
        if r == 0:
            loops.append([len(points)] * count)
            points.append((x, y, z))
        else:
            rings = (
                r - rr * event * 0.5
                if abs(r - max(row[0] for row in section)) < 0.001
                else r
            )
            loops.append(list(np.arange(count) + len(points)))
            points.extend(
                zip(x + rings * np.cos(a), np.full(count, y), z + rings * np.sin(a))
            )
    for u, v in zip(loops, loops[1:] + ([loops[0]] if closed else [])):
        for j in range(count):
            k = (j + 1) % count
            face = tuple(dict.fromkeys([u[j], v[j], v[k], u[k]]))
            if len(face) >= 3:
                faces.append(face)
    o = api.mesh(name, points, faces, material, group)
    mesh = o.data
    mesh.polygons.foreach_set("use_smooth", np.full(len(faces), True))
    mesh.set_sharp_from_angle(angle=radians(23 if soft else 26))
    return o


def ring(
    api, name, inner, outer, front, back, material, group, z=TOP, chamfer=0.10, **kw
):
    d = min(chamfer, (outer - inner) * 0.4, (back - front) * 0.4)
    pts = [
        (inner + d if inner else 0, front),
        (outer - d, front),
        (outer, front + d),
        (outer, back - d),
        (outer - d, back),
        (inner + d if inner else 0, back),
    ]
    if inner:
        pts.extend([(inner, back - d), (inner, front + d)])
    return revolve(api, name, pts, material, group, z, closed=bool(inner), **kw)


def ridge(api, name, g, x, y, z, dx, dy, dz, m, rounding=0.07, turn=0.0):
    return (
        api.box(name, (x, y, z), (dx, dy, dz), m, g, rounding)
        if turn == 0
        else rotated(api.box(name, (x, y, z), (dx, dy, dz), m, g, rounding), turn)
    )


def rotated(o, v):
    o.rotation_euler.y = v
    return o


def station(api, materials):
    # Swivel-free tabletop fold. Inclination is -33.5° from horizontal.
    # Short side of the framed mirror runs down the slope. The polarizing
    # sheet is removable 80 mm along the centre ray. Cycles is unpolarized;
    # the separate vector solver computes polarization discrimination.
    blue, brass, dark, glass, alloy, wood = materials
    a = radians(33.5)
    b = 2 * a
    group = "fold"
    pivot = Vector((0.0, -65.0, 40.0))
    t = Vector((0.0, cos(a), -sin(a)))
    n = Vector((0.0, sin(a), cos(a)))
    axis = Vector((0.0, -cos(b), sin(b)))
    rise = Vector((0.0, sin(b), cos(b)))

    def bar(name, pos, dims, m, tilt=-a, edge=0.26):
        o = api.box(name, pos, dims, m, group, edge)
        o.rotation_euler.x = tilt
        return o

    reflective = api.surface("Silver backing", (0.889, 0.879, 0.862), 1.0, 0.015)
    bar("Mirror crystal", pivot - n, (144.0, 94.0, 2.0), glass, edge=0.12)
    bar("Return", pivot - 2.077 * n, (144.0, 94.0, 0.14), reflective, edge=0.041)
    bar("Mirror back", pivot - 3.95 * n, (150.0, 100.0, 3.57), dark, edge=0.65)
    for sign in (-1.0, 1.0):
        x = Vector((sign, 0.0, 0.0))
        bar("Frame", pivot - n + 73.5 * x, (3.0, 100.0, 2.35), blue)
        bar("Lip", pivot - n + 48.5 * sign * t, (144.0, 3.0, 2.35), blue)
        bar(
            "Stripe",
            pivot + 0.2 * n + 48.65 * sign * t,
            (144.0, 0.66, 0.27),
            brass,
            edge=0.085,
        )
        point = pivot + 75.5 * x - 3.6 * n
        bar("Stand", (point.x, point.y, 19.2), (5.5, 16.0, 31.4), blue, 0, 0.54)
        api.pin((point.x, point.y, point.z), 6.1, 7.3, brass, (0, pi / 2, 0), group)
        api.pin((point.x, point.y, point.z), 3.5, 8.2, dark, (0, pi / 2, 0), group)
        bar("Foot", (point.x, point.y - 2.0, 2.65), (10.0, 79.0, 5.25), wood, 0, 0.75)
        # Removable frame over the light path. Frame thickness .9 mm.
        o = pivot + 80 * axis
        at = pi / 2 - b
        bar("Holder", o + 52 * x, (4.0, 108.0, 2.0), blue, at)
        bar("Fascia", o + 52 * sign * rise, (100.0, 4.0, 2.0), dark, at)
        bar(
            "Gold line",
            o + 52 * sign * rise + 1.16 * axis,
            (77.0, 0.63, 0.34),
            brass,
            at,
            0.1,
        )
        bar("Brace", o + 64 * x, (20.0, 3.2, 3.2), brass, 0, 0.49)
        point = o + 75.5 * x
        bar(
            "Stanchion",
            (point.x, point.y, (o.z + 5.0) / 2.0),
            (4.0, 4.0, o.z - 5.0),
            blue,
            0,
            0.68,
        )
        api.pin(point, 3.87, 7.71, brass, (0, pi / 2, 0), group)
    neutral = api.surface("Film", (0.067, 0.077, 0.076), 0.0, 0.015, 1.49)
    if api.view != "glb":
        # Use a single neutral transmitting surface for the appearance
        # of the assembly. No claim of spectral polarization in Cycles.
        tree = neutral.node_tree
        clear = tree.nodes.new("ShaderNodeBsdfTransparent")
        clear.inputs["Color"].default_value = (0.64, 0.64, 0.64, 1.0)
        tree.links.new(
            clear.outputs[0], tree.nodes["Material Output"].inputs["Surface"]
        )
    bar("Analyser", pivot + 80 * axis, (100.0, 100.0, 0.18), neutral, pi / 2 - b, 0.04)


def make(api):
    glb = api.view == "glb"
    explode = api.view == "parts"
    test = api.view in ("mask", "sideeye")
    neutral = (
        api.view in ("bare", "eye", "left", "right", "day", "dark", "movie") or test
    )
    if not glb:
        path = Path(api.args[6])
        light(api, path, False, panels=False)
        api.background.inputs["Strength"].default_value = 0.25
        api.scene.view_settings.exposure = 1.24
        api.scene.cycles.max_bounces = 30
        api.scene.cycles.transmission_bounces = 22
        api.scene.cycles.sample_clamp_indirect = 21
        conductor(api, 1.403)
        wood = walnut(api, path)
    else:
        wood = api.surface("Walnut", (0.16, 0.064, 0.028), rough=0.36)
    blue = api.surface("Mineral enamel", (0.016, 0.034, 0.043), 0.52, 0.26, grain=0.004)
    dark = api.surface(
        "Blackened brass", (0.022, 0.023, 0.026), 0.73, 0.29, grain=0.003
    )
    satin = api.surface("Face plate", (0.035, 0.052, 0.051), 0.61, 0.32, grain=0.003)
    felt = api.surface("Shade", (0.006, 0.008, 0.01), 0.06, 0.69, grain=0.007)
    alloy = api.surface("Nickel", (0.59, 0.61, 0.63), 0.88, 0.26, grain=0.0014)
    brass = api.surface(
        "Brushed brass", (0.71, 0.409, 0.165), 0.92, 0.245, grain=0.0023
    )
    fine = api.surface("Polished edge", (0.86, 0.515, 0.23), 0.96, 0.133, grain=0.0006)
    crown = api.surface("Crown", (0.997, 0.999, 1.0), 0, 0.0028, N)
    glass = api.surface("Cell glass", (0.997, 0.999, 0.999), 0, 0.004, RG)
    bath = api.surface("Within", (0.999, 1.0, 1.0), 0, 0.004, RG / 1.403)
    ivory = api.surface("Inlay", (0.86, 0.735, 0.47), 0.64, 0.335)
    if api.view == "dark":
        lining = dark
    if not glb:
        desk = api.surface("Desk pad", (0.030, 0.038, 0.041), 0.01, 0.59, grain=0.075)
        api.box("Pad", (0, 0, -1.65), (360.0, 221.0, 3.3), desk, "room", 1.2)
        api.box(
            "Writing desk",
            (0, 0, -11.8),
            (2600, 2400, 17.0),
            walnut(api, path),
            "room",
            0.75,
        )
    start = set(bpy.data.objects)
    if api.view != "bare":
        # True spherical caps including the clear edge. Separate retainer
        # aperture at both vertex planes ± 1.0.
        rr = R * np.sin(np.linspace(0, np.arcsin(25.0 / R), 44 if glb else 144))
        sag = rr**2 / (R + np.sqrt(R * R - rr**2))
        section = list(zip(rr, sag)) + list(zip(rr[::-1], (T - sag)[::-1]))
        revolve(api, "Double convex", section, crown, "optic", closed=False, soft=True)
        ring(api, "Front seat", 23.0, 26.13, -1.0, 2.5, dark, "barrel", chamfer=0.18)
        ring(api, "Back seat", 23.0, 26.13, 5.8, 9.3, dark, "barrel", chamfer=0.18)
        ring(api, "Cushion", 25.02, 26.12, 2.53, 5.77, felt, "barrel")
        ring(api, "Front gasket", 23.08, 24.7, 2.50, 2.63, felt, "barrel")
        ring(api, "Back gasket", 23.08, 24.7, 5.67, 5.80, felt, "barrel")
        ring(api, "Body", 26.15, 29.86, -1.45, 9.75, blue, "barrel", chamfer=0.44)
        ring(
            api,
            "Inner fillet",
            23.43,
            24.0,
            -1.21,
            -1.0,
            brass,
            "barrel",
            chamfer=0.045,
        )
        ring(
            api, "Bullnose", 26.46, 28.91, -1.76, -1.45, brass, "barrel", chamfer=0.078
        )
        ring(
            api,
            "Reflector trim",
            28.96,
            29.32,
            -1.61,
            -1.45,
            fine,
            "barrel",
            chamfer=0.025,
        )
        ring(
            api,
            "Hatched collar",
            29.86,
            30.13,
            0.83,
            1.91,
            brass,
            "barrel",
            chamfer=0.04,
            event=0.11,
            cycles=160,
        )
        ring(api, "Heel", 29.86, 29.99, 8.64, 9.09, fine, "barrel", chamfer=0.025)
        for j in range(60 if not glb else 12):
            a = 2 * pi * j / (60 if not glb else 12)
            major = glb or (j % 5 == 0)
            r = 27.655
            ridge(
                api,
                "Mark",
                "barrel",
                r * sin(a),
                -1.776,
                TOP + r * cos(a),
                0.118 if major else 0.074,
                0.035,
                1.43 if major else 0.66,
                dark,
                0.012,
                a,
            )
        if not glb:
            for side in (-1.0, 1.0):
                api.pin(
                    (side * 25.09, -1.009, TOP),
                    0.48,
                    0.04,
                    felt,
                    (pi / 2, 0, 0),
                    "barrel",
                )
    glass_parts = set(bpy.data.objects) - start
    s = set(bpy.data.objects)
    # Guard, cell and compensator revolve together. No cable crosses the bearing.
    y = FRONT
    e = y + 18
    ring(
        api, "Protective screen", 0, 17.8, y - 2.9, y - 1.4, glass, "screen", ROT, 0.17
    )
    ring(
        api, "Screen bezel", 14.97, 20.38, y - 4.23, y - 2.90, blue, "rotor", ROT, 0.31
    )
    ring(
        api, "Front inlay", 15.2, 15.54, y - 4.38, y - 4.23, brass, "rotor", ROT, 0.044
    )
    ring(api, "Inner rim", 16.42, 16.57, y - 4.34, y - 4.23, fine, "rotor", ROT, 0.025)
    ring(api, "Outer rim", 19.68, 20.09, y - 4.35, y - 4.23, brass, "rotor", ROT, 0.038)
    ring(api, "Rim liner", 17.8, 20.38, y - 2.90, y - 1.0, dark, "rotor", ROT)
    ring(api, "Front seal", 15.5, 17.79, y - 1.4, y - 1.0, felt, "rotor", ROT)
    ring(api, "Drum", 16.55, 20.38, y - 1.0, e - 3.0, satin, "housing", ROT, 0.12)
    ring(api, "Shank", 16.55, 20.38, e - 3.0, e + 9.66, dark, "housing", ROT, 0.075)
    ring(api, "Index ring", 20.38, 20.62, y + 1.0, y + 2.0, brass, "housing", ROT)
    for j in range(4):
        a = 2 * pi * j / 4
        x, z = 18.0 * sin(a), ROT + 18.0 * cos(a)
        ring(api, "Stud", 0, 0.81, y - 4.36, y - 4.23, alloy, "rotor", z, 0.046, x=x)
        ridge(
            api,
            "Slot",
            "rotor",
            x,
            y - 4.367,
            z,
            1.02,
            0.025,
            0.18,
            felt,
            0.009,
            0.98 + a,
        )
    lining = api.surface("Ivory diffuser", (0.91, 0.93, 0.94), 0, 0.43, grain=0.009)
    # Opaque dry pads contact the side walls outside the window.
    for side in (-1, 1):
        ridge(
            api,
            "Yoke",
            "window",
            0,
            y + 9,
            ROT + side * 7.312,
            24,
            17.2,
            1.6,
            lining,
            0.12,
        )
        ridge(
            api,
            "Pad",
            "window",
            0,
            y + 9,
            ROT + side * 12.28,
            13,
            17.2,
            8.35,
            felt,
            0.1,
        )
        ridge(
            api,
            "Side spacer",
            "window",
            side * 13.69,
            y + 9,
            ROT,
            3.36,
            17.2,
            11.68,
            lining,
            0.14,
        )
        ridge(
            api,
            "Seal lip",
            "window",
            0,
            y - 0.27,
            ROT + side * 6.55,
            24,
            0.53,
            1.89,
            dark,
            0.07,
        )
        ridge(
            api,
            "Side lip",
            "window",
            side * 11.6,
            y - 0.27,
            ROT,
            1.49,
            0.53,
            11.1,
            dark,
            0.07,
        )
    if glb:
        for i in (-1, 1):
            ridge(
                api,
                "Long face",
                "cell",
                0,
                y + 9,
                ROT + 5.5 * i,
                24.0,
                18.0,
                2.0,
                glass,
            )
            ridge(api, "Edge", "cell", 11 * i, y + 9, ROT, 2.0, 18.0, 9.0, glass)
            ridge(api, "Wall", "cell", 0, y + 9 + 8 * i, ROT, 20.0, 2.0, 9.0, glass)
    else:
        ridge(api, "Cell", "cell", 0, y + 9, ROT, 24.0, 18.0, 13.0, glass, 0.15)
        inner = ridge(
            api, "Cavity", "cell", 0, y + 9, ROT, 20.0, 14.0, 9.0, bath, 0.085
        )
        inner.data.flip_normals()
    times, values, _ = transit("held")
    rz = sample(times, values, api.state * 0.001)
    gem = api.mesh(
        "Metal",
        *profile_mesh(rz, 80 if glb else 264, 4 if glb else 1),
        api.metal,
        "drop",
    )
    gem.rotation_euler.x = pi
    gem.location = (0.0, y + 9.0, ROT + 4.5)
    gem.data.polygons.foreach_set(
        "use_smooth", np.ones(len(gem.data.polygons), dtype=bool)
    )
    deck = api.surface("PVD rear", (0.009, 0.023, 0.033), 0.22, 0.65, grain=0.002)
    # The feedthrough and seams are shown schematically in the cross section.
    ring(api, "Carrier", 0.0, 16.5, e + 0.015, e + 1.35, deck, "plate", ROT)
    ring(api, "Well", 12.0, 16.5, e + 1.35, e + 2.0, alloy, "plate", ROT, 0.04)
    ring(api, "Diaphragm", 0, 14.5, e + 2.0, e + 2.025, alloy, "film", ROT, 0.005)
    ring(api, "Outer weld", 14.5, 16.5, e + 2.0, e + 2.07, alloy, "film", ROT, 0.01)
    ring(api, "Gas reference", 12.2, 16.5, e + 2.071, e + 8.442, dark, "back", ROT)
    ring(api, "Back", 0, 16.5, e + 8.442, e + 9.662, satin, "back", ROT)
    ring(api, "Wheel hub", 0, 20.39, e + 9.67, e + 11.54, satin, "hub", ROT, 0.31)
    ring(api, "Turning collar", 0, 23.62, e + 11.54, e + 21.15, blue, "hub", ROT, 0.63)
    ring(
        api,
        "Thumb grip",
        23.62,
        24.29,
        e + 12.5,
        e + 20.31,
        brass,
        "hub",
        ROT,
        0.16,
        event=0.38,
        cycles=132,
    )
    ring(api, "Rear medal", 0, 18.0, e + 21.15, e + 21.63, dark, "hub", ROT)
    ring(api, "Rear band", 15.5, 16.16, e + 21.63, e + 21.84, brass, "hub", ROT)
    for sign in (-1.0, 1.0):
        ridge(
            api,
            "Coin mark",
            "hub",
            0,
            e + 21.87,
            ROT + 12 * sign,
            0.74,
            0.48,
            4.3,
            ivory,
            0.12,
        )
    body = set(bpy.data.objects) - s
    if explode:
        for o in glass_parts:
            o.location.y -= 22.0
        for o in body:
            g = o["group"]
            dy = {
                "screen": -6.0,
                "rotor": -8.0,
                "housing": 10.0,
                "window": 0.0,
                "cell": 0.0,
                "drop": 0.0,
                "plate": 6.0,
                "film": 13.0,
                "back": 21.0,
                "hub": 42.0,
            }
            o.location.y += dy.get(g, 0)
            if g in ("housing", "window"):
                o.hide_render = True
    if not explode:
        # Stator, bottom cradle and walnut base.
        ring(api, "Bearing", 20.55, 21.26, y + 5.0, e + 7.0, felt, "mount", ROT)
        ring(api, "Socket", 21.26, 24.65, y + 5.0, e + 7.0, blue, "mount", ROT, 0.45)
        for p in [y + 6.0, e + 5.3]:
            ring(api, "Edge inlay", 24.65, 24.74, p, p + 0.71, brass, "mount", ROT)
        ridge(
            api,
            "Rotor mount",
            "mount",
            0,
            y + 15.0,
            12.92,
            13.4,
            17.0,
            10.84,
            dark,
            0.37,
        )
        for sign in (-1.0, 1.0):
            ridge(
                api,
                "Rear cheek",
                "mount",
                sign * 12.2,
                y + 15.0,
                14.43,
                6.9,
                17.0,
                13.86,
                dark,
                0.33,
            )
            ridge(
                api,
                "Foot trim",
                "mount",
                sign * 12.28,
                y + 15.0,
                8.31,
                7.23,
                17.61,
                0.85,
                brass,
                0.18,
            )
        ridge(api, "Plinth", "base", 0, 44.0, 3.94, 78.0, 120.0, 6.71, wood, 1.35)
        ridge(api, "Skid", "base", 0, 44.0, 0.36, 72.0, 114.0, 0.72, felt, 0.27)
        ridge(api, "Upper step", "base", 0, 44.0, 7.30, 72.0, 114.0, 0.4, brass, 0.1)
        ridge(api, "Raised bed", "base", 0, 44.0, 7.71, 70.0, 112.0, 0.43, satin, 0.16)
        if api.view != "bare":
            ridge(
                api, "Lens saddle", "base", 0, 4.15, 9.083, 13.8, 10.1, 2.32, dark, 0.16
            )
            for sign in (-1.0, 1.0):
                ridge(
                    api,
                    "Lens lug",
                    "base",
                    sign * 14.4,
                    4.15,
                    11.16,
                    7.6,
                    10.1,
                    6.52,
                    dark,
                    0.28,
                )
                ridge(
                    api,
                    "Stop",
                    "base",
                    sign * 14.4,
                    4.15,
                    8.39,
                    8.7,
                    10.8,
                    0.96,
                    brass,
                    0.21,
                )
        for side in (-1.0, 1.0):
            for at in [-6.5, 27.0, 76.0, 94.5]:
                api.pin((side * 30, at, 8.03), 1.25, 0.26, brass, group="base")
                if not glb:
                    slot = ridge(
                        api,
                        "Slot",
                        "base",
                        side * 30,
                        at,
                        8.159,
                        1.6,
                        0.24,
                        0.039,
                        felt,
                        0.009,
                    )
                    slot.rotation_euler.z = side * at
        for j in range(-4, 5):
            ridge(
                api,
                "Aiming mark",
                "base",
                j * 2,
                -7,
                7.95,
                0.21,
                4.7 if not j else 1.6 if j % 2 else 2.85,
                0.065,
                brass,
                0.026,
            )
    for side in (-1, 1):
        if explode:
            break
        # Static lights on both sides of the air path. The luminous slit
        # faces the axis. The front mask blocks a direct view of the source.
        m = api.source(
            "Silk white" if side < 0 else "Lagoon",
            (1.0, 0.52, 0.17) if side < 0 else (0.21, 0.68, 1.0),
            8.0 if side < 0 else 6.0,
        )
        x = side * 25.0
        ridge(api, "Rail", "light", x, 35.0, 33.24, 4.6, 7.1, 50.59, blue, 0.53)
        ridge(
            api,
            "Light chip",
            "light",
            x - side * 2.45,
            35.0,
            42.0,
            0.32,
            4.18,
            24.3,
            m,
            0.077,
        )
        blade = ridge(
            api,
            "Diffusing wing",
            "light",
            x - side * 4.65,
            29.0,
            42.0,
            0.66,
            14.8,
            26.0,
            m,
            0.18,
        )
        blade.rotation_euler.z = -side * 0.35
        ridge(
            api,
            "Blinker",
            "light",
            side * 21.0,
            21.55,
            42.0,
            10.8,
            0.5,
            28.0,
            felt,
            0.12,
        )
        ridge(
            api,
            "Shade",
            "light",
            x - side * 2.87,
            31.89,
            42.0,
            2.2,
            0.86,
            26.0,
            dark,
            0.13,
        )
        ridge(api, "Ferrule", "light", x, 35.0, 9.21, 5.86, 8.36, 2.51, brass, 0.31)
        ridge(api, "Cover", "light", x, 35.0, 58.46, 4.6, 7.1, 0.82, brass, 0.28)
    if not explode:
        ridge(api, "Arch", "light", 0, 33.6, 63.2, 53.0, 26.9, 3.25, blue, 0.66)
        ring(api, "Iris", 14.17, 20.94, 45.55, 47.47, felt, "light", ROT, 0.22)
        ring(api, "Rim trim", 14.3, 14.64, 45.44, 45.55, brass, "light", ROT, 0.043)
        for q in (-1, 1):
            ridge(
                api,
                "Shade wing",
                "light",
                q * 21.65,
                39.0,
                42.0,
                2.8,
                14.0,
                31.0,
                blue,
                0.26,
            )
            ridge(api, "Blank", "light", q * 9.1, 44.17, 26.0, 4.7, 6.7, 4.5, felt, 0.4)
        ridge(api, "Arch trim", "light", 0, 21.0, 63.3, 53.1, 0.72, 1.72, brass, 0.18)
        ridge(
            api,
            "Interior strip",
            "light",
            0,
            32.0,
            61.5,
            37.0,
            10.0,
            0.42,
            api.source("Porcelain", (0.81, 0.92, 1.0), 16.0),
            0.09,
        )
        ridge(api, "Eyebrow", "light", 0, 21.5, 59.0, 52.0, 1.5, 6.1, felt, 0.22)
        for side in (-1.0, 1.0):
            ridge(
                api,
                "Tap",
                "light",
                side * 25.0,
                35.0,
                60.0,
                4.22,
                6.84,
                3.2,
                brass,
                0.16,
            )
    if glb or api.view == "station":
        station(api, (blue, brass, dark, glass, alloy, wood))
    if glb:
        return
    lighting(api, explode, neutral)
    eye, aim, span, ratio, roll = {
        "station": ((326, -285, 270), (0, -22, 36), 270, 1.62, -3),
        "whole": ((146, -208, 145), (0, 39, 32), 139, 1.61, -3),
        "day": ((0, -350, 40), (0, 0, 43), 23, 1.64, 0),
        "face": ((11, -243, 49), (0, 19, 35.5), 100, 1.53, 0),
        "parts": ((276, -97, 157), (0, 49, 42), 133, 1.72, 0),
        "eye": ((0, -350, 40), (0, 0, 43), 23, 1.64, 0),
        "bare": ((0, -350, 40), (0, 0, 43), 23, 1.64, 0),
        "left": ((-32, -350, 40), (-8.3, 0, 43.0), 23, 1.64, 0),
        "right": ((32, -350, 40), (8.3, 0, 43.0), 23, 1.64, 0),
        "detail": ((4, -250, 36), (0, 0, 41), 12.6, 1.55, 0),
        "dark": ((0, -350, 40), (0, 0, 43), 23, 1.64, 0),
        "mask": ((0, -350, 40), (0, 0, 43), 23, 1.64, 0),
        "sideeye": ((32, -350, 40), (8.3, 0, 43), 23, 1.64, 0),
        "movie": ((0, -350, 40), (0, 0, 43), 23, 1.64, 0),
    }[api.view]
    api.camera(eye, aim, span, ratio, roll)
    lens = api.scene.camera.data.dof
    lens.use_dof = True
    lens.focus_distance = (Vector(eye) - Vector(aim)).length
    if neutral:
        lens.focus_distance += 58.61 if api.view == "bare" else 120.04
    elif api.view == "detail":
        lens.focus_distance += 112
    elif api.view == "face":
        lens.focus_distance += 22
    elif api.view == "whole":
        lens.focus_distance -= 17
    # Cycles' perspective aperture radius in Blender units equals
    # camera.lens (mm) * .001 / (2 * fstop). This scene uses 1 BU/mm.
    camera = api.scene.camera.data
    if api.view == "station":
        camera.clip_end = 5500.0
    aperture = 4.0 if neutral else 2.25 if api.view == "detail" else 0.95
    lens.aperture_fstop = camera.lens * 0.001 / aperture
    lens.aperture_blades = 0 if neutral else 9
    assert abs(camera.lens * 0.001 / lens.aperture_fstop - aperture) < 0.0001
    if test:
        lens.use_dof = False
        check(api, gem)
    if api.view == "movie":
        archive = api.folder / "loupe-stroke"
        archive.mkdir(parents=True, exist_ok=True)
        api.scene.render.use_persistent_data = True
        for i in range(149):
            dest = archive / f"{i:03d}.png"
            v, _ = profile_mesh(sample(times, values, i / 25.0), 264, 1)
            gem.data.vertices.foreach_set("co", np.asarray(v, dtype=np.float32).ravel())
            gem.data.update()
            api.render(dest)


def check(api, gem):
    # Binary transport mask. Only a direct optical path to the drop
    # survives. The normal photographs use the full path tracer above.
    api.scene.view_settings.view_transform = "Standard"
    api.scene.view_settings.look = "None"
    api.scene.view_settings.exposure = 0.0
    api.scene.cycles.use_denoising = False
    api.scene.world.node_tree.nodes.get("Background").inputs[
        "Strength"
    ].default_value = 0.0
    absorb = api.surface("Baffle", (0.0, 0.0, 0.0), 0.0, 1.0)
    dye = absorb.node_tree
    little = dye.nodes.new("ShaderNodeEmission")
    little.inputs["Strength"].default_value = 0.0
    dye.links.new(little.outputs[0], dye.nodes["Material Output"].inputs["Surface"])
    blank = api.source("Target", (0.0, 0.0, 0.0), 0.0)
    tree = blank.node_tree
    emission = tree.nodes.new("ShaderNodeEmission")
    tree.links.new(emission.outputs[0], tree.nodes["Material Output"].inputs["Surface"])
    for obj in api.scene.objects:
        if obj.type == "LIGHT":
            obj.hide_render = True
        if obj.type != "MESH":
            continue
        if obj == gem:
            obj.data.materials[0] = blank
            continue
        mat = obj.data.materials[0]
        if mat.name in ("Crown", "Cell glass", "Within"):
            if mat.get("matched"):
                continue
            mat["matched"] = True
            tree = mat.node_tree
            ior = tree.nodes["Principled BSDF"].inputs["IOR"].default_value
            optical = tree.nodes.new("ShaderNodeBsdfRefraction")
            optical.inputs["Roughness"].default_value = 0.0
            optical.inputs["IOR"].default_value = ior
            tree.links.new(
                optical.outputs[0], tree.nodes["Material Output"].inputs["Surface"]
            )
        else:
            obj.data.materials[0] = absorb


def lighting(api, explode, neutral):
    if api.view != "day":
        matte = api.surface("Flag", (0.002, 0.003, 0.005), 0, 0.97)
        api.box(
            "Matte behind viewer",
            (0, -520, 185),
            (1470, 1.2, 1120),
            matte,
            "room",
            0.04,
        )
    if explode:
        api.box(
            "Floor",
            (0, 50, -7.0),
            (3600, 3500, 2.0),
            api.surface("Pelmet", (0.021, 0.024, 0.027), 0.12, 0.47, grain=0.02),
            "room",
            0.2,
        )
        api.panel((157, 77, 115), 45.0, 115.0, 125000.0, (1.0, 0.87, 0.64), (0, 80, 42))
    if api.view == "station":
        api.box(
            "Wall",
            (-650, 0, 390),
            (4.0, 2600.0, 810.0),
            api.surface("Studio wall", (0.018, 0.023, 0.028), 0.08, 0.72),
            "room",
            0.1,
        )
    hot = (1.0, 0.69, 0.37)
    cold = (0.4, 0.78, 1.0)
    api.panel((-118, -180, 128), 65.0, 122.0, 84000.0, (0.98, 0.86, 0.71), (0, 0, 38))
    api.panel((117, -137, 75), 30.0, 86.0, 67000.0, (0.59, 0.85, 1.0), (0, 0, 40))
    api.panel((-82, -84, 138), 58.0, 94.0, 34200.0, (1.0, 0.9, 0.78), (0, 25, 33))
    api.panel((124.0, 87.0, 147.0), 89.0, 67.0, 76000.0, (0.71, 0.86, 1.0), (0, 27, 28))
    api.panel((-92, 127, 96), 12.0, 143.0, 47000.0, cold, (0, 32, 38))
    api.panel((47.0, -74.0, 114), 86.0, 8.0, 6100.0, (1.0, 0.89, 0.67), (0, 40, 40))
    api.panel((-101.0, 1.0, 42.0), 5.0, 79.0, 17500.0, hot, (0, 3, 40))
    api.panel((94.0, -45.0, 34.0), 7.0, 137.0, 23100.0, cold, (0, 40, 40))
    api.panel((-102.0, -111.0, 3.0), 51.0, 17.0, 5300.0, hot, (0, 40, 40))
    if not explode:
        api.panel((0, 29.0, 60.21), 36.0, 10.0, 3000.0, (0.86, 0.95, 1.0), (0, 63, 40))
        # In a dark room these two lights represent the diffuse strips
        # recessed behind the side shields, independent of the turning hub.
        for side, color in [(-1, (1.0, 0.51, 0.19)), (1, (0.13, 0.63, 1.0))]:
            api.panel((side * 19.34, 31.5, 42), 10.0, 24.0, 1470.0, color, (0, 60, 42))
