"""Charge survival with a slow separating stroke followed by acceleration.

The centre speed is prescribed. There is no claim that the microscopic
peel velocity follows that of the centre, nor that a free bead would follow
the prescribed speed. Each board uses a constant sheet resistance throughout.
"""

import argparse
import json
from dataclasses import dataclass
from pathlib import Path

import numpy as np

from .crosscheck import advance, rate_bound
from .patch import key
from .shutter import save_field
from .sliding import Grid, Pose


@dataclass(frozen=True)
class Plate:
    film: float = 0.0
    step: float = 0.2
    surface: str = "soda"
    power: int = 15
    epsilon: float = 2.1


BOARDS = dict(
    glass=Plate(),
    bare16=Plate(power=16),
    film=Plate(0.025, power=16),
    fouled=Plate(0.025, power=15),
    thick=Plate(0.10, power=16),
    narrow=Plate(0.025, surface="af", power=16),
    mesh=Plate(0.025, 0.125, power=16),
    spec=Plate(0.025, power=16, epsilon=2.0),
)
SPEEDS = ((20.0, 20.0), (0.08, 0.08), (0.08, 20.0), (20.0, 0.08), (0.003, 20.0))
CONTACTS = (0.0, 0.5, np.inf)


def clock(x, left, right):
    """ms relative to clearance. Speed squared is linear on [0,.2]."""
    if x <= 0:
        return 1000 * x / left
    s = min(x, 0.2)
    endpoint = np.sqrt(left**2 * (1 - s / 0.2) + right**2 * s / 0.2)
    return 1000 * (2 * s / (left + endpoint) + (x - s) / right)


def interval(x0, x1, power):
    return np.array(
        [(clock(x1, a, b) - clock(x0, a, b)) * 10 ** (12 - power) for a, b in SPEEDS]
    )


def tag(name, k):
    return "pace" + name + str(k)


def trial(folder, name):
    board = BOARDS[name]
    h = board.step
    start = -5.6 if h == 0.2 else -5.5
    end = 2.6 if board.surface == "soda" else 2.2
    g = Grid(
        step=h,
        duration_mm=2 - start,
        length=10,
        right=8,
        width=6,
        radius=14,
        film=board.film,
        surface=board.surface,
        film_eps=board.epsilon,
    )
    x, y = g.xy.T
    square = (x < -end) & (x > -end - 4) & (y > -2)
    assert abs(2 * h * h * square.sum() - 16.0) < 1e-7
    strip = np.zeros_like(g.sites)
    strip[g.indices] = square
    q = np.zeros((g.size, len(CONTACTS), len(SPEEDS)))
    top = rate_bound(g.model)
    previous = g.footprint(start)
    swept = np.zeros(g.size, bool)
    rows = []
    # Keep the charge carried into the front separate from current across
    # the rim. Redistribution can make the front term negative.
    factor = 95 / 16
    rim = np.zeros(q.shape[1:])
    swept_loss = np.zeros_like(rim)
    heat = np.zeros_like(rim)
    for n in range(1, g.steps + 1):
        centre = round(start + n * h, 6)
        scene = Pose(g, centre, factor=False)
        fresh = previous & ~scene.wet & square
        assert not (swept & fresh).any()
        swept |= fresh
        swept_loss -= 2 * factor * q[scene.wet].sum(0)
        q[scene.wet] = 0.0
        q[fresh] -= h * h
        previous = scene.wet
        free = scene.free
        links = [scene.conductance(c) for c in CONTACTS]
        sample = centre in (0.0, 2.0)
        stop = centre if sample else centre + 0.5 * h
        dt = interval(centre - 0.5 * h, stop, board.power)

        def relax(u, delta):
            out = advance(scene.H, links, top, u, delta)
            rim[:] += 2 * factor * (out - u).sum(0)
            diff = scene.H @ (u - out).reshape(len(free), -1)
            loss = (diff.reshape(u.shape) * (u + out)).sum(0) * factor**2 * 0.001
            assert loss.min() > -1.0e-8
            heat[:] += loss
            return out

        z = relax(q[free], dt)
        if sample:
            assert np.array_equal(square, swept)
            if centre == 0:
                base_heat = heat.copy()
            field = (scene.H @ z.reshape(len(free), -1)).reshape(z.shape)
            if centre == 0:
                assert (
                    np.max(abs(z[:, :, 2] - z[:, :, 1])) < 1.0e-8
                    and np.max(abs(z[:, :, 0] - z[:, :, 3])) < 1.0e-8
                )
            for i, contact in enumerate(CONTACTS):
                for j, (a, b) in enumerate(SPEEDS):
                    s = factor
                    r = z[:, i, j] * s
                    v = field[:, i, j] * s
                    left = -2 * r.sum()
                    area = -2 * r[square[free]].sum()
                    assert abs(95 - left - rim[i, j] - swept_loss[i, j]) < 1.0e-7
                    if i == 2:
                        assert abs(rim[i, j]) < 1.0e-6
                    row = dict(
                        label=name,
                        edge=i,
                        k=j,
                        step=h,
                        film=board.film,
                        power=board.power,
                        x=centre,
                        start=a,
                        stop=b,
                        ms=float(clock(centre, a, b)),
                        left=left,
                        local=area,
                        energy=r @ v * 0.001,
                        peak=-v.min(),
                        to_rim=rim[i, j],
                        to_front=swept_loss[i, j],
                        heat_after=heat[i, j] - base_heat[i, j],
                    )
                    rows.append(row)
                    if (
                        i == 1
                        and centre == 2
                        and j in (0, 1, 2, 3)
                        and name not in ("mesh", "thick")
                    ):
                        file = folder / ("drop-" + key(tag(name, j), centre) + ".npz")
                        save_field(scene, strip, z[:, i, j], file)
                        with np.load(file) as d:
                            assert not (d["metal"][0] & d["free"]).any()
                            assert (
                                abs(d["gas"].min() * s - v.min()) < 1.0e-6
                                and d["gas"].max() < 1.0e-7
                            )
                    if i == 1:
                        print(
                            name,
                            centre,
                            j,
                            *[
                                round(row[k], 3)
                                for k in ("left", "local", "energy", "peak")
                            ],
                            flush=True,
                        )
            if n < g.steps:
                z = relax(z, interval(centre, centre + 0.5 * h, board.power))
        q[free] = z
    (folder / ("pace-" + name + ".json")).write_text(json.dumps(rows, allow_nan=False))
    return rows


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("folder", type=Path)
    parser.add_argument("names", nargs="+", choices=BOARDS)
    a = parser.parse_args()
    for name in a.names:
        trial(a.folder, name)
