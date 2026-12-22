"""Time histories independent of the secants used for selecting the detector."""

import argparse
from multiprocessing import get_context

import numpy as np
from scipy.optimize import brentq

from .feedback_report import csvfile
from .ratio import Gap, standard, matrix, channels, prior, pose, ratios


def trajectory(c, name, us):
    # Comparison of admissible endpoint shapes only. Inertial stresses,
    # solid oxide skin and contact-line dissipation not represented.
    k = us / 100
    if name == "pin":
        return 0.0, 0.0, 10 * k, np.zeros(4)
    if name == "bow":
        return 0.0, 20 * k, 10 * k, 0.1 * k * np.array([1, -1, 1, -1])
    if name == "stop":
        return 15 * max(0.0, k - 0.5), 15 * k, 6.7 * k, np.zeros(4)
    if name == "move":
        return 15 * k, 15 * k, 6.7 * k, np.zeros(4)
    if name == "slow":
        return 5 * k, 5 * k, 2.3 * k, np.zeros(4)
    if name in ("free", "shift", "excess"):
        r = c.state(c.height)["points"][[0, -1], 0]
        dx = 15 * k

        def f(h):
            return c.state(h)["points"][0, 0] - r[0] - 0.001 * dx

        h = brentq(f, c.height - 0.03, c.height)
        dy = 1000 * (c.state(h)["points"][-1, 0] - r[1])
        move = {"free": 0.0, "shift": 0.1, "excess": 0.5}[name]
        return dx, dy, (c.height - h) * 1000, move * k * np.array([1, -1, -1, 1])
    raise ValueError(name)


def record(job):
    name, level, us, flip = job
    c = standard(level)
    x, y, dz, shift = trajectory(c, name, us)
    p = prior(c, us, x, y, dz, shift, Gap(), 9, flip)
    if p is None:
        raise ArithmeticError(f"outside contact-angle or wet-area bounds {job}")
    return dict(name=name, level=level, flip=int(flip), **p)


def panels():
    # Select illustrative snapshots to compare capillary shapes.
    c = standard(2.0)
    d = matrix(c)
    p = d.mesh.profile
    ids = np.arange(0, len(p), 10)
    items = []
    for x, y, z in [
        (0.0, 0.0, 0.0),
        (0.0, 0.0, 20.0),
        (0.0, 45.0, 20.0),
        (45.0, 45.0, 20.0),
    ]:
        old = pose(c, x, y, z)
        e = matrix(old)
        q = e.mesh.profile
        item = dict(
            x=x,
            y=y,
            z=z,
            r=q[0, 0],
            s=q[-1, 0],
            angle=e.mesh.state["theta"],
            top=e.mesh.state["top"],
            a=ratios(e)[0],
            estimate=(ratios(e)[0] - ratios(d)[0]) / 0.00063,
            data=channels(e),
            points=q[ids, :2],
        )
        items.append(item)
    return items


def measure(jobs):
    targets = [
        (name, 2.0, t, False)
        for name in ("free", "pin", "stop", "slow", "shift", "bow", "excess")
        for t in range(0, 301, 5)
    ]
    targets.extend(
        (name, level, t, flip)
        for level, flip in [
            (1.25, False),
            (1.25, True),
            (2.0, True),
            (2.75, False),
            (3.25, True),
        ]
        for t in (0, 10, 25, 100, 300)
        for name in ("free", "pin")
    )
    with get_context("spawn").Pool(jobs) as pool:
        rows = list(pool.imap(record, targets))
    csvfile("ratio-frames", rows)
    print(len(rows), "snapshots")


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--jobs", type=int, default=2)
    measure(cli.parse_args().jobs)
