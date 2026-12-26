"""Mechanical budget of the connected pool and a separate end-state comparison.

This comparison places an additional free body above the lowered equilibrium
surface. It does not time-step or extrapolate through a breakup event.
"""

from pathlib import Path
from math import pi
import sys
import json
import numpy as np
from . import DATA, save
from .single import FINE, setup, drive, signal
from .singleload import as_built
from .rockstudy import numbers
from .swirl import G
from .swirlcheck import sheet


def budget(diameter, rise, radius, cosine, sigma, rho):
    """Diameter, centre rise above mean level and cylindrical radius in mm."""
    if not 0 < diameter <= 4 or not 5 <= rise <= 35 or not 11 <= radius <= 12 or not -1 <= cosine <= 1:
        raise ValueError("end-state comparison out of range")
    v = pi / 6 * (diameter * 1e-3) ** 3
    R = radius * 1e-3
    dh = v / (pi * R**2)
    area = sigma * pi * diameter**2
    gravity = 1e6 * rho * G * v * (rise * 1e-3 + dh / 2)
    wetting = 1e6 * 2 * sigma * cosine * v / R
    return dict(
        mg=1e6 * rho * v,
        lower=dh * 1e3,
        area=area,
        gravity=gravity,
        wetting=wetting,
        total=area + gravity + wetting,
    )


def sample(q, d, kind):
    p = d["per"]
    hz = d["speed"]
    if kind == "rings":
        C = signal(q, hz, power=d["power"])[0]
    else:
        C = as_built(q, hz, d["power"], peaks=kind == "peak")[0]
    stat, (_, _, stats), _ = drive(q, C, hz, d["seam"], per=p, cycles=d["cycles"])
    if kind == "rings":
        for k in ("energy", "work", "heat", "friction"):
            np.testing.assert_allclose(stat[k], d[k], rtol=1e-7)
    a = stats[:, :4] * 1e6
    # From rest, E(t) is mechanical work less drag and wall losses.
    balance = np.cumsum(a[:, 1] - a[:, 2] - a[:, 3])
    e = np.max(abs(balance - a[:, 0]))
    assert e < 1e-6 * max(a[:, 0])
    turns = a.reshape(-1, p, 4)
    traces = []
    for j, turn in enumerate(turns):
        peak = np.argmax(turn[:, 0])
        W, D, F = turn[:, 1:].sum(axis=0)
        traces.append(
            dict(cycle=j + 1, step=peak + 1, top=turn[peak, 0], end=turn[-1, 0], work=W, drag=D, wall=F)
        )
    return dict(
        peak=max(a[:, 0]),
        end=a[-1, 0],
        work=a[:, 1].sum(),
        error=e,
        last=turns[-1, :, 1].sum(),
        cycle=int(np.argmax(a[:, 0]) // p + 1),
        trace=traces,
    )


def publish(folder):
    cases = json.loads((DATA / "single.json").read_text())["cases"]
    rows = []
    table = []
    check = []
    for i, case in enumerate(cases):
        d = case["main"]
        q = setup(folder, d["material"], FINE, samples=12)
        opt = dict(radius=q.metal.radius, cosine=q.ref.cos, sigma=q.metal.sigma, rho=q.metal.rho)
        values = {}
        for kind in ("rings", "wire", "peak"):
            a = sample(q, d, kind)
            table.extend([[i, kind, d["speed"], d["per"], *r.values()] for r in a.pop("trace")])
            values[kind] = a
            print(i, kind, a, flush=True)
        for mm in [0.5, 1, 1.5, 2, 3, 4]:
            for rise in [5, 10, 20, 35]:
                r = budget(mm, rise, **opt)
                assert r["lower"] < q.top[-1] * 1000
                check.append([i, *opt.values(), mm, rise, *r.values()])
        rows.append(dict(**opt, **values))
        del q
    sheet(
        "single-work",
        "case model speed_Hz steps cycle peak_at_step peak_uJ end_uJ work_uJ drag_uJ wall_uJ",
        table,
    )
    sheet(
        "single-lift",
        "case bore_radius_mm reference_cos surface_N_m density_kg_m3 sphere_mm rise_mm mass_mg fall_mm new_area_uJ gravity_uJ wall_change_uJ lower_bound_uJ",
        check,
    )
    save("singleLift", numbers(dict(g=G, cases=rows)))


if __name__ == "__main__":
    publish(Path(sys.argv[1]))
