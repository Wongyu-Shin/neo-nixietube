"""A household side-view control. Estimates are a discrete model family,
not a goniometer calibration or measurements of alloy wettability.
"""

import argparse
from itertools import product
from multiprocessing import get_context
import numpy as np
from .rail_cap import Spec, Tracks
from .rail_cases import save, table, record
from .rail_shape import surface, trace

WATER_RHO = 998.2
WATER_GAMMA = 0.07274


def water(ul, pitch, angle):
    return Spec(
        mass=ul * WATER_RHO / 1e6,
        pitch=pitch,
        angle=angle,
        rho=WATER_RHO,
        gamma=WATER_GAMMA,
    )


def equivalent(p=Spec()):
    w = water(28.0, p.pitch, p.angle)
    r = np.sqrt(p.bond / w.beta)
    return dict(
        volume=4 * np.pi * r**3 / 3,
        radius=r,
        diameter=p.diameter * r / p.radius,
        pitch=p.pitch * r / p.radius,
        ratio=r / p.radius,
        bond=p.bond,
    )


def sample(k):
    volume, pitch, theta, split = k
    p = water(volume, pitch, theta)
    n, m = (14, 36) if split == "grid" else (16, 44)
    g = Tracks(p, n * 2, m * 2)
    z = g.solve(cycles=9)
    d = record(g, z)
    x = surface(g, z, 128, 384)
    above = x[x[..., 2] >= g.a]
    sz = np.ptp(above[:, 1])
    return dict(sample=split, ul=volume, above=d["top"] - g.a, length=sz, **d)


def side(data):
    """Take the closest sampled projection and report the spread inside
    a rectangular tolerance of 0.08 mm on both dimensions."""
    grid = [r for r in data if r["sample"] == "grid"]
    out = []
    for case in (r for r in data if r["sample"] == "hold"):
        for know in (0, 1):
            pool = [r for r in grid if not know or r["pitch"] == case["pitch"]]
            a = np.array([[r["length"], r["above"]] for r in pool])
            d = abs(a - [case["length"], case["above"]])
            nearest = pool[np.argmin(np.sum(d * d, axis=1))]
            fits = [
                [r["ul"], r["angle"]] for i, r in enumerate(pool) if max(d[i]) <= 0.08
            ]
            v, t = zip(*fits) if fits else ([], [])
            out.append(
                dict(
                    pitch=case["pitch"],
                    known=know,
                    ul=case["ul"],
                    theta=case["angle"],
                    height=case["above"],
                    length=case["length"],
                    deltaUL=nearest["ul"] - case["ul"],
                    deltaTheta=nearest["angle"] - case["angle"],
                    count=len(fits),
                    vMin=min(v, default=None),
                    vMax=max(v, default=None),
                    aMin=min(t, default=None),
                    aMax=max(t, default=None),
                )
            )
    return out


def make(pool):
    params = list(
        product(range(20, 37, 2), [2.6, 2.7, 2.8], range(100, 121, 4), ["grid"])
    )
    params += list(
        product([21, 25, 29, 33, 35], [2.6, 2.7, 2.8], [102, 110, 118], ["hold"])
    )
    data = pool.map(sample, params)
    checks = side(data)
    table("water", data)
    table("photo", checks)
    g = Tracks(water(28.0, 2.7, 108.0), n=32, m=96)
    z = g.solve(cycles=9)
    demo = record(g, z)
    save(
        "water",
        dict(
            match=equivalent(),
            demo=demo,
            shape=trace(g, z),
            data=[
                dict(
                    v=r["ul"],
                    p=r["pitch"],
                    a=r["angle"],
                    h=r["above"],
                    w=r["length"],
                    x=r["span"],
                    b=r["bottom"],
                    y=r["comz"],
                )
                for r in data
                if r["sample"] == "grid"
            ],
            checks=checks,
        ),
    )
    print(
        "water",
        len(data),
        "trials",
        len(checks),
        max(r["kRms"] for r in data),
        flush=True,
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--jobs", type=int, default=4)
    with get_context("spawn").Pool(parser.parse_args().jobs) as pool:
        make(pool)
