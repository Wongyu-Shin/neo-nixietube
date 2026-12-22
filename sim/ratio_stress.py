"""Test static charge readout and motion on *the same* finite-element cell."""

import argparse
from dataclasses import replace
from multiprocessing import get_context

import numpy as np
from scipy.stats import qmc

from .rim_board import dummy, port
from .rim_bounds import exposed
from .ring_design import ADV, REC
from .glass_history import cumulative
from .ratio import Gap, standard, matrix, channels, ports, prior, scenarios
from .feedback_report import csvfile

LENGTH = 60


def extra(idx, v):
    # Additional deterministic coordinates, deliberately independent of the
    # discrete board table and of the optical inversion.
    c = standard(1.5, 1.07 + 0.02 * v[0])
    opening = (ADV - 2 + 4 * v[1], ADV - 2 + 4 * v[2])
    center = 4.85 + 0.06 * v[3]
    a = replace(
        c.lower, slot=0.16 + 0.08 * v[4], inner=center - 0.4, outer=center + 0.4
    )
    c = replace(
        c,
        lower=a,
        upper=a,
        thickness=0.13 + 0.04 * v[5],
        k=4.6 + 2.1 * v[6],
        mass=0.495 + 0.01 * v[7],
        angle=REC - 2 + 4 * v[8],
        top_angle=REC - 2 + 4 * v[9],
        start_angles=opening,
        wall=8 + 2.5 * v[10],
    )
    b = Gap(0.001 + 0.019 * v[11])
    # Pinned ends and free ends. Gaps are changed independently on the two boards.
    age = [10, 25, 50, 100, 200, 300][idx % 6]
    k = age / 100
    dz = 10.0 if idx % 3 == 0 else 10 * v[12]
    x, y = k * min(20.0, dz * 2.27) * v[13:15]
    if idx % 4 == 0:
        x = 0.0
    if idx % 4 == 1:
        y = 0.0
    if idx % 4 == 2:
        x = k * min(20.0, dz * 2.27)
    shifts = (np.sign(v[15:19] - 0.5) if idx % 3 == 0 else v[15:19] * 2 - 1) * 0.1 * k
    snap = (age, x, y, dz * k, shifts)
    return (1000 + idx, "probe", c, b, 8, v[19] > 0.5), snap


def jobs():
    for job in scenarios():
        yield job, None
    sampler = qmc.Sobol(20, scramble=True, seed=249717)
    for i, v in enumerate(sampler.random_base2(10)):
        yield extra(i, v)


def test(job):
    (idx, key, c, b, d, flip), snap = job
    e = matrix(c, b, d, flip)
    r, z = exposed(e, 0)
    w = z @ e.T[0]
    arr = cumulative(r, w, np.arange(LENGTH + 1))
    if np.min(w) < -1e-10 or np.min(np.diff(arr)) < -1e-10:
        raise ArithmeticError("negative edge sensitivity")
    a = port(e, dummy(e))
    common = dict(
        idx=idx,
        group=key,
        h=c.height,
        gap=b.gap,
        t=c.thickness,
        k=c.k,
        mass=c.mass,
        a=c.angle,
        b=c.top_angle,
        advance=c.start_angles[0],
        other_adv=c.start_angles[1],
        slot=c.lower.slot,
        center=c.lower.inner + 0.4,
        wall=c.wall,
        flip=int(flip),
        r=r[0],
        old=r[-1],
        **ports(channels(e)),
    )
    electrical = dict(
        **common,
        **{k: a[k] for k in ("alpha", "prior", "other", "pattern")},
        **{f"i{i}": int(np.floor(1e6 * v)) for i, v in enumerate(arr)},
    )
    secant = None
    if snap:
        p = prior(c, *snap, b, d, flip)
        if p is not None:
            secant = dict(**common, **p)
    return electrical, secant


def run(n):
    all_cases = []
    hold = []
    with get_context("spawn").Pool(n) as pool:
        for i, (a, b) in enumerate(pool.imap(test, jobs())):
            all_cases.append(a)
            if b is not None:
                hold.append(b)
            if i % 100 == 0:
                print(i, len(hold), flush=True)
    csvfile("ratio-load", all_cases)
    csvfile("ratio-probe", hold)
    print(len(all_cases), len(hold))


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--jobs", type=int, default=2)
    run(cli.parse_args().jobs)
