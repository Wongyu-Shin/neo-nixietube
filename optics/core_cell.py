"""Ray trace the solids of the guarded electrical test carrier, mm."""

from pathlib import Path
from mathutils import Vector
import numpy as np
from rail import finish
from flare import conductor
from wheel import light


def make(api):
    view = api.view
    pos = float(api.state)
    light(api, Path(api.args[6]), False, panels=False)
    api.background.inputs["Strength"].default_value = 0.31
    api.scene.view_settings.exposure = (
        0.76 if view in ("whole", "fixture", "apart") else 0.04
    )
    api.scene.cycles.sample_clamp_indirect = 11
    s = api.surface
    metals = s("Turned brass", (0.85, 0.48, 0.145), 0.975, 0.24, grain=0.0013)
    m = {
        "base": s("Anodised graphite", (0.014, 0.028, 0.036), 0.58, 0.345, grain=0.004),
        "holder": s(
            "Machined insulating clamp", (0.041, 0.102, 0.096), 0.0, 0.36, grain=0.003
        ),
        "guide": s("Guide", (0.80, 0.73, 0.56), 0.0, 0.307, grain=0.0014),
        "left": metals,
        "right": metals,
        "wire": s("Fine brass", (0.96, 0.625, 0.247), 1.0, 0.17, grain=0.0003),
        "foot": api.black,
        "window": s("Enclosure", (0.991, 0.997, 0.998), 0, 0.006, 1.51),
        "tube": s("Hollow rail", (0.997, 0.999, 1.0), 0, 0.008, 1.51),
    }
    api.box(
        "Support",
        (0, 0, -10.95),
        (1400, 1300, 4),
        s("Slate", (0.032, 0.041, 0.056), 0.1, 0.62, grain=0.024),
        bevel=0.0,
    )
    api.panel((-76, -33, 79), 20, 91, 16200, (1.0, 0.75, 0.53))
    api.panel((82, 58, 65), 25, 98, 27500, (0.48, 0.76, 1.0))
    api.panel((107, -25, 12), 8, 101, 9600, (1.0, 0.82, 0.57))
    api.panel((1, -91, 72), 115, 9, 9600, (0.76, 0.89, 1.0))
    api.panel((-20, -102, 12), 95, 69, 3300, (0.95, 0.98, 1.0), glossy=False)
    api.panel((-101, 16, 29), 21, 90, 8400, (0.23, 0.71, 1.0))
    api.panel((8, 63, 108), 168, 34, 21800, (0.65, 0.79, 1.0))
    api.panel((-12, 78, 9), 42, 34, 5500, (0.34, 0.63, 1.0))
    if view in ("whole", "apart", "fixture"):
        api.panel((31, -96, 17), 7, 85, 7200, (1.0, 0.74, 0.50))
    for row in api.cad(api.kind + "-cell"):
        g, k = row["group"], row["name"]
        if view in (
            "sleeves",
            "uncover",
            "bottom",
            "path",
            "split",
            "joint",
            "crown",
        ) and g not in (
            "tube",
            "left",
            "right",
            "wire",
        ):
            continue
        if view in ("uncover", "split", "joint") and g == "tube":
            continue
        bevel = dict(
            base=0.29,
            holder=0.024,
            guide=0.014,
            foot=0.10,
            left=0.009,
            right=0.009,
            window=0.031,
        ).get(g, 0.0)
        obj = finish(api.mesh(k, row["v"], row["t"], m[g], g, bevel))
        if view == "apart":
            obj.location.z += dict(
                tube=33, window=33, holder=8.0, guide=8.0, left=8.0, right=8.0, wire=8.0
            ).get(g, 0.0)
            obj.location.y += -4 if g in ("tube", "window") else 0.0
    if view not in ("fixture", "joint"):
        d = np.load(api.folder / (api.kind + "-soda.npz"))
        conductor(api, 1.0)
        for node in api.metal.node_tree.nodes:
            if node.type == "BSDF_METALLIC":
                node.inputs["Thin Film Thickness"].default_value = 0.0
        o = finish(
            api.mesh(
                "Gliding bead", d["v"].tolist(), d["t"].tolist(), api.metal, "drop"
            )
        )
        o.location.x = pos
        if view == "apart":
            o.location.z += 33
            o.location.y -= 4
    camera = {
        "whole": ((83, -211, 78), (0, 0, 1), 75, 1.92, -3),
        "apart": ((75, -220, 85), (0, 0, 17.5), 88, 1.82, -1),
        "sleeves": ((-0.5, -83, 29), (0, 0, 1.34), 15.0, 1.90, -6),
        "uncover": ((29.0, -41, 7.2), (8.5, 0, 1.0), 8.7, 1.8, -5),
        "fixture": ((75, -58, 32), (54, 0, 0.5), 13.0, 1.7, 0),
        "inner": ((pos + 4.0, -56, 17), (pos, 0, 1.74), 9.0, 1.74, -6),
        "path": ((-8, -59, 52), (0, 0, 1.1), 14.0, 1.91, -7),
        "split": ((0, -22, 96), (-1.8, 0, 0.4), 15.5, 2.0, -8),
        "joint": ((29, -14, 25), (0, -0.60, 0.0), 5.8, 1.88, -29),
        "crown": ((23, -32, 16), (1.3, 0, 1.65), 7.4, 1.8, -9),
    }
    api.camera(*camera[view])
    if view in ("fixture", "inner", "whole", "crown", "joint"):
        lens = api.scene.camera.data
        lens.dof.use_dof = True
        focus = {
            "crown": (pos, -1.3, 1.24),
            "joint": (0.0, -1.5, 0.15),
            "fixture": (54.0, -1.5, 0.0),
            "inner": (pos, -1.6, 2.0),
            "whole": (pos, 0.0, 2.0),
        }[view]
        lens.dof.focus_distance = (Vector(camera[view][0]) - Vector(focus)).length
        lens.dof.aperture_fstop = {
            "fixture": 20.0,
            "inner": 38.0,
            "whole": 8.0,
            "crown": 38.0,
            "joint": 34.0,
        }[view]
        lens.dof.aperture_blades = 9
