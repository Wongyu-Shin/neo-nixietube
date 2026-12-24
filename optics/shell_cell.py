"""Laboratory macro views in millimetres. Physical glass, free metal surface,
external split electrodes and a charcoal backdrop. No light source in the alloy.
"""

import json
from pathlib import Path
import numpy as np
from math import pi
from wheel import light
from flare import conductor
from rail import finish
from shell_mesh import patch, metal


def make(api):
    path = Path("web/app/gallium/shell/shapes.json")
    shapes = json.loads(path.read_text())
    view = api.view
    tag = {
        0: "point0",
        1: "point406",
        2: "wide100",
        3: "early100",
        4: "sheet100",
        5: "wide0",
        6: "sheet0",
    }[api.state]
    spec = shapes[tag]
    light(api, Path(api.args[6]), False, False)
    api.scene.cycles.adaptive_threshold = 0.007
    api.scene.cycles.sample_clamp_indirect = 44
    api.scene.cycles.blur_glossy = 0.015
    api.background.inputs["Strength"].default_value = 0.34
    api.scene.view_settings.exposure = 0.92
    conductor(api)
    t = spec["wall"]
    R = spec["a"] + spec["ell"] + spec["gap"]
    B = R + t
    cut = view in ("section", "detail", "stack")
    arc = view == "movie"
    spread = view == "stack"
    color = api.surface
    au = color("Evaporated gold", (0.95, 0.638, 0.266), 0.987, 0.174, grain=0.00025)
    glass = color("Borosilicate", (0.998, 0.999, 1), 0, 0.009, 1.497)
    wall = color(
        "Matte green-black screen", (0.008, 0.035, 0.052), 0.1, 0.69, grain=0.001
    )
    # Room and soft boxes stay outside the volume being imaged.
    api.box("Flag", (0, 20, 0), (260, 1, 820 if arc else 225), wall, bevel=0.06)
    api.box(
        "Bed",
        (0, 0, -34 if arc else (-24 if view == "reverse" else -12)),
        (225, 179, 1),
        wall,
        bevel=0.04,
    )
    api.panel((-6, -11, 13), 11, 3.5, 1170, (1, 0.975, 0.892), (0, 0, 1))
    api.panel((-16, -5, 3), 1.5, 19, 1050, (1, 0.53, 0.205))
    api.panel((14, -2, 9), 7, 12, 1480, (0.52, 0.9, 1.0))
    api.panel((4, 9, 4), 4, 17, 910, (0.51, 0.75, 1))
    api.panel((-4, 5, 16), 13, 2.3, 930, (1, 0.79, 0.52))
    api.panel((5, -10, -7), 10, 1.1, 269, (0.89, 0.961, 1))
    api.panel((-4, -11, -0.4), 1.4, 6, 167, (1, 0.74, 0.49))
    api.panel((-10, 6, -5), 2.3, 8.1, 480, (1, 0.76, 0.4))
    if view == "throat":
        assert spec["flat"]
        glow = api.source("Light slit", (1.0, 0.537, 0.164), 2.85)
        api.box("Backlight", (0, 8, 0.15), (5, 0.25, 1.08), glow, bevel=0.001)

    def add(n, data, mat, grp):
        v, f = data
        return finish(api.mesh(n, v.tolist(), f, mat, grp))

    if spec["flat"]:
        sy = 3 if cut else 6
        api.box(
            "Sheet",
            (0, sy / 2 if cut else 0, -t / 2),
            (6.65, sy, t),
            glass,
            bevel=0.006,
        )
    else:
        cap = 0.51 * pi if view == "cup" or arc else pi
        add(
            "Glass",
            patch(R, 0, 0, t, R, cut, cap, 190, 300 if cut else 500),
            glass,
            "glass",
        )
    for sign in [-1, 1]:
        a = spec["r"]
        offset = (a + 0.5 * spec["space"]) * sign
        dz = 0.96 if spread else 0.0
        if spec["flat"]:
            api.bpy.ops.mesh.primitive_cylinder_add(
                vertices=260,
                radius=a,
                depth=0.006,
                location=(offset, 0, -t - 0.0035 - dz),
            )
            api.part(api.bpy.context.object, "Electrode", au, "signal", 0.0007)
        else:
            add(
                "Electrode",
                patch(
                    B + 0.0004,
                    a,
                    offset / B,
                    0.006,
                    R - dz,
                    cut,
                    steps=43,
                    n=160 if cut else 256,
                ),
                au,
                "signal",
            )
    bead = add("Liquid", metal(spec, n=340, k=320), api.metal, "liquid")
    if spread:
        bead.location.z += 1.35
    if arc:
        api.panel((-6, 5, -18), 19, 24, 450, (1, 0.877, 0.755))
        api.panel((1, 13, -7), 3, 14, 95, (1, 0.85, 0.54))
        trajectory(api, spec)
        return
    if view == "throat":
        api.camera((0, -45, 0.024), (0, 0, 0.024), 0.173, 1.69)
    elif view == "detail":
        api.camera((0.01, -48, 0.13), (0, 0, 0.18), 1.10, 1.75)
    elif view == "section":
        api.camera((1.68, -24, 3.09), (0, 0, 0.96), 3.50, 1.62)
    elif view == "stack":
        api.camera((4.5, -21, 8.8), (0, 0, 1.16), 5.81, 1.53)
    elif view == "cup":
        api.camera((4, -21, 20.5), (0, 0, 2.45), 6.70, 1.60)
    elif view == "reverse":
        api.camera((0.3, -13, -16), (0, 0, 0.02), 4.64, 1.61)
    elif view == "pearl":
        api.camera(
            (2, -18, 8.7),
            (0, 0, 3.45 if not spec["flat"] else 0.85),
            8.92 if not spec["flat"] else 4.15,
            1.58,
        )
    else:
        raise ValueError(view)
    api.scene.camera.data.clip_start = 0.01
    api.scene.camera.data.clip_end = 2000


def trajectory(api, spec):
    """Fixed object, same lens and HDR illumination along a vertical arc."""
    import os
    from mathutils import Vector

    flat = spec["flat"]
    target = Vector((0, 0, 0.82 if flat else 1.72))
    span = 4.98 if flat else 8.42
    k = 23.0
    api.camera((0, -k, target.z), target, span, 1.62)
    camera = api.scene.camera
    camera.data.clip_start = 0.01
    camera.data.clip_end = 2000
    api.scene.render.use_persistent_data = True
    name = "sheet" if flat else "bowl"
    for i in range(-40, 41):
        dest = api.folder / f"shell-{i}-{name}.png"
        if (
            os.environ.get("NX_RESUME") == "1"
            and dest.is_file()
            and dest.stat().st_size > 16000
        ):
            continue
        angle = np.deg2rad(1.75 * i)
        phi = np.deg2rad(11.0)
        pos = Vector(
            (np.cos(angle) * np.sin(phi), -np.cos(angle) * np.cos(phi), np.sin(angle))
        )
        camera.location = target + pos * k
        api.point(camera, target)
        api.bpy.context.view_layer.update()
        api.render(dest)
