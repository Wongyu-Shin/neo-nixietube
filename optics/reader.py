"""Poisson pickup shown on its assembly datums and a separated presentation."""

from pathlib import Path
import json
from math import radians
import bpy

from flare import conductor


def make(api):
    glass = api.surface("Borosilicate tint", (0.975, 0.994, 0.998), 0, 0.009, 1.5255)
    cover = api.surface("Coated window", (0.95, 0.99, 0.992), 0, 0.015, 1.49)
    cu = api.surface("Sensing copper", (0.89, 0.41, 0.175), 0.99, 0.226, grain=0.00056)
    shield = api.surface(
        "Dark guard", (0.116, 0.137, 0.158), 0.92, 0.294, grain=0.00044
    )
    frame = api.surface("Nickel frame", (0.285, 0.31, 0.344), 0.88, 0.327, grain=0.0011)
    board = api.surface("Laminate", (0.041, 0.084, 0.067), 0.09, 0.315, grain=0.0014)
    material = dict(
        floor=glass,
        window=cover,
        lower=cu,
        via=cu,
        lead=cu,
        lowerguard=shield,
        case=board,
        rail=frame,
        lid=frame,
    )
    shift = dict(
        window=20,
        lid=14,
        floor=6,
        rail=-3.5,
        lower=-10,
        lowerguard=-10,
        via=-10,
        lead=-10,
        case=-10,
    )
    for name, g, v, f in api.cad("reader"):
        if api.view in ("pads", "macro") and g in ("lid", "window", "rail"):
            continue
        if api.view == "pads" and g == "floor":
            continue
        edge = (
            0.009
            if g in ("lower", "lowerguard", "lead")
            else 0.018
            if g in ("via", "case")
            else 0.082
        )
        o = api.mesh(name, v, f, material[g], g, edge)
        if api.view == "open":
            o.location.z += shift[g]
            if g in ("lid", "window"):
                o.location.y += 14
            elif g not in ("rail", "floor"):
                o.location.y -= 18
    if api.view != "pads":
        profile = json.loads(Path("web/app/gallium/profiles.json").read_text())[
            "shapes"
        ][1]
        ball = api.drop(profile["points"])
        ball.location.x = 2
        if api.view == "open":
            ball.location.z += 6
    if api.view == "glb":
        return
    conductor(api)
    t = api.scene.world.node_tree
    env = t.nodes.new("ShaderNodeTexEnvironment")
    env.image = bpy.data.images.load(str(Path(api.args[6]) / "artist_workshop_2k.hdr"))
    rot = t.nodes.new("ShaderNodeMapping")
    rot.inputs["Rotation"].default_value = (0, 0, radians(36))
    t.links.new(t.nodes.new("ShaderNodeTexCoord").outputs["Generated"], rot.inputs[0])
    t.links.new(rot.outputs[0], env.inputs[0])
    t.links.new(env.outputs[0], api.background.inputs["Color"])
    api.scene.render.film_transparent = False
    api.scene.render.image_settings.color_mode = "RGB"
    api.background.inputs["Strength"].default_value = 0.7
    if api.view == "open":
        api.camera((97, -125, 79), (0, 0, 1.8), 88, 1.34, -3)
        api.box("Seamless grey background", (0, 0, -48), (850, 850, 2), api.black)
        api.panel((4, 64, 52), 54, 12, 4800, (0.88, 0.92, 1))
        api.panel((58, 15, 24), 10, 89, 4200, (0.68, 0.83, 1))
        api.panel((-38, -20, 33), 6, 75, 2750, (1, 0.80, 0.64))
        api.panel((-14, 10, -7), 22, 1, 70, (0.94, 0.96, 1))
        api.panel((8, -47, 41), 42, 11, 5700, (0.94, 0.96, 1))
    else:
        from room import walnut

        api.box(
            "Workbench",
            (0, 0, -23.67),
            (440, 390, 32),
            walnut(api, Path(api.args[6])),
            bevel=3,
        )
        api.panel((-28, -14, 32), 3.2, 48, 920, (0.97, 0.83, 0.67))
        api.panel((28, 3, 26), 3.2, 56, 850, (0.73, 0.886, 1))
        api.panel((-11, 26, 29), 25, 3.2, 660, (0.9, 0.96, 1))
        api.panel((4, -30, 19), 32, 2.8, 380, (0.79, 0.88, 1))
        if api.view == "pads":
            api.camera((5, -52, 82), (0, 0, -6), 23, 1.76, -4)
        elif api.view == "macro":
            api.camera((4, -48, 79), (0, 0, -2), 18.5, 1.7, -9)
        else:
            api.camera((26, -45, 104), (0, 0, 0.1), 48, 1.6, -7)
