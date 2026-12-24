"""Real cosine modes, normals and closed meshes for the field cells (mm)."""

import numpy as np


def radii(shape, theta, phi):
    n = max(v[1] for v in shape["coeff"])
    k = max(v[0] for v in shape["coeff"])
    z = np.cos(theta)
    y = np.zeros((k + 1, n + 1, len(z)))
    y[0, 0] = 1
    for m in range(k + 1):
        if m:
            y[m, m] = (
                np.sin(theta)
                * y[m - 1, m - 1]
                * (1 if m == 1 else np.sqrt((2 * m - 1) / (2 * m)))
            )
        if m < n:
            y[m, m + 1] = np.sqrt(2 * m + 1) * z * y[m, m]
        for i in range(m + 2, n + 1):
            y[m, i] = (
                (2 * i - 1) * z * y[m, i - 1]
                - np.sqrt((i - 1) ** 2 - m * m) * y[m, i - 2]
            ) / np.sqrt(i * i - m * m)
    cm = np.zeros((k + 1, n + 1))
    for m, i, b in shape["coeff"]:
        cm[m, i] = b * np.sqrt(2 * i + 1)
    table = np.einsum("mlp,ml->pm", y, cm)
    r = shape["a"] * np.einsum(
        "pm,mk->pk", table, np.cos(np.outer(np.arange(k + 1), phi))
    )
    if not np.isfinite(r).all() or abs(r / shape["a"] - 1.0).max() > 0.1:
        raise ValueError("Unexpected radius")
    return r


def swept(theta, phi, radii, half, angle=0.0, height=0.0):
    """Outside faces then reversed inside faces on a strip or a whole sphere."""
    n = len(phi)
    count = n - 1 if half else n
    directions = np.stack(
        [
            np.outer(np.sin(theta), np.cos(phi)),
            np.outer(np.sin(theta), np.sin(phi)),
            -np.outer(np.cos(theta), np.ones(n)),
        ],
        axis=-1,
    )
    v = []
    faces = []

    def point(x):
        i = len(v)
        v.append(x)
        return i

    indices = []

    def face(f, flip=False):
        z = list(dict.fromkeys(f))
        if len(z) > 2:
            faces.append(z[::-1] if flip else z)

    for layer, r in enumerate(radii):
        points = (
            directions
            * np.broadcast_to(np.asarray(r), directions.shape[:2])[:, :, None]
        )
        mesh = []
        for i, line in enumerate(points):
            if abs(np.sin(theta[i])) < 1.0e-10:
                mesh.append([point(line[0])] * n)
            else:
                mesh.append([point(x) for x in line])
        for a, b in zip(mesh, mesh[1:]):
            for j in range(count):
                ell = (j + 1) % n
                face([a[j], a[ell], b[ell], b[j]], bool(layer))
        indices.append(mesh)
    if len(radii) == 2:
        out, inside = indices
        for j in range(count):
            k = (j + 1) % n
            face([out[-1][j], out[-1][k], inside[-1][k], inside[-1][j]])
        if half:
            for i in range(len(theta) - 1):
                for side in (0, -1):
                    face(
                        [
                            out[i][side],
                            out[i + 1][side],
                            inside[i + 1][side],
                            inside[i][side],
                        ],
                        side == -1,
                    )
    x, y, z = np.array(v).T
    c, s = np.cos(angle), np.sin(angle)
    return np.stack([c * x - s * z, y, s * x + c * z + height], axis=-1), faces


def patch(
    radius, width, angle, thickness, centre, half=False, cap=0.0, steps=50, n=270
):
    theta = np.linspace(0, width / radius if not cap else cap, steps + 1)
    phi = np.linspace(0, np.pi if half else np.pi * 2, n + int(half), endpoint=half)
    return swept(theta, phi, [radius + thickness, radius], half, angle, centre)


def metal(shape, n=288, k=180):
    theta = np.linspace(0, np.pi, k + 1)
    phi = np.linspace(0, 2 * np.pi, n, endpoint=False)
    return swept(
        theta, phi, [radii(shape, theta, phi)], False, 0.0, shape["a"] + shape["gap"]
    )
