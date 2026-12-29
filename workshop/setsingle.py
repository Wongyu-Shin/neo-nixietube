"""Two concentric glass bodies, offset post and winding. Coordinates in mm.

Only the envelopes, neck constraints and the calculated wave are dimensional
inputs. Floor dimensions, profiles and non-structural cover are design choices.
No closure, hermetic seal, safety screen or discharge is represented.
"""

from math import pi, sin, cos
import bpy
import numpy as np
from setcolumn import circuit
from setrod import materials, ring_arc, room

FLOOR = 9.0
RINGS = 96
SAMPLES = 384


def winding(s, m, axis, top, rows, label="drive", flanges=True):
    # Individual circles as in the field model. Leads and layer transitions
    # are outside the magnetic model.
    glb = s.view == "glb"
    turns = []
    count = 52 if glb else 192
    for j in range(rows):
        radius = 5.6 + 1.1 * (j + 0.5)
        for i in range(6):
            z = top - 1.1 * (i + 0.5)
            if glb and j not in [0, rows - 1] and i not in [0, 5]:
                continue
            turns.append(
                (
                    [
                        (axis + radius * cos(k * 2 * pi / count), radius * sin(k * 2 * pi / count), z)
                        for k in range(count)
                    ],
                    True,
                )
            )
    circuit(s, label + " enamel", turns, 0.535, m["winding"], label, sides=6 if glb else 12)
    if not flanges:
        return
    a = 5.6 + 1.1 * rows + 0.6
    b = top - 6.6
    s.turn(
        label + " former",
        [
            (5.0, b - 0.65),
            (a, b - 0.65),
            (a, b - 0.06),
            (5.59, b - 0.06),
            (5.59, top + 0.06),
            (a, top + 0.06),
            (a, top + 0.65),
            (5.0, top + 0.65),
        ],
        m["linen"],
        (axis, 0, 0),
        steps=RINGS,
        group=label,
        smooth=False,
    )


def drive(s, m, res):
    # Core face at +1. Liquid starts at +9, independently of bottle refraction.
    s.pin("Fixed ferrite", (10, 0, -11.7), 4.75, 25.4, m["core"], 0.12, group="post")
    winding(s, m, 10.0, -0.6, 12)
    s.turn(
        "Socket",
        [(0, -28.4), (7.5, -28.4), (7.5, -19.4), (4.9, -19.4), (4.9, -24.5), (0, -24.5)],
        m["resin"],
        (10, 0, 0),
        steps=res,
        group="holder",
        smooth=False,
    )
    s.turn(
        "Post shoulder",
        [(4.86, -19.4), (6.1, -19.4), (6.1, -7.88), (4.86, -7.88)],
        m["resin"],
        (10, 0, 0),
        steps=res,
        group="holder",
        smooth=False,
    )
    s.turn(
        "Tray",
        [(0, -29.05), (29.9, -29.05), (29.9, -28.4), (0, -28.4)],
        m["carbon"],
        steps=res,
        group="holder",
        smooth=False,
    )
    if s.view == "open":
        return
    s.turn(
        "Undercut",
        [(0, -31.75), (28.7, -31.75), (30.0, -30.75), (30.0, -29.05), (0, -29.05)],
        m["dark"],
        group="shell",
        steps=res,
        smooth=False,
    )
    s.turn(
        "Turned sleeve",
        [
            (30.35, -29.05),
            (31.9, -29.05),
            *ring_arc(32.6, -27.65, 1.4, -90, 0),
            (34.0, -19.0),
            *ring_arc(32.75, -3.7, 1.25, 0, 90),
            (32.0, -2.45),
            (30.35, -2.45),
        ],
        m["nut"],
        group="shell",
        steps=res,
    )
    s.turn(
        "Reveal",
        [(30.45, -2.45), (32.7, -2.45), (32.7, -1.75), (30.45, -1.75)],
        m["carbon"],
        group="shell",
        steps=res,
        smooth=False,
    )
    s.turn(
        "Insulating seat",
        [
            (0, 1.18),
            (29.6, 1.18),
            (30.05, 1.0),
            (30.05, -1.75),
            (32.85, -1.75),
            *ring_arc(33.4, -1.15, 0.6, -90, 0),
            *ring_arc(30.15, -0.85, 3.85, 0, 90),
            (29.7, 3.0),
            (27.5, 3.0),
            (0, 3.0),
        ],
        m["dark"],
        group="shell",
        steps=res,
    )
    s.box("Clay mark", (10.0, -29.0, 3.012), (0.4, 1.7, 0.045), m["coat"], 0.02, "shell")


def shoulder(radius, neck, z, body, lip, t):
    # Tangent line joining two circular fillets and the inward offset.
    a = 70 * pi / 180
    side = radius - body
    mouth = neck + lip
    dz = (body + lip) * sin(a) + (side - mouth + (body + lip) * cos(a)) * cos(a) / sin(a)

    def shape(offset):
        return ring_arc(side, z, body - offset, 0, 70) + ring_arc(
            mouth, z + dz, lip + offset, -110, -180
        )

    return shape(0), shape(t)[::-1]


def bottle(s, m, res):
    # Effective outer floor 3.5 mm. The shoulder and cover show space claims.
    arc, _ = shoulder(28.0, 20.5, 74.0, 5.0, 3.5, 2.0)
    inner = shoulder(26.0, 13.5, 72.0, 4.0, 5.0, 0.0)[1]
    outer = [
        (0, 3),
        (22, 3),
        *ring_arc(23.0, 8.0, 5.0, -90, 0),
        (28, 50),
        *arc,
        (20.5, 97.5),
        *ring_arc(20.3, 98.7, 1.25, -81, 90),
        *ring_arc(19.85, 102.35, 0.65, 0, 90),
        (13.65, 103.0),
        (13.5, 102.85),
        (13.5, 92.0),
        *inner,
        (26.0, 68.0),
        (26.0, 14.0),
        *ring_arc(22.0, 10.5, 4.0, 0, -90),
        (20, 6.5),
        (0, 6.5),
    ]
    s.turn("Outer bottle", outer, m["boro"], group="glass", steps=res, close=False)
    for a in np.arange(3) * 2 * pi / 3.0:
        s.pin("Stand-off", (9.0 * cos(a), 9.0 * sin(a), 6.75), 0.92, 0.5, m["coat"], 0.07, group="feet")
    s.turn(
        "Loose cover",
        [
            (24.0, 81.6),
            (26.4, 81.6),
            *ring_arc(26.45, 82.25, 0.65, -90, 0),
            (27.1, 95.0),
            *ring_arc(23.0, 103.75, 4.1, 0, 90),
            (20.0, 107.85),
            (0, 107.85),
            (0, 104.0),
            (21.0, 104.0),
            (23.95, 102.0),
        ],
        m["dark"],
        steps=res,
        group="hood",
    )
    s.turn(
        "Cover lip",
        [(23.96, 80.8), (26.4, 80.8), (26.4, 81.6), (23.96, 81.6)],
        m["nut"],
        steps=res,
        group="hood",
        smooth=False,
    )
    s.turn(
        "Cover rest",
        [(17.0, 103.0), (19.0, 103.0), (19.0, 104.0), (17.0, 104.0)],
        m["coat"],
        steps=res,
        group="hood",
        smooth=False,
    )


def heights(s, j, count):
    t = np.outer(2 * pi * np.arange(count) / count, np.arange(24))
    if s.kind == "cup":
        v = np.fromfile(s.PUBLIC / "plans" / "cup-surface.f32", dtype="<f4").reshape(1, 96, 24, 97)
        basis = np.cos(t)
    elif s.kind == "sectors":
        v = np.fromfile(s.PUBLIC / "plans" / "sectors-surface.f32", dtype="<f4").reshape(5, 96, 47, 97)
        basis = np.column_stack((np.cos(t), np.sin(t[:, 1:])))
    else:
        v = np.fromfile(s.PUBLIC / "plans" / "single-surface.f32", dtype="<f4").reshape(4, 96, 24, 97)
        basis = np.cos(t)
    h = FLOOR + np.einsum("aj,jk->ak", basis, v[s.variant, j].astype(np.float64))
    assert h.min() > 11.0 and h.max() < 20.0
    return h


def inside_profile(r):
    arc, inner = shoulder(13.0, 9.0, 53.0, 3.35, 1.45, 1.5)
    return [
        (0.0, 7.0),
        (10.0, 7.0),
        *ring_arc(10.9, 9.1, 2.1, -90, 0),
        (13.0, 45.0),
        *arc,
        (9.0, 63.0),
        (10.0, 63.1),
        *ring_arc(9.6, 66.6, 0.4, 0, 90),
        (7.75, 67.0),
        (7.5, 66.75),
        (7.5, 61.0),
        *inner,
        (r, 46.0),
        (r, 25.0),
    ]


def vial(s, m, res):
    glb = s.view == "glb"
    mica = s.kind == "single" and s.variant >= 2
    h = heights(s, max(0, s.state), res)
    # Approximate a clear, low-scatter foil optically by a perfectly bonded
    # transparent wall. Use its displaced inner radius in the wave calculation.
    r = 11.475 if mica else 11.5
    top = inside_profile(r)
    a = top + ([(r, 13.0), (r, 9.0), (0.0, 9.0)] if glb else [(r, 13.0)])
    glass = s.turn("Open vial", a, m["glass"], steps=res, group="vial", close=False)
    rd = r - 0.004 if glb else r
    bot = FLOOR + 0.004 if glb else FLOOR
    wet = s.turn(
        "Wetted wall",
        [(0.0, bot), (rd - 0.2, bot), (rd, bot), (rd, bot + 0.25), (rd, 13.0)],
        m["silver"],
        steps=res,
        group="wet",
        close=False,
        smooth=False,
    )
    surf = s.turn(
        "Free surface",
        [(i * rd / 96.0, 14.0) for i in range(96, -1, -1)],
        m["silver"],
        steps=res,
        group="rock",
        close=False,
    )
    for ob in [wet, surf] + ([] if glb else [glass]):
        mesh = ob.data
        vals = np.empty(len(mesh.vertices) * 3, dtype="f")
        mesh.vertices.foreach_get("co", vals)
        v = vals.reshape(res, -1, 3)
        if ob == surf:
            v[:, :, 2] = h[:, ::-1]
        else:
            v[:, -1, 2] = h[:, -1]
        mesh.vertices.foreach_set("co", vals)
        mesh.update()


def light(s, m):
    room(s, m, False)
    for o in s.scene.objects:
        if o.type == "LIGHT":
            o.data.energy *= 0.19
        if o.name == "Surface":
            o.location.y -= 0.95 if s.view != "open" else -1.75
    s.scene.world.node_tree.nodes.get("Background").inputs["Strength"].default_value = 0.042
    for pos, w, h, energy, col in [
        ((-136, 89, 48), 24, 188, 68000, (1.0, 0.76, 0.48)),
        ((-118, 69, 2), 3, 164, 6900, (1.0, 0.60, 0.37)),
        ((76, 85, 16), 8, 144, 16300, (0.39, 0.65, 0.99)),
        ((124, 56, -10), 28, 195, 35700, (0.45, 0.68, 1.0)),
        ((-70, 104, -138), 16, 146, 72200, (1.0, 0.53, 0.24)),
        ((-41, 68, -105), 3.5, 98, 12200, (1.0, 0.51, 0.18)),
        ((58, 79, -121), 14, 140, 36400, (0.25, 0.64, 0.88)),
        ((-4, 134, -135), 30, 28, 128000, (1.0, 0.54, 0.22)),
        ((45, 179, 97), 70, 112, 69000, (1.0, 0.861, 0.72)),
        ((-112, 60, 212), 50, 185, 112000, (1.0, 0.85, 0.73)),
    ]:
        src = s.panel(pos, w, h, energy, col, target=(0, 14, 0))
        if h == 28:
            src.data.shape = "DISK"
            src.name = "Round reflector source"
            if s.view.startswith("dark"):
                src.data.energy = 0.0
    s.panel((-68, 136, 190), 24, 200, 74500, (1.0, 0.72, 0.43), target=(0, 76, 0))
    s.panel((57, 86, 138), 100, 144, 56800, (0.63, 0.78, 1.0), target=(0, 78, 0))
    if s.kind == "fiber":
        from setstem import camera

        camera(s)
    elif s.kind == "cup" and s.view == "hero":
        s.camera((119.0, 72.0, 108.0), (0, 14, 0), 119, 0.91, stop=22)
    elif s.view == "rim":
        s.camera((47.0, 65.0, 108.0), (0.0, 11.0, 0.0), 32.0, 1.56, stop=56)
    elif s.view == "aperture":
        s.camera((34.0, 184.0, 20.0), (0.0, 19.0, 0.0), 65.0, 1.35, stop=38)
    elif s.view == "hero":
        s.camera((184.0, 131.0, 158.0), (0, 38, 0), 174, 0.86, stop=26)
    elif s.view == "pan":
        s.camera((159.0, 76.0, 150.0), (0, 37.0, 0), 166.0, 1.27, stop=26)
    elif s.view == "portrait":
        s.camera((-28.0, 121.0, 254.0), (0.0, 38.0, 0.0), 171, 0.88, stop=22)
    elif s.view == "open":
        s.camera((59.0, 49.0, 88.0), (0.0, -14.0, 0.0), 77, 1.32, stop=29)
    elif s.view == "side":
        s.camera((0.0, 35.0, 112.0), (0.0, 14.0, 1.0), 26.0, 1.78, stop=64)
    elif s.view == "glass":
        s.camera((-26.0, 65.0, 118.0), (0.0, 16.0, 3.0), 46.0, 1.5, stop=40)
    else:
        s.camera((4.0, 83.0, 118.0), (0.0, 14.0, 2.0), 21.0, 1.78, stop=70)


def build(s):
    s.variant = int(s.view[-1]) if s.view[-1].isdigit() else 0
    m = materials(s)
    res = RINGS if s.view == "glb" else SAMPLES
    if s.kind == "cup" or s.view in ("glb", "hero", "pan"):
        from setsole import assembly

        assembly(s, m, study=True)
    else:
        drive(s, m, res)
    if s.view != "open":
        if s.kind != "cup":
            bottle(s, m, res)
        vial(s, m, res)
        if s.kind == "cup":
            # Remove the outer floor (3.5) and the standoffs (0.5). The
            # open vial retains its own 2 mm floor. No pressure boundary.
            for label in ("Open vial", "Wetted wall", "Free surface"):
                bpy.data.objects[label].location.z -= 4.0
    s.bake()
    if s.view != "glb":
        light(s, m)


def panorama(s):
    # Three samples u=atan2(z,x)/(2*pi)+1/2 and v=asin(y)/pi+1/2.
    # +X is the forward direction; Y points up and Z to camera right.
    scene = s.scene
    camera = scene.camera
    obj = bpy.data.objects["Free surface"]
    # The optical scene has already been scaled to metres.
    level = (max(p.co.y for p in obj.data.vertices) + 0.25) * 0.001
    camera.location = (0.0, level, 0.0)
    camera.rotation_euler = (0.0, -pi / 2, 0.0)
    camera.data.type = "PANO"
    camera.data.panorama_type = "EQUIRECTANGULAR"
    camera.data.dof.use_dof = False
    camera.data.clip_start = 0.00001
    for ob in scene.objects:
        if ob.type == "LIGHT":
            ob.visible_camera = ob.visible_glossy
    scene.render.resolution_x = 2 * s.height
    scene.render.resolution_y = s.height
    scene.render.image_settings.file_format = "HDR"
    scene.render.filepath = str(s.out / (s.kind + "-studio.hdr"))
    bpy.ops.render.render(write_still=True)


def movie(s):
    meshes = []
    for name in ("Open vial", "Wetted wall", "Free surface"):
        mesh = bpy.data.objects[name].data
        vals = np.empty(len(mesh.vertices) * 3, dtype="f")
        mesh.vertices.foreach_get("co", vals)
        meshes.append((mesh, vals))
    s.scene.render.use_persistent_data = True
    for j in range(s.state, 96):
        h = heights(s, j, SAMPLES)
        for k, (mesh, vals) in enumerate(meshes):
            v = vals.reshape(SAMPLES, -1, 3)
            if k == 2:
                v[:, :, 1] = h[:, ::-1]
            else:
                v[:, -1, 1] = h[:, -1]
            mesh.vertices.foreach_set("co", vals)
            mesh.update()
        prefix = "sectors" if s.kind == "sectors" else f"single{s.variant}"
        s.scene.render.filepath = str(s.out / f"{prefix}-film-{j}.png")
        bpy.ops.render.render(write_still=True)
