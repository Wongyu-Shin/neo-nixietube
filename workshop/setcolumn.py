"""Axis vertical in the rig; rotate about X at export for the Y-up browser.
Optical study of an unmodified storage tube in a non-metallic stand. The outer
shroud is a design envelope, not a safety rating. No discharge emission.
"""

import json
from math import cos, sin, pi, radians
import bpy
from mathutils import Matrix


def circuit(s, name, contours, d, material, group, key=None, sides=8):
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = d
    curve.bevel_resolution = max(1, (sides - 4) // 2)
    curve.resolution_u = 1
    curve.use_fill_caps = True
    for pts, closed in contours:
        sp = curve.splines.new("POLY")
        sp.points.add(len(pts) - 1)
        sp.points.foreach_set("co", [v for p in pts for v in (*p, 1.0)])
        sp.use_cyclic_u = closed
    o = bpy.data.objects.new(name, curve)
    s.scene.collection.objects.link(o)
    s.part(o, name, material, group=group, digit=key)
    return o


def rounded(h, w, r, x, z, steps=8):
    pts = []
    for j, (y, z0) in enumerate([(1, 1), (-1, 1), (-1, -1), (1, -1)]):
        for p in range(steps + 1):
            a = (j + p / steps) * pi / 2
            pts.append((x, y * (w / 2 - r) + r * cos(a), z + z0 * (h / 2 - r) + r * sin(a)))
    return pts


def mount(s, m):
    files = json.loads((s.out / "cradle.json").read_text())
    detail = s.view not in ("glb", "macro", "film", "front", "room")
    dry = s.kind == "rig"
    split = s.view in ["parts", "open"]

    def body(key, material, family="stator", i=None):
        verts, faces = files[key]
        o = s.mesh(key, verts, faces, material, group=family, digit=i)
        return o

    if not (s.view == "parts" and s.state == 1):
        body("seat", m["resin"], "socket")
    for i in range(4):
        if s.view == "parts" and s.state == 1 and i != 0:
            continue
        a = pi * i / 2
        delta = 0.0
        if split:
            delta = 14.0 if s.view == "parts" else 8.0

        def place(o, d=0.0):
            o.rotation_euler.z = a
            o.location = ((delta + d) * cos(a), (delta + d) * sin(a), 0.0)
            return o

        def data(key, mat, by):
            o = place(body(key, m[mat], "stator", i), by if split else 0.0)
            return o

        data("former", "linen", 0.0)
        data("lid", "linen", 12.0 if s.state == 1 else 2.0)
        data("post", "carbon", 22.0 if s.state == 1 else 6.0)
        if detail:
            turns = []
            for k in range(10):
                d = 0.3 + 0.6 * k
                for j in range(18):
                    if 0 < k < 9 and 0 < j < 17:
                        continue
                    pts = rounded(11 + 2 * d, 10 + 2 * d, 1.8 + d, 12.8 + 0.6 * j, 4.5)
                    turns.append((pts, True))
            turns.append(
                ([(23, -1.0, 10.3), (23.76, -1.0, 10.47), (24.4, -1.1, 11.0), (25.7, -2.3, 18.0)], False)
            )
            turns.append(([(23, 1.0, 15.7), (24.0, 1.0, 16.0), (25.1, 1.5, 18.0)], False))
            o = circuit(s, "Enamel outside layers", turns, 0.272, m["winding"], "stator", i)
            place(o, 5.5 if split and s.state == 1 else 0.0)
        else:
            data("pack", "winding", 0.0)
    if not dry or (s.view == "parts" and s.state == 1):
        return
    # The six turns lie parallel to the plane of the hanging loop.
    wires = [(rounded(16.0, 14.0, 2.0, 0.6 * (i - 2.5), 4.5, 6), True) for i in range(6)]
    wires.append(([(1.5, 0, 12.5), (1.5, 0.5, 14), (0.4, 1.6, 14.0)], False))
    wires.append(([(-1.5, 0, 12.5), (-1.5, 0.5, 14), (0.4, 1.6, 14.0)], False))
    o = circuit(s, "Six turns", wires, 0.27, m["winding"], "rotor", sides=10)
    q = s.pin("Join", (0.4, 1.6, 14), 0.53, 0.73, s.steel, 0.14, "rotor")
    stripe = s.box("Marker", (0, -4.8, 12.5), (4.1, 2.3, 0.92), s.amber, 0.14, "rotor")
    if s.view in ("loop", "rig", "parts", "measure"):
        theta = radians(s.state) if s.view == "measure" else pi * 0.4
        for obj in [o, stripe, q]:
            obj.rotation_euler.z = theta
            obj.location = Matrix.Rotation(theta, 3, "Z") @ obj.location
    cable = [(0, 0, 12.05), (-0.26, 0, 12.7), (-0.08, 0.16, 13.1), (0.0, 0.07, 13.8), (0, 0, 47.0)]
    circuit(s, "Filament", [(cable, False)], 0.062, m["thread"], "thread", sides=6)
    if s.view == "loop":
        return
    body("arm", m["resin"], "holder")
    body("foot", m["carbon"], "holder")
    s.pin("Lock", (0.0, 0.0, 49.5), 2.5, 2.7, s.amber, 0.19, "holder")
    for k in range(2):
        o = s.box("Axis", (0, 0, 50.86), (2.75, 0.14, 0.04), m["carbon"], 0.015, "holder")
        o.rotation_euler.z = k * pi * 0.5
    # The arm and suspended loop move as a unit. The thread stays the same length.
    lift = s.state if s.view == "lift" else 0
    for obj in list(s.scene.objects):
        if obj.get("group") in ("holder", "rotor", "thread"):
            obj.location.z += lift
    for j in range(3 if s.view == "glb" else lift // 4):
        shim = body("shim", m["ochre" if j != 1 else "linen"], "shim", j + 1)
        shim.location.z = 4 * j


def vessel(s, m):
    sample = s.read("column")
    case = sample["transient"][2]

    def arc(rad, ctr):
        n = 26
        return [
            (rad * cos(-pi / 2 + pi * 0.5 * i / n), ctr + rad * sin(-pi / 2 + pi * 0.5 * i / n))
            for i in range(n + 1)
        ]

    if s.kind == "beat":
        envelope = s.read("pod")

        def bulb(rad):
            bottom = arc(rad, envelope["lower"])
            lid = [(r, 2 * envelope["upper"] - h) for r, h in arc(rad, envelope["upper"])]
            # Constrain normals along the long, straight section.
            return bottom + [(rad, 9.02), (rad, 43.98)] + lid[::-1]

        out, ins = bulb(11.0), bulb(9.0)
    else:
        # The catalog supplies OD, body length and valve size. Head geometry
        # is an envelope. No inside diameter or tolerance is assumed guaranteed.
        out = arc(11.0, 9.0) + [
            (11.0, 89.0),
            (11.0, 93.0),
            (10.95, 95.0),
            (10.66, 97.0),
            (10.0, 99.0),
            (9.0, 101.0),
            (7.7, 103.0),
            (6.3, 105.0),
            (5.75, 106.7),
            (5.7, 108.0),
            (5.7, 133.0),
            (6.4, 134.0),
            (6.5, 143.0),
        ]
        ins = arc(9.0, 9.0) + [
            (9.0, 89.0),
            (9.0, 93.0),
            (8.95, 95.0),
            (8.67, 97.0),
            (8.0, 99.0),
            (7.0, 101.0),
            (5.7, 103.0),
            (4.3, 105.0),
            (3.75, 106.7),
            (3.7, 108.0),
            (3.7, 133.0),
            (4.4, 134.0),
            (4.5, 143.0),
        ]
        tube = s.turn(
            "Isolated port",
            [
                (3.2, 0.0),
                (4.7, 0.0),
                (4.7, 33.0),
                (5.0, 34.0),
                (5.0, 36.0),
                (4.0, 37.0),
                (4.0, 44.0),
                (4.25, 45.0),
                (4.0, 46.0),
                (3.8, 47.0),
                (3.2, 47.0),
            ],
            m["boro"],
            center=(0, 4, 121.0),
            group="glass",
            steps=64,
        )
        tube.rotation_euler.x = -pi / 2
        s.pin("Valve stem", (0, 0, 132.0), 3.6, 36.0, m["liner"], 0.25, "valve")
        s.pin("Vacuum valve", (0, 0, 151.5), 10.2, 27.0, m["resin"], 1.1, "valve")
        s.pin("Tip cover", (0, 51.0, 121.0), 5.7, 8.0, m["resin"], 0.2, "valve", rot=(pi / 2, 0, 0))
    # Reference height is the volume-equivalent flat surface, not the wall.
    if s.kind == "beat":
        flow = s.read("induction")
        rr = flow["Rmm"]
        level, step = divmod(168 if s.view == "glb" else s.state, 60)
        offsets = flow["profiles"][level][step]
        levels = [h + d - 21.0 for h, d in zip(flow["rest"], offsets)]
    elif s.kind == "wave":
        flow = s.read("ripple")["rise"]
        rr = flow["r"]
        a = radians(s.state)
        levels = [
            z - 21 + dy * cos(a) - iy * sin(a) for z, dy, iy in zip(flow["rest"], flow["re"], flow["im"])
        ]
    elif s.view == "film" or s.kind == "relay":
        q = json.loads((s.out / "film.json").read_text())
        rr = q["x"]
        levels = q["profiles"][s.state]
    else:
        j = 24 if s.state < 0 else s.state
        rr = case["radii"]
        levels = case["line"][j]
    solid = s.view == "glb"
    # In the path tracer there is no fictitious layer of air between the
    # metal mirror and the immersed glass. Terminate the inner interface
    # exactly where the meniscus meets it. Keep the complete wall for GLB.
    interior = ins if solid else [(9.0, 21.0 + levels[-1]), *ins[28 if s.kind == "beat" else 27 :]]
    s.turn(
        "Borosilicate",
        out + interior[::-1],
        m["boro"],
        group="glass",
        steps=96 if solid else 224,
        close=False,
    )
    radius = 8.9998 if solid else 9.0
    top = [(x * radius / 9.0, 21.0 + levels[i]) for i, x in enumerate(rr)]
    side = arc(radius, 9.0)
    o = s.turn(
        "Connected liquid",
        side + top[::-1],
        m["silver"],
        steps=96 if s.view == "glb" else 224,
        close=False,
        group="meniscus",
    )
    o["span"] = len(top)


def housing(s, m):
    # Nonmagnetic, electrically insulating outer skin. Breaks and ribs are
    # for access and optical separation, not an implosion guard design.
    def band(z, r, h, mat, inner=0, bevel=0.4, group="skin"):
        e = min(h * 0.4, bevel)
        p = [
            (inner, z),
            (r - e, z),
            (r - e * 0.32, z + e * 0.28),
            (r, z + e),
            (r, z + h - e),
            (r - e * 0.32, z + h - e * 0.28),
            (r - e, z + h),
            (inner, z + h),
        ]
        obj = s.turn("Bezel", p, m[mat], group=group, steps=128)
        for poly in obj.data.polygons:
            poly.use_smooth = poly.index % 8 not in (0, 6, 7)
        return obj

    band(-28.0, 35.0, 4.0, "carbon", 0, 0.75)
    band(-24.0, 39.0, 9.0, "base", 0, 1.0)
    band(-15.0, 38.0, 0.9, "shadow", 0, 0.18)
    band(-14.1, 39.0, 30.7, "base", 34.5, 0.65)
    band(-14.1, 34.5, 3.5, "carbon", 0, 0.2)
    band(16.6, 38.35, 0.58, "shadow", 11.9, 0.11)
    # A sloping dish improves the line of sight to the meniscus.
    s.turn(
        "Lip",
        [
            (11.9, 17.18),
            (38.9, 17.18),
            (38.9, 17.65),
            (38.8, 17.84),
            (38.5, 17.96),
            (35.0, 18.0),
            (13.0, 17.63),
            (12.3, 17.59),
            (12.15, 17.46),
            (11.9, 17.38),
        ],
        m["liner"],
        group="skin",
    )
    band(17.59, 14.0, 0.09, "ochre", 13.45, 0.02)
    band(-1.9, 11.6, 1.9, "shadow", 6.6, 0.3, group="pad")
    # A cradle below the rounded end, clear of the glass centre.
    s.turn(
        "Shoe",
        [
            (0, -10.5),
            (11.0, -10.5),
            (11.0, -4.3),
            (10.0, -4.0),
            (8.0, -3.0),
            (6.0, -2.5),
            (4.0, -2.25),
            (0.0, -2.25),
        ],
        m["resin"],
        group="pad",
    )
    band(-2.28, 4.5, 0.28, "thread", 0.6, 0.04, "pad")
    # Thin, removable cover around the catalogue valve. The rear
    # U-section reserves clearance for the valve's outlet and a cap.
    band(91.0, 13.0, 0.94, "shadow", 11.55, 0.27, "hood")
    band(91.94, 13.6, 0.57, "ochre", 11.55, 0.13, "hood")
    band(92.51, 13.7, 13.49, "base", 11.55, 0.55, "hood")
    band(106.0, 13.4, 0.48, "shadow", 11.55, 0.12, "hood")
    band(106.48, 13.7, 5.52, "base", 11.55, 0.55, "hood")
    # Leave a 79-degree slot at the back, even on the viewer mesh.
    seg = 96
    xyz = []
    faces = []
    for j in range(seg + 1):
        a = radians(130.0 + 280.0 * j / seg)
        for r, z in [(11.55, 112.0), (13.7, 112.0), (13.7, 130.0), (11.55, 130.0)]:
            xyz.append((r * cos(a), r * sin(a), z))
        if j < seg:
            for k in range(4):
                u = j * 4 + k
                v = j * 4 + (k + 1) % 4
                faces.append((u, u + 4, v + 4, v))
    faces.extend([[0, 1, 2, 3], [seg * 4 + i for i in (3, 2, 1, 0)]])
    sleeve = s.mesh("Port recess", xyz, faces, m["base"], group="hood")
    for q in sleeve.data.polygons:
        q.use_smooth = q.index % 2 == 1 and q.index < seg * 4
    band(130.0, 13.7, 30.0, "base", 11.55, 0.4, "hood")
    band(160.0, 13.4, 0.73, "shadow", 11.55, 0.18, "hood")
    band(160.73, 13.7, 5.97, "base", 11.55, 0.35, "hood")
    band(166.7, 13.54, 1.6, "base", 0, 0.74, "hood")
    if s.kind == "relay":
        import setrelay

        setrelay.port(s, m)
    else:
        s.box("Spine", (0, 30.0, 64.25), (13.5, 13.0, 93.5), m["resin"], 1.86, "back")
    for j in [-1, 1]:
        s.box("Shutter", (j * 8.17, 33.8, 121.0), (2.9, 47.0, 20.2), m["base"], 0.85, "hood")
    for h in [112.0, 130.0]:
        s.box("Rear rail", (0.0, 35.03, h), (13.51, 44.4, 2.2), m["base"], 0.55, "hood")
    s.box("Rear cover", (0.0, 58.0, 121.0), (18.8, 2.0, 19.8), m["base"], 0.88, "hood")
    if s.kind != "relay":
        s.box("Index strip", (0, 23.4, 55.5), (3.1, 0.38, 74.8), m["liner"], 0.16, "back")
        for j in [-1, 1]:
            s.box("Line", (j * 5.4, 23.45, 55.5), (0.45, 0.25, 71.0), m["ochre"], 0.1, "back")
    if s.view == "glb":
        return
    # Flutes on the sleeve follow the slot, with removable pieces above
    # and below the outlet.
    for i in range(64):
        a = 2 * pi * i / 64
        levels = [(128.3, 61.0)] if sin(a) < 0.71 else [(102.7, 16.8), (144.8, 27.5)]
        for z, h in levels:
            o = s.box(
                "Rib", (13.71 * cos(a), 13.71 * sin(a), z), (0.25, 0.43, h), m["base"], 0.108, "hood"
            )
            o.rotation_euler.z = a
    for i in range(128):
        a = i * 2 * pi / 128
        o = s.box(
            "Texture", (39.0 * cos(a), 39.0 * sin(a), 0.8), (0.28, 0.75, 27.0), m["base"], 0.13, "skin"
        )
        o.rotation_euler.z = a
    for j in range(0 if s.kind == "relay" else 9):
        s.box(
            "Reference",
            (-2.0, 23.06, 24.0 + j * 7.0),
            (2.0 if not j % 4 else 1.0, 0.2, 0.15),
            m["liner"],
            0.03,
            "back",
        )
    # One insulating foot, no through-wall control.
    s.pin("Inset", (-7.8, -38.24, -19.0), 1.25, 0.4, s.amber, 0.09, "skin", rot=(pi * 0.5, 0, -0.2))


def make_materials(s):
    return dict(
        boro=s.mat("Borosilicate 3.3", (0.992, 0.999, 0.998), 0.011, ior=1.473),
        silver=s.mat("Liquid mirror", (0.717, 0.732, 0.752), 0.046, 0.996),
        base=s.mat("Glazed charcoal", (0.046, 0.049, 0.05), 0.26, grain=0.007, scale=18),
        winding=s.mat("Insulated copper", (0.62, 0.133, 0.034), 0.21, 0.84, grain=0.001),
        carbon=s.mat("Dark polymer", (0.016, 0.018, 0.02), 0.43, grain=0.009),
        resin=s.mat("Charcoal composite", (0.058, 0.071, 0.071), 0.37, grain=0.012),
        linen=s.mat("Cream bobbin", (0.768, 0.715, 0.568), 0.43, grain=0.003),
        shadow=s.mat("Shadow", (0.004, 0.005, 0.006), 0.63),
        liner=s.mat("Light ceramic", (0.646, 0.602, 0.488), 0.34, grain=0.008),
        thread=s.mat("Fibre", (0.307, 0.27, 0.206), 0.48, grain=0.003),
        ochre=s.mat("Fired ochre", (0.97, 0.335, 0.074), 0.23, 0.13),
    )


def gallery(s, dry):
    # A bookmatched table top lit through asymmetric area sources. The metal
    # reflects two calibrated window strips; it has no emission shader.
    macro = s.view in ("film", "macro", "lip")
    power = 1.56 if dry else 1.09
    target = (0, 4.5 if dry else 23.0, 0.0)
    for xyz, wh, w, color in [
        ((-70.0, 77.0, 72.0), (34.0, 146.0), 49000, (1.0, 0.808, 0.62)),
        ((78.0, 43.0, -47.0), (8.0, 158.0), 39000, (0.79, 0.89, 1.0)),
        ((123.0, 46.0, 47.0), (3.0, 132.0), 8200, (1.0, 0.93, 0.84)),
        ((-81.0, 101.0, -76.0), (12.0, 122.0), 32000, (1.0, 0.927, 0.827)),
        ((-20.0, 54.0, -64.0), (73.0, 5.0), 16000, (1.0, 0.754, 0.51)),
        ((-28.0, 12.0, -67.0), (76.0, 2.0), 6500, (0.72, 0.86, 1.0)),
    ]:
        s.panel(xyz, *wh, w * power, color, target=target)
    if not dry:
        s.panel((32.0, 158.0, 87.0), 92.0, 76.0, 42000, (1.0, 0.87, 0.75), target=(0.0, 133.0, 0.0))
        s.panel((-37, 182, 6), 77, 51, 63500, (0.96, 0.93, 0.9), target=(0, 101, 0))
        s.panel((72, 147, -84), 17, 139, 121000, (0.77, 0.89, 1.0), target=(0, 106, 0))
        if not macro:
            s.panel((-103, 116, 73), 82, 86, 68000, (1.0, 0.79, 0.57), target=(0, 109, 0))
    mat = s.mat(
        "Studio sweep",
        (0.106, 0.088, 0.073) if not dry else (0.18, 0.164, 0.155),
        0.58,
        grain=0.034,
        scale=6,
    )
    y = -10.6 if dry else -14.0 if s.kind == "beat" else -28.0
    if s.kind == "beat":
        y -= 2 * (s.state // 60)
        s.panel((-68, 65, 87), 67, 40, 26800, (1, 0.952, 0.883), target=(0, 6, 0))
    s.box("Table", (0, y - 3.0, 0.0), (2700.0, 6.0, 2700.0), mat)
    s.box(
        "Back",
        (0.0, 400.0, -448.0),
        (3800.0, 1050.0, 2.0),
        s.mat("Backdrop", (0.043, 0.045, 0.044), 0.69),
    )
    if s.kind == "beat":
        if s.view == "section":
            s.camera((17, 11, 165), (0, 8, 0), 59.0, 1.5)
        elif s.view == "macro":
            s.camera((4, 56, 83), (0, 21, 0), 15.1, 1.58)
        elif s.view == "front":
            s.camera((64, 72, 169), (0, 16, 0), 98, 1.16, stop=18)
        else:
            s.camera((32, 37, 170), (0, 19, 0), 87, 1.15)
    elif s.kind == "wave":
        if s.view == "macro":
            s.camera((7.0, 43.0, 72.0), (0.0, 20.95, 0.1), 15.0, 1.55)
        elif s.view == "detail":
            s.camera((25.0, 28.0, 107.0), (0.0, 8.0, 1.0), 46.0, 1.49)
        elif s.view == "section":
            s.camera((14.0, 15.0, 162.0), (0.0, 8.0, 0.0), 64.0, 1.23)
        else:
            s.camera((32.0, 46.0, 166.0), (0.0, 18.0, 1.0), 82.0, 1.2)
    elif s.kind == "relay":
        import setrelay

        setrelay.room(s)
    elif dry:
        s.panel((66.0, 64.0, 79.0), 83.0, 96.0, 45000, (1.0, 0.938, 0.84), target=(0.0, 2.0, 0.0))
        if s.view == "measure":
            s.camera((0.0, 235.0, 0.0001), (0.0, 12.95, 0.0), 30.0, 1.0)
        elif s.view == "lift":
            s.camera((186.0, 76.0, 33.0), (0.0, 17.5, -18.0), 108.0, 1.33, stop=20.0)
        elif s.view == "rig":
            s.camera((100.0, 89.0, 117.0), (0.0, 13.0, -12.0), 104.0, 1.205, stop=16.0)
        elif s.view == "loop":
            s.camera((36.0, 92.0, 52.0), (0.0, 6.5, 0.0), 40.0, 1.26)
        elif s.view == "parts" and s.state == 1:
            s.camera((103.0, 40.0, 87.0), (54.0, 6.0, 0.0), 46.0, 1.48)
        else:
            s.camera((36.0, 155.0, 139.0), (0.0, 15.0, 3.0), 95.0, 1.22)
    elif s.view == "open":
        s.camera((94.0, 53.0, 143.0), (0.0, 34.0, -1.0), 100.0, 1.28)
    elif s.view == "wall":
        s.camera((112.0, 142.0, 369.0), (0.0, 69.0, -5.0), 234.0, 1.1)
    elif s.view == "room":
        s.camera((153.0, 143.0, 461.0), (0.0, 68.0, -4.0), 236.0, 1.35, stop=9.0)
    elif macro:
        s.camera((12.0, 55.0, 70.0), (0.0, 21.0, 0.0), 18.0, 1.565)
    else:
        s.camera((61.0, 171.0, 414.0), (0.0, 69.0, -5.0), 228.0, 0.8, stop=13.0)


def build(s):
    m = make_materials(s)
    rig = s.kind == "rig"
    inside = s.view in ("glb", "wall", "open")
    if not rig:
        vessel(s, m)
        if s.kind in ("wave", "beat"):
            import setwave

            setwave.cut(s, m)
        elif s.view not in ("open", "wall"):
            housing(s, m)
    if rig or (inside and s.kind not in ("wave", "beat")):
        mount(s, m)
    if s.kind == "beat":
        for obj in s.scene.objects:
            if obj.get("group") in ("drive", "body", "frontdrive", "frontbody"):
                obj.location.z -= 4 if s.view == "glb" else 2 * (s.state // 60)
    # Apply the same basis change to each piece. Keep local Y the axis
    # along which the sampled free surface changes in the viewer.
    rotate = Matrix.Rotation(-pi * 0.5, 4, "X")
    for obj in list(s.scene.objects):
        obj.data.transform(rotate @ obj.matrix_basis)
        obj.matrix_basis = Matrix.Identity(4)
    if s.view != "glb":
        gallery(s, rig)


def movie(s):
    """24 real-time samples per second. Only solver displacement changes."""
    q = json.loads((s.out / "film.json").read_text())
    n = len(q["x"])
    liquid = bpy.data.objects["Connected liquid"].data
    glass = bpy.data.objects["Borosilicate"].data
    w = len(glass.vertices) // 224
    assert len(liquid.vertices) == (27 + n) * 224
    assert abs(glass.vertices[w - 1].co.y - (21.0 + q["profiles"][s.state][-1])) < 0.00001
    s.scene.render.use_persistent_data = True
    for t, row in enumerate(q["profiles"]):
        if t < s.state:
            continue
        for i in range(224):
            first = (i + 1) * (27 + n) - 1
            for j, y in enumerate(row):
                liquid.vertices[first - j].co.y = 21.0 + y
            glass.vertices[(i + 1) * w - 1].co.y = 21.0 + row[-1]
        liquid.update()
        glass.update()
        if s.kind == "relay":
            import setrelay

            setrelay.set_screen(s, t)
        s.scene.render.filepath = str(s.out / f"{s.kind}-film-{t}.png")
        bpy.ops.render.render(write_still=True)
