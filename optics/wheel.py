"""Horizontal rotor. CAD Z points out of the front, Cycles Z points up."""

from pathlib import Path
from math import pi, cos, sin
import json
import csv
import bpy
from flare import conductor
from room import walnut

SCALE = 1.47
SHELL = 1.49


def path(kind):
    with Path("web/public/lab/metal-orbit-traces.csv").open() as f:
        return [
            [float(row[k]) for k in ("x_mm", "y_mm", "z_mm", "omega_rad_s")]
            for row in csv.DictReader(f)
            if row["name"] == kind
        ]


def light(api, folder, opened, panels=True):
    scene = api.scene
    world = scene.world.node_tree
    env = world.nodes.new("ShaderNodeTexEnvironment")
    env.image = bpy.data.images.load(str(folder / "artist_workshop_2k.hdr"))
    coords = world.nodes.new("ShaderNodeMapping")
    coords.inputs["Rotation"].default_value = (0, 0, 1.82)
    world.links.new(
        world.nodes.new("ShaderNodeTexCoord").outputs["Generated"], coords.inputs[0]
    )
    world.links.new(coords.outputs[0], env.inputs[0])
    world.links.new(env.outputs[0], api.background.inputs["Color"])
    api.background.inputs["Strength"].default_value = 0.21
    scene.view_settings.exposure = 1.68 if opened else 1.10
    if opened:
        api.studio()
        return
    scene.render.film_transparent = False
    scene.render.image_settings.color_mode = "RGB"
    table = api.surface("Grey slate", (0.024, 0.030, 0.041), 0.04, 0.55, grain=0.025)
    api.box("Desk", (0, 0, -51.65), (4000, 4000, 4), table, bevel=0.0)
    api.box(
        "Backdrop",
        (0, 440, 0),
        (4000, 1, 1200),
        api.surface("Cloth", (0.023, 0.032, 0.057), 0, 0.84),
    )
    if not panels:
        return
    api.panel((-79, -90, 89), 44, 98, 33000, (1, 0.916, 0.79))
    api.panel((62, 58, 65), 32, 106, 59900, (0.67, 0.81, 1))
    api.panel((90, -46, 28), 8, 83, 16400, (0.46, 0.72, 1.0))
    api.panel((-70, -110, 9), 8, 111, 15100, (1.0, 0.56, 0.16))
    api.panel((7, -137, 79), 82, 4, 6400, (1.0, 0.96, 0.87))
    api.panel((-38, 21, 91), 52, 47, 18600, (1.0, 0.70, 0.39))
    api.panel((-100, 108, 28), 56, 104, 47100, (0.91, 0.98, 1))
    api.panel((0, -118, -4), 102, 64, 4800, (0.83, 0.89, 1))
    api.panel((-91, 3, 12), 25, 79, 42000, (1.0, 0.71, 0.46))
    api.panel((86, 4, 8), 30, 112, 59000, (0.58, 0.86, 1.0))
    api.panel((0, 1, 95), 95, 29, 26900, (1.0, 0.94, 0.82))
    api.panel((-129, 39, 56), 55, 49, 16900, (0.29, 0.58, 1.0), (0, 43, -49))


def bowed(sign, amp=None, center=0.0):
    """Film profile at constant T=20 C with B at 15 N/m."""
    b = 19.0
    rho = 1277.0 - 0.654 * 20
    B = rho * 9.80665 * 0.019**3 / (8 * 15.0) * 1.0e3
    if amp is not None:
        B = amp
    p = []
    f = []
    count = 180
    radii = [i * b / 48.0 for i in range(1, 49)] + [22.0, 26.5]
    for side in (-1, 1):
        plain = sign * 13.125 + side * 0.125
        start = len(p)
        p.append((0.0, 0.0, plain + sign * center))
        for i, r in enumerate(radii):
            first = start + 1 + i * count
            for k in range(count):
                a = 2 * pi * k / count
                x, y = r * cos(a), r * sin(a)
                p.append(
                    (
                        x,
                        y,
                        plain
                        + sign * (center - B * y / b) * max(0.0, 1 - (r / b) ** 2),
                    )
                )
                one, two = first + k, first + (k + 1) % count
                face = [one - count, one, two, two - count] if i else [start, one, two]
                f.append(face if side > 0 else face[::-1])
    size = 1 + len(radii) * count
    for k in range(count):
        a = size - count + k
        z = size - count + (k + 1) % count
        f.append([a, z, z + size, a + size])
    return p, f


def make(api):
    view = api.view
    opened = view == "open"
    glb = view == "glb"
    wet = not (glb or opened)
    oil = api.kind == "oildrum"
    pair = api.kind == "orbitpair" or oil
    index = 1.403 if oil else SCALE
    if oil:
        film = json.loads(Path("web/app/gallium/orbit-oil-view.json").read_text())
        x, y, z = film["cycle"][api.state]
        heat = json.loads(Path("web/app/gallium/orbit-oil.json").read_text())["heat"]
        # At 24 C interpolate the thermally imposed displacement between
        # 20 and 25 C. The hydrostatic term is evaluated at 24 C.
        center = 0.8 * next(
            k["nominal"]
            for k in heat
            if k["t"] == 25 and k["rear"] == 1.0 and not k["bias"]
        )
    elif pair:
        x, y, z = json.loads(Path("web/app/gallium/orbit-pair-track.json").read_text())[
            api.state
        ]
    else:
        rows = path("air" if view == "air" else "guided")
        x, y, z, w = rows[api.state]
    folder = Path(api.args[6]) if not glb else None
    if not glb:
        light(api, folder, opened)
    gold = api.surface("Champagne", (0.84, 0.46, 0.182), 1, 0.195, grain=0.0028)
    coat = api.surface("Satin blue", (0.041, 0.071, 0.12), 0.71, 0.26, grain=0.0048)
    back = api.surface("Matte film", (0.012, 0.050, 0.077), 0.0, 0.45, grain=0.002)
    body = api.surface("Barrel", (0.026, 0.045, 0.066), 0.48, 0.36, grain=0.009)
    outside = api.surface("Acrylic", (0.998, 0.999, 1.0), 0, 0.006, SHELL)
    # For inward rays at each inner PMMA face the normal points into
    # glycerol. Cycles sees the reverse face, hence the shell/bath index.
    inside = api.surface(
        "Immersed acrylic", (0.999, 0.9998, 1.0), 0, 0.005, SHELL / index
    )
    if not glb:
        back.node_tree.nodes["Principled BSDF"].inputs["IOR"].default_value = (
            1.54 / index if wet else 1.54
        )
    wood = (
        walnut(api, folder)
        if not glb
        else api.surface("Walnut", (0.2, 0.077, 0.038), 0, 0.41)
    )
    mats = dict(
        stand=body,
        drive=api.steel,
        body=coat,
        trim=gold,
        foot=wood,
        membrane=back,
        window=outside,
        cell=outside,
    )
    shifts = {
        "lip": 58,
        "face": 46,
        "front": 32,
        "bore": 22,
        "flex": 6,
        "relief": 2,
        "rim": 28,
        "rear": -16,
        "back": -23,
        "vent": -34,
        "hub": -36,
        "shaft": -37,
        "motor": -40,
        "cap": -40,
        "fork": -40,
    }
    if pair:
        shifts.update(lip=115, face=102, front=90, airgap=74, press=60, film=44, rim=84)
    for g, k, p, f in api.cad("orbitpair" if oil else api.kind)["parts"]:
        dry = k in ("fork", "cap", "line", "plinth", "pad", "motor")
        mat = api.black if k == "pad" else mats[g]
        bevel = {
            "window": 0.04,
            "cell": 0.02,
            "membrane": 0.015,
            "stand": 0.31,
            "drive": 0.09,
            "trim": 0.087,
            "foot": 0.61,
            "body": 0.20,
        }[g]
        bent = pair and k in ("flex", "film") and not opened
        if bent:
            p, f = bowed(
                1 if k == "film" else -1,
                film["amplitude"] if oil else None,
                center if oil else 0.0,
            )
        ob = api.mesh(k, p, f, mat, g, 0 if glb or bent else bevel)
        if wet and g in ("cell", "window"):
            ob.data.materials.append(inside)
        for poly in ob.data.polygons:
            if (
                (abs(poly.normal.z) < 0.001 and not dry)
                or bent
                and abs(poly.normal.z) > 0.99
            ):
                poly.use_smooth = True
            if wet and (
                (
                    g == "cell"
                    and poly.center.x**2 + poly.center.y**2 < 24.1**2
                    and abs(poly.normal.z) < 0.001
                )
                or (
                    g == "window"
                    and (not pair or k == "film")
                    and poly.normal.z < -0.99
                )
            ):
                poly.material_index = 1
        ob.rotation_euler.x = pi / 2
        if wet and k == "face":
            ob.location.y = -0.0004
        if opened:
            ob.location.y = -shifts.get(k, 0)
            if k in ("line", "plinth", "pad"):
                ob.location.z = -18
    if not opened:
        if wet:
            conductor(api, index)
        bubble = view == "air"
        mat = (
            api.surface("Air", (1, 1, 1), 0, 0.003, 1.0 / SCALE)
            if bubble
            else api.metal
        )
        bpy.ops.mesh.primitive_uv_sphere_add(
            segments=192 if not glb else 64,
            ring_count=96 if not glb else 36,
            radius=2 if (oil or bubble) else 1,
            location=(x, -z, y),
        )
        api.part(bpy.context.object, "Tracer", mat, "drop")
        bpy.ops.object.shade_smooth()
    if glb:
        return
    if opened:
        if pair:
            api.camera((423, -168, 111), (0, -20, -15), 153, 1.83)
        else:
            api.camera((327, -196, 103), (0, 9, -15), 141, 1.68)
    elif view == "macro":
        api.camera((x - 1, -101, y + 5), (x, 0, y + 0.15), 5.4, 1.48)
    elif view == "vent":
        api.camera((80, -102, 14), (21, -18, 0), 13, 1.45)
    elif view == "pair":
        api.camera((129, -207, 62), (0, 1, 1), 73, 1.42)
    elif view == "front":
        api.camera((94, -284, 68), (0, 6, -13), 113, 1.50)
    elif view == "side":
        api.camera((-171, 243, 94), (0, 10, -15), 119, 1.51)
    elif view in ("face", "air"):
        api.camera((28, -198, 18), (6, 0, 0), 33, 1.44)
    elif view == "film" and oil:
        api.camera((6, -208, 6), (6, 0, 0), 19.8, 1.6)
        api.scene.render.use_persistent_data = True
        tracer = bpy.data.objects["Tracer"]
        dest = api.folder / "oil"
        dest.mkdir(exist_ok=True)
        for i, (x, y, z, _) in enumerate(film["poses"]):
            tracer.location = (x, -z, y)
            api.render(dest / f"{i:03d}.png")
    elif view == "film":
        api.camera((8, -208, 6), (8, 0, 0), 21.5, 1.6)
        # Full turn from the central-plane curved-wall calculation.
        with Path("web/public/lab/metal-orbit-spin-traces.csv").open() as f:
            rows = [
                [float(row[j]) for j in ("x", "y", "z")]
                for row in csv.DictReader(f)
                if row["model"] == "metal-measured"
            ]
        obj = bpy.data.objects["Tracer"]
        api.scene.render.use_persistent_data = True
        dest = api.folder / "wheel"
        dest.mkdir(exist_ok=True)
        for i in range(147):
            a, b = divmod(i, 2)
            t = 75 + a

            def value(j):
                return (rows[t][j] + rows[t + b][j]) * 0.5

            obj.location = (value(0), -value(2), value(1))
            api.render(dest / f"{i:03d}.png")
    else:
        raise ValueError(view)
