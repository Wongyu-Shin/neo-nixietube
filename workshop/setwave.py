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
        if s.kind != "beat":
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

    if s.kind == "beat":
        pod = s.read("pod")["profiles"]
        m["glaze"] = s.mat("Juniper glaze", (0.023, 0.093, 0.085), 0.248, grain=0.005, scale=9)
        clay = s.mat("Unglazed band", (0.597, 0.24, 0.076), 0.438, grain=0.012, scale=16)
        cross = s.mat("Section face", (0.212, 0.246, 0.22), 0.43)
        split = s.view == "section" or glb
        for part in ("base", "lid"):
            profile = pod[part]
            n = len(profile)
            if split:
                obj = ring(part, profile, "glaze", "body")
            else:
                obj = s.turn(part, profile, m["glaze"], steps=224, group="body")
            obj.data.materials.append(clay)
            obj.data.materials.append(m["carbon"])
            obj.data.materials.append(cross)
            for f in obj.data.polygons:
                k = f.index % n
                if split and f.index >= steps * n:
                    f.material_index = 3
                    continue
                r, h = profile[k]
                r1, h1 = profile[(k + 1) % n]
                f.use_smooth = abs(h1 - h) > 0.02
                if part == "base":
                    if 1.89 <= h <= 3 and 1.89 <= h1 <= 3 and r >= 33:
                        f.material_index = 1
                    elif max(h, h1) <= -11.24:
                        f.material_index = 2
        if split:
            coil = s.read("induction")["coil"]
            inner, low = coil["inner"], coil["top"] - coil["pitch"] * coil["turns"]
            top = coil["top"]
            ring(
                "Former",
                [
                    (11.55, 12.9),
                    (23.15, 12.9),
                    (23.15, low),
                    (inner, low),
                    (inner, top),
                    (23.15, top),
                    (23.15, 17.1),
                    (11.55, 17.1),
                ],
                "linen",
                "drive",
            )
            winding(coil, "drive", 0.0)
        for j in range(2 if glb else s.state // 60):
            z = -2 - 2 * j
            profile = [(0, z - 2), (11.25, z - 2), (11.25, z), (0, z)]
            if split:
                ring("Lift", profile, "resin", "lift" + str(j + 1))
            else:
                s.turn("Lift", profile, m["resin"], group="lift" + str(j + 1), smooth=False)
        if glb:
            for o in list(s.scene.objects):
                if o.get("group") not in ("drive", "body", "lift1", "lift2"):
                    continue
                other = o.copy()
                other.data = o.data.copy()
                other.rotation_euler.z = pi
                other["group"] = "front" + o.get("group")
                s.scene.collection.objects.link(other)
        return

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
