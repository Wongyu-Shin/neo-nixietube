"""View a floating 4 mm square of charge with a moving drop above the same glass.
Dimensions in mm. The optical reticle is on the reverse of a 1 mm coupon.
"""

import json
from math import radians
from pathlib import Path

import bpy
import numpy as np
from emitter import cloud
from flare import conductor


def make(api):
    i = api.state
    pulse = api.kind == "pulse"
    x = 2 if pulse else (0, 0.4, 1, 2, 3, 4, 6, 8)[i // 2]
    assert 0 <= i < 16
    slide = api.surface("Contact glass", (0.988, 0.995, 0.998), 0, 0.012, 1.5255)
    api.box("Slide", (0, 0, -0.5), (36, 24, 1), slide, "floor", 0.065)
    shape = json.loads(Path("web/app/gallium/profiles.json").read_text())["shapes"][1]
    drop = api.drop(shape["points"])
    drop.location.x = x
    # Optical fiducials mark the projection of the 4 mm charge source. They
    # never sit on the wet face and they do not represent metal traces.
    index = api.surface("Reticle ink", (0.35, 0.405, 0.437), 0, 0.45)
    spot = api.surface("Amber index", (0.91, 0.42, 0.125), 0, 0.39)

    def mark(a, b, w, h, m=index):
        api.box("Reticle", (a, b, -1.006), (w, h, 0.01), m, "index", 0)

    for a in (-1, 1):
        for b in (-1, 1):
            mark(-4.6 + a * 1.76, 2 * b, 0.48, 0.039)
            mark(-4.6 + a * 2, 1.76 * b, 0.039, 0.48)
    for n in range(-14, 15):
        major = n % 5 == 0
        for k in (-1, 1):
            h = 0.59 if major else 0.28
            mark(
                n,
                k * (4.52 + h / 2),
                0.062 if major else 0.032,
                h,
                spot if n == 0 else index,
            )
            if n < 14:
                mark(n + 0.5, k * 4.6, 0.03, 0.16)
    api.box("Matte backstop", (0, 0, -7), (42, 30, 2), api.black, "carrier", 0.32)
    # The supports only touch at the perimeter, outside the observation area.
    for k in (-1, 1):
        api.box("Glass rest", (k * 17.1, 0, -3.5), (1.4, 20, 5), api.dark, "seat", 0.22)
    if api.view == "glb":
        return
    conductor(api)
    tree = api.scene.world.node_tree
    env = tree.nodes.new("ShaderNodeTexEnvironment")
    env.image = bpy.data.images.load(str(Path(api.args[6]) / "artist_workshop_2k.hdr"))
    mapping = tree.nodes.new("ShaderNodeMapping")
    mapping.inputs["Rotation"].default_value = (0, 0, radians(87))
    tree.links.new(
        tree.nodes.new("ShaderNodeTexCoord").outputs["Generated"], mapping.inputs[0]
    )
    tree.links.new(mapping.outputs[0], env.inputs[0])
    tree.links.new(env.outputs[0], api.background.inputs["Color"])
    api.scene.render.film_transparent = False
    api.scene.render.image_settings.color_mode = "RGB"
    api.background.inputs["Strength"].default_value = 0.44
    if api.view == "front":
        from room import walnut

        api.background.inputs["Strength"].default_value = 0.8
        api.box(
            "Desk", (0, 0, -24), (650, 460, 32), walnut(api, Path(api.args[6])), bevel=4
        )
        api.panel((-31, -10, 26), 5, 53, 830, (0.71, 0.88, 1))
        api.panel((32, 6, 26), 5, 51, 950, (0.95, 0.86, 0.73))
        api.panel((10, 31, 26), 28, 4, 370, (1, 0.85, 0.75))
        api.camera((15, -64, 79), (0, 0, -3.5), 44, 1.58, 3)
        return
    if api.view != "dark":
        with np.load(api.folder / f"{api.kind}-map-{i}.npz") as f:
            field = f["rgb"]
            metadata = json.loads(str(f["metadata"]))
        assert metadata["x"] == x and metadata["id"] == i
        x0, y0 = metadata["lower"]
        w, h, d = metadata["extent"]
        cloud(
            api,
            field,
            (x0 + w / 2, y0 + h / 2, d / 2),
            metadata["extent"],
            metadata["gain"] if pulse else 0.00037,
            panel=False,
        )
    if api.view == "side":
        api.camera((-13, -44, 16), (-1.0, 0, 1.55), 8.8, 1.95, -3)
    elif api.view == "long":
        api.camera((-4, -30, 89), (1.1, 0, 1.0), 13.8, 1.84, -1)
    else:
        api.camera((-4, -30, 89), (-1.0, 0, 1.0), 11.35, 1.65, -1)
    api.box("Reference", (0, 0, -11), (130, 120, 2), api.black)
    api.panel((11, 15, 13), 1, 31, 68, (0.69, 0.84, 1.0))
    api.panel((15, 11, 14), 1, 22, 31, (0.69, 0.84, 1.0))
    api.panel((-17, 3, 18), 1.6, 29, 82, (0.84, 0.91, 1.0))
    api.panel((-3, -21, 14), 28, 2.8, 17, (0.89, 0.93, 1.0))
    api.panel((18, -9, 10), 4.0, 29, 166, (0.94, 0.92, 0.86))
    api.panel((-8, 19, 3), 27, 2.4, 56, (0.58, 0.76, 1.0))
