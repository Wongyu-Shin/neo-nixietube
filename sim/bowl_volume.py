"""A family of three-dimensional volumes consistent with S3 side profiles.

Coordinates in mm. Use a constant polygonal volume for the optical object.
The unobservable front/back axis absorbs the variation in projected volume.
"""

import math
import numpy as np
from scipy.ndimage import gaussian_filter1d
from .bowl_trace import KAPPA

RAYS = 96


def cross_section(row, ppm, ul):
    t, h, r = row["profile"].T / ppm
    # The Gaussian average of points within a circle remains within that circle.
    # Smooth both endpoints of a section by the same kernel.
    s, y, a = (gaussian_filter1d(c, 1.55, mode="nearest") for c in (t, h, r))
    a[[0, -1]] = 0.0
    power = 0.5 * RAYS * np.sin(2 * np.pi / RAYS)
    volume = (
        power / 3 * np.sum(np.diff(s) * (a[:-1] ** 2 + a[:-1] * a[1:] + a[1:] ** 2))
    )
    depth = ul / volume
    shape = dict(
        i=row["i"],
        t=round(row["ms"], 6),
        alpha=round(row["section"], 7),
        depth=round(depth, 8),
        rows=np.round(np.column_stack((s, y, a)), 7).tolist(),
    )
    return shape


def mesh(shape):
    alpha = math.radians(shape["alpha"])
    ca, sa = math.cos(alpha), math.sin(alpha)
    vertices = []
    triangles = []
    last = 0
    for i, (s, h, a) in enumerate(shape["rows"]):
        n = 1 if i in (0, len(shape["rows"]) - 1) else RAYS
        start = len(vertices)
        for j in range(n):
            f = 2 * math.pi * j / n
            rad = h + a * math.cos(f)
            vertices.append(
                [s * ca + rad * sa, shape["depth"] * a * math.sin(f), s * sa - rad * ca]
            )
        if i:
            for j in range(RAYS):
                k = (j + 1) % RAYS
                if i == 1:
                    triangles.append((0, start + k, start + j))
                elif n == 1:
                    triangles.append((last + j, last + k, start))
                else:
                    triangles.extend(
                        [
                            (last + j, last + k, start + j),
                            (start + j, last + k, start + k),
                        ]
                    )
        last = start
    return np.asarray(vertices), np.asarray(triangles)


def inspect(shape):
    verts, faces = mesh(shape)
    v = verts[faces]
    triple = np.einsum("ij,ij->i", v[:, 0], np.cross(v[:, 1], v[:, 2]))
    center = (v.sum(axis=1).T @ triple) / (4 * triple.sum())
    return dict(
        volume=triple.sum() / 6,
        wall=np.max(np.linalg.norm(verts[:, [0, 2]], axis=1)),
        depth=np.max(abs(verts[:, 1])),
        center=center,
    )


def optical(rows, wall, setup):
    # The first entered frame and the first landing are cropped. Use the
    # complete passage from frame 27 onward.
    shapes = [cross_section(d, wall.ppm, setup.vol_ul) for d in rows[27:]]
    checks = [inspect(s) for s in shapes]
    if (
        max(x["wall"] - 1 / KAPPA for x in checks) > 1e-6
        or max(abs(x["volume"] - setup.vol_ul) for x in checks) > 2e-6
    ):
        raise ArithmeticError("Invalid envelope")
    return shapes, checks
