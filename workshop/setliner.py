"""Dry collar and two paper inserts. Use the same neutral radii and artwork as lineprint."""

from math import pi, cos, sin, floor
from mathutils import Matrix
from linsize import BORE, PAPER, SHELL, STRIP, HIGH, LOW


def ribbon(s, name, papers, c, length, radius, start, h, inside):
    paper, edge = papers
    # Split faces at every printed edge; the ink and substrate share a surface.
    steps = round(length * (2.6 if s.view == "glb" else 6))
    u = {i * length / steps for i in range(steps + 1)} | {0.7, length - 0.7}
    for j in range(1, int(length) + 1):
        if length - j >= 0.6:
            u |= {j - 0.08, j + 0.08}
    u = sorted(u)
    v = [0, 0.4, 1.25, 2.6, h - 2.9, h - 0.7, h]
    n = len(v)
    points = []
    faces = []
    marks = []
    smooth = []
    for x in u:
        angle = start + x / radius
        for half in (-0.5, 0.5):
            r = radius + PAPER * half
            for z in v:
                points.append((r * cos(angle), r * sin(angle), z))
    for i, (left, right) in enumerate(zip(u, u[1:])):
        a = 2 * i * n
        b = a + 2 * n
        x = 0.5 * (left + right)
        j = floor(x + 0.5)
        for y in range(n - 1):
            m, next_column = a + y, b + y
            f = len(faces)
            faces.extend(
                (
                    (m, m + 1, next_column + 1, next_column),
                    (m + n, next_column + n, next_column + n + 1, m + n + 1),
                )
            )
            smooth.extend((f, f + 1))
            if (y == 4 and 0.7 < x < length - 0.7) or (
                0 < j <= length - 0.6 and abs(x - j) < 0.08 and (y == 1 or (y == 2 and j % 5 == 0))
            ):
                marks.append(f + int(not inside))
        faces.extend(((a, b, b + n, a + n), (a + n - 1, a + 2 * n - 1, b + 2 * n - 1, b + n - 1)))
    for t in range(n - 1):
        faces.append((t, t + n, t + n + 1, t + 1))
        next_column = (len(u) - 1) * 2 * n + t
        faces.append((next_column, next_column + 1, next_column + n + 1, next_column + n))
    obj = s.mesh(name, points, faces, paper, group="insert" if inside else "shell")
    obj.data.materials.append(c)
    obj.data.materials.append(edge)
    for poly in obj.data.polygons:
        poly.material_index = 2
    for f in smooth:
        obj.data.polygons[f].material_index = 0
    for f in marks:
        obj.data.polygons[f].material_index = 1


def sample(s, c, origin, angle):
    x, y = origin

    def place(a, b, z, length, width, h, mat):
        ob = s.box(
            "Paper strip",
            (x + a * cos(angle) - b * sin(angle), y + a * sin(angle) + b * cos(angle), z),
            (length, width, h),
            mat,
            0,
        )
        ob.rotation_euler[2] = angle

    place(0, 0, 0.05, STRIP, LOW, 0.1, c[0])
    place(0, LOW * 0.5 - 1.8, 0.102, STRIP - 1.4, 2.2, 0.004, c[1])
    for j in range(1, int(STRIP) + 1):
        if STRIP - j >= 0.6:
            span = 2.2 if not j % 5 else 0.85
            place(j - STRIP * 0.5, -LOW * 0.5 + 0.4 + span * 0.5, 0.102, 0.16, span, 0.004, c[1])


def build(s):
    white = s.mat("Cotton stock", (0.825, 0.79, 0.71), 0.78, grain=0.000014, scale=15)
    edge = s.mat("Cut fibres", (0.639, 0.557, 0.426), 0.86, grain=0.000008, scale=21)
    iron = s.mat("Prussian blue", (0.046, 0.086, 0.132), 0.62, grain=0.000003, scale=11)
    burnt = s.mat("Persimmon", (0.64, 0.089, 0.025), 0.63, grain=0.000003, scale=11)
    pine = s.mat("Viridian", (0.006, 0.173, 0.164), 0.62, grain=0.000003, scale=11)
    r = (BORE - PAPER) * 0.5
    # The hairline at the outer butt joint avoids duplicate caps.
    ribbon(s, "Collar", (white, edge), iron, SHELL - 0.008, (BORE + PAPER) * 0.5, 1.18, HIGH, False)
    for i, paint in enumerate((burnt, pine)):
        ribbon(
            s,
            "Half " + str(i + 1),
            (white, edge),
            paint,
            STRIP,
            r,
            0.42 + (pi - STRIP / r) * 0.5 + i * pi,
            LOW,
            True,
        )
    if s.view != "glb":
        sample(s, (white, pine), (4, -24), 0.22)
        sample(s, (white, burnt), (-4, 25), 0.21)
        mat = s.mat("Drafting mat", (0.041, 0.073, 0.077), 0.76, grain=0.000044, scale=6)
        line = s.mat("Faded division", (0.084, 0.145, 0.153), 0.87)
        s.box("Backing", (0, 0, -1.05), (520, 510, 2.09), mat, 0)
        for i in range(-12, 13):
            a = i * 5 + 0.4
            t = 0.11 if i % 5 == 0 else 0.043
            s.box("Guide", (a, 0, -0.003), (t, 150, 0.004), line, 0)
            s.box("Guide", (0, a, -0.0025), (150, t, 0.004), line, 0)
    rotation = Matrix.Rotation(-pi / 2, 4, "X")
    for obj in list(s.scene.objects):
        obj.data.transform(rotation @ obj.matrix_basis)
        obj.matrix_basis = Matrix.Identity(4)
    if s.view == "glb":
        return
    s.scene.view_settings.exposure = 2.9
    s.panel((-65, 51, -27), 8, 12, 14400, (1, 0.797, 0.589), target=(0, 7, 0))
    s.panel((53, 53, 45), 62, 50, 5010, (0.757, 0.865, 1), target=(0, 7, 0))
    s.panel((-48, 25, 57), 23, 35, 2860, (1, 0.922, 0.85), target=(0, 7, 0))
    if s.view == "full":
        s.camera((-43, 94, 34), (0, 6.8, 1), 45, 0.96, stop=55)
    else:
        s.camera((-21, 76, 22), (11.75, 7.8, -5.22), 12.5, 1.49, stop=87)
