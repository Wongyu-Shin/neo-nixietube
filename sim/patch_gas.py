"""Frozen Ne transport during a charge-conserving translation.
Run via scripts/rebuild.py after the neon and patch fields.
"""

import argparse
import hashlib
import json
import math
from concurrent.futures import ThreadPoolExecutor
from functools import partial
from pathlib import Path

import numpy as np
from scipy.ndimage import gaussian_filter

from .distribution import WEB, go, loaded, operator, source
from .patch import key, variants
from .patch_slide import FRACTIONS, dyn, spread
from .radiance import RGB, visual


def screen():
    for x in [0, 0.4, 1, 2, 3, 4, 6, 8]:
        for pressure in [20, 40]:
            yield dict(x=x, p=pressure)


def matched():
    """Independent blocks and a longer flight cutoff near both sides of the threshold."""
    for q in [95, 90, 100]:
        for x in [0, 2, 4]:
            yield dict(x=x, p=20, q=q, target=12800, stop=800)
    for x in [0, 1, 2, 4]:
        yield dict(x=x, p=40, q=100, target=8000, stop=800)


def loss():
    for q in [60, 70, 75, 80, 85, 87.5, 92.5, 97.5]:
        for x in [2, 0] if q in (80, 85, 92.5, 97.5) else [2]:
            yield dict(x=x, p=20, q=q, target=9600, stop=640)


def controls():
    for variation in [
        dict(label="large"),
        dict(label="fine"),
        dict(mode=1),
        dict(flip=True),
        dict(cutoff=0.5),
        dict(rows=8, cols=12),
        dict(rows=1, cols=1),
        dict(kt=2.0),
        dict(kt=0.1),
        dict(share=1),
        dict(label="af"),
    ]:
        for x in [0, 2]:
            yield dict(x=x, q=95, target=7200, stop=480, **variation)


def leak():
    for q, values in [
        (100, [0, 0.25, 0.5, 1.0, 2.0, 5.0]),
        (95, [0, 0.1, 0.25, 0.5, 1.0, 2.0]),
    ]:
        for t in values:
            for x in [0, 2]:
                yield dict(x=x, q=q, label=dyn(t), target=7600, stop=480)


def opposite():
    for row, col in [(5, 10), (3, 5), (8, 12)]:
        for p in [20, 40]:
            for x in [0, 2]:
                yield dict(x=x, p=p, q=95, rows=row, cols=col, target=9000, stop=480)


def extended():
    for metal in [True, False]:
        for p in [20, 40]:
            for x in (0, 2):
                yield dict(x=x, q=95, p=p, from_metal=metal, target=10800, stop=1850)
    for x in (0, 2):
        yield dict(
            x=x, q=95, p=20, from_metal=False, label="large", target=8000, stop=1850
        )


def fair():
    # Change the charge at 2 mm to match the peak voltage or field energy of
    # the 100 pC, 0 mm control. Round to avoid dependence on BLAS ordering.
    for q in (79.721156, 85.225701):
        yield dict(x=2, q=q, target=11200, stop=640)
    for p in (20, 40):
        for x in (0, 2):
            yield dict(x=x, p=p, q=95, target=9200, stop=480)


def runoff():
    for t in (0.0, 1.0):
        for ratio, whole, fix in [
            (-0.2, False, False),
            (0.2, False, False),
            (0.2, True, False),
            (0.2, True, True),
            (1.0, True, True),
        ]:
            for x in (0, 2):
                # At fixed total deposition reduce the square contribution
                # to allow fresh charge along a continuation of width 4 mm.
                extra = 1.12 + 4 * x
                q = 95 * 16 / (16 + ratio * extra) if fix else 95
                yield dict(
                    x=x,
                    label=spread(t, ratio, whole),
                    q=q,
                    elapsed=t,
                    ratio=ratio,
                    whole=whole,
                    fixed=fix,
                    target=7200,
                    stop=480,
                )


def contrast():
    for t in (0.0, 1.0):
        for ratio in FRACTIONS:
            yield dict(
                x=2,
                label=spread(t, ratio, True),
                q=95 * 16 / (16 + ratio * 9.12),
                elapsed=t,
                ratio=ratio,
                whole=True,
                fixed=True,
                target=13816,
                stop=640,
            )


def pace():
    from .patch_rate import tag

    for name in ("glass", "film", "bare16", "narrow", "fouled"):
        for k in (0, 1, 2, 3):
            yield dict(
                x=2,
                label=tag(name, k),
                q=95,
                stage=k,
                plate=name,
                target=8000,
                stop=560,
            )
    for name in ("glass", "film"):
        for k in (0, 1, 2, 3):
            yield dict(
                x=2,
                label=tag(name, k),
                q=95,
                stage=k,
                plate=name,
                target=10000,
                stop=720,
                from_metal=True,
            )

    for metal in [False, True]:
        for k in (0, 1, 2, 3):
            yield dict(
                x=2,
                label=tag("spec", k),
                q=95,
                stage=k,
                plate="spec",
                target=10000,
                stop=720,
                from_metal=metal,
            )


SERIES = dict(
    contrast=contrast,
    pace=pace,
    extended=extended,
    runoff=runoff,
    fair=fair,
    leak=leak,
    opposite=opposite,
    screen=screen,
    matched=matched,
    loss=loss,
    controls=controls,
)


def settings(group):
    for j, par in enumerate(SERIES[group]()):
        default = dict(
            x=0,
            p=20,
            q=100,
            label="base",
            rows=5,
            cols=10,
            kt=0.5,
            mode=0,
            share=0,
            cutoff=0.995,
            spacing=0.2,
            stop=320,
            flip=False,
            target=4800,
        )
        default.update(par)
        name = key(default["label"], default["x"])
        yield dict(
            group=group,
            id=j,
            key=name,
            seed=int(hashlib.sha256(f"patch/{group}/{j}".encode()).hexdigest()[:8], 16),
            **default,
        )


def path(folder, c):
    return folder / ("ion-" + c["group"] + f"-{c['id']:03d}.npz")


def sample_volume(d, c, cube, xyz, n, folder):
    # Each event is tallied in the cell containing its coordinates. The final
    # planes are end points. Use the same region and kernel in every exposure.
    h = d["x"][1] - d["x"][0]
    dz = d["z"][1]
    x, y = round((-10 - d["x"][0]) / h), round((-6 - d["y"][0]) / h)
    sample = cube[: round(6 / dz), y : y + 60, x : x + 110]
    assert sample.shape[1:] == (60, 110, 10)
    color = np.maximum(
        0.0,
        gaussian_filter(
            sample @ xyz / n, (0.115 / dz, 0.18 / h, 0.18 / h, 0), mode="reflect"
        )
        @ RGB.T,
    )
    rgb = (color / (h * h * dz)).astype(np.float32)
    meta = dict(
        name=c["key"],
        id=c["id"],
        x=c["x"],
        p=c["p"],
        samples=n,
        events=int(cube.sum()),
        inside=int(sample.sum()),
        lm_A=(cube.sum(axis=(0, 1, 2)) @ xyz)[1] / n,
        lower=[d["x"][x], d["y"][y]],
        extent=[110 * h, 60 * h, len(sample) * dz],
    )
    np.savez_compressed(
        folder / f"patch-map-{c['id']}.npz", rgb=rgb, metadata=json.dumps(meta)
    )


def atlas(folder):
    result = []
    offset = 0
    with (WEB.parents[1] / "public/optics/patch.bin").open("wb") as file:
        for c in settings("screen"):
            with np.load(folder / f"patch-map-{c['id']}.npz") as d:
                a = d["rgb"]
                meta = json.loads(str(d["metadata"]))
            assert meta["id"] == c["id"] and np.all(a[:, :, :, 2] == 0)
            scale = float(a.max())
            code = np.rint(255 * np.sqrt(a[:, :, :, :2] / scale)).astype("u1")
            error = (
                np.abs((code.astype(float) / 255.0) ** 2 * scale - a[:, :, :, :2]).sum()
                / a.sum()
            )
            meta.update(depth=len(a), scale=scale, offset=offset, error=error)
            result.append(meta)
            file.write(code.tobytes())
            offset += len(a)
    (WEB / "patch-light.json").write_text(
        json.dumps(result, separators=(",", ":")) + "\n"
    )


def run(c, folder, xyz):
    file = path(folder, c)
    with_map = c["group"] == "screen"
    if file.exists() and (
        not with_map or (folder / f"patch-map-{c['id']}.npz").exists()
    ):
        with np.load(file) as z:
            assert json.loads(str(z["config"])) == c
        return
    name = c["key"]
    assert (folder / ("drop-" + name + ".npz")).is_file(), name
    data = loaded(folder, name)
    n = int(data["free"].sum())
    area = n * (data["x"][1] - data["x"][0]) ** 2
    expected = 16 + (1.12 + 4 * c["x"] if c.get("whole") else 0)
    assert abs(area - expected) < 1.0e-6
    # Keep the same floating-point normalization in both the transport
    # calculation and the independent volume replay.
    area = (
        16.0 if c["label"] not in variants() else n * variants()[c["label"]].step ** 2
    )
    options = {
        k: c[k]
        for k in (
            "rows",
            "cols",
            "p",
            "kt",
            "mode",
            "share",
            "cutoff",
            "spacing",
            "stop",
            "seed",
            "flip",
        )
    }
    if c["group"] == "opposite" or c.get("from_metal"):
        from .polarity import reverse

        counts, returns, sites, weights, surface = reverse(
            folder,
            name,
            c["q"],
            centre=c["x"],
            torr=c["p"],
            plate=area,
            rows=c["rows"],
            cols=c["cols"],
            seed=c["seed"],
            stop=c["stop"],
            repeat=math.ceil(c["target"] / (c["rows"] * c["cols"])),
        )
        np.savez_compressed(
            file,
            config=json.dumps(c),
            counts=counts,
            returns=returns,
            sites=sites,
            weights=weights,
            surface=surface,
        )
        print(
            c["group"],
            c["id"],
            name,
            c["p"],
            round(operator(sites, returns)[1], 3),
            round(weights @ counts[:, :, 3].mean(0), 3),
            flush=True,
        )
        return
    cube = np.zeros(data["gas"].shape + (10,), dtype=np.uint32) if with_map else None
    counts, returns, hist, sites = go(
        folder,
        name,
        c["q"] / area,
        cube=cube,
        repeat=math.ceil(c["target"] / n),
        exact=True,
        **options,
    )
    assert counts[:, :, 9].sum() == 0 and counts[:, :, 10].max() < 1e-6
    arrays = dict(counts=counts, returns=returns, hist=hist, sites=sites)
    if file.exists():
        with np.load(file) as d:
            assert json.loads(str(d["config"])) == c
            for k, v in arrays.items():
                assert np.array_equal(v, d[k]), k
    else:
        np.savez_compressed(file, config=json.dumps(c), **arrays)
    if with_map:
        sample_volume(data, c, cube, xyz, len(sites) * len(counts), folder)
    print(
        c["group"],
        c["id"],
        name,
        c["p"],
        round(c["q"], 3),
        round(operator(sites, returns)[1], 3),
        round(counts[:, :, 3].mean(), 3),
        round(counts[:, :, 5].mean(), 3),
        round(counts[:, :, 8].mean(), 4),
        flush=True,
    )


def study(folder, groups, jobs):
    source(folder)
    xyz = visual(folder.parent / "inputs") if "screen" in groups else None
    for group in groups:
        with ThreadPoolExecutor(max_workers=jobs) as pool:
            list(pool.map(partial(run, folder=folder, xyz=xyz), settings(group)))
        if group == "screen":
            atlas(folder)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("folder", type=Path)
    parser.add_argument("groups", nargs="+", choices=SERIES)
    parser.add_argument("--jobs", type=int, default=2)
    study(**vars(parser.parse_args()))
