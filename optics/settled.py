"""Revolve the axisymmetric equilibrium cap and retained oil film around Z."""

from __future__ import annotations
from pathlib import Path
from math import pi
import csv
import numpy as np

LAB = Path("web/public/lab")


def outline(t):
    with (LAB / "metal-orbit-rest-film.csv").open() as f:
        lower = [
            (float(q["r"]), float(q["h"]) * 0.001)
            for q in csv.DictReader(f)
            if int(q["id"]) == 0 and float(q["t"]) == t
        ]
    with (LAB / "metal-orbit-rest-shape.csv").open() as f:
        upper = [
            (float(q["r"]), float(q["y"]))
            for q in csv.DictReader(f)
            if float(q["t"]) == t
        ]
    return np.array([(0, lower[0][1]), *lower, *upper[:0:-1], (0, upper[0][1])])


def profile_mesh(samples, count=160, step=1):
    # The point sequence runs from the bottom pole outward then up and
    # back to the top pole. Shared pole vertices avoid zero-area triangles.
    r, z = samples[1:-1:step].T
    theta = np.arange(count) * 2 * pi / count
    verts = (
        np.stack(
            [
                r[:, None] * np.cos(theta),
                r[:, None] * np.sin(theta),
                z[:, None] + theta * 0.0,
            ],
            axis=-1,
        )
        .reshape(-1, 3)
        .tolist()
    )
    a, b = len(verts), len(verts) + 1
    verts.extend([(0.0, 0.0, samples[0, 1]), (0.0, 0.0, samples[-1, 1])])
    faces = []
    for i in range(count):
        j = (i + 1) % count
        faces.append((a, j, i))
        rear = (len(r) - 1) * count
        faces.append((b, rear + i, rear + j))
        for k in range(0, rear, count):
            faces.append((k + i, k + j, k + count + j, k + count + i))
    return verts, faces


def cup(api):
    air = api.surface("Optical glass", (0.996, 0.999, 1.0), 0, 0.004, 1.515)
    bath = api.surface(
        "Glass to silicone", (0.996, 0.999, 1.0), 0, 0.004, 1.515 / 1.403
    )
    body = []
    for r, z in [(12, -2), (12, 11), (10, 11), (10, 9), (10, 0)]:
        body.extend([(-r, -r, z), (r, -r, z), (r, r, z), (-r, r, z)])
    faces = [(3, 2, 1, 0)]
    for k in range(0, 16, 4):
        for i in range(4):
            j = (i + 1) % 4
            faces.append((k + i, k + j, k + j + 4, k + i + 4))
    faces.append((16, 17, 18, 19))
    glass = api.mesh("Cup", body, faces, air, "window", 0.032)
    glass.data.materials.append(bath)
    for p in list(glass.data.polygons)[13:]:
        p.material_index = 1
    if api.view != "glb":
        api.mesh(
            "Oil surface",
            body[12:16],
            [(0, 1, 2, 3)],
            api.surface("Oil", (0.999, 1, 1), 0, 0.004, 1.403),
            "window",
        )
    api.box("Dark backing", (0, 12.25, 4.5), (23, 0.36, 12.8), api.dark, "case", 0.08)
    api.box("Platen", (0, 0, -2.87), (28, 28, 1.73), api.porcelain, "case", 0.26)
    api.box("Copper", (0, 0, -3.98), (27.55, 27.55, 0.48), api.brass, "case", 0.1)


def make(api):
    from flare import conductor
    from wheel import light

    glb = api.view == "glb"
    if not glb:
        light(api, Path(api.args[6]), False, panels=False)
        api.background.inputs["Strength"].default_value = 0.48
        api.scene.view_settings.exposure = 1.55
        conductor(api, 1.403)
        api.panel((-17, -8, 14), 3, 42, 1100, (1.0, 0.69, 0.36), (0, 0, 2.0))
        api.panel((16, -4, 10), 2, 27, 425, (0.38, 0.68, 1.0), (0, 0, 2.0))
        api.panel((1, 13, 25), 23, 13, 710, (0.98, 0.99, 1.0), (0, 0, 2.0))
        api.panel((-2, -41, 8), 37, 32, 350, (0.84, 0.91, 1.0), (0, 0, 2.0))
        api.box("Base", (0, 0, -6.23), (400, 400, 4), api.black, "stand", 0.0)
    cup(api)
    ob = api.mesh(
        "Alloy",
        *profile_mesh(outline(api.state), 112 if glb else 256, 4 if glb else 2),
        api.metal,
        "drop",
    )
    for p in ob.data.polygons:
        p.use_smooth = True
    if glb:
        return
    if api.view == "detail":
        api.camera((2.2, -72, 10.1), (0.0, 0.0, 1.48), 5.0, 1.64)
    elif api.view == "profile":
        api.camera((0.0, -89, 2.8), (0.0, 0.0, 1.53), 4.45, 1.56)
    elif api.view == "whole":
        api.camera((31, -112, 61), (0.0, 0.0, 2.0), 31, 1.52)
    else:
        raise ValueError(api.view)
