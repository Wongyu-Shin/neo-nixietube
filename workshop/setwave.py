"""A half section through the external magnetic controls, never the glass."""

from math import cos, sin, pi


def cut(s, m):
    glb = s.view == "glb"
    data = s.read("ripple")
    separate = s.view == "spread"
    steps = 48 if glb else 140

    def ring(name, profile, mat, tag):
        verts = []
        faces = []
        for j in range(steps + 1):
            a = pi * j / steps
            verts.extend([(r * cos(a), r * sin(a), z) for r, z in profile])
            if j == 0:
                continue
            length = len(profile)
            for k in range(length):
                n = (j - 1) * length + k
                n1 = (j - 1) * length + (k + 1) % length
                faces.append((n, n + length, n1 + length, n1))
        faces.append(list(range(length)))
        faces.append([len(verts) - 1 - j for j in range(length)])
        obj = s.mesh(name, verts, faces, m[mat], group=tag)
        for face in list(obj.data.polygons)[:-2]:
            i = face.index % length
            face.use_smooth = abs(profile[i][1] - profile[(i + 1) % length][1]) > 0.1
        return obj

    def hoop(name, lo, hi, z0, z1, mat, tag):
        return ring(name, [(lo, z0), (hi, z0), (hi, z1), (lo, z1)], mat, tag)

    def winding(q, name, delta):
        layers = q["layers"]
        turns = q["turns"]
        a = q["inner"]
        p = q["pitch"]
        b = a + layers * p
        z = q["top"] + delta
        y = z - turns * p
        # A channel section opens toward the outside. The crossing returns
        # and terminations are not dimensioned in this optical envelope.
        ring(
            "Former",
            [
                (a - 0.48, y - 0.4),
                (b + 0.38, y - 0.4),
                (b + 0.38, y),
                (a, y),
                (a, z),
                (b + 0.38, z),
                (b + 0.38, z + 0.4),
                (a - 0.48, z + 0.4),
            ],
            "linen",
            name,
        )
        detail = 5 if glb else 12
        length = 26 if glb else 96
        count = length + 1
        points = []
        faces = []
        for i in range(layers):
            mid = a + (i + 0.5) * p
            for j in range(turns):
                h = z - (j + 0.5) * p
                # Internal turns show their cross sections at each exposed end.
                if glb and i not in [0, layers - 1] and j not in [0, turns - 1]:
                    rows = [[0, 0.08], [pi - 0.08, pi]]
                else:
                    rows = [[pi * n / length for n in range(count)]]
                for angles in rows:
                    pos = len(points)
                    for k, t in enumerate(angles):
                        for v in range(detail):
                            alpha = 2 * pi * v / detail
                            r = mid + 0.272 * cos(alpha)
                            points.append((r * cos(t), r * sin(t), h + 0.272 * sin(alpha)))
                            if k:
                                n = pos + detail * (k - 1) + v
                                n1 = pos + detail * (k - 1) + (v + 1) % detail
                                faces.append([n, n + detail, n1 + detail, n1])
                    faces.extend(
                        [[pos + i for i in range(detail)], [len(points) - 1 - i for i in range(detail)]]
                    )
        o = s.mesh("Conductors", points, faces, m["winding"], group=name)
        for face in o.data.polygons:
            face.use_smooth = len(face.vertices) == 4
        if glb:
            hoop("Coil core", a + 0.44, b - 0.44, y + 0.44, z - 0.44, "winding", name)

    winding(data["coil1"], "drive", 14.0 if separate else 0.0)
    winding(data["coil2"], "balance", 4.5 if separate else 0.0)
    # Full disk, not a cutaway of the magnet itself.
    q = data["mag"]
    z = q["top"]
    h = q["height"]
    s.pin("Stationary disc", (0.0, 0.0, z - 0.5 * h), q["outer"], h, s.steel, 0.26, "disc")
    if not separate:
        hoop("Rear wall", 30.0, 32.0, -17.0, 17.18, "base", "shell")
        hoop("Datum", 29.9, 32.1, 16.1, 16.8, "ochre", "shell")
        hoop("Cap", 11.39, 30.0, 16.91, 17.18, "liner", "shell")
        hoop("Support", 24.99, 30.0, 8.9, 16.9, "resin", "shell")
        hoop("Bridge", 18.8, 30.0, -5.5, 1.9, "resin", "shell")
        hoop("Bore", 15.17, 15.49, -14.1, -5.5, "carbon", "shell")
        hoop("Back plate", 0.02, 30.0, -17.0, -14.1, "resin", "shell")
        # Clear spacing below the glass. The scale drawing is not a clamp.
        hoop("Gap", 0.01, 15.05, -3.89, -2.32, "resin", "shell")
        hoop("Seat", 0.03, 4.4, -2.30, -2.02, "thread", "shell")
    s.pin("Foot", (0.0, 0.0, -22.5), 32.0, 11.0, m["base"], 0.64, "shell")
