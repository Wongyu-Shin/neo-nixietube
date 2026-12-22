"""Check FEM reciprocity, electrostatic energy, reference sensitivity and leakage paths."""

from __future__ import annotations
import argparse
from concurrent.futures import ProcessPoolExecutor
from itertools import product
import numpy as np
from .bounce import Mesh, Vessel, Drop, area_average
from .bounce3d import solve
from .pulse_report import write
from .feedback_report import csvfile
from .gallium import G

PATCH = 1.56  # engineering test disk; not an observed charge distribution
H = 0.125


def unit(d=2.0, a=0.98, t=1.0, h=H, flip=False, cell=Vessel(), radius=PATCH):
    """Grounded readout. 1 pC on metal, -1 pC on disk."""
    mesh = Mesh(cell, Drop(d, t, a), h=h, flip=flip)
    load = area_average(mesh.r, np.eye(len(mesh.r)), radius)
    ch, v, energy, u = mesh.direct(1.0, -load, field=True)
    return mesh, ch, float(v), energy, u


def reply(key):
    d, t, h, flip = key
    m, ch, v, energy, u = unit(d, t=t, h=h, flip=flip)
    s, w = m.solution()
    pair = s.gain(PATCH)
    if np.max(np.abs(pair - ch)) > 2.0e-9:
        raise ArithmeticError("floating reciprocity")
    # Surface partition at all electrode and body nodes includes the shield.
    p = s.metal[3:].sum()
    g = -pair[3:].sum()
    voltage = v - u[m.face[0]]
    axis = float(
        np.interp(0.10, m.p[m.p[:, 0] == 0, 1], w[m.p[:, 0] == 0, 3:].sum(axis=1))
    )
    if abs(area_average(m.r, u[m.face], PATCH) + 2 * energy - v) > 2e-8:
        raise ArithmeticError("energy balance")
    return dict(
        d=d,
        stretch=t,
        h=h,
        flip=int(flip),
        nodes=len(m.p),
        sleeve=p,
        disk=s.metal[1],
        base=s.metal[1:3].sum(),
        gain=g,
        pad=pair[1],
        plate=pair[1:3].sum(),
        far=pair[0],
        cap=s.C[3:, 3:].sum(),
        pF=s.self_pf,
        energy=energy,
        unitV=v,
        axisV=voltage,
        peakV=np.ptp(u),
        axisAt100um=axis,
        error=np.max(abs(pair - ch)),
        unity=np.max(abs(w.sum(axis=1) - 1)),
    )


def near(d=2.0):
    """Spatial response to a point-like charge stolen from the main drop."""
    m = Mesh(drop=Drop(d), h=0.085)
    s, W = m.solution()
    ix = m.p[:, 0] == 0
    line = m.p[ix, 1]
    sleeve = W[:, 3:].sum(axis=1)
    probe = np.arange(0.0, d - 0.98, 0.01)
    return dict(
        metal=s.metal[3:].sum(),
        gain=-s.gain(PATCH)[3:].sum(),
        z=probe,
        values=np.interp(probe, line, sleeve[ix]),
        r=m.r,
        glass=s.glass[:, 3:].sum(axis=1),
    )


def frames():
    series = []
    for d, t, x in product((2.0, 14.0, 32.0), (0.75, 1.0, 1.25), (0.0, 0.50, 1.0)):
        for h, flip, M, n in ((0.20, False, 2, 16), (0.145, True, 3, 16)):
            v = solve(Mesh(drop=Drop(d, t), h=h, flip=flip), x, M, n)
            a, b = v.ring_range(2 + x)
            series.append(
                dict(
                    d=d,
                    stretch=t,
                    shift=x,
                    h=h,
                    flip=int(flip),
                    modes=M,
                    angles=n,
                    frac=v.metal,
                    low=a,
                    high=b,
                    jmin=v.jacobian,
                )
            )
    return series


def convergence():
    series = []
    for d, t in ((1.45, 1.25), (2.0, 1.0), (2.55, 0.75)):
        for h, flip, M, n in (
            (0.20, False, 1, 16),
            (0.20, False, 2, 16),
            (0.20, False, 3, 16),
            (0.20, False, 4, 24),
            (0.145, True, 3, 16),
            (0.125, False, 4, 24),
            (0.100, True, 4, 24),
        ):
            m = Mesh(drop=Drop(d, t, 1.01), h=h, flip=flip)
            v = solve(m, 1.0, M, n)
            lo, hi = v.ring_range(3.0)
            series.append(
                dict(
                    d=d,
                    stretch=t,
                    h=h,
                    flip=int(flip),
                    modes=M,
                    angles=n,
                    frac=v.metal,
                    low=v.metal - hi,
                    high=v.metal - lo,
                    jmin=v.jacobian,
                )
            )
    return series


def report(jobs):
    heights = sorted(
        set(
            [
                1.02,
                1.05,
                1.08,
                1.1,
                1.15,
                *[i * 0.125 for i in range(10, 33)],
                *[i * 0.5 for i in range(9, 73)],
            ]
        )
    )
    targets = [(d, 1.0, H, False) for d in heights]
    variations = [
        (d, t, h, flip)
        for d, t in ((2.0, 0.75), (2.0, 1.0), (2.0, 1.25), (1.45, 1.25), (2.5, 1.0))
        for h, flip in (
            (0.25, False),
            (0.16, True),
            (0.10, False),
            (0.07, True),
            (0.05, False),
        )
    ]
    with ProcessPoolExecutor(max_workers=jobs) as pool:
        pair = pool.submit(frames)
        check = pool.submit(convergence)
        basic = list(pool.map(reply, targets))
        audit = list(pool.map(reply, variations))
    data = dict(
        path=basic,
        verify=audit,
        side=pair.result(),
        refine=check.result(),
        satellite=near(),
        a=0.98,
        mass=6250.0 * 4 * np.pi / 3.0 * (0.98e-3) ** 3,
        g=G,
        patch=PATCH,
    )
    for name in ("path", "verify", "side", "refine"):
        csvfile("bounce-" + name, data[name])
    write("bounce", data)
    print(
        "axis",
        len(basic),
        len(audit),
        "maximum reciprocity error",
        max(x["error"] for x in basic + audit),
    )


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--jobs", type=int, default=2)
    report(p.parse_args().jobs)
