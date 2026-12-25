"""Cartesian pre-ignition field for the physical wire stack.

The open span ends at the two glass edges. Conducting sources are fixed.
Reflecting field faces use a zero normal derivative at the box edge;
electrons and ions reaching a box face are lost. Laminar, empty gas.
"""

import ctypes as ct
from functools import lru_cache
from itertools import permutations
from pathlib import Path
import subprocess
import time
import numpy as np
from scipy.spatial import cKDTree
from .choose import sample
from .stack import design

HERE = Path(__file__).resolve().parent
CUTOFF = 0.995


def compile_native(folder):
    folder = Path(folder)
    folder.mkdir(exist_ok=True, parents=True)
    for name, source in [
        ("laplace", HERE / "laplace.cpp"),
        ("avalanche", HERE.parent / "sim/avalanche.cpp"),
    ]:
        subprocess.run(
            [
                "c++",
                "-std=c++17",
                "-O3",
                "-fPIC",
                "-shared",
                str(source),
                "-o",
                str(folder / (name + ".so")),
            ],
            check=True,
        )


@lru_cache(maxsize=2)
def native(folder):
    f = ct.CDLL(str(Path(folder).resolve() / "laplace.so")).solve
    i, d, a = ct.c_int, ct.c_double, ct.c_void_p
    f.argtypes = [i, i, i, a, a, d, i, a]
    f.restype = i
    return f


def laplace(folder, mask, phi, tol=5e-8, iters=200):
    assert phi.shape == mask.shape and phi.dtype == np.float64 and mask.dtype == np.uint8
    assert phi.flags.c_contiguous and mask.flags.c_contiguous and np.max(mask) == 1
    err = np.zeros(iters)
    n = native(folder)(*phi.shape[::-1], mask.ctypes.data, phi.ctypes.data, tol, iters, err.ctypes.data)
    if not err[n - 1] < tol:
        raise ArithmeticError(("multigrid residual", err[: min(n, 12)], err[n - 1]))
    return err[:n]


def setup(
    order=(9, 6),
    h=0.125,
    pitch=1.5,
    width=32,
    height=40,
    depth=12,
    bias=0.35,
    angle=0.0,
    curves=None,
    offset=0.0,
):
    spec = design()
    ny, nx, nz = (int(round(v / h)) for v in [height, width, depth])
    assert all(n % 2 == 0 for n in (nx, ny, nz))
    origin = np.array([nx, ny, nz]) * h / 2
    assert origin[2] > pitch * (len(order) - 1) * 0.5 + 1 + abs(offset)
    mask = np.full((nz + 1, ny + 1, nx + 1), -1, np.int8)
    # Query in the wire plane once for every distinct centre-line.
    xy = np.stack(np.meshgrid(np.arange(nx + 1), np.arange(ny + 1)), axis=-1) * h - origin[:2]
    limit = (0.2 + bias * h) ** 2
    lines = {}
    for j, i in enumerate(order):
        points = spec["rows"][i]["wire"] if curves is None else curves[i]
        p = sample(np.array(points), 12000)
        z = (0.5 * (len(order) - 1) - j) * pitch + offset
        lines[i] = np.column_stack([p, np.full(len(p), z)]) + origin
        d = cKDTree(p).query(xy, distance_upper_bound=np.sqrt(limit) + 0.001)[0] ** 2
        for k in range(nz + 1):
            dz = (k * h - origin[2] - z) ** 2
            if dz > limit:
                continue
            here = d + dz <= limit
            assert np.all(mask[k][here] < 0)
            mask[k][here] = i
    return (mask, lines, origin)


def potential(folder, model, digit=6, tol=5e-8, edge=None):
    mask = model[0]
    phi = np.full(mask.shape, 0.5)
    metal = (mask >= 0).astype("uint8")
    fixed = metal.copy()
    if edge is not None:
        for axis in range(3):
            for data, value in [(fixed, 1), (phi, edge)]:
                data.swapaxes(0, axis)[[0, -1]] = value
    phi[mask >= 0] = 1.0
    phi[mask == digit] = 0.0
    err = laplace(folder, fixed, phi, tol=tol)
    return phi, metal, err


def triangles(mask, digit, h, level=CUTOFF):
    # Exact isosurface of the tetrahedral interpolation used in transport.hpp.
    body = mask == digit
    nz, ny, nx = np.array(body.shape) - 1
    corners = [
        body[k : k + nz, j : j + ny, i : i + nx] for k in range(2) for j in range(2) for i in range(2)
    ]
    union, inside = corners[0].copy(), corners[0].copy()
    for other in corners[1:]:
        union |= other
        inside &= other
    cells = np.argwhere(union & ~inside)
    pieces = []
    for perm in permutations(range(3)):
        shifts = np.vstack([np.zeros(3, int), np.cumsum(np.eye(3, dtype=int)[list(perm)], axis=0)])
        material = np.stack([body[tuple((cells + s).T)] for s in shifts], axis=1) @ np.array(
            [1, 2, 4, 8]
        )
        for index in range(1, 15):
            a = cells[material == index, ::-1]
            if not len(a):
                continue
            sel = (index & 2 ** np.arange(4)) > 0
            # from metal vertices to gas vertices, in Cartesian xyz
            p, q = shifts[sel, ::-1], shifts[~sel, ::-1]
            pts = (p[:, None, :] * level + q[None, :, :] * (1 - level)).reshape(-1, 3)
            direction = q.mean(axis=0) - p.mean(axis=0)
            for ids in [[0, 1, 2], [2, 1, 3]] if len(pts) == 4 else [[0, 1, 2]]:
                tri = pts[ids]
                if np.cross(tri[1] - tri[0], tri[2] - tri[0]) @ direction < 0:
                    tri = tri[::-1]
                pieces.append((a[:, None, :] + tri) * h)
    tri = np.concatenate(pieces)
    cross = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
    area = np.linalg.norm(cross, axis=1)
    return tri, cross / area[:, None], area / 2


def launch(model, digit, h, bins, per, seed, level=CUTOFF):
    mask, lines, origin = model
    tri, normals, area = triangles(mask, digit, h, level)
    tree = cKDTree(lines[digit])
    groups = tree.query(tri.mean(axis=1))[1] * bins // tree.n
    rng = np.random.default_rng(seed)
    sel = []
    for i in range(bins):
        q = np.where(groups == i)[0]
        sel.append(rng.choice(q, size=per, p=area[q] / np.sum(area[q])))
    indices = np.concatenate(sel)
    v = tri[indices]
    f = rng.exponential(size=(len(v), 3))
    starts = np.sum(v * f[:, :, None], axis=1) / np.sum(f, axis=1)[:, None]
    norms = normals[indices]
    starts += norms * 1e-7
    # The drift integrator labels the nearest node at impact.
    from scipy.ndimage import maximum_filter

    affected = np.where(maximum_filter(mask == digit, size=3))
    lab = np.full(mask.shape, -1, dtype=np.int32)
    lab[affected] = tree.query(np.array(affected[::-1]).T * h)[1] * bins // tree.n
    return starts, norms, lab, np.bincount(groups, weights=area, minlength=bins)


def field(folder, model, digit, h, bins, per, seed=137, level=CUTOFF, edge=None):
    phi, metal, err = potential(folder, model, digit, edge=edge)
    starts, normals, wall, areas = launch(model, digit, h, bins, per, seed, level)
    grad = np.empty((*phi.shape, 3))
    for axis in range(3):
        grad[:, :, :, 2 - axis] = np.gradient(phi, h, axis=axis)
    return dict(
        phi=phi - 1.0,
        metal=metal,
        gradient=grad,
        wall=wall,
        starts=starts,
        normals=normals,
        areas=areas,
        error=err,
        h=h,
        bins=bins,
        per=per,
        level=level,
    )


def trial(folder, state, p, V, seed=107, kT=0.5, share=0, mode=0, spacing=0.45, cube=None, stop=500):
    from sim.distribution import execute

    h = state["h"]
    result = execute(
        folder,
        len(state["starts"]),
        seed,
        p,
        (state["phi"].shape[0] - 1) * h,
        V,
        mode=mode,
        share=share,
        kt=kT,
        stop=stop,
        cube=cube,
        field=(
            state["phi"] * V,
            state["metal"],
            state["gradient"],
            state["wall"],
            state["starts"],
            h,
            state["bins"],
        ),
        cutoff=state["level"],
        normals=state["normals"],
        spacing=spacing,
        exact=True,
    )
    return result[:2]


if __name__ == "__main__":
    import sys

    folder = Path(sys.argv[1])
    compile_native(folder)
    h = float(sys.argv[2])
    t = time.time()
    model = setup(h=h)
    print(model[0].shape)
    v = field(folder, model, 6, h, 12, 200)
    print("field time", time.time() - t, v["error"][::4], v["areas"])
    for p, V in [(6.0, 24.0), (4.0, 120.0), (4.0, 170.0), (12.0, 170.0)]:
        t = time.time()
        data, returns = trial(folder, v, p, V)
        print(
            p,
            V,
            "time",
            time.time() - t,
            np.round(data.mean(axis=0)[:13], 3),
            "peak energy residual",
            data[:, 10].max(),
            "back",
            returns.sum() / len(data),
            "max",
            returns.sum(1).max(),
        )
