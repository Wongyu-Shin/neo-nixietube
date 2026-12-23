"""Probe loading, polarity and Ne avalanche trials, saved without raw gas data."""

from __future__ import annotations
from concurrent.futures import ProcessPoolExecutor
from dataclasses import asdict, dataclass, replace
from functools import lru_cache
from pathlib import Path
from itertools import product
import argparse

import numpy as np
from .sleeve import Drop, SETUPS, PATCH, solve
from .meridian import domain
from .meridian_zoom import resolved
from .feedback_report import bootstrap, survival
from .electron import NS
from .footprint_trials import NOMINAL

CASES = ("bare", "all", "pair")
GAMMA = (0.005, 0.01, 0.02, 0.03, 0.05, 0.10, 0.15)
HEIGHT = (1.1, 1.2, 1.35, 1.5, 1.65, 1.8, 1.9, 2.0, 2.15, 2.3, 2.5, 2.75, 3.0, 3.5, 4.0)
CHARGE = (15.0, 20.0, 25.0, 30.0, 32.5, 35.0, 37.5, 40.0, 42.5, 45.0, 47.5, 50.0, 55.0)
PRESSURE = (5.0, 8.0, 12.0, 16.0, 20.0, 24.0, 32.0, 40.0, 50.0, 65.0, 85.0, 110.0)
PRINTS = (
    (1.0, 0.0),
    (1.25, 0.0),
    (PATCH, 0.0),
    (1.8, 0.0),
    (2.0, 0.0),
    (PATCH, 0.75),
    (PATCH, 1.17),
    (PATCH, 1.40),
)


@dataclass(frozen=True)
class Test:
    family: str
    name: str = "bare"
    d: float = 2.0
    q: float = 40.0
    p: float = 20.0
    h: float = 0.10
    flip: bool = False
    disk: float = PATCH
    inner: float = 0.0
    rings: int = 8
    repeat: int = 184
    slices: int = 64
    drift: float = 0.025
    seed: int = 39170
    stop: float = 6000.0
    mode: int = 0
    share: int = 0
    kt: float = 0.5
    levels: int = -1


@lru_cache(maxsize=2)
def cavity(name, d, h, flip, disk, inner):
    layout = NOMINAL if name == "back" else SETUPS[name]
    return domain(solve(layout, Drop(d), h, disk, inner, flip))


def tests():
    for name in CASES:
        for q in (40.0, -40.0):
            yield Test("main", name, q=q, repeat=1280)
    for name in ("base", "side", "ring", "outer", "high", "thin", "disk"):
        yield Test("position", name, repeat=400)
    for change in (
        dict(seed=7340),
        dict(h=0.20),
        dict(h=0.07),
        dict(h=0.05),
        dict(flip=True),
        dict(slices=32),
        dict(slices=128),
        dict(slices=256),
        dict(drift=0.01),
        dict(drift=0.05),
        dict(rings=4, repeat=700),
        dict(rings=16, repeat=200),
        dict(stop=240.0),
        dict(mode=1),
        dict(share=1),
        dict(share=2),
        dict(kt=0.1),
        dict(kt=2.0),
    ):
        for name in CASES:
            yield replace(Test("audit", name, repeat=384), **change)
    for name in CASES:
        for target in ("axis", "energy"):
            a = solve(SETUPS["bare"]).report()[target]
            b = solve(SETUPS[name]).report()[target]
            q = 40 * (a / b) ** (1 if target == "axis" else 0.5)
            yield Test("same_" + target, name, q=q, repeat=640, seed=765643)
    for name in CASES:
        for disk, inner in PRINTS:
            if (disk, inner) != (PATCH, 0.0):
                for q in (40.0, -40.0):
                    yield Test(
                        "patch",
                        name,
                        disk=disk,
                        inner=inner,
                        q=q,
                        repeat=512,
                        levels=3,
                        drift=0.005,
                    )
    for sign in (1, -1):
        small = 120 if sign < 0 else 224
        for q in CHARGE:
            if q == 40.0:
                continue
            for name in CASES:
                yield Test("charge", name, q=sign * q, repeat=small)
        for p in PRESSURE:
            if p == 20.0:
                continue
            for name in CASES:
                yield Test("pressure", name, p=p, q=sign * 40, repeat=small)
        for d in HEIGHT:
            if d == 2.0:
                continue
            for name in CASES:
                yield Test("lift", name, d=d, q=sign * 40, repeat=small)

    for q, inner in product((40.0, -40.0), (0.0, 1.40)):
        yield Test(
            "board", "back", q=q, inner=inner, repeat=768, levels=4, h=0.07, drift=0.005
        )
        yield Test(
            "sharp",
            "pair",
            q=q,
            inner=inner,
            repeat=1280,
            levels=4,
            h=0.07,
            drift=0.005,
        )


def collect(job):
    folder, i, t = job
    block = (
        cavity(t.name, t.d, t.h, t.flip, t.disk, t.inner)
        if t.levels < 0
        else resolved(t.name, t.inner, t.h, t.flip, t.levels, t.disk)
    )
    p = asdict(t)
    for key in ("family", "name", "d", "h", "flip", "levels"):
        p.pop(key)
    raw, back, bins = block.track(folder, **p, images=True)
    data = raw.mean((0, 1))
    groups = np.arange(t.rings)
    a, r, lo, hi = bootstrap(back, groups, t.seed, b=384)
    u = survival(back, groups, GAMMA)
    v = block.state.report()
    report = dict(
        **asdict(t),
        n=t.repeat * t.rings,
        gap=v["gap"],
        volts=v["axis"] * t.q,
        energy=v["energy"] * t.q**2,
        signal=v["gain"] * t.q,
        peak=block.swing * abs(t.q),
        rho=r,
        lo=lo,
        hi=hi,
        ions=data[3],
        returns=back.sum(2).mean(),
        lost=data[28],
        unresolved=raw[:, :, 29].sum(),
        threeS=data[4],
        threeP=data[5],
        other=data[6],
        elastic=data[7],
        timeout=raw[:, :, 8].sum(),
        remaining=raw[:, :, 26].max(),
        longest=raw[:, :, 11].max() * NS,
        err=raw[:, :, 10].max(),
        alive=u[3, :, -1].mean(),
        largest=raw[:, :, 3].max(),
        z3p=data[30] / max(data[5], 1.0e-20),
        r3p=data[31] / max(data[5], 1.0e-20),
    )
    np.savez_compressed(
        folder / "meridian" / f"run-{i:04d}.npz",
        **report,
        bins=bins.astype(np.uint32),
        matrix=a,
        survival=u,
        # Keep family totals in the scratch directory for alternative yields.
        back=back.astype(np.uint16),
        light=raw[:, :, 5].astype(np.int32),
    )
    return i, t.family, t.name, t.q, t.p, t.d, round(r, 3), int(report["timeout"])


def run(folder, jobs):
    path = folder / "meridian"
    path.mkdir(exist_ok=True)
    batch = list(tests())
    items = [(folder, i, t) for i, t in enumerate(batch)]
    print("plans", len(batch), flush=True)
    with ProcessPoolExecutor(max_workers=jobs) as pool:
        for info in pool.map(collect, items):
            print(*info, flush=True)


if __name__ == "__main__":
    a = argparse.ArgumentParser()
    a.add_argument("folder", type=Path)
    a.add_argument("--jobs", type=int, default=4)
    cfg = a.parse_args()
    run(cfg.folder, cfg.jobs)
