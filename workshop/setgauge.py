"""A separate open water-only reference. A4 strips in their printed dimensions."""

from math import sin, cos
import json
import bpy
from setsingle import shoulder
from setrod import materials, ring_arc, room


def strips(s, data):
    positions, w, h, y0 = data["strips"]
    paper = s.mat("Printed gauge", (0.84, 0.83, 0.79), 0.79, grain=0.012, scale=12)
    back = s.mat("Unprinted paper", (0.765, 0.756, 0.698), 0.84, grain=0.016)
    tree = paper.node_tree
    tex = tree.nodes.new("ShaderNodeTexImage")
    tex.image = bpy.data.images.load(str(s.out / "sheet-gauge.png"))
    tree.links.new(tex.outputs["Color"], tree.nodes["Principled BSDF"].inputs["Base Color"])
    count = 48 if s.view == "glb" else 160
    for j, left in enumerate(positions):
        points = []
        xy = []
        faces = []
        r = 13.13
        for i in range(count + 1):
            u = i * w / count
            angle = (j * 2 - 1) * 0.89 + (u - w / 2) / r
            for z in (0, h):
                points.append((r * sin(angle), -r * cos(angle), z))
                xy.append(((left + u) / 210, 1 - (y0 - z) / 297))
            k = i * 2
            if i:
                faces.append((k - 2, k, k + 1, k - 1))
        ob = s.mesh("Gauge strip " + str(j + 1), points, faces, paper, group="strip")
        uv = ob.data.uv_layers.new(name="Paper")
        for f in ob.data.polygons:
            f.use_smooth = True
            for k in f.loop_indices:
                uv.data[k].uv = xy[ob.data.loops[k].vertex_index]
        ob.data.materials.append(back)
        solid = ob.modifiers.new("Paper thickness", "SOLIDIFY")
        solid.thickness = 0.1
        solid.offset = -1
        solid.material_offset = 1


def build(s):
    data = json.loads((s.out / "gauge.json").read_text())
    m = materials(s)
    glb = s.view == "glb"
    rods = glb or s.view in ("probe", "mark")
    visible = s.state in (0, 1, 2)
    n = 112 if glb else 384
    r = data["diameter"] / 2
    floor = data["floor"]
    water = data["water"]
    levels = data["levels"]
    index = s.state if visible else 1
    wall = levels[index] + water["lip"]
    arc, inner = shoulder(13.0, 9.0, 46.0, 3.35, 1.45, 1.5)
    section = [
        (0.0, 0.0),
        (10.0, 0.0),
        *ring_arc(10.9, 2.1, 2.1, -90, 0),
        (13.0, 38.0),
        *arc,
        (9.0, 56.0),
        (10.0, 56.1),
        *ring_arc(9.6, 59.6, 0.4, 0, 90),
        (7.75, 60.0),
        (7.5, 59.75),
        (7.5, 54.0),
        *inner,
        (r, 39.0),
    ]
    if glb or not visible:
        section += [(r, 2.08), (r, floor), (r - 0.07, floor), (0.0, floor)]
    else:
        section += [(r, wall + 0.1), (r, wall)]
    s.turn("Vial dry glass", section, m["glass"], steps=n, group="vial", close=False)
    if visible or glb:
        # A single glass/water boundary with the relative IOR. The normal
        # points from glass into water. The open top uses water/air.
        water_ior = 1.333
        if not glb:
            interface = s.mat("Glass to water", (0.998, 0.999, 1.0), 0.009, ior=1.477 / water_ior)
            s.turn(
                "In contact",
                [(r, wall), (r, 2.05), (r, floor), (r - 0.05, floor), (0.0, floor)],
                interface,
                steps=n,
                group="liquid",
                close=False,
                smooth=False,
            )
        surface = s.mat("Open water", (0.997, 0.999, 1.0), 0.009, ior=water_ior)
        if glb:
            # Export level B. The viewer moves the top and preserves the foot.
            h = levels[1]
            table = [
                (0.0, floor + 0.006),
                (r - 0.03, floor + 0.006),
                (r - 0.008, floor + 0.017),
                (r - 0.008, h + water["lip"] - 0.06),
            ]
            v = water["points"][::-1][::5] + [water["points"][0]]
            table.extend((x * (r - 0.008) / r, h + y) for x, y in v)
            s.turn("Reference level B", table, surface, steps=n, group="water", close=False)
        else:
            s.turn(
                "Free surface",
                [(x, levels[index] + y) for x, y in reversed(water["points"])],
                surface,
                steps=n,
                group="water",
                close=False,
            )
    strips(s, data)
    if rods:
        pp = s.mat("Rounded plastic", (0.74, 0.77, 0.7), 0.31, grain=0.015)
        tape = s.mat("Depth mark", (0.92, 0.154, 0.008), 0.38, grain=0.004)
        s.pin(
            "Depth probe",
            (20 if glb else 0, 0, (floor + 82.0) / 2 - (2 if glb else 0)),
            1.82,
            82.0 - floor,
            pp,
            0.65,
            group="measure",
        )
        s.turn(
            "Reading at lip",
            [(1.81, 60.0), (1.9, 60.0), (1.9, 63.1), (1.81, 63.1)],
            tape,
            steps=n,
            group="measure",
            smooth=False,
            center=(20, 0, -2) if glb else (0, 0, 0),
        )
    if not glb:
        tray = s.mat("Platform", (0.285, 0.295, 0.31), 0.32, 0.92, grain=0.018, scale=64)
        s.pin("Platform", (0, 0, -1.6), 34.0, 3.2, tray, 0.55)
        s.pin("Platform stem", (0, 0, -4.2), 16.0, 2.2, m["core"], 0.4)
        s.pin("Base", (0, 0, -10.1), 38.0, 10.4, m["dark"], 1.8)
        s.pin("Bronze rim", (0, 0, -8.6), 38.03, 0.38, s.brass, 0.052)
        s.pin("Pad", (0, 0, -15.8), 34.5, 1.4, m["mark"], 0.18)
    s.bake()
    if glb:
        return
    room(s, m, False)
    for ob in s.scene.objects:
        if ob.name == "Surface":
            ob.location.y += 14.30
        elif ob.type == "LIGHT":
            ob.data.energy *= 0.48
    for p, w, h, e, c in [
        ((-104, 44, -127), 24, 155, 57400, (1.0, 0.64, 0.32)),
        ((93, 46, -111), 17, 149, 37600, (0.58, 0.82, 1.0)),
        ((-122, 50, 68), 8, 173, 16500, (0.78, 0.89, 1.0)),
        ((-37, 117, 156), 134, 47, 64800, (1.0, 0.86, 0.74)),
        ((128, 65, 63), 18, 188, 28300, (0.99, 0.86, 0.72)),
        ((26, 126, -118), 114, 100, 53700, (1.0, 0.94, 0.85)),
    ]:
        s.panel(p, w, h, e, c, target=(0, 22, 0))
    views = {
        "hero": ((45.0, 63.0, 171.0), (0.0, 20.0, 0.0), 100.0, 0.94, 32.0),
        "probe": ((58.0, 105.0, 180.0), (0.0, 45.0, 0.0), 94.0, 1.36, 32.0),
        "mark": ((14.0, 71.0, 93.0), (0.0, 60.0, 0.0), 28.0, 1.41, 42.0),
        "front": ((0.0, levels[index], 189.0), (0.0, levels[index], 0.0), 32.0, 1.32, 64.0),
    }
    eye, at, height, ratio, fstop = views[s.view]
    s.camera(eye, at, height, ratio, stop=fstop)
