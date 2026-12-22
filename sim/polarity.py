"""Reciprocal polarity experiment on one grid, with an explicit metal surface.

For positive glass, launch electrons at the metal, using triangles of the
linearly interpolated occupancy field. Equal solid angle is not equal area.
Sample a cosine hemisphere about each local normal. Collect feedback at the
same surface. Report both estimates and the resolution dependence.
"""

from argparse import ArgumentParser
from concurrent.futures import ThreadPoolExecutor
from functools import partial, lru_cache
from itertools import permutations
import math
import json
from pathlib import Path

import numpy as np
from scipy.stats import qmc

from .distribution import go, loaded, source, execute
from .feedback import area_of
from .feedback_report import bootstrap, csvfile, write


def triangles(metal, h, dz, cutoff):
    """Contour each grid tetrahedron. Four crossings give two triangles."""
    assert 0.0 < cutoff < 1.0
    dims = np.array([h, h, dz])
    cubes = metal[:-1, :-1, :-1].shape
    code = np.zeros(cubes, dtype=np.uint8)
    for i in range(8):
        c, b, a = [(i >> k) & 1 for k in range(3)]
        code += metal[a : a + cubes[0], b : b + cubes[1], c : c + cubes[2]] * 2**i
    anchors = np.argwhere((code > 0) & (code < 255))[:, ::-1]
    vertices = []
    orientation = []
    for order in permutations(range(3)):
        basis = np.zeros((4, 3), dtype=int)
        basis[1:] = np.cumsum(np.eye(3, dtype=int)[list(order)], axis=0)
        i, j, k = (anchors[:, None, :] + basis).transpose(2, 0, 1)
        values = metal[k, j, i] @ np.array([1, 2, 4, 8])
        for key in range(1, 15):
            bits = (key >> np.arange(4)) & 1
            high = basis[bits == 1]
            low = basis[bits == 0]
            offsets = (low[:, None, :] * (1 - cutoff) + high * cutoff).reshape(-1, 3)
            indices = [[0, 1, 2]] if len(offsets) == 3 else [[0, 1, 2], [1, 2, 3]]
            for ids in indices:
                tri = offsets[ids]
                norm = np.cross(*(np.diff(tri, axis=0) * dims))
                outward = (low[0] - high[0]) * dims
                if norm @ outward < 0:
                    norm *= -1
                cells = anchors[values == key]
                if not len(cells):
                    continue
                vertices.append((cells[:, None, :] + tri) * dims)
                orientation.append(np.tile(norm, (len(cells), 1)))
    v = np.vstack(vertices)
    n = np.vstack(orientation)
    areas = np.linalg.norm(n, axis=1) / 2
    return v, n / (2 * areas[:, None]), areas


@lru_cache(maxsize=3)
def shell(folder, key, cutoff, rows, cols, centre=0.0):
    d = loaded(folder, key)
    h = d["x"][1] - d["x"][0]
    dz = d["z"][1]
    v, n, areas = triangles(d["metal"], h, dz, cutoff)
    z, y, x = [d[k] for k in ("z", "y", "x")]
    # The source and impacts use identical labels at the nearest mesh node.
    height = v[:, :, 2].max()
    levels = np.minimum(rows - 1, np.floor(z * rows / height)).astype(int)
    sectors = np.minimum(
        cols - 1, np.floor(np.arctan2(np.abs(y[:, None]), centre - x) * cols / np.pi)
    ).astype(int)
    label = np.ascontiguousarray((levels[:, None, None] * cols + sectors), np.int32)
    # Uniform quadrature over triangles, followed by stratified sampling.
    u, b, c = qmc.Sobol(3, scramble=True, seed=3536).random_base2(18).T
    idx = np.searchsorted(np.cumsum(areas), u * areas.sum())
    a = np.sqrt(b)
    weights = np.stack([1.0 - a, a * (1.0 - c), a * c], axis=1)
    loc = np.einsum("ijk,ij->ik", v[idx], weights)
    normal = n[idx]
    i, j, k = np.floor(loc / np.array([h, h, dz]) + 0.5).astype(int).T
    code = label[k, j, i]
    classes = [np.flatnonzero(code == i) for i in range(rows * cols)]
    assert all(len(ids) for ids in classes)
    mass = np.array([len(ids) for ids in classes]) / len(code)
    return label, loc, normal, classes, mass, float(areas.sum())


def reverse(
    folder,
    key,
    charge,
    rows=3,
    cols=5,
    repeat=520,
    seed=28,
    cutoff=0.995,
    spacing=0.2,
    stop=320.0,
    centre=0.0,
    torr=40.0,
    plate=None,
    **options,
):
    d = loaded(folder, key)
    label, loc, normal, classes, mass, area = shell(
        folder, key, cutoff, rows, cols, centre
    )
    group = rows * cols
    rng = np.random.default_rng(seed)
    pick = np.column_stack([rng.choice(ids, size=repeat) for ids in classes]).ravel()
    origins = np.ascontiguousarray(loc[pick] + normal[pick] * 1.0e-7)
    u = np.ascontiguousarray(normal[pick])
    h = d["x"][1] - d["x"][0]
    dz = d["z"][1]
    v = -d["gas"] * (charge / (area_of(key) if plate is None else plate))
    v -= v.max()
    assert np.ptp(v) < 690 and v.max() <= 1.0e-8
    gz, gy, gx = np.gradient(v, dz, h, h)
    field = (v, d["metal"], np.stack([gx, gy, gz], axis=-1), label, origins, h, group)
    out, returns, _ = execute(
        folder,
        len(pick),
        seed,
        torr,
        d["z"][-1],
        0.0,
        stop=stop,
        normals=u,
        field=field,
        cutoff=cutoff,
        spacing=spacing,
        exact=True,
        **options,
    )
    assert out[:, 9].sum() == 0 and out[:, 10].max() < 1.0e-6
    return (
        out.reshape(repeat, group, -1),
        returns.reshape(repeat, group, group),
        np.arange(group),
        mass,
        area,
    )


def one(
    key,
    charge,
    reverse_sign,
    folder,
    repeat=520,
    seed=28,
    cutoff=0.995,
    spacing=0.2,
    stop=320.0,
    rows=3,
    cols=5,
):
    groups = rows * cols
    if reverse_sign:
        records, back, sites, weights, area = reverse(
            folder, key, charge, rows, cols, repeat, seed, cutoff, spacing, stop
        )
    else:
        d = loaded(folder, key)
        size = d["free"].sum()
        records, back, _, sites = go(
            folder,
            key=key,
            density=charge / area_of(key),
            p=40,
            seed=seed,
            rows=rows,
            cols=cols,
            cutoff=cutoff,
            exact=True,
            spacing=spacing,
            stop=stop,
            repeat=math.ceil(repeat * groups / size),
        )
        area = area_of(key)
        weights = np.bincount(sites) / len(sites)
    M, rho, low, high = bootstrap(back, sites, seed)
    totals = np.stack([records[:, sites == j, :].mean((0, 1)) for j in range(groups)])
    means = weights @ totals
    item = dict(
        key=key,
        metalSource=reverse_sign,
        charge=charge,
        seed=seed,
        cutoff=cutoff,
        spacing=spacing,
        stop=stop,
        rows=rows,
        cols=cols,
        area=area,
        samples=int(np.prod(records.shape[:2])),
        ions=means[3],
        light=means[5],
        returned=weights @ M.sum(1),
        rho=rho,
        low=low,
        high=high,
        timeout=means[8] / (means[3] + 1),
        error=records[:, :, 10].max(),
    )
    print(
        key,
        charge,
        reverse_sign,
        cutoff,
        *(round(item[k], 4) for k in ("area", "ions", "returned", "rho", "timeout")),
        flush=True,
    )
    return item, dict(
        M=M.round(7).tolist(),
        ions=totals[:, 3].round(7).tolist(),
        light=totals[:, 5].round(7).tolist(),
        fraction=weights.round(8).tolist(),
    )


def cases():
    for key, charge in [
        ("clear", 100.0),
        ("clear", 135.0),
        ("top-gap1", 100.0),
        ("top-gap6", 100.0),
    ]:
        for rev in (False, True):
            yield dict(
                key=key, charge=charge, reverse_sign=rev, repeat=1040, stop=500.0
            )
    for key in ("clear", "top-gap6"):
        for opts in [
            dict(spacing=0.1),
            dict(cutoff=0.5),
            dict(cutoff=0.90),
            dict(rows=5, cols=10, repeat=312),
        ]:
            for rev in (False, True):
                yield dict(key=key, charge=100.0, reverse_sign=rev, **opts)
    for key in ("fine", "top-gap1fine", "top-gap6fine"):
        for rev in (False, True):
            yield dict(key=key, charge=100.0, reverse_sign=rev)


def task(pair, folder):
    i, c = pair
    f = folder / f"reverse-{i:02}.json"
    if not f.exists():
        a, b = one(**c, folder=folder, seed=1478247 + 4093 * i)
        f.write_text(json.dumps([a, b]) + "\n")
    row, data = json.loads(f.read_text())
    assert (
        row["key"] == c["key"]
        and row["charge"] == c["charge"]
        and row["metalSource"] == c["reverse_sign"]
    )
    return row, data


def run(folder, jobs):
    source(folder)
    tasks = list(enumerate(cases()))
    for key in sorted(set(c["key"] for i, c in tasks)):
        loaded(folder, key)
    with ThreadPoolExecutor(max_workers=jobs) as pool:
        experiments = list(pool.map(partial(task, folder=folder), tasks))
    csvfile("polarity", [v[0] for v in experiments])
    write(
        "polarity",
        dict(rows=[v[0] for v in experiments], details=[v[1] for v in experiments[:8]]),
    )


if __name__ == "__main__":
    p = ArgumentParser()
    p.add_argument("folder", type=Path)
    p.add_argument("--jobs", type=int, default=4)
    run(**vars(p.parse_args()))
