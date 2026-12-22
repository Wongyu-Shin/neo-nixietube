"""How the post pattern changes the active wet area of two confined droplets.

Mean-gap reduction with freely moving contact lines. This calculation keeps
the footprints round, but lets the mean gap and liquid shape respond to the
plate load. The reported across-footprint variation diagnoses that reduction.
It does not include lateral motion or neck rupture.
"""

import argparse
from dataclasses import replace
from functools import lru_cache
from multiprocessing import get_context
from math import radians, cos

import numpy as np
from scipy.special import j0
from scipy.optimize import brentq
from scipy.interpolate import PchipInterpolator

from .bridge import bridge
from .gallium import ANGLES, G, GAMMA
from .split_bend import plate, disk, shift
from .split_path import LARGE, MAIN, opening, PLATES
from .split import Modes, Twins
from .feedback_report import csvfile
from .pulse_report import write


def form(c, gap, tilt):
    g = G * cos(radians(tilt))
    b = bridge(gap, np.mean(ANGLES[c.kind]), mass=c.mass / 2, gravity=g)
    p = GAMMA * b["curvature"]  # mN/mm²
    return np.array(
        [
            b["base_width"] / 2,
            b["upper_width"] / 2,
            p,
            p - 6440 * g * gap * 1e-6,
            b["diameter"] / 2,
        ]
    )


@lru_cache(maxsize=8)
def shapes(c, tilt):
    grid = (
        c.height
        + np.r_[
            -0.005,
            np.arange(0.0, 0.0401, 0.005),
            0.05,
            0.06,
            0.075,
            0.1,
            0.15,
            0.20,
            0.30,
            0.40,
            0.50,
            0.65,
        ]
    )
    return PchipInterpolator(
        grid, [form(c, g, tilt) for g in grid], axis=0, extrapolate=False
    )


def pane(panel, u, v, r, p, angle, slack):
    avg = disk(panel.f * r)
    line = -2 * np.pi * r * GAMMA * np.sin(np.radians(angle))
    load = (p * np.pi * r * r * avg + line * j0(panel.f * r)) * (
        panel.base(panel.w / 2 - u, v) + panel.base(panel.w / 2 + u, v)
    )
    z, force = panel.solve(load, slack)
    value = (z * avg * panel.base(panel.w / 2 + u, v)).sum()
    return value, z, force


def solve(c, name, y, slack=0.0, tilt=90, n=60):
    ang = np.mean(ANGLES[c.kind])
    shape = shapes(c, tilt)
    b = plate(c.thickness, name, n)
    u = c.radius + opening(y) * 0.5
    v = b.h / 2 + y - shift

    def evaluate(gap, exact=False):
        rb, rt, pb, pt, a = form(c, gap, tilt) if exact else shape(gap)
        bot = pane(b, u, v, rb, pb, ang, slack)
        top = pane(b, u, v, rt, pt, ang, slack)
        return gap - c.height - bot[0] - top[0], (rb, rt, a), bot, top

    gap = brentq(
        lambda x: evaluate(x)[0], c.height - 0.005, c.height + 0.65, xtol=1e-12
    )
    err, (rb, rt, a), bot, top = evaluate(gap, True)
    if abs(err) > 0.000005:
        gap = brentq(
            lambda x: evaluate(x, True)[0],
            c.height - 0.005,
            c.height + 0.65,
            xtol=1e-10,
        )
        err, (rb, rt, a), bot, top = evaluate(gap, True)
    bm, tm = b.map(bot[1]), b.map(top[1])
    maximum = max(abs(bm).max(), abs(tm).max())
    xx, yy = np.linspace(0.0, b.w, 121), np.linspace(0.0, b.h, 161)
    inside = (xx[:, None] - b.w / 2 - u) ** 2 + (yy[None, :] - v) ** 2 <= min(
        rb, rt
    ) ** 2
    g = c.height + bm[inside] + tm[inside]
    return dict(
        y=y,
        play=slack * 1000,
        tilt=tilt,
        gap=gap,
        avg=1000 * (gap - c.height),
        variation=np.ptp(g) * 1000,
        error=abs(err) * 1000,
        open=2 * (u - a),
        area_b=np.pi * rb**2,
        area_t=np.pi * rt**2,
        ratio=np.pi * (rb**2 + rt**2) / (2 * c.daughter["bottom"]),
        peak=maximum * 1000,
        relative=maximum / c.thickness,
        force=max(bot[2].max(initial=0.0), top[2].max(initial=0.0)),
    )


def equilibrium(ref):
    tag, name, play, tilt = ref
    return [
        dict(tag=tag, support=name, **solve(PLATES[tag], name, y, play * 0.001, tilt))
        for y in [0.0, 2.0, 4.0, 7.0, 10.0, 12.0, 14.0]
    ]


def recalc(job):
    """Electrostatic sensitivity at the mean gap, retaining initial centre lines."""
    name, play, start, end, h = job
    values = []
    for y, gap in ((0.0, start), (14.0, end)):
        c = replace(LARGE, height=gap)
        grid = replace(MAIN, step=h, depth=round(0.5 / h))
        distance = max(0.0, opening(y) + 2 * (LARGE.radius - c.radius))
        b = Twins(Modes(c, grid), y, distance)
        if y == 0:
            approach = distance
            # The first case presumes an ideal, negligibly thin conductor
            # across this gap. Also translate both sides inwards to tangency.
            contact = abs(Twins(b.m, 0.0, 0.0).solve(0.0, 2.5)[0][0])
            q = b.solve(0.0, 2.5)[0]
        else:
            q = b.solve(1.0, 0.0)[0]
        values.append(abs(q[0]))
    return dict(
        support=name,
        play=play,
        h=h,
        start=start,
        end=end,
        q=values[0],
        approach=approach,
        contact=contact,
        vshift=2 * contact / values[1],
        cm=values[1],
        potential=2 * values[0] / values[1],
    )


def run(jobs):
    todo = [
        (tag, name, play, tilt)
        for tag in ("base", "large", "light", "tall")
        for name in ("edge", "six", "aligned", "twenty")
        for play in ([0.0] if name == "edge" else [0.0, 5.0, 20.0])
        for tilt in [90, 45]
    ]
    data = []
    extra = []
    with get_context("spawn").Pool(jobs) as pool:
        for batch in pool.imap(equilibrium, todo):
            data.extend(batch)
        csvfile("split-coupled", data)
        checks = []
        for name, play in [
            ("six", 5.0),
            ("aligned", 0.0),
            ("aligned", 5.0),
            ("aligned", 20.0),
        ]:
            a, b = [
                r
                for r in data
                if r["tag"] == "large"
                and r["support"] == name
                and r["play"] == play
                and r["tilt"] == 90
                and r["y"] in (0.0, 14.0)
            ]
            for h in [0.1, 0.05] if name == "aligned" and play == 5.0 else [0.1]:
                checks.append((name, play, a["gap"], b["gap"], h))
        for row in pool.imap(recalc, checks):
            extra.append(row)
            print(row, flush=True)
    csvfile("split-recalc", extra)
    write("split-coupled", dict(data=data, extra=extra))


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--jobs", type=int, default=2)
    run(p.parse_args().jobs)
