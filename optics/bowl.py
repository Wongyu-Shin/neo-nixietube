"""Six folded directions from one volume. Dimensions in mm.
Side glints are external studio panels. No emission in the alloy material.
"""

import json
import os
from pathlib import Path
from math import pi, cos, sin, radians
import numpy as np

from wheel import light
from room import walnut
from rail import finish
from flare import conductor

APP = Path("web/app/gallium/bowl")
P = 4.30
E = 2.36
S = 99


def turn(points, deg, z):
    p = np.array(points, dtype=float)
    b = radians(deg)
    x = p[:, 0].copy()
    h = p[:, 2] - z
    p[:, 0] = x * cos(b) + h * sin(b)
    p[:, 2] = h * cos(b) - x * sin(b) + z
    return p


def liquid(form, n):
    t = radians(form["alpha"])
    a, b = cos(t), sin(t)
    v = []
    f = []
    last = 0
    for i, (s, h, r) in enumerate(form["rows"]):
        m = 1 if i in (0, len(form["rows"]) - 1) else n
        start = len(v)
        for j in range(m):
            phi = 2 * pi * j / m
            d = h + r * cos(phi)
            v.append((s * a + d * b, form["depth"] * r * sin(phi), s * b - d * a))
        if i:
            for j in range(n):
                k = (j + 1) % n
                if i == 1:
                    f.append((0, start + k, start + j))
                elif m == 1:
                    f.append((last + j, last + k, start))
                else:
                    f.append((last + j, last + k, start + k, start + j))
        last = start
    return np.array(v), f


def materials(api, folder):
    m = api.surface
    return dict(
        gold=m("Machined brass", (0.83, 0.475, 0.167), 0.965, 0.215, grain=0.0038),
        band=m("Champagne", (0.94, 0.695, 0.325), 0.985, 0.184, grain=0.00073),
        frame=m("Lacquer", (0.021, 0.092, 0.098), 0.43, 0.284, grain=0.0044),
        barrel=m("Enamel", (0.016, 0.086, 0.105), 0.52, 0.242, grain=0.0071),
        mirror=m("Protected front mirror", (0.917, 0.93, 0.948), 1.0, 0.009),
        black=m("Matte baffle", (0.012, 0.018, 0.026), 0.098, 0.46, grain=0.0014),
        wood=walnut(api, folder),
        window=m("Optical window", (0.999, 0.999, 1.0), 0.0, 0.006, 1.49),
        face=m("Inlay", (0.885, 0.848, 0.72), 0.0, 0.351),
        edge=m("Seal", (0.027, 0.038, 0.053), 0.065, 0.536, grain=0.00084),
        liner=m("Darkened track", (0.173, 0.225, 0.265), 0.64, 0.257, grain=0.00038),
        back=m("Background disk", (0.085, 0.115, 0.136), 0.62, 0.38, grain=0.0005),
    )


def make(api):
    v = api.view
    if v == "sheet":
        from bowl_sheet import make as draw_sheet

        return draw_sheet(api)
    folder = Path(api.args[6])
    light(api, folder, False, False)
    api.bpy.data.objects["Desk"].location.z = -33.0
    api.background.inputs["Strength"].default_value = 0.35
    api.scene.view_settings.exposure = 0.92
    api.scene.cycles.adaptive_threshold = 0.008
    api.scene.cycles.sample_clamp_indirect = 50
    api.scene.cycles.blur_glossy = 0.0
    conductor(api)
    m = materials(api, folder)
    if v in ("bench", "rear", "entry"):
        api.bpy.data.objects["Desk"].data.materials[0] = walnut(api, folder)
        api.bpy.data.objects["Backdrop"].dimensions.z = 1900
    m.update(
        warm=api.source("Amber guide", (1, 0.378, 0.088), 3.1),
        cool=api.source("Teal guide", (0.125, 0.735, 1.0), 4.2),
        sky=api.source("Neutral guide", (0.966, 0.98, 1.0), 3.2),
    )
    pack = json.loads((APP / "pack.json").read_text())
    triplet = v in ("pathdisk", "relaxdisk", "blankdisk")
    mark = triplet or v in ("sway", "resting", "green", "rose")
    pupil = mark or v in (
        "six",
        "kiss",
        "iris",
        "wave",
        "spin",
        "roll",
        "pinned",
        "movie",
        "lag",
        "overshoot",
        "film",
    )
    opened = v in ("explode", "insert")
    macro = v in ("well", "rim")
    turn_angle = (
        api.state
        if mark
        or v in ("six", "kiss", "iris", "insert", "spin", "pinned", "lag", "overshoot")
        else 0.0
    )
    frame = api.state if v in ("well", "rim", "wave", "roll") else S
    bodies = api.cad("bowl-view")
    for item in bodies:
        n, g = item["name"], item["group"]
        if n == "bead" or (
            macro
            and n not in ("liner", "farWindow", "gasket", "back", "drum", "farStop")
        ):
            continue
        if opened and n not in pack["moving"]:
            continue
        verts = np.array(item["v"])
        if n in pack["moving"]:
            verts = turn(verts, turn_angle, P)
        if v == "explode":
            verts[:, 1] += dict(
                guard=-20,
                nearStop=-15,
                nearWindow=-9,
                liner=-5,
                farWindow=0,
                farStop=2,
                gasket=5,
                drum=5,
                back=7.5,
                axle=9.0,
            ).get(n, 12)
        bevel = dict(
            gold=0.085,
            band=0.022,
            wood=0.323,
            window=0.022,
            mirror=0.0,
            liner=0.008,
            black=0.085,
            frame=0.105,
            barrel=0.052,
        ).get(g, 0.04)
        if n.startswith(("index", "scale", "pilot")):
            bevel = 0.009
        if n.endswith("Guide"):
            bevel = 0.016
        if n in ("roof", "left", "right") or n.endswith("Seat"):
            bevel = 0
        finish(api.mesh(n, verts.tolist(), item["t"], m[g], g, bevel))
    position = 0.0
    if mark:
        if triplet:
            source = json.loads((APP / "paired.json").read_text())
            sign = "plus" if turn_angle > 0 else "minus"
            name = "path" if v == "pathdisk" else "relax"
            position = next(
                i[sign]
                for i in source["mechanics"]
                if i["name"] == name and i["rate"] == 1
            )
            inks = [
                dict(x=x, z=z + P, rx=0.2, rz=0.7, angle=a)
                for (x, z), a in zip(source["marks"], (0, 55, -55))
            ]
        else:
            label = "past" if v in ("sway", "rose") else "combined"
            trajectory = next(
                i["values"]
                for i in json.loads((APP / "drive.json").read_text())["scenarios"]
                if i["mode"] == label and i["speed"] == 1
            )
            position = trajectory[150][2]
            inks = json.loads((APP / "inks.json").read_text())["choices"]
        for j, row in enumerate(inks):
            mat = (0.035, 0.87, 0.042) if j == 0 else (0.91, 0.007, 0.455)
            point = (
                api.surface("Ink" + str(j), mat, 0.0, 0.67)
                if v not in ("green", "rose")
                else api.source("Diffuser" + str(j), mat, 2.55)
            )
            verts = []
            for t in np.linspace(0, 2 * pi, 96, endpoint=False):
                x, z = row["rx"] * cos(t), row["rz"] * sin(t)
                a = radians(row["angle"])
                verts.append(
                    (
                        row["x"] + x * cos(a) - z * sin(a),
                        2.599,
                        row["z"] + x * sin(a) + z * cos(a),
                    )
                )
            pts = turn(verts, turn_angle if triplet else turn_angle - 30, P)
            api.mesh(
                "Ink" + str(j), pts.tolist(), [list(range(len(pts)))], point, "spot"
            )
    data = json.loads((APP / "shapes.json").read_text())
    points, faces = liquid(data["forms"][frame - 27], data["rays"])
    if frame == S and v != "roll":
        points = turn(
            points,
            -5.726031395
            + (
                turn_angle
                if v == "pinned"
                else min(turn_angle, 17.4)
                if v in ("lag", "overshoot")
                else position
            ),
            0.0,
        )
    points += turn([[0, 0, P + E]], turn_angle, P)[0]
    if v == "explode":
        points[:, 1] -= 5.0
    ob = api.mesh("Galinstan", points.tolist(), faces, api.metal, "drop")
    if v == "blankdisk":
        ob.hide_render = True
    for f in ob.data.polygons:
        f.use_smooth = True
    sub = ob.modifiers.new("Optical polish", "SUBSURF")
    sub.levels = 1
    sub.render_levels = 1
    if pupil:
        api.camera((0.8, -235, 11), (0, 0, 0), 13.3, 1.36)
        api.scene.view_settings.exposure = 1.0
    elif v == "bench":
        api.camera((234, -330, 127), (0, -86, -3), 159.5, 1.62)
    elif v == "rear":
        api.camera((-86, 91, 40), (0, 0, 5), 74, 1.46)
    elif v == "insert":
        api.camera((6, -61, 17), (0, 0, 5.6), 23.4, 1.42)
    elif v == "explode":
        api.camera((68, -49, 35), (0, -2, 5.5), 40, 1.64)
    elif v == "well":
        api.camera((-4.4, -14, 8.8), (0, 0, 5.22), 5.83, 1.61)
    elif v == "rim":
        api.camera((4, -11, 6.2), (1.3, 0, 4.75), 3.65, 1.61)
    elif v == "entry":
        api.camera((25, -237, 34), (0, -156, 11), 62, 1.47)
    else:
        raise ValueError(v)
    if not pupil:
        api.panel((-41, -218, 31), 14, 59, 8340, (0.91, 0.97, 1), (0, -146, 10))
        api.panel((34, -144, 39), 5, 110, 14087, (1, 0.75, 0.45), (0, -90, 0))
        api.panel((-101, -143, 81), 41, 246, 81900, (1, 0.81, 0.60), (0, -59, 4))
        api.panel((105, -55, 12), 35, 227, 44500, (0.55, 0.82, 1), (0, -87, 3))
        api.panel((-43, 101, 99), 155, 55, 109000, (0.69, 0.89, 1), (0, -35, 5))
        api.panel((56, 46, 68), 61, 11, 22500, (1, 0.72, 0.47), (0, -15, 5))
        api.panel((6, -239, 65), 91, 26, 25200, (1, 0.81, 0.68), (0, -61, 0))
        api.panel((6, -199, 14), 12, 15, 900, (0.82, 0.94, 1), (0, -81, 0))
    if macro or opened:
        api.panel((-12, -15, 8), 3, 35, 352, (1, 0.48, 0.16), (0, 0, 5))
        api.panel((16, -18, 22), 2.8, 42, 631, (0.54, 0.86, 1), (0, 0, 5))
        api.panel((-4, -18, 25), 21, 1.3, 337, (0.92, 0.99, 1), (0, 0, 5))
    else:
        # A narrow gap between the windows and the mirror set accepts room light.
        api.panel((0, -4.64, 27), 28, 1.9, 507, (1, 0.63, 0.32), (0, -4.64, 4))
        api.panel((-14, -4.52, 6), 1.8, 14, 170, (1, 0.57, 0.24), (0, -4.52, 6))
        api.panel((14, -4.52, 6), 1.8, 14, 248, (0.41, 0.88, 1), (0, -4.52, 6))

    if pupil:
        api.background.inputs["Strength"].default_value = 0.075
        api.box("Eyepiece baffle", (0, -249, 14), (148, 1, 152), m["black"], bevel=0)

    if v in ("movie", "film"):
        from mathutils import Matrix
        from mathutils import Vector

        pivot = Vector((0.0, 0.0, P))

        def rotate(angle):
            return (
                Matrix.Translation(pivot)
                @ Matrix.Rotation(radians(angle), 4, "Y")
                @ Matrix.Translation(-pivot)
            )

        api.scene.render.use_persistent_data = True
        # The two sequences have different clocks. Do not slow the drop by
        # rescaling the physics.
        if v == "movie":
            takes = [
                ("spin", [(j, j, 0.0) for j in range(-30, 31)]),
                ("roll", [(j, 0.0, 0.0) for j in range(27, 124)]),
            ]
        else:
            scenes = json.loads((APP / "drive.json").read_text())["scenarios"]
            takes = []
            for mode in ("past", "combined"):
                poses = next(
                    row["values"]
                    for row in scenes
                    if row["mode"] == mode and row["speed"] == 1
                )
                takes.append(
                    (mode, [(j, row[1], row[2]) for j, row in enumerate(poses[::2])])
                )
        for name, frames in takes:
            for j, theta, beta in frames:
                dest = api.folder / f"bowl-{j}-{name}.png"
                if (
                    os.environ.get("NX_RESUME") == "1"
                    and dest.is_file()
                    and dest.stat().st_size > 16384
                ):
                    continue
                for key in pack["moving"]:
                    api.bpy.data.objects[key].matrix_world = rotate(theta)
                mat, ff = liquid(
                    data["forms"][j - 27 if name == "roll" else S - 27], data["rays"]
                )
                if name != "roll":
                    mat = turn(mat, -5.726031395 + beta, 0.0)
                mat += turn([[0, 0, P + E]], theta, P)[0]
                ob.data.vertices.foreach_set("co", mat.astype("f").ravel())
                ob.data.update()
                api.bpy.context.view_layer.update()
                api.render(dest)
