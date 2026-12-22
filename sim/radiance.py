"""3D emissivity, XYZ photon weights and data textures for the P10 test.

Derived from the same trajectories and atomic weights as electron_survey.
The smooth volume is an illustration at fixed exposure. The quantitative
unblurred counts in the manuscript use the simulated events directly.
"""

import argparse
from concurrent.futures import ThreadPoolExecutor
from functools import partial
import hashlib
import json
from pathlib import Path

import numpy as np
from scipy.ndimage import gaussian_filter
from .electron import run, WEB, ROOT
from .electron_survey import configurations

OUT = ROOT / "web/public/optics"
# Transform from XYZ to linear sRGB (D65).
RGB = np.array(
    [
        [3.2404542, -1.5371385, -0.4985314],
        [-0.969266, 1.8760108, 0.041556],
        [0.0556434, -0.2040259, 1.0572252],
    ]
)


def visual(source):
    path = source / "nx-xyz.csv"
    assert (
        hashlib.sha256(path.read_bytes()).hexdigest()
        == "fa663e3535a7e0763a745993a1f0a192eb0275ac46ad2d1befd7626841e713c1"
    )
    cmf = np.loadtxt(path, delimiter=",").T
    table = json.loads((WEB / "spectrum.json").read_text())
    xyz = np.zeros((10, 3))
    for row in table["lines"]:
        vec = np.array([np.interp(row["air_nm"], cmf[0], c) for c in cmf[1:]])
        xyz[row["level"]] += (
            683 * row["prob"] * (row["upper_eV"] - row["lower_eV"]) * vec
        )
    assert np.allclose(xyz[:, 1], [x["lm_A"] for x in table["levels"]], rtol=1.0e-5)
    return xyz


def sample(c, directory, source):
    name = c["tag"]
    file = directory / f"emission-{name}.npz"
    if file.exists():
        return
    opts = {k: v for k, v in c.items() if k not in ["tag", "group", "id"]}
    target = opts["n"]
    digit = opts["digit"]
    x, y = 12 * (digit % 5 - 2), 8.6 if digit < 5 else -8.6
    xyz = visual(source)
    # z from 0 to 1.5 above the metal. y and x are local glyph coordinates.
    voxels = np.zeros((15, 144, 120, 3))
    totals = np.zeros(10)
    for i in range(0, target, 225000):
        settings = dict(opts, n=min(225000, target - i), seed=opts["seed"] + i * 239)
        result = run(directory, **settings)
        assert result[:, 11].max() < 1.0e-6 and np.all(result[:, 6] != 4)
        direct = result[(result[:, 6] >= 6) & (result[:, 6] < 16)]
        bands = direct[:, 6].astype(int) - 6
        totals += np.bincount(bands, minlength=10)
        pos = direct[:, [2, 1, 0]] - [0.0, y - 7.2, x - 6.0]
        for j in range(3):
            voxels[:, :, :, j] += np.histogramdd(
                pos,
                bins=voxels.shape[:3],
                range=[(0, 1.5), (0, 14.4), (0, 12)],
                weights=xyz[bands, j],
            )[0]
    # Units lumen/ampere per cubic mm, then linear RGB for rendering.
    blurred = gaussian_filter(voxels, (0.8, 1.35, 1.35, 0), mode="reflect") / (
        target * 0.001
    )
    rgb = np.maximum(0.0, blurred @ RGB.T).astype(np.float32)
    np.savez_compressed(
        file, rgb=rgb, stats=totals, xyz=totals @ xyz / target, n=target
    )
    print(
        name,
        int(totals.sum()),
        (totals @ xyz / target).round(3),
        np.quantile(rgb[:, :, :, 0].sum(0) * 0.1, [0.9, 0.99, 1]).round(3),
        flush=True,
    )


def setups():
    for config in configurations("labels"):
        if config["rows"] == 4 or config["digit"] == 8:
            yield dict(
                config,
                tag=f"{config['digit']}-{config['rows']}-24",
                n=2250000 if config["digit"] == 8 else 675000,
            )
    for rows, v in [(1, 24), (4, 20), (4, 30)]:
        yield dict(
            digit=8,
            rows=rows,
            v=v,
            n=2250000,
            p=12,
            bias=10,
            stop=110.0,
            seed=9135353 + v * 173 + rows,
            tag=f"8-{rows}-{v}",
        )


def pack(directory):
    # Per-digit scalar texture for WebGL additive ray integration.
    # Volume is 120 x 144 x 15. Store the square root for faint tails.
    meta = []
    with (OUT / "emitter.bin").open("wb") as f:
        for digit in range(10):
            key = f"{digit}-4-24"
            d = np.load(directory / f"emission-{key}.npz")
            m = d["rgb"]
            value = 0.2126 * m[..., 0] + 0.7152 * m[..., 1] + 0.0722 * m[..., 2]
            value = np.flip(value.reshape(15, 72, 2, 60, 2).mean((2, 4)), 0)
            scale = float(value.max())
            color = np.maximum(0.0, RGB @ d["xyz"]) / d["xyz"][1]
            f.write(np.rint(255 * np.sqrt(value / scale)).astype(np.uint8).tobytes())
            meta.append(
                dict(
                    scale=scale,
                    tint=color.round(6).tolist(),
                    samples=int(d["n"]),
                    events=int(d["stats"].sum()),
                )
            )
    (WEB / "volume.json").write_text(json.dumps(meta, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("source", type=Path)
    parser.add_argument("directory", type=Path)
    parser.add_argument("--jobs", type=int, default=4)
    args = parser.parse_args()
    with ThreadPoolExecutor(max_workers=args.jobs) as pool:
        configs = sorted(setups(), key=lambda q: q["digit"] != 8)
        list(
            pool.map(
                partial(sample, directory=args.directory, source=args.source), configs
            )
        )
    pack(args.directory)
