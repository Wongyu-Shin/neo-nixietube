"""1:1 atmospheric optical alignment fixture. Board outer faces x=±8.6.
Use millimetre coordinates (x, height, depth towards the viewer)."""

from math import sin, cos, radians
from setrelay import receiver


def build(s):
    plan = s.read("dry")
    card = s.mat("Uncoated card", (0.63, 0.545, 0.412), 0.84, grain=0.04, scale=15)
    mask = s.mat("Black card", (0.043, 0.046, 0.05), 0.81, grain=0.03, scale=14)
    white = s.mat("Tracing paper", (0.65, 0.605, 0.536), 0.78, grain=0.018, scale=23)
    face = s.mat("First surface film", (0.83, 0.847, 0.872), 0.08, 0.993)
    brass = s.mat("Paper backing", (0.36, 0.135, 0.047), 0.77, grain=0.021, scale=22)
    vertical = s.view == "glb"
    apart = s.view == "parts"
    group = s.state
    # Left and right side patterns. Inner clear spacing is 16 mm.
    for sign in (-1, 1):
        if apart and sign == 1:
            continue
        x = sign * (8.3 + (14 if apart else 0))
        s.box("Side gauge", (x, 54.0, -9.5), (0.6, 108, 61), card, 0.045, "cheek", sign)
    s.box("Base", (0.0, -1.2, -10.0), (35.0, 2.4, 72.0), card, 0.15, "table")
    a = radians(20.3)
    ax, az = sin(a), cos(a)

    # Two thin black masks. Front position y=−23.4, height 75.
    def plane(name, x, b, t, width, thick, length, mat, g="masks", key=None):
        pos = (x, 75.0 + ax * b + t * az, -23.4 + az * b - t * ax)
        o = s.box(name, pos, (width, thick, length), mat, min(thick * 0.15, 0.029), g, key)
        o.rotation_euler.x = -a
        return o

    for n in (0, 1):
        for sign in (-1, 1):
            plane("Short edge", 0.0, sign * 4.1, 26.0 * n, 16.0, 0.09, 7.8, mask, "masks", n)
            plane("Long edge", sign * 4.3, 0.0, 26.0 * n, 7.4, 0.09, 0.4, mask, "masks", n)
    for sign in (-1, 1):
        plane("Stop", 0.0, sign * 7.65, 13.0, 15.96, 25.9, 0.62, brass if sign < 0 else mask, "channel")
    for sign in (-1, 1):
        s.box("Edge of screen", (sign * 6.5, 57.0, 12.78), (3.0, 60.0, 0.45), white, 0.046, "edge")
        for j in range(61):
            w = 2.3 if j % 10 == 0 else 1.4 if j % 5 == 0 else 0.74
            s.box("Tick", (sign * (5.0 + w / 2), 27 + j, 13.016), (w, 0.11, 0.012), mask, 0.0, "edge")
    s.box("Translucent card", (0.0, 57.0, 12.955), (10.0, 60.0, 0.086), white, 0.009, "pupil")
    receiver(s)
    for i, r in enumerate(plan):
        if not vertical and group != i:
            continue
        if vertical and i:
            continue
        angle = radians(r["tilt"])
        for depth, h, mat, g in [(0.035, 0.07, face, "Reflector"), (0.52, 0.9, brass, "Carrier")]:
            o = s.box(
                g,
                (0.0, r["z"] - depth * cos(angle), depth * sin(angle)),
                (15.99, h, 20.0),
                mat,
                0.015,
                "film",
            )
            o.rotation_euler.x = -angle
    if vertical:
        return
    s.box("Desktop", (0.0, -5.4, 0.0), (1200, 6.0, 1100), s.mat("Counter", (0.087, 0.08, 0.067), 0.7))
    s.box("Wall", (0, 90.0, -235.0), (1200.0, 290.0, 12.0), mask)
    for pos, w, h, watts, color in [
        ((69.0, 84.0, 110.0), 120.0, 135.0, 142000, (1, 0.882, 0.764)),
        ((-85.0, 66.0, 52.0), 60.0, 137.0, 76000, (0.86, 0.9, 1)),
        ((-24.0, 162.0, -53.0), 45.0, 98.0, 137000, (1, 0.938, 0.85)),
        ((5.0, 70.0, 97.0), 14.0, 105.0, 5800, (1, 0.89, 0.86)),
    ]:
        s.panel(pos, w, h, watts, color, target=(0, 55, -7))
    if apart:
        s.camera((180.0, 103.0, 112.0), (0.0, 54.0, -10.0), 139.0, 0.96)
    elif s.view == "source":
        s.camera((52.0, 123.0, -114.0), (0.0, 93.0, -31.0), 41.0, 1.3)
    elif s.view == "head":
        s.camera((0.0, 57.0, 244.0), (0.0, 57.0, 0.0), 70.0, 0.51)
    else:
        s.camera((40.0, 93.0, 182.0), (0.0, 55.0, -7.0), 139.0, 0.82)
    # Fixed exposure between both measurement positions.
    k = 0.011 if apart else 0.00020
    for o in list(s.scene.objects):
        if o.type == "LIGHT":
            o.data.energy *= k
    s.scene.world.node_tree.nodes["Background"].inputs["Strength"].default_value *= k
    s.scene.view_settings.exposure = 6.0 if apart else 11.75
