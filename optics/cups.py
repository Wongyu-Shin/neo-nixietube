"""Opposed cups and dry carrier. mm. Section planes cut only the housing."""

from mathutils import Vector
from pathlib import Path
import json
from wheel import light
from rail import finish
from flare import conductor
from peel import liquid


def make(api):
    v = api.view
    cut = v in ("pocket", "halves", "joint")
    pos = float(api.state)
    light(api, Path(api.args[6]), False, False)
    api.bpy.data.objects["Desk"].location.z = -220.0
    api.background.inputs["Strength"].default_value = 0.225
    api.scene.view_settings.exposure = 0.53 if v not in ("drive", "guide") else 0.85
    api.scene.cycles.sample_clamp_indirect = 16
    api.scene.cycles.adaptive_threshold = 0.010
    conductor(api)
    m = api.surface
    gold = m("Gunmetal bronze", (0.81, 0.436, 0.117), 0.96, 0.266, grain=0.0014)
    chrome = m("Polished steel", (0.62, 0.662, 0.693), 1.0, 0.192, grain=0.00035)
    body = m("Turned stainless", (0.446, 0.50, 0.567), 0.985, 0.331, grain=0.0014)
    mats = dict(
        base=m("Graphite anodise", (0.024, 0.042, 0.062), 0.55, 0.365, grain=0.0025),
        foot=m("Slate", (0.035, 0.045, 0.052), 0.32, 0.482, grain=0.012),
        holder=m("Milled carrier", (0.033, 0.118, 0.116), 0.31, 0.335, grain=0.002),
        tube=m("Fused silica", (0.997, 0.999, 1.0), 0.0, 0.014, 1.46),
        film=m("Adhesive", (0.33, 0.182, 0.061), 0.0, 0.418, grain=0.00072),
        channelA=chrome,
        channelB=chrome,
        shank=chrome,
        hub=chrome,
        wire=m("Cu", (0.926, 0.406, 0.18), 0.985, 0.216, grain=0.0003),
        shield=body,
        spacer=m("PTFE", (0.724, 0.753, 0.77), 0.0, 0.398, grain=0.0016),
        belt=m("Reinforced belt", (0.018, 0.016, 0.023), 0.0, 0.51, grain=0.006),
        gold=gold,
        clamp=gold,
    )
    moving = api.cad("movers")
    cuts = {p["name"]: p for p in api.cad("cups-cuts")} if cut else {}
    for original in api.cad("cups-cell"):
        k, g = original["name"], original["group"]
        if k == "lake":
            continue
        part = cuts.get(k, original)
        r = dict(
            holder=0.174,
            clamp=0.086,
            base=0.128,
            foot=0.476,
            tube=0.024,
            film=0.006,
            hub=0.052,
            shield=0.044,
            wire=0.006,
            spacer=0.026,
            shank=0.026,
            belt=0.045,
            gold=0.054,
        ).get(g, 0.025)
        obj = finish(api.mesh(k, part["v"], part["t"], mats[g], g, r))
        obj.location.z += moving.get(k, 0) * pos
        if v == "joint" and k in moving:
            obj.location.x += 9.0
            obj.location.y -= 5.0
    # Polish the radius digitisation and restore volume as in the original
    # 276th-frame study. The electrical and CAD meshes keep the full samples.
    p = json.loads(Path("web/app/gallium/peel/shapes.json").read_text())["2"]["276"]
    p["x"] = [0] * len(p["r"])
    for key in ("base", "height"):
        p[key] += pos - 1.0002
    liquid(api, p, 9.0 if v == "joint" else 0.0, -5.0 if v == "joint" else 0.0)
    api.panel((-135, -62, 77), 12, 459, 95800, (1.0, 0.727, 0.42))
    api.panel((125, -84, -6), 24, 487, 78300, (0.59, 0.84, 1.0))
    api.panel((201, 17, 81), 69, 475, 265000, (0.49, 0.73, 1.0))
    api.panel((-143, 32, 0), 74, 431, 98000, (0.61, 0.83, 1.0))
    api.panel((45, -186, 193), 208, 201, 53800, (0.95, 0.98, 1.0), glossy=False)
    api.panel((-48, 29, 280), 212, 58, 180000, (1.0, 0.82, 0.65))
    if v in ("centre", "throat"):
        api.panel((-26, -19, 2.5), 6.2, 18, 1600, (1.0, 0.621, 0.268))
        api.panel((11, -28, 5), 2.0, 34, 730, (0.46, 0.82, 1.0))
        api.panel((25, 7, 1), 12.0, 8, 1620, (0.32, 0.75, 1.0))
        api.panel((-8, 19, 0), 14.0, 4, 965, (1.0, 0.91, 0.75))
        api.panel((15, -16, -5), 4.0, 8, 405, (1.0, 0.865, 0.63))
    if cut:
        api.panel((58, -67, 55), 3.0, 98, 7870, (1.0, 0.65, 0.37), (0, 0, 45))
        api.panel((-39, -42, 45), 8.6, 166, 15300, (0.51, 0.815, 1.0), (0, 0, 45))
    if v == "drive":
        api.panel(
            (-220, -205, -32), 143.0, 526.0, 296000, (0.78, 0.898, 1.0), (0, 0, -40)
        )
        api.panel((27, 175, 125), 183.0, 280.0, 562000, (1.0, 0.73, 0.495), (0, 0, -60))
    if v == "halves":
        api.panel((31, -71, -63), 8.0, 182.0, 24400, (1.0, 0.68, 0.48), (0, 0, -36))
        api.panel((-32, -66, 6), 33.0, 183.0, 12500, (0.63, 0.815, 1.0), (0, 0, -33))
    if v == "guide":
        api.panel((9, -120, 175), 92.0, 9.0, 18700, (1.0, 0.75, 0.375), (20, 0, 170))
    views = {
        "centre": ((11, -54, -0.25), (0, 0, -0.13), 5.3, 1.855, -6),
        "pocket": ((23, -59, 54), (0, -0.3, 49.25), 10.9, 1.88, -11),
        "halves": ((51, -274, 12), (0, 1, 0), 121.0, 1.905, -70),
        "drive": ((-329, -823, 128), (8, 20, -10), 494.0, 0.72, 0),
        "guide": ((86, -151, 234), (14, 19, 173), 64.0, 1.72, -9),
        "joint": ((-7, -82, 43), (6.72, -2.2, 40.45), 24.75, 1.812, 63),
        "throat": ((-18, -65, 6), (0, 0, 0.6), 17.6, 1.8, 16),
    }
    api.camera(*views[v])
    api.scene.camera.data.clip_end = 5200.0
    if v in ("pocket", "centre", "throat", "guide", "joint"):
        cam = api.scene.camera.data
        cam.dof.use_dof = True
        cam.dof.aperture_fstop = {
            "centre": 64.0,
            "throat": 36.0,
            "pocket": 48.0,
            "guide": 19.0,
            "joint": 25.0,
        }[v]
        cam.dof.aperture_blades = 9
        p = list(views[v][1])
        if v in ("centre", "pocket"):
            p[1] = -1.08
        cam.dof.focus_distance = (Vector(views[v][0]) - Vector(p)).length
