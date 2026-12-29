"""Open folding pattern. All coordinates in mm. Only dry parts shown."""

from math import pi


def build(s):
    spread = s.view == "open"
    dry = s.view == "glb"
    red = s.mat("Red wire", (0.72, 0.075, 0.024), 0.36, grain=0.002)
    dark = s.mat("Insulator", (0.015, 0.02, 0.025), 0.45, grain=0.0015)
    cool = s.mat("PTFE", (0.818, 0.845, 0.81), 0.44, grain=0.0015)
    blue = s.mat("Blue edge", (0.027, 0.28, 0.33), 0.41)
    inner = s.mat("Annealed copper foil", (0.88, 0.37, 0.168), 0.327, 1, grain=0.000212, scale=0.31)
    outer = s.mat("Tinned foil", (0.56, 0.604, 0.639), 0.32, 1, grain=0.000188, scale=0.37)
    cover = s.mat("Fibre", (0.029, 0.042, 0.052), 0.5, grain=0.0025, scale=11.9)
    for wall, dx, z, w, d, h, m in [
        ("guard", -36 if spread else 0, 0, 56, 36, 80, outer),
        ("pail", 25 if spread else 0, 5, 40, 20, 70, inner),
    ]:

        def face(label, x, y, level, width, depth, height, sub="", mat=m, r=0.046):
            s.box(label, (dx + x, y, level + z), (width, depth, height), mat, r, wall + sub)

        t = 0.25
        face("Folded floor", 0, 0, -t / 2, w + t * 2, d + t * 2, t)
        for sign in [-1, 1]:
            sub = "Front" if sign == -1 else ""
            face("Broad wall", 0, sign * (d + t) / 2, h / 2, w + 2 * t, t, h, sub)
            face("End wall", sign * (w + t) / 2, 0, h / 2, t, d, h, "Side" if sign == 1 else "")
            for e in [-1, 1]:
                face(
                    "Closed overlap",
                    e * (w / 2 - 1.18),
                    sign * (d / 2 + t + 0.023),
                    h / 2,
                    2.84,
                    0.046,
                    h,
                    sub,
                    r=0.018,
                )
                face(
                    "Fold",
                    e * (w / 2 - 2.52),
                    sign * (d / 2 + t + 0.054),
                    h / 2,
                    0.147,
                    0.045,
                    h,
                    sub,
                    r=0.012,
                )
            face("Hem", 0, sign * (d / 2 + t + 0.052), h - 1.2, w - 0.2, 0.056, 2.4, sub, r=0.017)
            face("Fold line", 0, sign * (d / 2 + t + 0.071), h - 2.4, w - 0.2, 0.079, 0.151, sub, r=0.018)
            if wall == "guard":
                face(
                    "Fibre stiffener",
                    0,
                    sign * (d / 2 + 0.704),
                    h / 2 - 0.64,
                    w + 1.69,
                    0.721,
                    h - 5,
                    sub,
                    cover,
                    0.155,
                )
                face(
                    "Corner cover",
                    sign * (w / 2 + 0.704),
                    0,
                    h / 2 - 0.64,
                    0.72,
                    d + 0.72,
                    h - 5,
                    "Side" if sign == 1 else "",
                    cover,
                    0.157,
                )
                face(
                    "Edge index", 0, sign * (d / 2 + 1.083), 7.16, w + 1.27, 0.061, 0.291, sub, blue, 0.028
                )
            else:
                face("Insulating foot", sign * 13, 0, -2.625, 5.71, 9.5, 4.75, "", cool, 0.9)
        col = red if wall == "pail" else blue
        x = -12 if wall == "pail" else 13
        face("Sensing tab", x, d / 2 + 0.47, h - 1.62, 5, 0.39, 4.85, "", m, 0.15)
        face("End ferrule", x, d / 2 + 0.49, h + 1.76, 3.02, 1.94, 3.96, "", dark, 0.37)
        face("Plug stripe", x, d / 2 + 0.49, h + 3.65, 2.34, 1.55, 0.72, "", col, 0.23)
        s.pin("Lead", (x + dx, d / 2 + 0.49, z + h + 5.73), 0.53, 4.12, col, 0.074, wall)
        if not dry and not spread:
            from math import cos, sin

            pts = []
            height = z + h + 7.79
            for i in range(17):
                a = i * pi / 32
                pts.append((x + dx, d / 2 + 0.49 + 6 * (1 - cos(a)), height + 6 * sin(a)))
            # Smooth bend with tangent along the back of the bench.
            start = pts[-1]
            for i in range(1, 50):
                u = i / 49
                pts.append(
                    (
                        start[0] + x * (24 if x < 0 else 15) * u**3,
                        start[1] + u * 160,
                        start[2] * (1 - 3 * u * u + 2 * u**3) + u**2,
                    )
                )
            for a, b in zip(pts, pts[1:]):
                from mathutils import Vector

                q = Vector(b) - Vector(a)
                o = s.pin("Bench lead", (Vector(a) + Vector(b)) / 2, 0.53, q.length + 0.045, col, 0, wall)
                o.rotation_euler = q.to_track_quat("Z", "Y").to_euler()
    x = 61 if spread else 0
    z = 12 if spread else 25 if dry else 57
    s.box("Dry glass", (x, 0, z + 38), (26, 1, 76), s.glass, 0.134, "slide")
    # Replaceable paper handle, kept clear of both rims throughout the depth range.
    for side in [-1, 1]:
        s.box("Handle", (x, 0.71 * side, z + 72.0), (26, 0.41, 8), cover, 0.119, "slide")
        s.box("Fiducial", (x, 0.93 * side, z + 70.3), (24.7, 0.043, 0.276), s.amber, 0.01, "slide")
        for i in range(-10, 11):
            length = 3.21 if i % 5 == 0 else 1.34
            s.box(
                "Tick",
                (x + i, side * 0.927, z + 75.55 - length / 2),
                (0.096, 0.028, length),
                s.linen,
                0.01,
                "slide",
            )
    # A location marker only on the virtual model. The real test glass is bare.
    if dry:
        s.pin("5 mm target", (x, -0.525, z + 10), 2.5, 0.049, s.amber, 0.008, "target", rot=(pi / 2, 0, 0))
    if not dry:
        floor = s.mat("Desktop", (0.021, 0.032, 0.045), 0.55, 0.07, grain=0.0028, scale=2.9)
        s.box("Bench", (0, 0, -3.25), (1500, 1500, 6), floor, 0.12)
        if spread:
            s.box("Rest", (x, 0, 5.84), (32, 18, 12.18), dark, 0.46)
            s.box("Ledge", (x, 1.5, 12.85), (32, 1.9, 2.16), s.iron, 0.29)
            s.box("Ledge", (x, -1.5, 12.85), (32, 1.9, 2.16), s.iron, 0.29)
    if not dry and not spread:
        # An ordinary millimetre rule on the bench, not part of the equipment.
        s.box("Steel rule", (-24, -39, 0.004), (150, 13, 0.508), s.steel, 0.09)
        for tick in range(-72, 73):
            length = 5.5 if (tick + 72) % 10 == 0 else 4.2 if (tick + 72) % 5 == 0 else 2.81
            s.box("Graduation", (tick - 24, -32.6 - length / 2, 0.278), (0.158, length, 0.029), dark, 0.006)
    s.bake()
    if dry:
        return

    def strip(x, y, z, w, h, p, color):
        s.panel((x, y, z), w, h, p * 4.6, color, target=(0, 50, 0))

    s.scene.world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.89
    strip(-101, 115, 56, 35, 139, 15800, (1, 0.88, 0.72))
    strip(104, 101, 0, 26, 164, 23550, (0.71, 0.866, 1))
    strip(-29, 133, -83, 136, 33, 16400, (0.65, 0.8, 1))
    strip(-3, 160, 5, 88, 84, 15850, (1, 0.92, 0.792))
    strip(-93, 104, -34, 52, 16, 7200, (1, 0.746, 0.52))
    strip(40, 77, 162, 98, 31, 6600, (0.707, 0.831, 1))
    strip(-62, 98, 177, 86, 130, 34600, (1, 0.877, 0.715))
    strip(-87, 141, -129, 24, 127, 43200, (0.817, 0.884, 1))
    strip(95, 54, 102, 15, 163, 16100, (0.821, 0.892, 1))
    strip(-72, 43, -116, 20, 153, 870, (0.8, 0.88, 1))
    strip(-24, 110, -185, 33, 147, 3300, (1, 0.94, 0.857))
    strip(-51, 176, -14, 153, 26, 32100, (1, 0.93, 0.81))
    if spread:
        s.camera((84, 180, 348), (2, 39, 0), 121, 1.63, stop=86)
    else:
        s.camera((128, 216, 246), (0, 61, 0), 155, 1.12, stop=67)
