"""Fixtures and proposed luminous envelope. Same corner data as the STEP files."""

from math import pi, sin, cos, radians


def cards(a):
    spec = a.read("wire")
    for j, i in enumerate(spec["order"]):
        z = -2 * j
        for name, x, y, w, h in [
            ("Top", 0, 27, 46, 14),
            ("Bottom", 0, -27, 46, 14),
            ("Fold", -19, 0, 8, 40),
        ]:
            a.box(name + str(i), (x, y, z - 0.7), (w, h, 1), a.card, 0.03, "card", i)
        for side in [-20, 20]:
            a.box(f"Strip-{side}-{i}", (side, 0, z + 0.3), (6, 68, 1), a.card, 0.03, "strip", i)
        a.stroke("Wire" + str(i), spec["rows"][i]["points"], z, 0.2, a.copper, "wire", i)
    a.ring("Window", (0, 0, 0.9), (46, 68), (30, 40), 0.2, a.linen, 0.025, "front")
    if a.view == "glb":
        return
    a.box("Bench", (0, 0, -25), (520, 520, 11.6), a.matte)
    a.studio(1.95)
    a.camera((76, -132, 199), (0, 0, -9), 91, 1.32, roll=9, stop=23)


def banks(a):
    spec = a.read("bank")
    wire = a.read("wire")
    order = spec["order"][-{"bank": 10, "pair": 2, "three": 3, "rim": 10}[a.kind] :]
    n = len(order) - 1
    for i in range(n + 1):
        a.box(
            "Base" + str(i), (0, -32.5, 0.75 - 1.5 * i), (75, 25, 1.1), a.glass, 0.055, "lower", order[i]
        )
    for j in [n, n + 1]:
        a.box("Cap" + str(j), (0, 32.5, 0.75 - 1.5 * j), (75, 25, 1.1), a.glass, 0.055, "upper", 6)
    a.box("Lift", (0, -32.5, 0.75 - n * 1.5 - 1.3), (75, 25, 1.5), a.ceramic, 0.075, "base")
    for j, i in enumerate(order):
        z = -1.5 * j
        a.stroke(f"W{i}", spec["rows"][i]["points"], z, 0.2, a.steel, "wire", i)
        if i == a.state and a.view != "glb":
            line = wire["rows"][i]["ink"]
            a.stroke("Inner", line, z, 0.48, a.volume("Gas", (1, 0.104, 0.003), 7.5), "glow", i)
            a.stroke("Edge", line, z, 0.69, a.volume("Halo", (1, 0.055, 0.001), 1.05), "glow", i)
    if a.kind == "rim":
        a.box("Extra plate", (0, -32.5, 2.25), (75, 25, 1.1), a.glass, 0.055, "lower")
        a.stroke("U anode", a.read("rim")["points"], 1.5, 0.2, a.steel, "anode")
        a.box("Extra rear", (0, 32.5, -15.75), (75, 25, 1.1), a.glass, 0.055, "upper")
        a.box("Extra datum", (0, -32.5, -15.55), (75, 25, 1.5), a.ceramic, 0.075, "base")
        a.stroke(
            "Back anode", [[-x, -y] for x, y in a.read("rim")["points"]], -15.0, 0.2, a.steel, "rear"
        )
    if a.view == "glb":
        return
    offset = -1.5 * n - 1.3 - (1.5 if a.kind == "rim" else 0)
    raw = a.view in ("glass", "ends", "pilot", "wide")
    if not raw:
        # Mask and optical window are visual context, outside the electrode pack.
        a.ring("Frame", (0, 0, 3), (89, 123), (38, 43), 3.3, a.iron, 0.65)
        a.ring("Lip", (0, 0, 4.88), (41.5, 46.5), (38.65, 43.65), 0.48, a.steel, 0.12)
        a.ring("Lip2", (0, 0, 4.9), (47.5, 52.5), (41.5, 46.5), 0.53, a.iron, 0.12)
        for x in (-25.8, 25.8):
            for y in (-22.0, 22.0):
                a.pin("Screw", (x, y, 4.76), 1.78, 0.35, a.steel)
                a.box("Slot", (x, y, 4.94), (2.66, 0.37, 0.04), a.black, 0.01).rotation_euler.z = (
                    x * y * 0.016
                )
        a.box("Viewport", (0, 0, 6.4), (65, 62, 2.4), a.glass, 0.25)
    a.box("Dark surface", (0, 0, offset - 7.5), (600, 600, 15), a.matte if raw else a.black)
    a.studio(1.42 if raw else 0.15)
    if a.view == "hero":
        a.camera((15, -14, 202), (0, 0, -7), 56, 1.25, roll=7, stop=25)
    elif a.view == "glass":
        a.camera((117, -139, 265), (0, 0, offset * 0.55), 126, 1.38, roll=12, stop=21)
    elif a.view == "macro":
        a.camera((34, 11, 170), (0, 0, -9), 37, 1.35, roll=4, stop=28)
    elif a.view == "side":
        a.camera((-84, -24, 210), (0, 0, -8), 49, 1.35, roll=3, stop=23)
    elif a.view == "ends":
        a.camera((35, -81, 72), (-1, -39, offset * 0.5), 60, 1.45, roll=6, stop=26)
    elif a.view == "pilot":
        a.camera((7, 4, 256), (0, 0, -1), 53, 1.15, roll=0, stop=21)
    elif a.view == "wide":
        a.camera((8, 12, 326), (0, 0, offset * 0.5), 127, 1, roll=-6, stop=24)
    else:
        raise ValueError(a.view)
    if a.state >= 0:
        a.halo(0.65)


def build(a):
    if a.kind == "cards":
        cards(a)
    elif a.kind in ("pair", "bank", "three", "rim"):
        banks(a)
    elif a.kind == "jig":
        jig(a)
    else:
        scan(a)


def printed(a, name, x, y):
    import bpy

    paper = a.mat("Uncoated paper", (0.84, 0.815, 0.78), 0.83, grain=0.018, scale=6)
    t = paper.node_tree
    tex = t.nodes.new("ShaderNodeTexImage")
    tex.image = bpy.data.images.load(str(a.out / f"sheet-{name}.png"))
    tone = t.nodes.new("ShaderNodeMixRGB")
    tone.blend_type = "MULTIPLY"
    tone.inputs[0].default_value = 1.0
    tone.inputs[2].default_value = (0.765, 0.749, 0.714, 1)
    t.links.new(tex.outputs["Color"], tone.inputs[1])
    t.links.new(tone.outputs[0], t.nodes["Principled BSDF"].inputs["Base Color"])
    bpy.ops.mesh.primitive_plane_add(size=1, location=(105 - x, y - 148.5, 0))
    o = bpy.context.object
    o.scale = (210, 297, 1)
    a.part(o, "Print", paper)
    a.box("Underlay", (0, 0, -7.61), (465, 540, 15.2), a.matte, 0.04)


def jig(a):
    data = a.read("wire")
    if a.view == "press":
        printed(a, "bend", 128, 230)
        positions = data["press"]["posts"]
        state = a.read("fold")["frames"][a.state]
        path = state["line"]
        centers = positions + [[s * state["x"], 0] for s in [-1, 1]]
    else:
        i = a.state
        printed(a, "bend", 36 + 46 * (i % 4), 78 + 76 * (i // 4))
        row = data["rows"][i]
        path = row["blank"]
        centers = [q["pin"] for q in row["pegs"]]
    wood = a.mat("Birch pin", (0.51, 0.267, 0.109), 0.59, grain=0.035, scale=4)
    for j, (x, y) in enumerate(centers):
        a.pin(f"Post-{j}", (x, y, 2.5), 1.5, 5.0, wood, 0.13)
    a.stroke("Wire", path, 0.2, 0.2, a.copper)
    a.panel((-55, 20, 122), 72, 90, 82000, (0.97, 0.925, 0.86))
    a.panel((58, -36, 52), 10, 85, 15100, (0.825, 0.907, 1))
    a.panel((86, 60, 73), 5, 115, 12100, (1, 0.975, 0.91))
    if a.view == "press":
        a.camera((34, -62, 148), (0, 0, 1), 33, 1.38, roll=11, stop=18)
    else:
        a.camera((-60, -63, 214), (0, -5, 1), 59, 1.14, roll=-13, stop=18)


def scan(a):
    spec = a.read("wire")
    coupon = a.state >= 10
    printed(a, "photo", 152 if coupon else 58, 91)
    if coupon:
        delta = radians(a.state - 10)
        line = [(-10, -10), (-10, 8.3)]
        for i in range(1, 60):
            t = (pi / 2 - delta) * i / 59
            line.append((-8.3 - 1.7 * cos(t), 8.3 + 1.7 * sin(t)))
        line.append((line[-1][0] + 20 * cos(delta), line[-1][1] + 20 * sin(delta)))
        z = 0.20
    else:
        row = spec["rows"][a.state]
        line = row["points"]
        if a.view == "shift":
            t = radians(3)
            line = [[x * cos(t) - y * sin(t) + 0.65, y * cos(t) + x * sin(t) - 0.4] for x, y in line]
        elif a.view == "bent":
            line = [[x + 1.6 * max(0, (y + 5) / 21) ** 2, y] for x, y in line]
        for x, y, w, h in [(0, 27, 46, 14), (0, -27, 46, 14), (-19, 0, 8, 40)]:
            a.box("Card", (x, y, 0.5), (w, h, 1.0), a.linen, 0.03)
        z = 1.20
    a.stroke("Bend", line, z, 0.2, a.steel)
    a.panel((-34, -12, 168), 137, 148, 117000, (1, 0.964, 0.91))
    a.panel((84, 70, 158), 92, 87, 51900, (0.81, 0.9, 1))
    if a.view == "strong":
        a.panel((88, -70, 44), 12, 32, 53000)
    a.camera((7, -9, 240), (0, 0, 0.5), 110, 0.88, roll=3, stop=13)
