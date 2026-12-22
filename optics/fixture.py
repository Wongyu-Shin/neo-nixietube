"""Assembly sequence of the unpowered P10 gauge. Each part is from STEP."""

import json
from mathutils import Vector
from pathlib import Path
import bpy
import room


def make(api):
    spec = json.loads(Path("web/app/planar/fit.json").read_text())
    pose = api.state
    orbit = api.view == "glb"
    metal = api.surface("Cold rolled foil", (0.46, 0.45, 0.46), 1, 0.25, grain=0.003)
    rail = api.surface("Amber polymer", (0.33, 0.122, 0.036), 0.03, 0.34, grain=0.005)
    ivory = api.surface("White polymer", (0.7, 0.679, 0.616), 0, 0.40, grain=0.005)
    group = (
        ["case", "clamp", "clamp"]
        + ["digit"] * 10
        + ["rail", "rail", "screen", "lid", "lid"]
    )
    shade = {
        "case": api.dark,
        "clamp": ivory,
        "digit": metal,
        "rail": rail,
        "screen": api.metal_wire,
        "lid": api.porcelain,
    }
    explode = {
        "case": 0,
        "clamp": 13,
        "digit": 6.5,
        "rail": 19,
        "screen": 33,
        "lid": 42,
    }
    parts = api.cad("p10-fit")

    def show(name, p, g):
        v, f = p
        amount = explode[g] if pose == 6 else 0
        pts = [(x, y, z + amount) for x, y, z in v]
        return api.mesh(
            name,
            api.rotate(pts) if orbit else pts,
            f,
            shade[g],
            g,
            0.028 if g in ("digit", "screen") else 0.07,
        )

    if pose in (0, 1):
        show("Framed numerals", api.cad("p10-carrier")[0], "digit")
    for i, (name, part, g) in enumerate(zip(spec["names"], parts, group)):
        threshold = {
            "case": 0,
            "clamp": 1,
            "digit": 2,
            "rail": 3,
            "screen": 4,
            "lid": 5,
        }
        if pose >= threshold[g] or orbit:
            o = show(name, part, g)
            if g == "digit":
                o["digit"] = i - 3
    if orbit:
        return
    folder = Path(api.args[6])
    scene = api.scene
    scene.render.film_transparent = False
    scene.render.image_settings.color_mode = "RGB"
    world = scene.world.node_tree
    env = world.nodes.new("ShaderNodeTexEnvironment")
    env.image = bpy.data.images.load(str(folder / "artist_workshop_2k.hdr"))
    world.links.new(env.outputs[0], api.background.inputs["Color"])
    api.background.inputs["Strength"].default_value = 0.75
    scene.view_settings.exposure = 0.65
    wood = room.walnut(api, folder)
    api.box("Bench", (0, 0, -17.4), (900, 620, 30), wood, bevel=2)
    mat = api.surface("Inspection matte", (0.012, 0.014, 0.017), 0, 0.73, grain=0.010)
    api.box("Matte backing", (0, 0, -2.337), (57, 33, 0.124), mat, bevel=0.05)
    api.panel((-78, -54, 99), 36, 115, 26700, (0.81, 0.91, 1))
    api.panel((56, 42, 144), 112, 75, 40200, (1, 0.9, 0.83))
    api.panel((64, 113, 100), 147, 16, 22000, (1, 0.96, 0.84))
    api.panel((-31, -119, 40), 32, 74, 7500, (0.67, 0.81, 1.0))
    api.panel((-46, 108, 201), 116, 88, 92000, (0.87, 0.93, 1.0))
    c = (42, -117, 212)
    aim = (0, 0, 0)
    field = 86
    if pose == 6:
        c = (136, -223, 157)
        aim = (0, 0, 20)
        field = 103
    if api.view == "macro":
        c = (-59, -34, 62)
        aim = (-31, 1, 1.7)
        field = 22
    api.camera(c, aim, field, 1.55)
    cam = scene.camera.data
    cam.dof.use_dof = True
    cam.dof.aperture_blades = 8
    cam.dof.focus_distance = (Vector(c) - Vector(aim)).length
    cam.dof.aperture_fstop = 0.03 if pose != 6 else 0.052
