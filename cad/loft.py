"""Sample each free boundary about the long axis for the interactive 3D viewer.
There is no interpolation between states. Each stored distance is a ray from
the interior to the same closed triangular surface used by the Cycles camera.
"""

from pathlib import Path
from argparse import ArgumentParser
import csv
import json

import numpy as np
import vtk
from vtk.util.numpy_support import numpy_to_vtk, numpy_to_vtkIdTypeArray

ROOT = Path(__file__).resolve().parents[1]
NX, NA = 72, 64
UNITS = 10000


def locator(v, f):
    geo = vtk.vtkPolyData()
    p = vtk.vtkPoints()
    p.SetData(numpy_to_vtk(np.ascontiguousarray(v, dtype=float), deep=True))
    geo.SetPoints(p)
    tri = vtk.vtkCellArray()
    tri.SetData(
        3,
        numpy_to_vtkIdTypeArray(
            np.ascontiguousarray(f.ravel(), dtype=np.int64), deep=True
        ),
    )
    geo.SetPolys(tri)
    tree = vtk.vtkStaticCellLocator()
    tree.SetDataSet(geo)
    tree.BuildLocator()
    return tree


class Cross:
    def __init__(self, v, f):
        self.tree = locator(v, f)
        self.param = vtk.mutable(0.0)
        self.sub = vtk.mutable(0)
        self.index = vtk.mutable(0)
        self.where = [0.0, 0.0, 0.0]
        self.uv = [0.0, 0.0, 0.0]

    def first(self, p, q):
        if not self.tree.IntersectWithLine(
            p, q, 1.0e-9, self.param, self.where, self.uv, self.sub, self.index
        ):
            raise ValueError((p, q))
        return float(self.param)


def store(rad, x, z):
    a = np.r_[x, z, rad.ravel()]
    assert np.isfinite(a).all() and a.min() >= 0 and a.max() < 65535 / UNITS
    return np.rint(a * UNITS).astype("<u2")


def sample(v, f):
    pole = v[np.argmax(v[:, 0])]
    x, z = pole[0], pole[2]
    cast = Cross(v, f)
    # The furthest points occur as a symmetric pair spanning y = 0.
    x = cast.first((0.0, 0.0, z), (8.0, 0.0, z)) * 8
    r = np.zeros((NX, NA + 1))
    angles = np.arange(NA + 1) * np.pi / NA
    rays = list(zip(np.sin(angles) * 7, np.cos(angles) * 7))
    for i, t in enumerate(x * np.sin(np.arange(NX) * np.pi / (2 * NX))):
        p = (t, 0.0, z)
        for j, (y, h) in enumerate(rays):
            r[i, j] = 7 * cast.first(p, (t, y, z + h))
    return store(r, x, z)


def expand(encoded):
    a = encoded.astype(float) / UNITS
    x, z = a[:2]
    radius = a[2:].reshape((NX, NA + 1))
    radius = np.concatenate([radius, radius[:, -2:0:-1]], 1)
    radius = np.concatenate([radius[:0:-1], radius], 0)
    pos = x * np.sin(np.arange(1 - NX, NX) * np.pi / (2 * NX))[:, None]
    theta = (np.arange(2 * NA) * np.pi / NA)[None, :]
    vertices = np.stack(
        [
            pos + radius * 0,
            radius * np.sin(theta),
            np.maximum(0, z + radius * np.cos(theta)),
        ],
        axis=-1,
    )
    return np.vstack([vertices.reshape((-1, 3)), [-x, 0, z], [x, 0, z]])


def triangles():
    n = 2 * NA
    end = (2 * NX - 1) * n
    i = np.arange(end - n)
    k = (i + 1) % n + (i // n) * n
    t = np.arange(n)
    u = (t + 1) % n
    return np.vstack(
        [
            np.stack([i, i + n, k], 1),
            np.stack([k, i + n, k + n], 1),
            np.stack([0 * t + end, t, u], 1),
            np.stack([t + end - n, 0 * t + end + 1, u + end - n], 1),
        ]
    )


def volume(v, f):
    a, b, c = v[f].transpose((1, 0, 2))
    return float((np.cross(a, b) * c).sum() / 6)


def distances(v, tree):
    where = [0.0] * 3
    si = vtk.mutable(0)
    id = vtk.mutable(0)
    d = vtk.mutable(0.0)
    out = []
    for p in v:
        tree.FindClosestPoint(p, where, id, si, d)
        out.append(float(d))
    return np.sqrt(out)


def compare(folder, i):
    v = np.load(folder / f"vertices-{i:03d}.npy").astype(float)
    f = np.load(folder / f"faces-{i:03d}.npy")
    raw = sample(v, f)
    points = expand(raw)
    indices = triangles()
    orig = volume(v, f)
    proxy = volume(points, indices)
    # Surface distances at vertices in both directions, not Hausdorff bounds.
    d = distances(v, locator(points, indices))
    e = distances(points, locator(v, f))
    return raw, dict(
        frame=i,
        volume=orig,
        proxy=proxy,
        relative=proxy / orig - 1,
        rms_mm=np.sqrt(np.mean(d * d)),
        max_mm=np.max(d),
        reverse_mm=np.max(e),
        xMax=raw[0] / UNITS,
        pole_z=raw[1] / UNITS,
    )


def run(folder):
    records = json.loads((ROOT / "web/app/gallium/fusion.json").read_text())["frames"]
    data = []
    checks = []
    for i in range(len(records)):
        a, r = compare(folder, i)
        data.append(a)
        checks.append(r)
        if i % 20 == 0:
            print(i, r["relative"], r["max_mm"], flush=True)
    bounds = {
        k: max(abs(float(s[k])) for s in checks)
        for k in ["relative", "max_mm", "rms_mm", "reverse_mm"]
    }
    if bounds["relative"] > 0.015 or bounds["max_mm"] > 0.25:
        raise ArithmeticError(bounds)
    print(bounds, flush=True)
    (ROOT / "web/app/gallium/loft.json").write_text(
        json.dumps(
            dict(nx=NX, na=NA, units=UNITS, count=len(records), **bounds),
            separators=(",", ":"),
        )
        + "\n"
    )
    np.stack(data).astype("<u2").tofile(ROOT / "web/public/optics/gallium.bin")
    with (ROOT / "web/public/lab/metal-loft.csv").open("w", newline="") as file:
        rows = csv.DictWriter(file, fieldnames=list(checks[0]))
        rows.writeheader()
        rows.writerows(checks)


if __name__ == "__main__":
    parser = ArgumentParser()
    parser.add_argument("folder", type=Path)
    run(**vars(parser.parse_args()))
