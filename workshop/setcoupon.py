"""Outside-only, removable charge collectors. Dimensions in mm.

The liquid is a surface of revolution from the same body as contactbench.
The supports just show how to hold the outer rims. Their dielectric and
the leads are outside the electrostatic reference problem.
"""

from math import sin, cos, radians
from setrod import ring_arc


def wafer(s, group, z, glass, n):
    section = [
        (0, z),
        (11.9, z),
        (12.23, z),
        *ring_arc(12.23, z + 0.27, 0.27, -85, 0),
        (12.5, z + 2.91),
        *ring_arc(12.23, z + 3.03, 0.27, 0, 90),
        (11.95, z + 3.3),
        (0, z + 3.3),
    ]
    return s.turn("Bare on the inside " + group, section, glass, steps=n, group=group)


def edge(s, name, group, z, sign, angle, m, detail):
    # Insulating jaws on the rear edge. Each embraces the bevel only.
    a = radians(angle)
    v = []
    N = 40
    shape = [
        (11.5, -1.98),
        (13.45, -1.98),
        (13.45, 1.98),
        (11.5, 1.98),
        (11.5, 1.717),
        (12.55, 1.717),
        (12.55, -1.717),
        (11.5, -1.717),
    ]
    n = len(shape)
    for i in range(N + 1):
        theta = a + radians(-24 + 48 * i / N)
        v.extend((r * cos(theta), r * sin(theta), z + h) for r, h in shape)
    faces = []
    for i in range(N):
        for j in range(n):
            k = (j + 1) % n
            faces.append((i * n + j, (i + 1) * n + j, (i + 1) * n + k, i * n + k))
    faces.extend([tuple(range(n)), tuple(range(N * n, (N + 1) * n))[::-1]])
    s.mesh("Back jaw " + name, v, faces, m, 0.072, group)

    def branch(label, d, y, h, w, t, u, material, bevel=0.08):
        o = s.box(
            label,
            (d * cos(a) - y * sin(a), d * sin(a) + y * cos(a), z + h),
            (w, t, u),
            material,
            bevel,
            group,
        )
        o.rotation_euler.z = a

    branch("Jaw tab", 15.35, 0, 0, 4.4, 4.8, 3.24, m, 0.25)
    branch("Finger", 19.55, 0, 0, 4.5, 3.1, 1.78, m, 0.18)
    branch("Trace", 16.12, 0, sign * 1.63, 0.34, 3.95, 0.029, detail, 0.006)
    if s.view != "glb":
        branch("PEEK mount", 21.9, 0, (-3.95 - z + 1.3) / 2, 4.65, 5.28, z + 3.95 + 1.3, m, 0.25)
        branch("Keyline", 21.9, 0, 1.307, 0.4, 3.04, 0.022, detail, 0.007)
        x, y = 21.9 * cos(a), 21.9 * sin(a)
        s.pin("Mount screw", (x, y, z + 1.41), 1.16, 0.30, s.iron, 0.09, group)
        branch("Hex", 21.9, 0, 1.57, 0.32, 1.10, 0.035, s.black, 0.012)
    # Dry-side contact tab. No metal on the bevel or the inner surface.
    branch("Collector tab", 10.45, 0, sign * 1.77, 2.27, 0.79, 0.13, s.copper, 0.045)
    branch("Junction", 11.04, 0, sign * 1.945, 1.08, 1.04, 0.36, m, 0.09)
    branch("Lead", 15.02, 0, sign * 2.12, 7.85, 0.42, 0.33, detail, 0.118)
    for i in [-1, 1]:
        x, y = 14.43 * cos(a) - i * 1.25 * sin(a), 14.43 * sin(a) + i * 1.25 * cos(a)
        s.pin("Clamp screw", (x, y, z + sign * 1.646), 0.478, 0.163, s.steel, 0.027, group)
        branch("Slot", 14.43, i * 1.25, sign * 1.732, 0.09, 0.67, 0.014, s.black, 0.003)


def assembly(s):
    show = s.view == "open"
    n = 104 if s.view == "glb" else 356
    d = s.read("contactBench")["shapes"][0]
    h = d["height"]
    joined = s.view in ("pressed", "leaving")
    if joined:
        series = s.read("contactPath")[0]["frames"]
        state = [f for f in series if f["stage"] == 0][-1] if s.view == "pressed" else series[-1]
    upper = state["h"] if joined else h + 2 + (6 if show else 0)
    lower = -3.3
    g = s.mat("Borosilicate", (0.993, 0.999, 0.998), 0.016, ior=1.472)
    metal = s.mat("Liquid metal", (0.79, 0.806, 0.829), 0.06, 1)
    foil = s.mat("Rolled copper", (0.92, 0.447, 0.24), 0.315, 1, grain=0.0013, scale=23)
    jaw = s.mat("PEEK graphite", (0.021, 0.024, 0.028), 0.42, 0.06, grain=0.004, scale=16)
    blue = s.mat("Blue ink", (0.013, 0.292, 0.359), 0.39)
    wafer(s, "upper", upper, g, n)
    wafer(s, "lower", lower, g, n)
    drop = [(0, 0.001), (d["foot"] - 0.008, 0.001), *[(r, y + 0.001) for r, y in d["profile"][::-1]]]
    if joined:
        shape = state["shape"]
        edge_profile = [(r, 0.001 + (upper - 0.002) * i / (len(shape) - 1)) for i, r in enumerate(shape)]
        drop = [(0, 0.001), *edge_profile, (0, upper - 0.001)]
    s.turn("Young Laplace 1 g", drop, metal, steps=n, group="alloy")
    for top, level, name, sign, a, detail in [
        (True, upper, "head", 1, 149, s.amber),
        (False, lower, "base", -1, 36, blue),
    ]:
        z = level + (3.3 if top else 0) + sign * (3.5 if show else 0)
        inn = 4.5
        thick = 0.045
        low = z + sign * 0.004
        high = low + sign * thick
        profile = [(inn, low), (12.5, low), (12.5, high), (inn, high)]
        s.turn(
            "Upper 9 mm window" if top else "Lower 9 mm window",
            profile[::sign],
            foil,
            steps=n,
            group=name,
            smooth=False,
        )
        if not show and not joined and s.view != "gap":
            edge(s, name, "jaw" + name, level + 1.65, sign, a, jaw, detail)
    if s.view != "glb":
        floor = s.mat("Petroleum enamel", (0.016, 0.026, 0.039), 0.51, 0.11, grain=0.007, scale=9)
        s.box("Desk", (0, 0, lower - (10 if show else 2.9)), (500, 500, 4.5), floor, 0.17)

        if not show and not joined and s.view != "gap":
            # Linear fiducial. One short tick per mm.
            s.box("Front index", (0, -14.15, -3.96), (33, 2.35, 0.08), s.iron, 0.035)
            for i in range(-15, 16):
                length = 1.45 if i % 5 == 0 else 0.74
                s.box(
                    "Index",
                    (i, -13.07 - length / 2, -3.911),
                    (0.065, length, 0.012),
                    s.linen if i % 5 else s.amber,
                    0.005,
                )


def light(s):
    s.scene.world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.37
    s.panel((-33, 18, 16), 11, 38, 1620, (1, 0.906, 0.802))
    s.panel((9, 24, -25), 24, 11, 2070, (0.64, 0.808, 1))
    s.panel((27, 9, 16), 4, 33, 1120, (0.76, 0.88, 1))
    s.panel((36, 9, 16), 1.9, 31, 590, (0.72, 0.82, 1))
    s.panel((-7, 4, -33), 23, 5, 1230, (1, 0.812, 0.66))
    s.panel((-8, 49, 4), 47, 30, 1280, (1, 0.926, 0.837), glossy=False)
    s.panel((-2, 8, -30), 27, 32, 705, (0.6, 0.86, 1))
    s.panel((7, 1.9, 39), 21, 1.5, 360, (0.82, 0.9, 1))
    if s.view == "aperture":
        s.camera((1, 90, 6), (0, 3, 0), 29.9, 1.20, stop=84)
    elif s.view in ("pressed", "leaving"):
        s.camera((-7, 3.7, 67), (0, 2.48, 0), 8.7, 1.66, stop=52)
    elif s.view == "gap":
        s.camera((-12, 5.8, 65), (0, 3, 0), 10.68, 1.73, stop=64)
    elif s.view == "open":
        s.camera((-28, 50, 96), (0, 5.9, 0), 39.15, 1.07, stop=42)
    else:
        s.camera((12, 13.5, 94), (0, 2.84, 0), 23.1, 1.5, stop=68)


def build(s):
    assembly(s)
    s.bake()
    if s.view != "glb":
        light(s)
