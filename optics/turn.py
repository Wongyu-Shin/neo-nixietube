"""Watch the alloy detach from a horizontal window after a normal load reversal.

One scene unit is one millimetre. The drop profiles are sampled finite-volume
and cap solutions in cylindrical coordinates, oriented toward decreasing Z.
"""

import json
from math import pi
from pathlib import Path

import numpy as np
from mathutils import Vector
from flare import conductor
from room import walnut
from settled import profile_mesh
from wheel import light


def profiles():
    info = json.loads(Path("web/app/gallium/orbit-turn.json").read_text())
    times = np.array(info["series"])[:, 0]
    values = np.fromfile("web/public/optics/turn.bin", dtype="<f4").reshape(
        len(times), info["width"], 2
    )
    return times, values


def sample(times, values, seconds):
    i = int(np.clip(times.searchsorted(seconds), 1, len(times) - 1))
    u = np.clip((seconds - times[i - 1]) / (times[i] - times[i - 1]), 0.0, 1.0)
    return values[i - 1] * (1 - u) + values[i] * u


def transit(tag):
    info = json.loads(Path("web/app/gallium/transit-poses.json").read_text())
    times = np.array(info[tag]["series"])[:, 0] * 0.001
    values = np.fromfile("web/public/optics/transit.bin", dtype="<f4").reshape(
        -1, info[tag]["width"], 2
    )
    offset = len(info["held"]["series"]) if tag == "free" else 0
    return times, values[offset : offset + len(times)], info[tag]["frames"]


def make(api):
    glb = api.view == "glb"
    film = api.view == "film"
    passage = api.kind == "transit"
    if passage:
        tag = "free" if film and api.state == 1 else "held"
        times, values, frames = transit(tag)
    else:
        times, values = profiles()
    glass = api.surface("Outer glass", (0.992, 0.998, 1.0), 0, 0.004, 1.515)
    bath = api.surface("Inner glass", (0.999, 1.0, 1.0), 0, 0.004, 1.515 / 1.403)
    black = api.surface("Lacquer", (0.016, 0.026, 0.032), 0.46, 0.205, grain=0.002)
    band = api.surface("Champagne", (0.79, 0.49, 0.22), 0.95, 0.254, grain=0.002)
    if glb:
        for name, z in [("Ceiling", 10.0), ("Floor", -1.0)]:
            api.box(name, (0.0, 0.0, z), (24.0, 18.0, 2.0), glass, "window", 0.06)
        for i in (-1, 1):
            api.box("Edge", (11 * i, 0.0, 4.5), (2.0, 18.0, 9.0), glass, "window", 0.03)
            api.box("Pane", (0.0, 8 * i, 4.5), (20.0, 2.0, 9.0), glass, "window", 0.03)
    else:
        path = Path(api.args[6])
        light(api, path, False, panels=False)
        api.background.inputs["Strength"].default_value = 0.36
        api.scene.view_settings.exposure = 1.1
        conductor(api, 1.403)
        api.box("Outside", (0, 0, 4.5), (24.0, 18.0, 13.0), glass, "window", 0.19)
        inner = api.box("Cavity", (0, 0, 4.5), (20.0, 14.0, 9.0), bath, "window", 0.13)
        inner.data.flip_normals()
        api.box("Walnut", (0, 0, -13.255), (760, 760, 18), walnut(api, path), bevel=0)
        backdrop = api.black
        if passage:
            backdrop = api.surface(
                "Petrol enamel", (0.012, 0.029, 0.041), 0.13, 0.46, grain=0.003
            )
            b = backdrop.node_tree.nodes.get("Principled BSDF")
            b.inputs["Emission Color"].default_value = (0.126, 0.223, 0.251, 1)
            b.inputs["Emission Strength"].default_value = 0.265
            api.background.inputs["Strength"].default_value = 0.105
        api.box("Flag", (0, 26, 4.5), (110, 0.1, 62), backdrop, bevel=0.0)
        api.panel((-14, -19, 11), 2.3, 34, 960, (1, 0.56, 0.22), (0, 0, 7))
        api.panel((-21, 4, 13), 5, 29, 980, (1, 0.85, 0.66), (0, 0, 7))
        api.panel((17, -11, 7), 1.15, 40, 560, (0.32, 0.81, 1.0), (0, 0, 6))
        api.panel((13, 6, 10), 3, 39, 425, (0.34, 0.68, 1.0), (0, 0, 7))
        api.panel((-5, 11, 29), 25, 8, 1150, (0.97, 0.99, 1.0), (0, 0, 5))
        api.panel((-1, -43, 10), 32, 14, 185, (0.87, 0.94, 1.0), (0, 0, 4))
        if passage and api.view != "whole":
            for loc, w, col, m in [
                ((-12, -14, 6), 5, (1, 0.51, 0.16), 1.47),
                ((-16, -9, 6), 1.0, (1, 0.92, 0.78), 0.83),
                ((12, -14, 6), 4.5, (0.1, 0.66, 1), 1.08),
                ((14, -7, 6), 1.0, (0.69, 1.0, 1.0), 0.71),
            ]:
                card = api.surface("Strip", col, 0, 0.45)
                bsdf = card.node_tree.nodes.get("Principled BSDF")
                bsdf.inputs["Emission Color"].default_value = (*col, 1)
                bsdf.inputs["Emission Strength"].default_value = m
                panel = api.box("Light card", loc, (w, 0.12, 18), card, bevel=0.01)
                panel.rotation_euler.z = np.arctan2(loc[0], -loc[1])
    api.box("Upper", (0, 0, 11.46), (25.3, 19.3, 0.91), black, "case", 0.15)
    api.box("Hairline", (0, 0, 11.97), (25.1, 19.1, 0.105), band, "case", 0.034)
    api.box("Top", (0, 0, 12.35), (25.3, 19.3, 0.65), black, "case", 0.145)
    api.box("Foot", (0, 0, -2.70), (25.3, 19.3, 1.39), black, "case", 0.14)
    api.box("Rim", (0, 0, -3.51), (25.1, 19.1, 0.22), band, "case", 0.045)
    api.box("Base", (0, 0, -3.94), (25.3, 19.3, 0.63), black, "case", 0.15)

    def alloy(x):
        o = api.mesh(
            "Alloy",
            *profile_mesh(
                x, 112 if glb or film else 240, 4 if glb else 2 if film else 1
            ),
            api.metal,
            "drop",
        )
        o.rotation_euler.x = pi
        o.location.z = 9.0
        o.data.polygons.foreach_set(
            "use_smooth", np.ones(len(o.data.polygons), dtype=bool)
        )
        return o

    if not glb:
        eye, aim, span, ratio, roll, stop = {
            "whole": ((43, -110, 28), (0, 0, 4.35), 27.0, 1.6, -5, 54),
            "detail": ((-4, -92, 4), (0, 0, 6.88), 5.71, 1.56, 0, 35),
            "face": ((0, -101, 6.7), (0, 0, 6.88), 5.69, 1.55, 0, 48),
            "film": ((0, -101, 6.7), (0, 0, 6.88), 5.69, 1.55, 0, 48),
        }[api.view]
        if passage and api.view in ("face", "film"):
            eye, aim, span, ratio, stop = (0, -155, 4.5), (0, 0, 4.5), 10.8, 1.25, 42
        if passage and api.view == "detail":
            eye, aim, span, ratio, roll, stop = (
                (7, -90, 1.8),
                (0, 0, 2.13),
                5.8,
                1.6,
                0,
                49,
            )
        api.camera(eye, aim, span, ratio, roll)
        lens = api.scene.camera.data.dof
        lens.use_dof = True
        lens.focus_distance = (Vector(eye) - Vector(aim)).length - 2.7
        lens.aperture_fstop = stop
        lens.aperture_blades = 9
    if film:
        dst = api.folder / ("transit-" + tag if passage else "turn")
        dst.mkdir(parents=True, exist_ok=True)
        # 141 frames at 25 frames/s, then a one-second expansion of the final 35 ms.
        timing = (
            np.arange(frames) / 25
            if passage
            else np.r_[np.arange(141) / 25, np.linspace(5.6, times[-1], 26)[1:]]
        )
        for i, t in enumerate(timing):
            obj = alloy(sample(times, values, t))
            api.render(dst / f"{i:03d}.png")
            mesh = obj.data
            api.bpy.data.objects.remove(obj, do_unlink=True)
            api.bpy.data.meshes.remove(mesh)
    else:
        alloy(sample(times, values, api.state * 0.001))
