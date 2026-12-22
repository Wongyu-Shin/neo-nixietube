"""Spatial distribution of direct neon 3p excitations per released electron.

Replay four already sampled cases and require exact agreement with the
per-family records. The two sides of the glass are distinct experiments.
"""

import argparse
import json
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from functools import partial
import numpy as np
from scipy.ndimage import gaussian_filter

from .distribution import go, loaded, WEB
from .feedback import generate, path
from .radiance import visual, RGB


def one(c, folder, source, baseline, xyz):
    key = c["key"]
    f = loaded(folder, key)
    cube = np.zeros(f["gas"].shape + (10,), dtype=np.uint32)
    args = {k: v for k, v in c.items() if k not in ("target", "id", "name")}
    t, r, counts, sites = go(folder, repeat=15, cube=cube, **args)
    with np.load(path(baseline, c)) as a:
        for k, b in [("counts", t), ("returns", r), ("sites", sites), ("hist", counts)]:
            assert np.array_equal(a[k], b), k
    n = t.shape[0] * t.shape[1]
    h = f["x"][1] - f["x"][0]
    dz = f["z"][1] - f["z"][0]
    width = round(8 / h)
    x0, y0 = round((-2 - f["x"][0]) / h), round(-f["y"][0] / h)
    # Use integer intervals so the image and volume texture share one
    # coordinate system. Exclude the final, empty edge nodes.
    a = x0 - width
    b = y0 - round(6 / h)
    sub = cube[
        : min(round(6 / dz), len(cube) - 1), b : b + round(12 / h), a : a + 2 * width
    ]
    if key.startswith("under-"):
        sub = sub[::-1]
    weights = sub @ xyz / n
    color = np.maximum(
        0,
        gaussian_filter(weights, (0.115 / dz, 0.18 / h, 0.18 / h, 0), mode="reflect")
        @ RGB.T,
    )
    scaled = (color / (h * h * dz)).astype(np.float32)
    metrics = dict(
        name=key,
        samples=n,
        events=int(cube.sum()),
        inside=int(sub.sum()),
        lumens_per_amp=(cube.sum(axis=(0, 1, 2)) @ xyz)[1] / n,
        lower=[f["x"][a], f["y"][b]],
        extent=[2 * width * h, 12.0, sub.shape[0] * dz],
    )
    print(key, metrics, scaled.max(), flush=True)
    np.savez_compressed(
        folder / f"radiance-{key}.npz", rgb=scaled, metadata=json.dumps(metrics)
    )
    return metrics


def atlas(folder, rows):
    start = 0
    with (WEB.parents[1] / "public/optics/flare.bin").open("wb") as file:
        for m in rows:
            rgb = np.load(folder / ("radiance-" + m["name"] + ".npz"))["rgb"]
            # The clamped linear RGB is entirely in the red and green planes
            # for this direct neon spectrum. Square roots extend the dark range.
            assert rgb.shape[1:] == (60, 80, 3) and rgb[:, :, :, 2].max() == 0.0
            scale = float(rgb.max())
            code = np.rint(np.sqrt(rgb[:, :, :, :2] / scale) * 255.0).astype("u1")
            reconstruction = (code.astype(float) / 255.0) ** 2 * scale
            source = rgb[:, :, :, :2].astype(float)
            error = float(np.abs(reconstruction - source).sum() / source.sum())
            m.update(offset=start, depth=len(rgb), scale=scale, error=error)
            file.write(code.tobytes())
            start += len(rgb)
    (WEB / "flare.json").write_text(json.dumps(rows, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("source", type=Path)
    p.add_argument("baseline", type=Path)
    p.add_argument("folder", type=Path)
    a = p.parse_args()
    cases = [s for s in generate("backing") if s["id"] in (16, 17, 26, 27)]
    xyz = visual(a.source)
    with ThreadPoolExecutor(max_workers=3) as pool:
        rows = list(pool.map(partial(one, **vars(a), xyz=xyz), cases))
    atlas(a.folder, rows)
