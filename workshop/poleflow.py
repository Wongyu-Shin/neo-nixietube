"""Estimate the pressure required to keep a shearing surface flat.

The edge estimates below are one-way quasi-static checks: the computed
pressure is applied to a different, capillary equilibrium calculation.
The flow solver always retains its impermeable free-slip flat lid.
"""

from dataclasses import replace
from pathlib import Path
import numpy as np
from .poles import Rod
from .poleseek import sample
from .polereaction import Feedback
from .circulate import Flow
from .column import VISC
from .meniscus import Pool, Glass
from .transfer import force

COIL = Rod(rows=4, layers=16)
F = 1800.0
A = 3.0


class Observed(Pool):
    def pressure(self, field, shape="solid"):
        return np.interp(self.x, self.radius, field)


def release(b, source):
    pool = Observed(Glass(radius=b.c.radius))
    pool.radius = b.fullr
    p = np.zeros_like(b.fullr)
    edge = pool.solve(p, s=pool.R)["edge"]
    moving = []
    for u in source:
        q = pool.solve(u, pin=edge)
        edge = q["edge"]
        moving.append([q["center"], edge, q["angle"]])
    return np.array(moving)


def forcing(gap, n, res=(12, 16, 3), hz=F, current=A):
    b = sample(13.0, 20.0, n, int(n * 0.5))
    c = replace(COIL, gap=gap)
    fb = Feedback(b, c, res=res, nt=48)
    residual = fb.residual(hz)[0]
    field = sum(force(b, v, current, hz) for v in fb.modes)
    return b, field, residual


def probe(path, b, field, ratio=1.0, hz=F, steps=20, periods=2, wall=True):
    g = Flow(path, b, field, nu=ratio * VISC / b.c.rho, wall=wall)
    rows = []
    pressures = []
    snaps = []
    times = 0
    for repetition in range(periods):
        for duration, on in ((3.0, True), (6.0, False)):
            for t, k in g.simulate(duration, on, sample=steps, field_hz=hz, dtmax=0.001):
                u, w, v = g.properties(g.state)
                p = g.p[g.cid][-len(b.fullr) :] * b.c.rho
                spin = (v @ (b.vol * b.rc)) / (b.vol @ b.rc**2)
                rows.append(
                    [
                        times + t,
                        k,
                        np.max(abs(g.divergence(g.state))),
                        spin,
                        p[-1] - p[0],
                        np.ptp(p),
                        v.max(),
                        abs(u).max(),
                        abs(w).max(),
                    ]
                )
                pressures.append(p - p[0])
                if round(t * steps) % (steps // 2) == 0:
                    snaps.append([u, w, v])
            times += duration
    p = np.array(pressures)
    return np.array(rows), p, np.array(snaps), release(b, p)


def run(path, n, gap, ratios=(1.0, 2.0, 4.0)):
    from time import time

    start = time()
    b, load, res = forcing(gap, n)
    print("load", n, gap, res, load[0].sum() * 1e6, load[1].sum(), "time", time() - start, flush=True)
    cases = [(rate, True) for rate in ratios]
    if n == 96:
        cases.extend((rate, False) for rate in ratios)
    for scale, wall in cases:
        rows, p, snap, edge = probe(path, b, load, scale, wall=wall)
        info = np.column_stack((rows, edge))
        table = info[180:]
        print(
            n,
            gap,
            scale,
            "extrema",
            np.round(
                [*table[:, 3:6].max(0), *np.ptp(table[:, 9:11], axis=0), table[:, 9].min() + b.c.height],
                5,
            ),
            "t",
            round(time() - start, 3),
            flush=True,
        )
        suffix = "" if wall else "-linear"
        np.savez(
            path / f"rod-{n}-{gap:g}-{scale:g}{suffix}.npz",
            field=load,
            pressure=p,
            info=info,
            snap=snap,
            error=res,
        )


if __name__ == "__main__":
    import sys

    folder = Path(sys.argv[1])
    folder.mkdir(exist_ok=True, parents=True)
    for n in map(int, sys.argv[2:]):
        for d in (3.0, 5.0, 8.0):
            run(folder, n, d)
