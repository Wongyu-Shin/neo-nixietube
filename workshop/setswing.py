"""Render the dry jig directly from the STEP solids, plus individual turns,
threads, ink and lead stubs. Same displacement scale in every camera view.
"""

from mathutils import Matrix
from math import cos, sin, pi, sqrt
import json
from setcolumn import circuit, make_materials


def build(s):
    data = json.loads((s.out / "stand.json").read_text())
    m = make_materials(s)
    glb = s.view == "glb"
    m["stand"] = s.mat("Satin birch", (0.428, 0.264, 0.144), 0.55, grain=0.027, scale=13)
    m["dark"] = s.mat("Ferrite-free composite", (0.032, 0.096, 0.095), 0.44, grain=0.023, scale=19)
    m["paper"] = s.mat("Matt paper", (0.84, 0.83, 0.80), 0.87, grain=0.009, scale=20)
    m["ink"] = s.mat("Black print", (0.013, 0.011, 0.012), 0.82, grain=0.005, scale=18)
    m["tape"] = s.mat("Binding", (0.573, 0.383, 0.225), 0.49, grain=0.01, scale=9)
    m["green"] = s.mat("Turn insulation", (0.063, 0.186, 0.182), 0.29, 0.053)
    spread = s.view == "pack"
    measure = s.view in ("side", "mirror")
    right = s.view == "mirror"
    # State is a signed horizontal displacement of the hanging loop in µm.
    dx = 0.001 * s.state if measure else 0.0
    gap = 8 if not spread else 21
    z = 40.0

    def raw(key, mat, group):
        pts, faces = data[key]
        return s.mesh(key, pts, faces, m[mat], group=group)

    def loops(r, n, group):
        wires = []
        detail = 54 if glb else 170
        angles = [2 * pi * j / detail for j in range(detail)]
        for i in range(n):
            R = r + 0.3 + 0.6 * i
            for j in range(5):
                if i != 0 and i != n - 1 and j not in [0, 4]:
                    continue
                wires.append(([(-1.2 + 0.6 * j, R * cos(t), z + R * sin(t)) for t in angles], True))
        circuit(s, "Enamel", wires, 0.272, m["winding"], group, sides=6 if glb else 12)

    # The winding envelope in each STEP is replaced with the visible turns.
    raw("back", "dark", "axis")
    lid = raw("cheek", "dark", "axis")
    raw("foot", "resin", "axis")
    if spread:
        lid.location.x += 9
    loops(12, 17, "axis")
    loops(15, 4, "hoop")
    if spread:
        raw("form", "liner", "hoop")
        loose = raw("cap", "liner", "hoop")
        loose.location.x += 14
    # The first turn enters the notch in the rear cheek. Terminations
    # of the driven pair point away from the measurement space.
    circuit(
        s,
        "First",
        [([(-1.2, 0, 52.3), (-4.2, 0, 52.3), (-6.3, 0, 52.0), (-7.6, 0, 51.1), (-9.5, 0, 47.5)], False)],
        0.272,
        m["winding"],
        "axis",
    )
    circuit(
        s,
        "Last",
        [
            (
                [
                    (1.2, 13.14, 57.52),
                    (1.2, 13.8, 58.4),
                    (1.2, 15, 60),
                    (1.2, 15.48, 60.64),
                    (-1.0, 15.9, 61.2),
                    (-4.6, 15.9, 61.2),
                    (-7.8, 15.48, 60.64),
                ],
                False,
            )
        ],
        0.272,
        m["winding"],
        "axis",
    )
    for sign in (-1, 1):
        lead = (
            [(-9.5, 0, 47.5), (-14, 6, 31), (-23, 13, 11), (-37, 19, 2.4), (-53, 30, 1.25)]
            if sign == -1
            else [(-7.8, 15.48, 60.64), (-17, 14.9, 58), (-30, 9, 39), (-39, 7, 11), (-47, 10, 1.3)]
        )
        circuit(s, "Lead", [(lead, False)], 0.87, m["carbon" if sign < 0 else "green"], "axis", sides=10)
    # A narrow, insulated connection on the back of the free loop.
    if not spread:
        s.box("Joint", (-1.43, 16, 40), (0.46, 2.49, 2.1), s.steel, 0.19, "hoop")
    if not spread:
        raw("support", "stand", "support")
    # Paper centring lines are 1.40 x 6 mm. All three lie in one plane.
    for x, key in [(-20, "left"), (20, "right"), (0, "flag")]:
        group = "hoop" if x == 0 else "ruler"
        if spread:
            continue
        if x:
            raw(key, "linen", group)
        raw(key + "-ink" if x else key, "paper", group)
        s.box("Black fiducial", (x, -17.526, z), (1.4, 0.012, 6), m["ink"], 0, group)
    for sign in (-1, 1):
        if spread:
            continue
        anchor = sign * 8.1
        end = z + sqrt(16.2**2 - anchor**2)
        s.pin("Binding", (0, anchor, end), 0.37, 3.2, m["tape"], 0.08, "hoop", rot=(0, pi / 2, 0))
        line = [(dx, anchor, end), (0, anchor, 204.03)]
        circuit(s, "Suspension", [(line, False)], 0.088, m["thread"], "cord", sides=6)
    # Transform to vertical Y and front +Z exactly once per object.
    R = Matrix.Rotation(-pi / 2, 4, "X")
    for obj in list(s.scene.objects):
        group = obj.get("group")
        M = obj.matrix_basis.copy()
        if group == "axis":
            M = Matrix.Translation((-gap, 0, 0)) @ M
            if right:
                M = Matrix.Rotation(pi, 4, "Z") @ M
        if group == "hoop":
            M = Matrix.Translation((dx + 19 if spread else dx, 0, 0)) @ M
        obj.data.transform(R @ M)
        obj.matrix_basis = Matrix.Identity(4)
    if glb:
        return
    surface = s.mat("Workbench", (0.121, 0.114, 0.098), 0.62, grain=0.039, scale=8)
    s.box("Bench", (0, -4, 0), (1350, 8, 1350), surface)
    s.box("Wall", (0, 220, -222), (1250, 600, 8), m["resin"])
    for p, w, h, u, col in [
        ((-78, 112, 98), 93, 135, 71000, (1, 0.87, 0.72)),
        ((70, 97, 67), 73, 73, 49100, (0.85, 0.935, 1.0)),
        ((121, 105, -45), 28, 152, 45000, (0.98, 0.91, 0.81)),
        ((-37, 165, -111), 32, 96, 143000, (0.85, 0.92, 1.0)),
        ((8, 268, 100), 77, 105, 116000, (1, 0.96, 0.85)),
    ]:
        s.panel(p, w, h, u, col, target=(0, 54, 0))
    if measure:
        s.camera((0, 40, 362), (0, 40, 17.52), 29, 1.966)
    elif spread:
        s.camera((92, 110, 189), (-1, 39, 0), 101, 1.47, stop=20)
    elif s.view == "wide":
        s.camera((163, 161, 422), (0, 103, -2.0), 258, 0.77, stop=13)
    else:
        s.camera((85, 77, 161), (-3, 30, 0), 96, 1.28, stop=18)
