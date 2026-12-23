"""Ray trace the detector solids meshed from the STEP readback. Millimetres."""

from math import radians
import numpy as np

from mathutils import Vector


def turned(m):
    tree = m.node_tree
    texture = tree.nodes.new("ShaderNodeTexWave")
    texture.wave_type = "RINGS"
    texture.rings_direction = "Y"
    texture.inputs["Scale"].default_value = 6.2
    texture.inputs["Distortion"].default_value = 0.36
    tree.links.new(
        tree.nodes.new("ShaderNodeTexCoord").outputs["Object"], texture.inputs["Vector"]
    )
    bump = tree.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.28
    bump.inputs["Distance"].default_value = 0.0023
    tree.links.new(texture.outputs["Fac"], bump.inputs["Height"])
    tree.links.new(
        bump.outputs["Normal"], tree.nodes["Principled BSDF"].inputs["Normal"]
    )
    return m


def make(api):
    s = api.surface
    finish = {
        "steel": turned(s("Spindle", (0.535, 0.546, 0.575), 1, 0.286)),
        "housing": turned(s("Sleeve", (0.43, 0.47, 0.515), 1, 0.28)),
        "glass": s("Slide", (0.943, 0.982, 0.986), 0, 0.005, 1.52),
        "foil": s("Sheet", (0.57, 0.575, 0.59), 1.0, 0.172, grain=0.0005),
        "bond": s(
            "Conductive adhesive", (0.121, 0.117, 0.106), 0.45, 0.45, grain=0.001
        ),
        "pickup": s("Pickup", (0.99, 0.722, 0.296), 1.0, 0.312, grain=0.0014),
        "test": turned(s("Target", (0.865, 0.398, 0.196), 0.996, 0.233)),
        "pad": s("Flash", (0.94, 0.632, 0.233), 1.0, 0.365, grain=0.002),
        "pcb": s("Bare substrate", (0.015, 0.107, 0.086), 0.013, 0.46, grain=0.003),
        "slate": s("Laminate", (0.035, 0.085, 0.133), 0.016, 0.385, grain=0.003),
        "shim": s("Spacer", (0.406, 0.441, 0.485), 0.994, 0.363, grain=0.003),
    }
    material = s("Bench", (0.012, 0.018, 0.026), 0.29, 0.49, grain=0.018)
    section = api.view in ("cut", "profile")
    if section:
        finish["steel"] = s("Sawn", (0.545, 0.56, 0.583), 1, 0.327, grain=0.0007)
    for row in api.cad("head-" + ("reference" if api.state else "cell")):
        k, group = row["key"], row["group"]
        if api.view == "pads" and row["level"] < 3:
            continue
        v, f = row["half" if section else "full"]
        edge = dict(
            housing=0.061,
            pcb=0.037,
            slate=0.032,
            steel=0.023,
            shim=0.018,
            test=0.011,
            foil=0.0018,
            bond=0,
            pad=0.005,
            pickup=0.005,
            glass=0.018,
        )[group]
        obj = api.mesh(k, v, f, finish[group], group, edge)
        obj.data.polygons.foreach_set("use_smooth", np.ones(len(f), dtype=bool))
        obj.data.set_sharp_from_angle(angle=radians(26))
        if api.view in ("open", "dry"):
            offset = dict(
                wall=-25,
                joint=-25,
                seat=-25,
                window=-11,
                skin=0,
                annulus=9,
                spacer=9,
                center=9,
                piston=9,
                land=28,
                detect=28,
                drive=28,
                board=28,
            )
            obj.location.y += offset.get(k, row["level"] * 10)
        if api.view == "profile":
            obj.location.y += 3.8 * row["level"]
    eye, aim, span, ratio, roll = {
        "open": ((225, -91, 70), (0, -13, 0), 69, 1.76, -3),
        "profile": ((230, -57, 71), (-5, -4, -1), 59, 1.61, -4),
        "pads": ((58, -100, 66), (0, 0, 0.65), 43, 1.58, -12),
        "cut": ((87, -4, 2), (-0.09, 0.49, 5), 2.93, 1.69, -8),
        "dry": ((158, -100, 51), (0, 6, 0), 56, 1.65, -5),
    }[api.view]
    api.box("Dark bench", (0, 0, -25), (1500, 1800, 3.7), material, "desk", 0.2)
    api.studio()
    api.panel((105, -151, 132), 84, 162, 72500, (1, 0.82, 0.66), (0, 0, 4))
    api.panel((-96, 75, 27), 11, 97, 32600, (0.36, 0.71, 1.0))
    api.panel((-87, -18, -4), 11, 22, 4400, (1.0, 0.69, 0.34), (0, 12, 0))
    api.panel((68, 123, 79), 37, 140, 36400, (0.67, 0.79, 1.0))
    api.panel((-108, -68, -8), 11, 115, 22400, (1, 0.68, 0.38))
    api.panel((-49, -106, -31), 58, 50, 10300, (1, 0.85, 0.68))
    api.panel((-71, -110, -80), 8, 56, 11540, (0.71, 0.76, 1))
    api.panel((82, -6, -9), 22, 28, 4640, (0.93, 0.97, 1))
    if api.view in ("open", "profile", "dry"):
        api.panel((-71, -38, -13), 7, 43, 12500, (0.75, 0.89, 1.0))
    if api.view == "pads":
        api.panel((-12, -29, -15), 17, 51, 1750, (0.81, 0.95, 1.0))
        api.panel((-16, -21, -16), 2, 38, 1200, (0.96, 0.91, 0.72))
    api.camera(eye, aim, span, ratio, roll)
    lens = api.scene.camera.data
    lens.dof.use_dof = True
    lens.dof.focus_distance = (Vector(eye) - Vector(aim)).length
    lens.dof.aperture_blades = 9
    lens.dof.aperture_fstop = lens.lens * 0.001 / (0.45 if api.view == "cut" else 1.4)
