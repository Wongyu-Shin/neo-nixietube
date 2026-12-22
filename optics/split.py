"""Two induced charges on equal-volume daughters. The model is an open
test fixture. These are ray-traced reflected lights, never invented sparks.
"""

from math import radians
from pathlib import Path
import bpy
from mathutils import Vector

from board import finish
from bridge import plug, interface
from flare import conductor
from room import walnut


def make(api):
    data = api.cad("split")
    x, y = data["centres"][api.state]
    view = api.view
    model = view == "glb"
    pull = view == "open"
    bare = view == "track"
    close = view == "macro"
    split = view == "posts"
    N = 1.5255
    film = finish(api, "Gold contacts", 0.182)
    glass = {
        s: api.surface(f"Borosilicate {s}", (0.985, 0.997, 1.0), 0, 0.012, N)
        for s in (-1, 1)
    }
    pillars = api.surface("Column", (0.98, 0.997, 1.0), 0, 0.025, N)
    blue = api.surface("Ceramic", (0.018, 0.037, 0.048), 0.195, 0.33, grain=0.006)
    top = api.surface("Clear cover", (0.969, 0.99, 1.0), 0, 0.013, N)
    spacer = api.surface("Alumina spacer", (0.74, 0.701, 0.618), 0, 0.31, grain=0.004)
    for j, ((s, key), vertices, faces) in enumerate(data["parts"]):
        if (
            (bare and s > 0)
            or (close and key in ["button", "lid"] and s > 0)
            or (split and key == "lid")
            or (view == "side" and key in ("spacer", "button", "corner", "base", "lid"))
        ):
            continue
        group = f"s{s}.{key}"
        m = (
            glass[s]
            if key == "glass"
            else dict(
                button=pillars, corner=blue, lid=top, base=blue, spacer=spacer
            ).get(key, film)
        )
        bevel = {
            "spacer": 0.055,
            "base": 0.19,
            "lid": 0.145,
            "corner": 0.035,
            "button": 0.012,
            "glass": 0.008,
        }.get(key, 0.0)
        ob = api.mesh(f"{j:02d} {key}", vertices, faces, m, group, bevel)
        if key in ("left", "right"):
            # Offset only coincident rendering faces to avoid cancellation.
            ob.location.z += s * (0.004 if model else 0.00007)
        if pull:
            ob.location.z += s * (
                {"base": 17.0, "lid": 17.0, "button": 11.0, "corner": 11.0}.get(
                    key, 6.0
                )
            )
        if split and s > 0 and key in ("corner", "button"):
            ob.location.z += 0.8
    forms = data["form"]
    if not model:
        conductor(api)
    for sign in (-1, 1):
        obj = plug(api, forms, 160 if model else 512)
        obj.name = "Drop right" if sign > 0 else "Drop left"
        obj["group"] = "r" if sign > 0 else "l"
        obj.location = (sign * x, y, 0.0)
        if not model:
            if not pull:
                for s in (-1, 1):
                    interface(glass[s], (sign * x, y, 0.5 * s), forms[0][0], N)
            obj.scale.z = 0.9996
    if model:
        return

    path = Path(api.args[6])
    world = api.scene.world.node_tree
    env = world.nodes.new("ShaderNodeTexEnvironment")
    env.image = bpy.data.images.load(str(path / "artist_workshop_2k.hdr"))
    mode = world.nodes.new("ShaderNodeMapping")
    mode.inputs["Rotation"].default_value = (0, 0, radians(143))
    world.links.new(
        world.nodes.new("ShaderNodeTexCoord").outputs["Generated"], mode.inputs[0]
    )
    world.links.new(mode.outputs[0], env.inputs[0])
    world.links.new(env.outputs[0], api.background.inputs["Color"])
    api.scene.render.film_transparent = False
    api.scene.render.image_settings.color_mode = "RGB"
    api.background.inputs["Strength"].default_value = 0.24
    api.scene.view_settings.exposure = 0.72
    api.box(
        "Walnut",
        (0, 0, -23.801 if not pull else -42.81),
        (3600, 3600, 20),
        walnut(api, path),
        bevel=1,
    )
    api.panel((-32, -15, 57), 57, 43, 3100, (1.0, 0.91, 0.78))
    api.panel((47, 11, 27), 10, 85, 2800, (0.74, 0.862, 1))
    api.panel((-34, 12, 27), 7, 67, 1600, (0.835, 0.908, 1))
    api.panel((4, -42, 22), 58, 4, 940, (1, 0.78, 0.58))
    api.panel((-2, 30, 28), 58, 1.4, 320, (0.83, 0.91, 1.0))
    api.panel((22, 30, 13), 2, 20, 240, (1.0, 0.77, 0.58))
    api.panel((7, 26, 0), 8, 4, 135, (1.0, 0.69, 0.40))
    for xpos, w, energy in [(-22, 5, 200), (-12, 1, 97), (5, 5, 147), (22, 2, 83)]:
        api.panel((xpos, -36, 1), w, 11, energy, (0.8, 0.91, 1.0))
    api.panel((36, 9, 1.3), 4, 26, 215, (1.0, 0.83, 0.56))

    if pull:
        api.panel((-33, -35, 19), 46, 17, 1920, (0.83, 0.945, 1.0))
    if view == "front":
        api.panel((-20, 21, 43), 4, 24, 420, (0.55, 0.78, 1.0), (-5, -7, 0))
        api.panel((-6, 22, 44), 3.4, 29, 290, (1.0, 0.56, 0.24), (5, -7, 0))
    if close:
        api.panel((-6, 19, 29), 39, 4, 445, (1.0, 0.48, 0.17), (0, -7, 0))
        api.panel((-4, 16, 28), 37, 1.1, 161, (1.0, 0.8, 0.46), (0, -7, 0))
        api.panel((15, 19, 16), 1.2, 28, 162, (0.58, 0.78, 1.0), (4, -7, 0))
    if bare:
        api.panel((-8.0, 13, 46), 4.2, 38, 585, (0.56, 0.79, 1.0), (-8, 0, 0))
        api.panel((8.0, 13, 46), 3.8, 40, 417, (1.0, 0.54, 0.22), (8, 0, 0))
    if view == "side":
        api.panel((2, -27, 0.1), 5, 7, 42, (1.0, 0.56, 0.23))
        api.panel((-8, -31, -0.15), 7, 10, 59, (0.54, 0.82, 1.0))
    angle, target, span, ratio, roll, aperture = {
        "front": ((31, -76, 103), (0, 0, 0), 67, 1.62, 12, 26),
        "open": ((68, -127, 60), (0, 0, 0), 97, 1.33, -19, 41),
        "macro": ((4, -47, 33), (0, -6.0, 0), 14.7, 1.85, -9, 22),
        "track": ((1, -28, 106), (0, -0.4, 0), 33, 1.39, 0, 32),
        "posts": ((-34, -50, 62), (-1, -5.0, 4.0), 29, 1.47, 17, 35),
        "side": ((3, -63, 1.4), (0, -7, 0), 3.25, 2.4, 0, 29),
    }[view]
    api.camera(angle, target, span, ratio, roll)
    cam = api.scene.camera
    cam.data.dof.use_dof = True
    cam.data.dof.focus_distance = (cam.location - Vector(target)).length
    cam.data.dof.aperture_fstop = aperture
    cam.data.dof.aperture_blades = 9
