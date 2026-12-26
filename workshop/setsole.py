"""A passive printed mockup. Meshes and lead curves come from sole.py."""

import json
from setcolumn import circuit
from setrod import materials, room


def assembly(s, m, study=False):
    parts = json.loads((s.out / "sole.json").read_text())
    winding = parts.pop("lines")
    mats = {
        "post": m["core"],
        "base": m["dark"],
        "seat": m["dark"],
        "upper": m["linen"],
        "lower": m["linen"],
        "shell": m["nut"],
        "wrap": m["slate"],
        "shim": m["coat"],
    }
    glb = s.view == "glb"
    gap = s.view == "gaps"
    naked = s.view in ("inside", "stack", "bare", "detail")
    dz = {"seat": 63, "shell": 33, "upper": 20, "lower": 4, "post": 5, "shim": 2, "wrap": 5}
    if s.view == "stack":
        dz = {"upper": 28, "lower": 3, "post": 1, "shim": 0, "wrap": 1}
    for key, (v, f) in parts.items():
        if naked and key in ("shell", "seat"):
            continue
        if s.view in ("inside", "detail") and key == "upper":
            continue
        if s.view == "bare" and key in ("lower", "upper"):
            continue
        if s.view == "seat" and key == "seat":
            continue
        obj = s.mesh(
            "Fit " + key, v, f, mats[key], group="ring-" + key if key in ("lower", "upper") else key
        )
        if gap or s.view == "stack":
            obj.location.z = dz.get(key, 0.0)
    for j, line in enumerate(winding):
        if s.view in ("bare",):
            continue
        ob = circuit(
            s,
            "Winding " + str(j + 1),
            [(line, False)],
            0.535,
            m["winding"],
            "coils",
            j,
            sides=6 if glb else 12,
        )
        if s.view == "stack":
            ob.location.z = 4.5 + 6.5 * j
        elif gap:
            ob.location.z = 6.0 + 3.5 * j
    if study:
        return
    if glb or s.view == "paper":
        mcard = s.mat("Unpressurised paper", (0.72, 0.68, 0.57), 0.66, grain=0.018, scale=13)
        s.turn(
            "Paper cylinder",
            [(27.9, 3.0), (28.0, 3.0), (28.0, 103.0), (27.9, 103.0)],
            mcard,
            steps=176,
            group="paper",
            smooth=False,
        )
        s.box("Registration mark", (28.025, 0, 7.5), (0.06, 0.9, 8.8), m["slate"], 0.02, "paper")


def build(s):
    m = materials(s)
    assembly(s, m)
    s.bake()
    if s.view == "glb":
        return
    room(s, m, False)
    for o in s.scene.objects:
        if o.name == "Surface":
            o.location.y -= 0.95
    for p, w, h, energy, c in [
        ((86, 43, -41), 31, 158, 28000, (0.61, 0.80, 1.0)),
        ((-98, 54, -120), 18, 102, 58000, (1.0, 0.61, 0.32)),
        ((-36, 90, 133), 162, 39, 37000, (0.97, 0.89, 0.80)),
        ((103, 68, 56), 34, 124, 12600, (1.0, 0.88, 0.66)),
    ]:
        s.panel(p, w, h, energy, c, target=(0, -5, 0))
    views = {
        "paper": ((187.0, 89.0, 120.0), (0.0, 33.0, 0.0), 174.0, 0.91, 24),
        "inside": ((-52.0, 74.0, 97.0), (-2.0, -13.0, 0.0), 78.0, 1.38, 34),
        "detail": ((-79.0, 53.0, 52.0), (-12.0, -6.0, 0.0), 41.0, 1.56, 37),
        "slot": ((-102.0, 14.0, 42.0), (-25.0, -11.0, 0.0), 37.0, 1.54, 36),
        "back": ((-138.0, 27.0, 78.0), (-4.0, -13.0, 0.0), 72.0, 1.40, 27),
        "stack": ((-67.0, 48.0, 110.0), (-2.0, -4.0, 0.0), 86.0, 1.37, 36),
        "bare": ((67.0, 64.0, 103.0), (-2.0, -13.0, 0.0), 72.0, 1.43, 32),
        "gaps": ((-88.0, 68.0, 123.0), (-2.0, 15.0, 0.0), 132.0, 0.99, 39),
        "seat": ((47.0, 102.0, 56.0), (0.0, -8.0, 0.0), 84.0, 1.36, 29),
    }
    eye, at, height, ratio, stop = views[s.view]
    s.camera(eye, at, height, ratio, stop=stop)
