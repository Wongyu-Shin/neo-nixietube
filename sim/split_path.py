"""Charge carried off opposed induction pads as a thin conducting neck opens.

Simulated point pairs use the same two daughter profiles immediately before
and after disconnection. Each row is an independent electrostatic solve.
"""

from __future__ import annotations

import argparse
from dataclasses import replace
from multiprocessing import get_context

import numpy as np

from .split import Cell, Grid, Modes, Twins, EPS0
from .feedback_report import csvfile

BASE = Cell()
LARGE = replace(BASE, mass=1.0, thickness=0.1, outer=10.8, half=5.6)
PLATES = {
    "base": BASE,
    "film": replace(BASE, thickness=0.10),
    "soda": replace(BASE, kind="soda", film=0.0),
    "air": replace(BASE, air=0.010),
    "light": replace(BASE, thickness=0.07),
    "large": LARGE,
    "tall": replace(LARGE, height=1.2),
    "weak": replace(LARGE, thickness=0.13),
    "loose": replace(LARGE, air=0.010),
    "wide": replace(LARGE, mass=0.5),
    "wideBase": replace(LARGE, mass=0.5, thickness=0.17),
    "double": replace(LARGE, thickness=0.17),
}
MAIN = Grid(step=0.1, x=19.2, y=25.6, cover=12.0)
FINAL = 14.0
SPLIT = 1.2


def opening(y, width=SPLIT):
    if y < 0 or width < 0:
        raise ValueError("trajectory")
    return width * min(1.0, y / 6.0)


def energy_check(d, v):
    """Gas/outer-stack terms from a quadratic form, not summed conductor charge.
    Half x, half z, times 4 regions and times 1/2 for electrostatic energy.
    """
    m = d.m
    w = m.transform(v.copy())
    space = sum((m.diag * w * w).sum((1, 2)))
    bonds = 2 * sum(np.sum(y * w[j] * w[j + 1]) for j, y in enumerate(m.link))
    e = 2 * EPS0 * (space - bonds)
    a = v[:-1]
    h = m.g.step
    dz = m.z[1]
    axial = np.sum(np.diff(a, axis=0) ** 2) * h * h / dz
    weight = np.full(len(a), dz)
    weight[[0, -1]] *= 0.5
    lateral = sum(
        weight @ (np.diff(np.pad(a, ((0, 0), (1, 1), (1, 1))), axis=j) ** 2).sum((1, 2))
        for j in (1, 2)
    )
    gas = 2 * EPS0 * (axial + lateral)
    assert 0.0 < gas <= e + 1e-8
    return e, gas


def sample(job):
    group, tag, y, w, g, offset = job
    c = PLATES[tag]
    gap = opening(y, w)
    d = Twins(Modes(c, g), y, gap, offset)
    C, a, b, info = d.matrix()
    e, gas = energy_check(d, a)
    err = abs(e - C[0, 0])
    if err > 1.0e-5 or np.max(abs(d.m.charge(a)[~d.mask])) > 1e-7:
        raise ArithmeticError("energy / stray charge")
    tm = -C[0, 1]
    cm = C[0, 0]
    cp = C[1, 1]
    return dict(
        group=group,
        tag=tag,
        y=y,
        w=w,
        gap=gap,
        step=g.step,
        x=g.x,
        side=g.y,
        cover=g.cover,
        depth=len(d.m.z) - 1,
        offset=offset,
        cm=cm,
        tm=tm,
        cp=cp,
        gas=gas / e,
        check=err,
        **info,
    )


def poses():
    for tag in PLATES:
        for y in np.arange(0.0, FINAL + 0.1, 0.5):
            yield "path", tag, y, SPLIT, MAIN, 0.0
    for tag in ("base", "large", "light", "tall"):
        for w in [0.4, 0.6, 0.8, 1.0, 1.6, 2.0, 2.4, 3.0, 4.0, 6.0, 8.0]:
            yield "opening", tag, FINAL, w, MAIN, 0.0
    for tag in ("base", "large"):
        for gr in (
            replace(MAIN, step=0.2),
            replace(MAIN, step=0.125, x=20.0, y=25.0),
            replace(MAIN, step=0.08),
            replace(MAIN, step=0.05),
            replace(MAIN, x=25.6, y=32.0, cover=20.0),
            replace(MAIN, x=32.0, y=40.0, cover=32.0),
            replace(MAIN, cover=6.0),
            replace(MAIN, cover=2.0),
            replace(MAIN, depth=10),
        ):
            for y in [0.0, FINAL]:
                yield "check", tag, y, SPLIT, gr, 0.0
        for dy in [1.0, 2.0, 3.0, 4.0]:
            yield "registration", tag, 0.0, SPLIT, MAIN, dy


def capture(job):
    tag, space, bridge, scale, dx = job
    c = PLATES[tag]
    mod = Modes(replace(c, air=space, epsilon=scale), replace(MAIN, step=dx))
    d = Twins(mod, link=bridge)
    total, _, n, error = d.solve(0.0, 2.5)
    return dict(
        tag=tag,
        air=space,
        link=bridge,
        eps=scale,
        step=dx,
        q=-total[0],
        iterations=n,
        residual=error,
    )


def inputs():
    for tag in ("base", "large", "light", "tall"):
        for air in [
            0.0,
            0.001,
            0.002,
            0.003,
            0.005,
            0.0075,
            0.010,
            0.015,
            0.02,
            0.03,
            0.05,
        ]:
            for eps in [4.6, 5.5, 6.7] if air in [0.0, 0.005, 0.01] else [6.7]:
                yield tag, air, 0.0, eps, 0.1
    for tag in ("base", "large"):
        for r in [0.05, 0.1, 0.15, 0.25, 0.35, 0.45]:
            yield tag, 0.0, r, 6.7, 0.08


def run(jobs=2):
    for key, items, func in (
        ("path", list(poses()), sample),
        ("capture", list(inputs()), capture),
    ):
        data = []
        with get_context("spawn").Pool(jobs) as pool:
            for i, row in enumerate(pool.imap(func, items)):
                if i % 20 == 0:
                    print(key, i, len(items), flush=True)
                data.append(row)
        csvfile("split-" + key, data)


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--jobs", type=int, default=2)
    run(p.parse_args().jobs)
