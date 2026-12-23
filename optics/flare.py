"""Matched views for four independent charge-wake transport calculations."""

import json
from pathlib import Path
import os
import numpy as np
from emitter import cloud


def conductor(api, incident=1.0):
    # The Drude fit for EGaIn is a proxy for the ternary alloy.
    # Complex indices sampled at representative R, G, B wavelengths.
    t = api.metal.node_tree
    metallic = t.nodes.new("ShaderNodeBsdfMetallic")
    metallic.fresnel_type = "PHYSICAL_CONDUCTOR"
    energy = 1239.841984332 / np.array([630.0, 550.0, 460.0])
    nk = np.sqrt(1.08 - 13.5**2 / (energy * (energy + 1j * 1.05))) / incident
    for prop, v in [("IOR", nk.real), ("Extinction", nk.imag)]:
        value = metallic.inputs[prop].default_value
        for i, x in enumerate(v):
            value[i] = float(x)
    metallic.inputs["Roughness"].default_value = 0.045
    metallic.inputs["Thin Film Thickness"].default_value = 3.0 * incident
    metallic.inputs["Thin Film IOR"].default_value = 1.82 / incident
    link = t.links.new
    noise = t.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 3.7
    noise.inputs["Detail"].default_value = 2.1
    link(t.nodes.new("ShaderNodeTexCoord").outputs["Object"], noise.inputs["Vector"])
    bump = t.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.14
    bump.inputs["Distance"].default_value = 0.003
    link(noise.outputs["Fac"], bump.inputs["Height"])
    link(bump.outputs["Normal"], metallic.inputs["Normal"])
    link(metallic.outputs[0], t.nodes["Material Output"].inputs["Surface"])


def make(api):
    front = api.state < 10
    index = api.state % 10
    assert index in (1, 6)
    far = index == 6
    gap = 0.05 if not far else 1.60
    parts = api.cad("metal-back-" + ("far" if far else "near"))
    # Optical indices here refer to the visible. The DC relative permittivity
    # used in the electrostatic solution is a separate parameter.
    cover = api.surface("Test coupon", (0.994, 0.997, 0.999), 0, 0.009, 1.5255)
    backing = api.surface("Lower glass", (0.976, 0.987, 0.992), 0, 0.018, 1.47)
    spec = [
        ("Test coupon", cover, "floor", 0.018),
        ("Equalising frame", api.porcelain, "clamp", 0.25),
        ("Lower glass", backing, "back", 0.085),
        ("Support", api.dark, "carrier", 0.16),
        ("Left spacer", api.pearl, "stop", 0.09),
        ("Right spacer", api.pearl, "stop", 0.09),
    ]
    for (vs, fs), (name, material, group, b) in zip(parts, spec):
        ob = api.mesh(name, vs, fs, material, group, b)
        if api.view == "open":
            ob.location.z += dict(floor=13, clamp=5, back=1, stop=-4, carrier=-11)[
                group
            ]
    shape = json.loads(Path("web/app/gallium/profiles.json").read_text())["shapes"][1]
    drop = api.drop(shape["points"])
    if api.view == "glb":
        return
    conductor(api)
    if api.view == "open":
        drop.location.z += 13.0
        api.camera((62, -112, 83), (0, 0, -2), 70, 1.29)
        api.studio()
        return
    if api.view == "front":
        api.camera((-44, -105, 113), (0, 0, -3), 49, 1.67, -4)
        api.studio()
        api.panel((0, 32, 33), 24, 1, 340, (1.0, 0.82, 0.63))
        return
    api.scene.render.film_transparent = False
    api.scene.render.image_settings.color_mode = "RGB"
    api.background.inputs["Strength"].default_value = 0.048
    # Matched dark-field lighting. The same power is used for the two
    # sides and both distances. Side exposures never mix source terms.
    if api.view in ("macro", "side"):
        key = ("top" if front else "under") + "-gap" + str(index)
        with np.load(api.folder / ("radiance-" + key + ".npz")) as f:
            field = f["rgb"]
            metadata = json.loads(str(f["metadata"]))
        xmin, ymin = metadata["lower"]
        dx, dy, dz = metadata["extent"]
        centre = (
            xmin + dx / 2,
            ymin + dy / 2,
            dz / 2 if front else -0.15 - gap + dz / 2,
        )
        power = float(os.environ.get("NX_FLARE", "0.00055"))
        cloud(api, field, centre, metadata["extent"], power, panel=False)
    if api.view == "side":
        api.camera((-8, -39, 34), (-1, 0, 0.9), 8.6, 1.72)
    else:
        api.camera((-7, -18, 58), (-1.65, 0, 0.84), 10.45, 1.63, -9)
    api.box("Black reference", (0, 0, -21), (82, 72, 2), api.black)
    api.panel((11, 15, 13), 1, 31, 68, (0.69, 0.84, 1.0))
    api.panel((15, 11, 14), 1, 22, 31, (0.69, 0.84, 1.0))
    api.panel((-17, 3, 18), 1.6, 29, 72, (0.84, 0.91, 1.0))
    api.panel((-3, -21, 14), 28, 2.8, 19, (0.89, 0.93, 1.0))
    api.panel((18, -9, 10), 4.0, 29, 54, (0.94, 0.92, 0.86))
    api.panel((-8, 19, 3), 27, 2.4, 36, (0.58, 0.76, 1.0))
