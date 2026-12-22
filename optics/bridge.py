"""A pair of observation windows. Positions in mm, lens in perspective."""

from math import sin, cos, pi, radians
from pathlib import Path
import json
import bpy
import numpy as np

from flare import conductor


def plug(api, points, n=192):
    """Close the axisymmetric surface with two flat, separately shaded contacts."""
    verts = [
        (r * cos(2 * pi * i / n), r * sin(2 * pi * i / n), z)
        for r, z in points
        for i in range(n)
    ]
    faces = []
    for j in range(len(points) - 1):
        for i in range(n):
            u, v = n * j + i, n * j + (i + 1) % n
            faces.append((u, v, v + n, u + n))
    faces.extend((tuple(reversed(range(n))), tuple(range(len(verts) - n, len(verts)))))
    ob = api.mesh("0.50 g | two faces", verts, faces, api.metal, "drop")
    ob.data.polygons.foreach_set("use_smooth", np.arange(len(faces)) < len(faces) - 2)
    return ob


def interface(m, loc, radius, n):
    """At the contact disc reflect directly at glass–metal n+ik.
    Dividing both complex indices by glass index changes the incidence
    medium. Bare portions of the back face retain glass transmission."""
    t = m.node_tree
    link = t.links.new

    def op(code, src, scalar, vector=False):
        node = t.nodes.new("ShaderNodeVectorMath" if vector else "ShaderNodeMath")
        node.operation = code
        link(src, node.inputs[0])
        if isinstance(scalar, bpy.types.NodeSocket):
            link(scalar, node.inputs[1])
        else:
            node.inputs[1].default_value = scalar
        return node.outputs["Value"]

    pos = t.nodes.new("ShaderNodeNewGeometry").outputs["Position"]
    d = op("DISTANCE", pos, loc, True)
    z = t.nodes.new("ShaderNodeSeparateXYZ")
    link(pos, z.inputs[0])
    dz = op("SUBTRACT", z.outputs[2], loc[2])
    test = op(
        "MULTIPLY",
        op("LESS_THAN", d, radius),
        op("LESS_THAN", op("MULTIPLY", dz, dz), 1e-8),
    )
    metal = t.nodes.new("ShaderNodeBsdfMetallic")
    metal.fresnel_type = "PHYSICAL_CONDUCTOR"
    E = 1239.841984332 / np.array([630.0, 550.0, 460.0])
    nk = np.sqrt(1.08 - 13.5**2 / (E * (E + 1j * 1.05))) / n
    for name, val in [("IOR", nk.real), ("Extinction", nk.imag)]:
        for i, x in enumerate(val):
            metal.inputs[name].default_value[i] = float(x)
    metal.inputs["Roughness"].default_value = 0.022
    mix = t.nodes.new("ShaderNodeMixShader")
    link(test, mix.inputs[0])
    socket = t.nodes["Material Output"].inputs["Surface"]
    link(socket.links[0].from_socket, mix.inputs[1])
    link(metal.outputs[0], mix.inputs[2])
    link(mix.outputs[0], t.nodes["Material Output"].inputs["Surface"])


def make(api):
    view = api.view
    free = api.state == 9
    gap = 9 if free else 3
    n = 1.5255
    calibration = view in ("blank", "noise", "zero", "target", "faint", "resting")
    empty = view in ("blank", "noise")
    x = -12 if view in ("rest", "resting") else 12 if calibration else 2
    glass = api.surface("Lower glass", (0.989, 0.997, 0.999), 0, 0.01, n)
    top = api.surface("Upper glass", (0.989, 0.997, 0.999), 0, 0.01, n)
    parts = dict(
        foot=api.black,
        carrier=api.satin,
        rail=api.surface("Dark satin", (0.142, 0.163, 0.18), 0.87, 0.307, grain=0.002),
        screen=api.surface("Witness", (0.018, 0.026, 0.033), 0.08, 0.475, grain=0.001),
        seat=api.black,
        floor=glass,
        lid=api.surface("Spacer", (0.247, 0.29, 0.287), 0.0, 0.285, grain=0.003),
        window=top,
        mask=api.surface("Aperture", (0.016, 0.027, 0.033), 0.11, 0.275, grain=0.0015),
        index=api.surface("Amber", (0.945, 0.38, 0.098), 0.29, 0.228),
    )
    shifts = dict(
        foot=-9,
        carrier=-7,
        rail=-7,
        screen=-7,
        seat=-7,
        floor=-1,
        lid=5,
        window=11,
        mask=16,
        index=16,
    )
    for name, g, verts, faces in api.cad("bridge-free" if free else "bridge"):
        if (calibration or view in ("rest", "macro", "bare", "side")) and g in (
            "mask",
            "index",
        ):
            continue
        o = api.mesh(
            name,
            verts,
            faces,
            parts[g],
            g,
            0
            if g == "index"
            else 0.05
            if g in ("mask", "floor", "window", "screen")
            else 0.115,
        )
        if view == "open":
            o.location.z += shifts[g]
            if g == "lid":
                o.location.y += 10
    d = json.loads(Path("web/app/gallium/bridge.json").read_text())["shapes"][0]
    form = d["rows"][10]
    if free:
        profile = json.loads(Path("web/app/gallium/profiles.json").read_text())[
            "shapes"
        ][1]
        o = api.drop(profile["points"])
    else:
        o = plug(api, form["points"])
        # A numerical offset avoids coplanar faces, the physical interface
        # itself is evaluated on each glass face.
        o.scale.z = 1.0 - 0.002 / 3
        o.location.z = 0.001
    o.location.x = x
    o.hide_render = empty
    if view == "open":
        o.location.z -= 1
    # Optional printed registration scale. Marks are outside the two
    # sample interfaces. The CAD contains their corresponding datum only.
    ink = api.surface("Etched scale", (0.57, 0.62, 0.60), 0.04, 0.355)
    if not calibration and view not in ("rest", "macro", "bare", "side"):
        for i in range(-16, 17):
            w = 0.066 if i % 5 else 0.115
            h = 0.46 if i % 5 else 1.06
            api.box(
                "Scale",
                (i, -9.7 + h * 0.5, gap + 1.403 + (16.0 if view == "open" else 0.0)),
                (w, h, 0.006),
                parts["index"] if i in (-12, 0, 12) else ink,
                "mask",
                0,
            )
        for a in (-1, 1):
            for i in range(4):
                api.box(
                    "Registration",
                    (
                        a * (11.4 + 0.36 * i),
                        0,
                        gap + 1.403 + (16.0 if view == "open" else 0.0),
                    ),
                    (0.116, 1.4 if i == 2 else 0.7, 0.006),
                    parts["index"] if i == 2 else ink,
                    "mask",
                    0,
                )
            api.box(
                "Datum",
                (12 * a, 9.5, gap + 1.403 + (16.0 if view == "open" else 0.0)),
                (1.6, 0.085, 0.006),
                ink,
                "mask",
                0,
            )
            api.box(
                "Datum",
                (12 * a, 9.5, gap + 1.403 + (16.0 if view == "open" else 0.0)),
                (0.085, 1.6, 0.006),
                ink,
                "mask",
                0,
            )
    if view == "glb":
        return
    conductor(api)
    if view != "open" and not empty:
        interface(
            glass,
            (x, 0, 0),
            0.5 * (profile["width"] if free else form["base_width"]),
            n,
        )
        if not free:
            interface(top, (x, 0, gap), 0.5 * form["upper_width"], n)
    sky = api.scene.world.node_tree
    env = sky.nodes.new("ShaderNodeTexEnvironment")
    env.image = bpy.data.images.load(str(Path(api.args[6]) / "artist_workshop_2k.hdr"))
    orient = sky.nodes.new("ShaderNodeMapping")
    orient.inputs["Rotation"].default_value = (0, 0, radians(63))
    sky.links.new(
        sky.nodes.new("ShaderNodeTexCoord").outputs["Generated"], orient.inputs[0]
    )
    sky.links.new(orient.outputs[0], env.inputs[0])
    sky.links.new(env.outputs[0], api.background.inputs["Color"])
    api.scene.render.film_transparent = False
    api.scene.render.image_settings.color_mode = "RGB"
    api.background.inputs["Strength"].default_value = 0.83
    api.scene.view_settings.exposure = 1.03
    if view == "open":
        api.scene.view_settings.exposure = 1.7
        api.box("Backdrop", (0, 0, -54), (880, 880, 2), api.black)
        api.camera((86, -140, 86), (0, 0, 4), 75, 1.38, -2)
        api.panel((28, 56, 68), 51, 8, 5800, (0.84, 0.9, 1))
        api.panel((-55, -18, 53), 6, 90, 4900, (1, 0.82, 0.64))
        api.panel((68, 9, 35), 15, 106, 5200, (0.72, 0.85, 1))
        api.panel((-12, -68, 22), 65, 17, 4500, (0.94, 0.96, 1))
        return
    from room import walnut

    api.box(
        "Desk", (0, 0, -21), (550, 410, 32), walnut(api, Path(api.args[6])), bevel=4
    )
    api.panel((-37, -8, 29), 4, 53, 825, (0.79, 0.88, 1))
    api.panel((29, 8, 28), 3.5, 52, 940, (1, 0.85, 0.67))
    api.panel((4, 27, 24), 32, 1.2, 495, (0.85, 0.93, 1))
    api.panel((7, -25, 23), 32, 3, 350, (0.88, 0.91, 1))

    def keylight(pos, az):
        from mathutils import Vector

        # A pair of physical strip lights seen in the flat contact as well
        # as in the curved side. The same pair is used for the free drop.
        lens = Vector(pos)
        target = Vector((2, 0, 3))
        u = lens - target
        u.x *= -1
        u.y *= -1
        pivot = target + u.normalized() * 38
        first = api.panel(
            pivot + Vector((2.65, 0.0, 0.0)), 1.9, 34, 136, (0.81, 0.90, 1.0), target
        )
        first.rotation_euler.rotate_axis("Z", radians(az))
        axis = first.rotation_euler.to_matrix() @ Vector((1.0, 0.0, 0.0))
        second = api.panel(
            first.location + axis * 1.91,
            0.41,
            34,
            44,
            (1.0, 0.84, 0.63),
            target + axis * 1.91,
        )
        second.rotation_euler = first.rotation_euler

    if calibration:
        api.scene.cycles.seed = {
            "blank": 17,
            "noise": 101,
            "zero": 67,
            "target": 41,
            "faint": 115,
            "resting": 31,
        }[view]
        for u in (-15.0, 15.0):
            for v in (-10.0, 10.0):
                for w, d in ((1.8, 0.12), (0.12, 1.8)):
                    api.box("Fiducial", (u, v, 0.004), (w, d, 0.008), ink, "marks", 0)
        if view in ("target", "faint"):
            # Geometric positive controls made of optically thick metal.
            # An oxidised nanoscale trail need not behave like these.
            api.pin((-12, 0, 0.011), 2.4, 0.02, api.metal)
            api.box("Stripe", (0, 0, 0.011), (14.0, 0.4, 0.02), api.metal, bevel=0.002)
            for dx, r in [(-5, 0.12), (0, 0.25), (5, 0.5)]:
                api.pin((dx, -2.0, 0.011), r, 0.02, api.metal)
        api.camera((0, 0, 144), (0, 0, 0), 32, 1.5, 0)
        if view != "faint":
            api.panel((0, 1, 44), 44.0, 17.0, 1350, (1, 0.945, 0.885))
        return
    if view == "macro":
        keylight((-6, -44, 83), 31)
    elif view == "mask":
        keylight((-6, -38, 79), 31)
    elif view == "front":
        keylight((24, -71, 85), 24)
    elif view in ("rest", "bare"):
        keylight((4, -42, 109), 35)
    if view == "side":
        api.camera((-5, -85, 39), (0.5, 0, 1.5), 11, 1.75, 0)
    elif view == "macro":
        api.camera((-6, -44, 83), (2, 0, 2), 8.8, 1.72, 3)
    elif view == "mask":
        api.camera((-6, -38, 79), (0, 0, 2), 16, 1.76, 5)
    elif view in ("rest", "bare"):
        api.camera((4, -42, 109), (0, 0, 1), 28, 1.76, 2)
    else:
        api.camera((24, -71, 85), (0, 0, 0.5), 52, 1.61, 4)
