"""Full-size paper study. The glass neck, pressure shell and cap are not modelled."""

from math import pi, cos, sin
from mathutils import Matrix
from bottlesize import DIMS, THROAT, CARD, T, BOTTOM, SLOT, TOP, printing, length


def sleeve(s, i, paper, cut, paint, origin):
    d, h = DIMS[i]
    L = length(d)
    r = (d - T) / 2
    marks = list(printing(i))
    n = 160 if s.view == "glb" else 480
    # Split the neutral surface at each ink boundary. The viewing window
    # and the opening in the template are real holes, with paper edges.
    u = {j * L / n for j in range(1, n)} | {0.012, L - 0.012}
    v = {0, h}
    for x, y, w, height in marks:
        u.update((x, x + w))
        v.update((y, y + height))
    if i == 0:
        u.update(((L - SLOT) / 2, (L + SLOT) / 2))
        v.update((BOTTOM, TOP))
    u, v = sorted(u), sorted(v)
    ox, oy, oz = origin
    points = []
    faces = []
    style = []
    ids = {}

    def point(a, b, side):
        key = (a, b, side)
        if key not in ids:
            angle = (u[a] - L / 2) / r - pi / 2
            radius = r + (side - 0.5) * T
            ids[key] = len(points)
            points.append((ox + radius * cos(angle), oy + radius * sin(angle), oz + v[b]))
        return ids[key]

    def present(a, b):
        if not (0 <= a < len(u) - 1 and 0 <= b < len(v) - 1):
            return False
        if i:
            return True
        x, y = (u[a] + u[a + 1]) / 2, (v[b] + v[b + 1]) / 2
        return not (abs(x - L / 2) < SLOT / 2 and BOTTOM < y < TOP)

    for a, (left, right) in enumerate(zip(u, u[1:])):
        for b, (lo, hi) in enumerate(zip(v, v[1:])):
            if not present(a, b):
                continue
            x, y = (left + right) / 2, (lo + hi) / 2
            pigment = any(cx < x < cx + w and cy < y < cy + k for cx, cy, w, k in marks)
            front = [point(a, b, 1), point(a + 1, b, 1), point(a + 1, b + 1, 1), point(a, b + 1, 1)]
            back = [point(a, b, 0), point(a + 1, b, 0), point(a + 1, b + 1, 0), point(a, b + 1, 0)]
            faces.extend((front, back[::-1]))
            style.extend((int(pigment), 0))
            for j, (da, db) in enumerate(((0, -1), (1, 0), (0, 1), (-1, 0))):
                if not present(a + da, b + db):
                    t = (j + 1) % 4
                    faces.append((front[t], front[j], back[j], back[t]))
                    style.append(2)
    ob = s.mesh(f"Paper {d}", points, faces, paper, group=f"tube{d}")
    ob.data.materials.append(paint)
    ob.data.materials.append(cut)
    for f, k in zip(ob.data.polygons, style):
        f.material_index = k
        f.use_smooth = k < 2


def aperture(s, paper, cut):
    n = 256 if s.view == "glb" else 640
    points = []
    faces = []
    for j in range(n):
        a = 2 * pi * j / n
        x, y = cos(a), sin(a)
        R = CARD / (2 * max(abs(x), abs(y)))
        for z in [100.0, 100.0 + T]:
            for r in [THROAT / 2, R]:
                points.append((r * x, r * y, z))
        b = 4 * j
        t = (b + 4) % (4 * n)
        faces.extend(
            (
                (b, t, t + 1, b + 1),
                (b + 2, b + 3, t + 3, t + 2),
                (t, b, b + 2, t + 2),
                (b + 1, t + 1, t + 3, b + 3),
            )
        )
    ob = s.mesh("Paper opening", points, faces, paper, group="aperture")
    ob.data.materials.append(cut)
    for f in ob.data.polygons:
        f.material_index = int(f.index % 4 > 1)
        f.use_smooth = f.index % 4 == 2


def build(s):
    paper = s.mat("Ivory paper", (0.78, 0.738, 0.655), 0.77, grain=0.000013, scale=15)
    edge = s.mat("Cross section", (0.48, 0.413, 0.329), 0.85, grain=0.000008, scale=20)
    book = s.mat("Anthracite", (0.73, 0.709, 0.634), 0.79, grain=0.000016, scale=14)
    colours = ((0.019, 0.061, 0.11), (0.58, 0.06, 0.018), (0.004, 0.193, 0.174), (0.357, 0.16, 0.022))
    under = s.view == "through"
    locations = ((0, 0, 0), (-52, -11, 0), (0, 0, 51 if under else 0), (49, -17, 0))
    for i, c in enumerate(colours):
        paint = s.mat("Ink" + str(i), c, 0.65, grain=0.000004, scale=15)
        sleeve(s, i, paper, edge, paint, locations[i])
    aperture(s, book, edge)
    if s.view != "glb":
        pad = s.mat("Desk", (0.025, 0.057, 0.064), 0.69, grain=0.000061, scale=6)
        line = s.mat("Ruling", (0.068, 0.137, 0.151), 0.81)
        s.box("Pad", (0, 0, -1.02), (1200, 1200, 2.02), pad, 0)
        for j in range(-60, 61):
            a = j * 5 + 0.4
            w = 0.15 if j % 5 == 0 else 0.052
            s.box("Line", (a, 0, -0.006), (w, 680, 0.005), line, 0)
            s.box("Line", (0, a, -0.0055), (680, w, 0.005), line, 0)
    rot = Matrix.Rotation(-pi / 2, 4, "X")
    for ob in list(s.scene.objects):
        ob.data.transform(rot @ ob.matrix_basis)
        ob.matrix_basis = Matrix.Identity(4)
    if s.view == "glb":
        return
    s.scene.view_settings.exposure = 2.82
    target = (0, 65, 0)
    s.panel((-142, 178, 132), 92, 124, 58600, (1, 0.896, 0.768), target=target)
    s.panel((138, 142, 94), 135, 144, 29900, (0.761, 0.894, 1), target=target)
    s.panel((48, 221, -161), 45, 147, 82400, (1, 0.754, 0.502), target=target)
    s.panel((4, 27, 105), 164, 76, 3700, (1, 0.88, 0.788), target=(0, 28, 0))
    if under:
        s.camera((-24, 208, 42), (0, 102, 0), 42, 1.31, roll=14, stop=66)
    else:
        s.camera((46, 145, 268), (-3, 47, 4), 151, 1.17, stop=29)
