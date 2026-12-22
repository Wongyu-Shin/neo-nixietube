"""Survey nonlocal breakdown criteria with a finite secondary return area."""

from argparse import ArgumentParser
from concurrent.futures import ThreadPoolExecutor
from functools import partial
import hashlib
import json
import math
from pathlib import Path

import numpy as np

from .distribution import WEB, go, loaded, operator, source

TRACKS = json.loads((WEB / "tracks.json").read_text())


def reference(key, p=40):
    return next(x["threshold"] for x in TRACKS[key]["rows"] if x["torr"] == p)


def sweep():
    for factor in [1.0, 1.30, 1.15, 1.45, 1.6, 0.85]:
        for key in ["clear", "half", "heavy"]:
            yield dict(key=key, factor=factor, target=10400 if factor < 1.5 else 6500)


def materials():
    for key in [
        "clear",
        "dark",
        "island",
        "bridge",
        "half",
        "heavy",
        "af",
        "film",
        "afFilm",
    ]:
        for charge in [100, 135]:
            yield dict(key=key, charge=charge, target=6500)


def cross():
    for config in [
        dict(kt=0.1),
        dict(kt=1.5),
        dict(share=1),
        dict(share=2),
        dict(mode=1),
        dict(cutoff=0.5),
        dict(flip=True),
        dict(stop=75.0),
        dict(stop=500.0),
        dict(key="fine"),
        dict(key="coarse"),
    ]:
        for factor in [1.0, 1.3]:
            # In grid comparisons, hold mean surface density exactly fixed.
            yield dict(fixed=reference("clear") * factor, target=6240, **config)


def pressures():
    for p in [20, 80]:
        for key in ["clear", "half", "heavy"]:
            for factor in [1.0, 1.30]:
                yield dict(key=key, p=p, factor=factor, target=5200)


def late():
    for factor in [1.0, 1.30, 1.38, 1.45]:
        for key in ["clear", "half", "heavy"]:
            yield dict(key=key, factor=factor, stop=500.0, target=10400)


def backing():
    for charge in [90, 100]:
        for j in range(8):
            for side in ["top", "under"]:
                if j == 0 and side == "under":
                    continue
                yield dict(key=f"{side}-gap{j}", charge=charge, stop=320.0, target=7800)


def support_check():
    for suffix in ["fine", "large", "high", "half", "film"]:
        for j in [1, 6]:
            yield dict(key=f"top-gap{j}{suffix}", charge=90, stop=320.0, target=5200)
            if suffix in ("fine", "half"):
                yield dict(
                    key=f"under-gap{j}{suffix}", charge=90, stop=320.0, target=5200
                )


def resolution():
    for rows, cols in [(1, 1), (3, 5), (4, 10), (6, 10), (6, 20)]:
        for factor in [1.0, 1.30]:
            yield dict(rows=rows, cols=cols, factor=factor, target=10400, stop=240.0)


def matching():
    # Only one history per seed, with common geometry, transport time and
    # return bins. This longer run checks the apparent transition at gamma=.03.
    for key in ("clear", "half", "heavy"):
        for factor in (1.0, 1.30, 1.38):
            yield dict(
                key=key,
                factor=factor,
                rows=5,
                cols=(5 if key == "heavy" else 10),
                stop=500.0,
                target=31200,
            )
    for variant in ("", "high", "fine", "film", "half"):
        for j in (1, 6):
            yield dict(
                key=f"top-gap{j}{variant}",
                charge=100,
                rows=5,
                cols=10,
                stop=500.0,
                target=15600,
            )


def trade():
    # Measurable change in the amount left on the glass when the back moves.
    # The two exact charge ratios come from U(q) in backing.json at 0.2 mm.
    # They are testable limiting cases, not an assumed charge transfer law.
    ratio = 487.9223 / 669.7611
    for charge in [65.0, 70.0, 100 * ratio, 75.0, 80.0, 100 * math.sqrt(ratio), 95.0]:
        yield dict(key="top-gap6", charge=charge, stop=320.0, target=10400)


def cycle():
    for ms in [0, 2, 5, 10, 20, 50, 100]:
        for key in ["near", "far", "move"]:
            # The source files already carry the absolute voltage at
            # a 100 pC deposition budget. The scale below is dimensionless.
            yield dict(key=f"cycle-{key}-{ms}", fixed=1.0, target=10400, stop=320.0)


def area_of(key):
    if key.startswith("cycle-"):
        return TRACKS["clear"]["area"]
    if key.startswith(("under-", "top-")):
        from .backing import settings

        # The lateral cell centres at 0.125 mm give a slightly wider footprint.
        config = settings()[key.split("-", 1)[1]]
        return TRACKS[
            "fine"
            if config.get("step") == 0.125
            else "half"
            if config.get("covered")
            else "clear"
        ]["area"]
    return TRACKS[key]["area"]


def generate(name):
    for i, params in enumerate(globals()[name]()):
        settings = dict(
            key="clear",
            p=40,
            factor=1.0,
            target=5200,
            mode=0,
            kt=0.5,
            share=0,
            stop=150.0,
            flip=False,
            cutoff=1.0,
        )
        settings.update(params)
        key = settings["key"]
        area = area_of(key)
        if "charge" in params:
            density = settings.pop("charge") / area
        elif "fixed" in params:
            density = settings.pop("fixed")
        else:
            density = reference(key, settings["p"]) * settings["factor"]
        settings["density"] = density
        del settings["factor"]
        seed = int(hashlib.sha256(f"wake/{name}/{i}".encode()).hexdigest()[:8], 16)
        yield dict(name=name, id=i, seed=seed, **settings)


def path(folder, c):
    return folder / f"feedback-{c['name']}-{c['id']:02}.npz"


def run(c, folder):
    dest = path(folder, c)
    if dest.exists():
        with np.load(dest) as f:
            assert json.loads(str(f["config"])) == c
        return
    key = c["key"]
    kwargs = {k: v for k, v in c.items() if k not in ["name", "id", "target"]}
    size = int(loaded(folder, key)["free"].sum())
    counts, returns, hist, sites = go(
        folder, repeat=math.ceil(c["target"] / size), **kwargs
    )
    assert counts[:, :, 9].sum() == 0 and counts[:, :, 10].max() < 1.0e-6
    np.savez_compressed(
        dest,
        config=json.dumps(c),
        counts=counts,
        returns=returns,
        hist=hist,
        sites=sites,
    )
    rho = operator(sites, returns)[1]
    print(
        c["name"],
        c["id"],
        key,
        round(c["density"], 4),
        round(rho, 3),
        round(counts[:, :, 3].mean(), 3),
        round(counts[:, :, 8].mean(), 4),
        flush=True,
    )


def batch(folder, groups, jobs):
    source(folder)
    for group in groups:
        configs = list(generate(group))
        for key in sorted(set(c["key"] for c in configs)):
            loaded(folder, key)
        with ThreadPoolExecutor(max_workers=jobs) as pool:
            list(pool.map(partial(run, folder=folder), configs))


if __name__ == "__main__":
    parser = ArgumentParser()
    parser.add_argument("folder", type=Path)
    parser.add_argument("groups", nargs="+")
    parser.add_argument("--jobs", type=int, default=4)
    args = parser.parse_args()
    batch(args.folder, args.groups, args.jobs)
