"""Upright envelope and dry witness share four coils. All lengths in mm.

The shell and the static silver pool are an industrial design study. The
bench fixture uses the printed geometry from poleparts, never a pressure cell.
"""

from math import pi, cos, sin, radians
from mathutils import Matrix, Vector
import json
from setcolumn import circuit, rounded, make_materials


def materials(s):
    m = make_materials(s)
    m.update(
        core=s.mat("Sintered ferrite", (0.068, 0.073, 0.080), 0.37, 0.44, grain=0.005, scale=7.0),
        mark=s.mat("Matt lampblack", (0.007, 0.0074, 0.008), 0.91, grain=0.005),
        coat=s.mat("Slip cast porcelain", (0.679, 0.637, 0.558), 0.41, grain=0.009, scale=22),
        nut=s.mat("Oiled walnut", (0.16, 0.067, 0.029), 0.4, grain=0.004, scale=27),
        glass=s.mat("Cylinder glass", (0.996, 0.999, 0.998), 0.012, ior=1.477),
        dark=s.mat("Black glaze", (0.023, 0.026, 0.024), 0.28, grain=0.007, scale=21),
        slate=s.mat("Printer teal", (0.024, 0.119, 0.125), 0.42, grain=0.014, scale=15),
    )
    if s.view != "glb":
        nodes = m["nut"].node_tree.nodes
        link = m["nut"].node_tree.links.new
        coord = nodes.new("ShaderNodeTexCoord")
        v = nodes.new("ShaderNodeVectorMath")
        v.operation = "MULTIPLY"
        v.inputs[1].default_value = (0.045, 0.038, 1.52)
        link(coord.outputs["Object"], v.inputs[0])
        noise = nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 1.3
        noise.inputs["Detail"].default_value = 4
        noise.inputs["Distortion"].default_value = 0.4
        link(v.outputs[0], noise.inputs[0])
        c = nodes.new("ShaderNodeValToRGB")
        c.color_ramp.elements[0].position = 0.2
        c.color_ramp.elements[0].color = (0.026, 0.008, 0.004, 1)
        c.color_ramp.elements[1].position = 0.77
        c.color_ramp.elements[1].color = (0.22, 0.097, 0.036, 1)
        link(noise.outputs["Fac"], c.inputs[0])
        link(c.outputs["Color"], nodes["Principled BSDF"].inputs["Base Color"])
    return m


def ring_arc(r, z, R, first, last, n=12):
    angles = [radians(first + (last - first) * k / n) for k in range(n + 1)]
    return [(r + R * cos(a), z + R * sin(a)) for a in angles]


def display(s, m):
    # Glass floor z=3..5. Resin top z=.8, isolated plate z=1.2..3.
    res = 96 if s.view == "glb" else 384
    outer = [
        (0.0, 3.0),
        (11.0, 3.0),
        *ring_arc(13.0, 5.0, 2.0, -90, 0),
        (15.0, 36.0),
        *ring_arc(11.0, 74.0, 4.0, 0, 90),
        (9.0, 78.0),
        (0.0, 78.0),
    ]
    inner = [
        (0.0, 76.0),
        (10.0, 76.0),
        *ring_arc(11.0, 74.0, 2.0, 90, 0),
        (13.0, 37.0),
        *ring_arc(12.68, 5.32, 0.32, 0, -90),
        (12.35, 5.0),
        (0.0, 5.0),
    ]
    if s.kind in ("rock", "orbit"):
        from setrock import metal

        metal(s, m, outer, inner, res)
    else:
        s.turn("Glass envelope", outer + inner, m["glass"], steps=res, group="glass")
        # Preserve the air/glass interface and round the bottom edge away from
        # the glass. The numerical wall is idealised as a sharp corner.
        profile = s.read("baseplate")["section"]
        y = profile[-1][1]
        liquid = [
            (0.0, 5.011),
            (11.90, 5.011),
            *ring_arc(12.58, 5.411, 0.40, -90, 0),
            (12.98, 5.0 + y - 0.4),
            (12.98, 5.0 + y - 0.025),
        ]
        liquid.extend((min(r, 12.98), h + 5) for r, h in profile[::-1])
        s.turn("Pool at rest", liquid, m["silver"], steps=res, group="pool")
    s.turn(
        "Foot",
        [(26.0, -30.8), (30.2, -30.8), (31.0, -30.0), (31.0, -28.0), (26.0, -28.0)],
        m["dark"],
        group="shell",
        steps=res,
        smooth=False,
    )
    s.turn(
        "Walnut sleeve",
        [
            (30.35, -28.0),
            (32.0, -28.0),
            *ring_arc(32.9, -26.9, 1.1, -90, 0),
            (34.0, -16.0),
            *ring_arc(32.25, -4.0, 1.75, 0, 90),
            (31.0, -2.25),
            (30.35, -2.25),
        ],
        m["nut"],
        group="shell",
        steps=res,
    )
    s.turn(
        "Reveal",
        [(30.2, -2.25), (31.8, -2.25), (31.8, -1.35), (30.2, -1.35)],
        m["carbon"],
        steps=res,
        group="shell",
        smooth=False,
    )
    s.turn(
        "Nonmetallic lid",
        [
            (0, 1.2),
            (29.9, 1.2),
            (30.15, 1.1),
            (30.15, -1.35),
            (32.4, -1.35),
            *ring_arc(33.2, -0.55, 0.8, -90, 0),
            *ring_arc(30.5, 0.45, 3.5, 0, 90),
            (28.0, 3.95),
            (16.1, 3.95),
            *ring_arc(15.8, 3.55, 0.40, 90, 180),
            (15.4, 3.05),
            (15.3, 3.0),
            (14.8, 3.0),
            (0.0, 3.0),
        ],
        m["dark"],
        group="shell",
        steps=res,
    )
    # A short alignment index in fired porcelain; no conductive trim.
    s.box("Index", (0, -30.09, 3.973), (0.47, 1.45, 0.06), m["coat"], 0.025, "shell")


def build(s):
    m = materials(s)
    mesh = json.loads((s.out / "poleparts.json").read_text())
    off = s.read("rodParts")["offset"]
    glb = s.view == "glb"
    lateral = s.kind == "lateral"
    dry = s.view in ("eye", "test")
    exploded = s.view == "pack"

    def solid(k, finish, tag="case", i=None):
        v, f = mesh[k]
        return s.mesh(k, v, f, m[finish], group=tag, digit=i)

    solid("seat", "resin", "base")
    a_step = 42 if glb else 176
    angles = [2 * pi * i / a_step for i in range(a_step)]
    for j in range(4):
        g = j * pi / 2
        raise_one = j == 3 and exploded

        def align(o, dz=0.0):
            o.rotation_euler.z = g
            o.location.z = dz if raise_one else 0

        align(solid("rod", "core", "post", j), 12.0)
        align(solid("spool", "linen", "spool", j), 30.0)
        align(solid("washer", "linen", "washer", j), 25.0)
        # As in the field model, show each circular turn at its axial centre.
        rings = []
        for k in range(4):
            radius = 5.9 + 0.6 * k
            for h in range(16):
                if glb and k not in [0, 3] and h not in [0, 15]:
                    continue
                z = -1.9 - 0.6 * h
                rings.append(([(off + radius * cos(a), radius * sin(a), z) for a in angles], True))
        align(
            circuit(
                s, "Copper layers", rings, 0.272, m["winding"], "winding", j, sides=6 if glb else 10
            ),
            30.0,
        )
        leads = []
        for u, r in [(-0.47, 5.9), (0.47, 7.7)]:
            leads.append(
                (
                    [
                        (off + r, u, -10.9),
                        (off + r, u, -12.6),
                        (off + r + 0.10, u, -13.5),
                        (off + r + 0.5, u, -14.2),
                        (off + r + 1.4, u, -14.6),
                        (off + 10.0, u, -14.9),
                        (off + 11.0, u, -16.2),
                        (off + 11.4, u, -22.8),
                    ],
                    False,
                )
            )
        if not raise_one:
            align(circuit(s, "Leads", leads, 0.272, m["winding"], "lead", j, sides=6 if glb else 10))
    if lateral:
        from setlateral import stand

        stand(s, m)
    elif s.view in ("glb", "front", "silver"):
        display(s, m)
    if not lateral and (glb or dry):
        solid("arm", "slate", "arm")
        solid("foot", "resin", "arm")
        delta = 0.0
        if glb or s.view == "test":
            for j, thickness in enumerate((2.0, 3.0, 4.0)):
                item = solid(f"plate{j}", "linen" if j != 1 else "ochre", "height", j)
                item.location.z = delta
                delta += thickness
        s.pin("Thread stop", (0.0, 0.0, 53.9), 2.6, 1.8, s.amber, 0.13, "arm")
        for k in range(2):
            q = s.box("Centre", (0.0, 0.0, 54.815), (3.6, 0.184, 0.04), m["mark"], 0.01, "arm")
            q.rotation_euler.z = k * pi / 2
        marks = []
        for k in range(6):
            marks.append((rounded(16.0, 14.0, 2.0, (k - 2.5) * 0.6, 11.0, steps=7 if glb else 18), True))
        circuit(s, "Closed loop", marks, 0.269, m["winding"], "rotor", sides=6 if glb else 12)
        circuit(s, "Suspension", [([(0, 0, 19.0), (0.0, 0.0, 53.8)], False)], 0.058, s.linen, "thread")
        for side in (-1, 1):
            s.box("Label", (0.0, side * 5.2, 19.352), (3.8, 2.4, 0.16), s.linen, 0.055, "rotor")
            if side < 0:
                s.box("Mark", (0.0, side * 5.2, 19.439), (1.1, 1.6, 0.016), m["mark"], 0.006, "rotor")
        s.box("Connection", (0.0, 2.2, 19.36), (3.54, 0.83, 0.36), s.steel, 0.11, "rotor")
        if not glb:
            for o in list(s.scene.objects):
                if o.get("group") in ["arm", "thread", "rotor"]:
                    o.location.z += delta
                if o.get("group") == "rotor":
                    a = radians(0.01 * s.state if s.view == "eye" else 20.0)
                    o.rotation_euler.z += a
                    o.location = Matrix.Rotation(a, 3, "Z") @ o.location
    rotation = Matrix.Rotation(-pi / 2, 4, "X")
    for o in list(s.scene.objects):
        o.data.transform(rotation @ o.matrix_basis)
        o.matrix_basis = Matrix.Identity(4)
    if not glb:
        room(s, m, dry or exploded or s.view == "bare" or lateral)


def room(s, m, dry):
    floor = -28 if dry else -30.8
    table = s.mat(
        "Ash", (0.132, 0.116, 0.101) if dry else (0.124, 0.109, 0.092), 0.56, grain=0.029, scale=7
    )
    s.box("Surface", (0, floor - 8, 0), (1700, 16, 1400), table)
    s.box("Horizon", (0, 276, -331), (1950, 800, 20), s.mat("Backdrop", (0.27, 0.28, 0.28), 0.63))
    gain = 1.78 if dry else 1.22
    for p, w, h, intensity, col in [
        ((-91, 109, 76), 71, 165, 68000, (1.0, 0.866, 0.704)),
        ((87, 60, -45), 12, 138, 37000, (0.726, 0.877, 1.0)),
        ((91, 98, 96), 81, 122, 19200, (1.0, 0.92, 0.81)),
        ((-57, 71, -95), 14, 141, 44000, (1.0, 0.732, 0.522)),
        ((-68, 120, 1), 103, 8, 34000, (1.0, 0.88, 0.74)),
        ((-37, 47, -98), 73, 6, 14700, (0.77, 0.90, 1.0)),
        ((31, 172, -6), 48, 115, 44300, (0.89, 0.95, 1.0)),
    ]:
        if not dry and p[0] in (-68, -37):
            continue
        if not dry and p[0] == -91:
            w, h = 52, 232
            p = (-135, 54, 97)
        source = s.panel(p, w, h, intensity * gain, col, target=(0, 4.0, 0.0))
        back = (Vector(p) - Vector((0, 4, 0))).normalized()
        right = Vector((0, 1, 0)).cross(back).normalized()
        up = back.cross(right).normalized()
        source.rotation_euler = Matrix((right, up, back)).transposed().to_euler()
    s.panel(
        (-167, 128, -122),
        183,
        195,
        257000 if not dry else 92000,
        (0.89, 0.962, 1.0),
        target=(30, 64, -320),
    )
    if not dry:
        s.panel((39, 10, 145), 112, 68, 46800, (1.0, 0.89, 0.809), target=(0, -16.0, 0.0))
    if dry:
        s.panel((79, 18, 59), 56, 44, 24300, (1.0, 0.886, 0.8), target=(0, -13.0, 0.0))
    if s.kind == "lateral":
        from setlateral import camera

        camera(s)
    elif s.view == "eye":
        s.camera((0, 285, 0.0001), (0, 19.44, 0), 21.0, 1.0)
    elif s.view == "test":
        s.camera((95, 61, 152), (0, 8.0, -17.0), 132.0, 1.18, stop=24)
    elif s.view == "pack":
        s.camera((79, 67, 112), (0, 0.0, 2.0), 87.0, 1.23, stop=19)
    elif s.view == "bare":
        s.camera((60, 68, 84), (0, -17.0, 0.0), 72.0, 1.38, stop=25)
    elif s.view == "silver":
        s.camera((27, 39, 88), (0, 7.9, 5.0), 24.0, 1.62, stop=38)
    else:
        s.camera((48, 70, 231), (0, 21.0, 0.0), 139.0, 1.09, stop=22)
