"""Reference bench: water and a loose external scale. Camera positions in mm."""

from math import sin, cos, pi, radians
from mathutils import Matrix
import subprocess


def arc(r, cz, start, end, n=24):
    return [(r * sin(t), cz - r * cos(t)) for t in [start + (end - start) * i / n for i in range(n + 1)]]


def glass(s, rig, w, level):
    h = 156.0
    outer = rig["outer"]
    inner = rig["inner"]
    ng = rig["n"]
    nw = rig["water"]
    cg = s.mat("Dry wall", (0.994, 0.999, 0.999), 0.006, ior=ng)
    submerged = s.mat("Submerged wall", (0.986, 0.998, 1.0), 0.006, ior=ng / nw)
    water = s.mat("Water, 25 deg C", (0.978, 0.999, 0.999), 0.012, ior=nw)
    # Wet side shares vertices at the contact line. It has the relative index
    # of glass/water. No artificial air sleeve or overlapping transparent solids.
    r = (outer - inner) / 2
    R = (outer + inner) / 2
    rim = [(R + r * cos(t * pi / 16), h - r + r * sin(t * pi / 16)) for t in range(17)]
    contour = [*arc(outer, 17, 0.00001, pi / 2), *rim, (inner, level)]
    mark = len(contour) - 1
    contour.extend(arc(inner, 17, pi / 2, 0.00001))
    steps = 112 if s.view == "glb" else 520
    tube = s.turn("Open tube", contour, cg, steps=steps, close=False, group="glass")
    tube.data.materials.append(submerged)
    for face in tube.data.polygons:
        if face.index % (len(contour) - 1) >= mark:
            face.material_index = 1
    top = list(zip(w["r"], [z + level - w["z"][-1] for z in w["z"]]))
    if s.view == "glb":
        top = top[:-1:3] + [top[-1]]
    s.turn("Static meniscus", top[::-1], water, steps=steps, close=False, group="water")


def phone(s, case, trim, rubber):
    def panel(name, y, d, m):
        pts = []
        for x, z, k in [(6, 67, 0), (-111, 67, 1), (-111, 19, 2), (6, 19, 3)]:
            for j in range(11):
                a = (k + j / 10) * pi / 2
                pts.append((x + 10 * cos(a), z + 10 * sin(a)))
        n = len(pts)
        v = [(x, Y, z) for Y in (y - d / 2, y + d / 2) for x, z in pts]
        sides = [(0 + i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)]
        return s.mesh(
            name,
            v,
            [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1)), *sides],
            m,
            0.45,
            group="camera",
        )

    panel("Handset", -196.5, 7.2, trim)
    panel("Back", -192.5, 0.8, case)
    panel("Screen", -200.56, 0.92, s.black)
    for dx, z in [(0, 60), (-19, 60)]:
        for name, y, r, d, m in [
            ("Mount", -191.23, 8.66, 1.76, rubber),
            ("Rim", -190.40, 8.0, 0.52, trim),
            ("Baffle", -190.12, 7.6, 0.26, s.black),
            ("Lens", -190.0, 5.12, 0.15, case),
            ("Pupil", -189.88, 1.4, 0.18, rubber),
        ]:
            s.pin(name, (dx, y, z), r, d, m, 0.06, group="camera", rot=(pi / 2, 0, 0))
    s.pin("Diffuser", (-33, -191.86, 60), 2.41, 0.53, s.ceramic, 0.045, "camera", rot=(pi / 2, 0, 0))
    s.box("Phone foot", (-55, -198, 4.45), (92, 38, 8.9), case, 1.55, "camera")
    for y in (-204, -189.2):
        s.box("Phone stop", (-55, y, 12), (92, 5.5, 12), case, 1.42, "camera")


def plan(s):
    # Texture comes from the actual sheet, including the 50 mm print check.
    target = s.out / "scope-print"
    subprocess.run(
        [
            "pdftoppm",
            "-scale-to",
            "2400",
            "-png",
            "-singlefile",
            str(s.PUBLIC / "plans" / "wall-2.pdf"),
            str(target),
        ],
        check=True,
    )
    material = s.mat("Scale drawing", (0.78, 0.75, 0.7), 0.81, grain=0.01)
    tree = material.node_tree
    texture = tree.nodes.new("ShaderNodeTexImage")
    texture.image = s.bpy.data.images.load(str(target) + ".png", check_existing=True)
    tree.links.new(texture.outputs["Color"], tree.nodes["Principled BSDF"].inputs["Base Color"])
    sheet = s.box("Placement plan", (53.0, -66, -0.10), (210.0, 297.0, 0.195), material, 0, "guide")
    uv = sheet.data.uv_layers.active.data
    for k, loop in enumerate(sheet.data.loops):
        x, y, _ = sheet.data.vertices[loop.vertex_index].co
        uv[k].uv = (x / 210 + 0.5, y / 297 + 0.5)


def build(s):
    geometry = s.read("scope")
    rig = s.read("wall")["tubes"][geometry["tube"]]
    eye = s.view == "eye"
    level = geometry["level"] + (max(s.state, 0) * 0.001 if eye else 0)
    scale = geometry["scale"]
    beta = radians(rig["angles"][4])
    light = rig["width"]
    paper = s.mat("Shell ivory", (0.77, 0.755, 0.67), 0.77, grain=0.01)
    velvet = s.mat("Flocked mask", (0.013, 0.015, 0.018), 0.93, grain=0.018)
    body = s.mat("Warm graphite", (0.024, 0.026, 0.025), 0.34, 0.55, grain=0.007)
    case = s.mat("Blue enamel", (0.023, 0.102, 0.115), 0.34, 0.24, grain=0.004, scale=20)
    trim = s.mat("Lens trim", (0.21, 0.25, 0.24), 0.27, 0.91, grain=0.003)
    rubber = s.mat("Liner", (0.008, 0.009, 0.010), 0.57, grain=0.018)
    ink = s.mat("Scale print", (0.014, 0.019, 0.026), 0.54)
    lamp = s.luminous("Paper aperture", (0.978, 0.982, 1.0), 3.4 if eye else 0.5)
    glass(s, rig, geometry["water"], level)
    # Low open holder with a shallow seat for the round end.
    stand = [
        (0.01, 0.36),
        (19.35, 0.36),
        (20.0, 1.2),
        (20.0, 4.0),
        (19.35, 4.7),
        (15.0, 4.7),
        (15.0, 31.35),
        (14.35, 32.0),
        (12.25, 32.0),
        (11.78, 31.5),
        (11.78, 10.3),
        (9.12, 10.3),
        (8.61, 9.75),
        (7.0, 17 - 72**0.5),
        (6.0, 7.67),
        (4.1, 6.58),
        (0.01, 5.77),
    ]
    s.turn("Tube stand", stand, case, steps=96, group="stand")
    s.turn(
        "Upper seal-free guide",
        [(11.08, 30.0), (11.75, 30.0), (11.75, 32.0), (11.12, 32.06)],
        rubber,
        steps=96,
        group="stand",
    )
    s.turn(
        "Bead",
        [(15.0, 8.55), (15.18, 8.55), (15.18, 9.08), (15.0, 9.08)],
        s.brass,
        steps=96,
        group="stand",
    )
    s.pin("Foot pads", (0, 0, 0.18), 18.0, 0.36, rubber, 0.12, "stand")
    # Scale face is 4 mm in front of the tube axis. It never touches the tube.
    s.box("Scale base", (31, -2, 2.5), (18.0, 18.0, 5.0), body, 0.78, "scale")
    s.box("Scale post", (24, -1.5, 41), (2.5, 2.5, 73.0), trim, 0.23, "scale")
    s.box("Scale clip", (20.25, -2.4, 60), (10.8, 1.6, 31.5), rubber, 0.19, "scale")
    s.box("Scale card", (scale, -3.6, 60), (6.0, 0.8, 32.0), paper, 0.04, "scale")
    for z in (55.0, 65.0):
        s.box("10 mm pair", (scale, -4.012, z), (5.98, 0.021, 0.9), ink, 0.005, "scale")

    # Backing and narrow illuminated slit normal to the nominal radius.
    def screen(name, r, z, x, w, d, h, m):
        ob = s.box(
            name,
            (r * sin(beta) + x * cos(beta), -r * cos(beta) + x * sin(beta), z),
            (w, d, h),
            m,
            min(0.21, d * 0.2),
            "slit",
        )
        ob.rotation_euler.z = beta

    screen("Mask foot", 56.0, 2.0, 0, 40.0, 15.0, 4.0, body)
    screen("Screen", 55.86, 54.0, 0.0, 37.0, 1.52, 102.0, velvet)
    screen("White strip", 55.047, 60, 0.0, light, 0.094, 32.0, lamp)
    if not eye:
        screen("Mask edge", 57.1, 54.0, 0.0, 37.0, 1.0, 102.0, case)
    # Thin, curved black background, stopping short of the viewer.
    count = 80
    points = []
    for j in range(count + 1):
        a = radians(85 + 193 * j / count)
        for r, z in [(74, 0), (74.8, 0), (74.8, 118), (74, 118)]:
            points.append((r * sin(a), -r * cos(a), z))
    faces = [
        (4 * i + j, 4 * i + 4 + j, 4 * i + 4 + (j + 1) % 4, 4 * i + (j + 1) % 4)
        for i in range(count)
        for j in range(4)
    ]
    faces.extend([(3, 2, 1, 0), tuple(4 * count + j for j in range(4))])
    s.mesh("Black card", points, faces, velvet, 0.04, "shade")
    if s.view in ("glb", "wide"):
        plan(s)
        phone(s, body, trim, rubber)
    rotation = Matrix.Rotation(-pi / 2, 4, "X")
    for ob in list(s.scene.objects):
        ob.data.transform(rotation @ ob.matrix_basis.copy())
        ob.matrix_basis = Matrix.Identity(4)
    if s.view == "glb":
        return
    if eye:
        s.room(0.004)
        s.scene.cycles.max_bounces = 15
        s.panel((13, 80, 122), 21, 29, 142000, (1, 0.95, 0.84), target=(scale, 59, 4), glossy=False)
        shift = -min(s.state, 0) * 0.001
        s.camera((0, 60 + shift, 190), (12.35, 60 + shift, 4), 16.0, 1.02, stop=100)
        return
    s.scene.view_settings.exposure = 1.46
    floor = s.mat("Matt board", (0.26, 0.241, 0.21), 0.7, grain=0.024, scale=2)
    s.box("Bench", (0, -4.2 if s.view == "wide" else -4, 0), (1600, 8, 1400), floor)
    s.box("Grey back", (0, 225, -398), (1640, 530, 8), s.matte)
    target = (0, 62, 0)
    for origin, w, h, p, c in [
        ((-161, 182, 106), 126, 234, 220000, (1, 0.88, 0.76)),
        ((178, 89, -39), 25, 253, 92000, (0.75, 0.87, 1.0)),
        ((49, 248, 125), 210, 70, 88000, (0.96, 0.99, 1.0)),
        ((-13, 184, -153), 140, 67, 84000, (1.0, 0.91, 0.78)),
        ((45, 69, 304), 97, 220, 67000, (0.86, 0.91, 1.0)),
    ]:
        s.panel(origin, w, h, p, c, target=target)
    s.panel((-91, 64, 159), 25, 129, 55000, (0.78, 0.91, 1.0), target=(0, 54, 0))
    if s.view == "wide":
        s.camera((309, 401, 406), (-38, 47, 81), 323, 1.22, stop=26)
    elif s.view == "close":
        s.camera((62, 97, 205), (6, 59, 0), 85, 1.23, stop=15)
    else:
        s.camera((103, 142, 264), (4, 73, -1), 195, 0.91, stop=22)
