"""Side-on optical gauge for millimetre-scale induction tests."""

from setcolumn import circuit, rounded


def stand(s, m):
    moving = s.view == "track"
    dx = s.state * 0.001 if moving else 0.0
    turns = [
        (rounded(16.0, 14.0, 2.0, (k - 2.5) * 0.6 + dx, 13.0, steps=10 if s.view == "glb" else 26), True)
        for k in range(6)
    ]
    circuit(s, "Copper balancer", turns, 0.269, m["winding"], "float", 0, sides=12)
    for j in (-1, 1):
        # Fixed scales held at the same depth as the moving label.
        u = 5.0 * j
        s.box("Fixed white", (u, -7.34, 13.0), (3.6, 0.1, 4.0), s.linen, 0.015, "scale")
        s.box("Fixed scale", (u, -7.396, 13.0), (0.35, 0.012, 2.8), m["mark"], 0.003, "scale")
        s.box("Movable white", (dx, 7.34 * j, 13.0), (3.6, 0.1, 4.0), s.linen, 0.015, "float")
        s.box("Movable index", (dx, 7.396 * j, 13.0), (0.35, 0.012, 2.8), m["mark"], 0.003, "float")
        s.box("Gauge support", (j * 19.8, -7.0, 13.0), (31.0, 0.56, 3.6), m["slate"], 0.06, "scale")
        s.box("Gauge feet", (j * 34.3, -7.0, -8.5), (2.0, 2.0, 39.0), m["slate"], 0.12, "scale")
        s.box("Outrigger", (j * 38.6, -7, -26.45), (12.0, 18.0, 3.1), m["slate"], 0.24, "scale")
        circuit(
            s,
            "Twin suspension",
            [([(dx, 4.5 * j, 21.25), (0.0, 4.5 * j, 621.25)], False)],
            0.048,
            s.linen,
            "thread",
            0,
        )
    s.box("Joint", (dx, 0, 21.385), (3.5, 0.87, 0.214), s.steel, 0.04, "float")
    s.box("Hanger", (0.0, 0.0, 623.5), (10.0, 25.0, 4.5), m["nut"], 0.45, "hanger")


def camera(s):
    s.panel((18.0, 46.0, 96.0), 66.0, 68.0, 42000, (0.95, 0.978, 1.0), target=(0, 12.0, 7.0))
    if s.view == "track":
        s.camera((0.0, 13.0, 205.0), (0.0, 13.0, 7.396), 6.25, 2.24, stop=18)
    else:
        s.camera((36.0, 40.0, 155.0), (0.0, 2.0, -1.0), 72.0, 1.46, stop=24)
