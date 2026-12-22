"""Reduced hydroelastic coupling for a moving liquid metal object at rest.

Keep circular contact lines on non-axisymmetric rectangular sheets. Average
displacement and slope over *each ring*, not the whole window. Correct
the occupied volume and apply the mean of the hydrostatic pressure on the
actual wetted disk to preserve the weight. Ignore tangential tractions.
The azimuthal variation is reported to quantify the approximation.
"""

import argparse
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from scipy.special import j0, j1
from .liner_flex import System, shape
from .bridge import bridge
from .gallium import RHO, G
from .feedback_report import csvfile
from .pulse_report import write


def one(curve, system, extra):
    side = system.side
    lower = side == "lower"
    area = curve["bottom" if lower else "upper"]
    p = system.b.plate
    x = system.x
    # The additional volume is in mm³. Replace the varying pressure by its
    # area mean, using the appropriate sign on each side.
    sign = 1 if lower else -1
    load = curve.copy()
    load["pressure_Pa"] += sign * RHO * G * 1e-3 * extra / area
    for k in ("high_mN", "low_mN"):
        load[k] += sign * RHO * G * extra * 1e-6
    (disc, ring), force = p.deposit(load, side, x)
    system.Q[:, ::2] += system.b.area * (disc + ring)
    system.flat = system.Q / system.plate
    d, axis = system.solve()
    radius = np.sqrt(area / np.pi) * 0.001
    k = np.sqrt(p.k2)
    kr = k * radius
    w = system.coefficients[:, ::2]
    amplitude = w * p.basic(x)
    delta_r = 1e3 * (amplitude * j0(kr)).sum()
    slope = -(amplitude * k * j1(kr)).sum()
    delta_area = 1e3 * (amplitude * 2 * j1(kr) / kr).sum()
    angles = np.arange(128) * 2 * np.pi / 128.0
    xx = x + radius * np.cos(angles)
    yy = radius * np.sin(angles)
    rings = 1e-3 * np.diag(system.b.spatial(xx, yy, system.coefficients))
    assert abs(rings.mean() - delta_r) < 1e-8
    delta = (delta_area - delta_r) * area
    row = dict(
        center=d["center"],
        peak=d["peak"],
        minimum=d["minimum"],
        ring_mm=delta_r,
        uneven_um=1e3 * np.ptp(rings),
        slope_deg=np.rad2deg(np.arctan(slope)),
        extra_mm3=delta,
        force_mN=sum(force) * 1e3,
        work_error=d["residual"],
    )
    return row, axis


def couple(config, detail=False):
    params = dict(n=23, h=0.1, T=0.0, dp=0.0, x=2.0, gap=3.0, name="clean") | config
    controls = {k: v for k, v in params.items() if k not in ("name", "gap")}
    h0 = params["gap"]
    flat = shape(params["name"], h0)
    reference = np.array([h0, flat["theta"], flat["top"], 0.0, 0.0])
    v = reference.copy()
    history = []
    for step in range(1, 41):
        mass = 0.5 - RHO * (v[3] + v[4]) * 1.0e-6
        curve = bridge(*v[:3], mass=mass, points=101)
        sides = {}
        traces = {}
        for j, k in enumerate(("lower", "upper")):
            sys = System(side=k, label=None, **controls)
            sides[k], traces[k] = one(curve, sys, v[3 + j])
        l, u = sides.values()
        assert abs(l["force_mN"] - u["force_mN"] - 0.5 * G) < 1e-6
        pred = reference + np.array(
            [
                l["ring_mm"] + u["ring_mm"],
                l["slope_deg"],
                u["slope_deg"],
                l["extra_mm3"],
                u["extra_mm3"],
            ]
        )
        err = pred - v
        history.append([v[0], *pred[:3], np.max(abs(err))])
        if detail:
            print(step, *np.round(history[-1], 6), flush=True)
        if np.max(np.abs(err)) < 5.0e-6:
            break
        v += err * (0.55 if params["h"] == 0.05 else 0.74)
    else:
        raise ArithmeticError((params, err))
    row = params | dict(
        ring_gap_mm=v[0],
        center_gap_mm=h0 + 0.001 * (l["center"] + u["center"]),
        pressure=curve["pressure_Pa"],
        bottom=curve["bottom"],
        top=curve["upper"],
        angle_lower=v[1],
        angle_upper=v[2],
        step=step,
        error=abs(err).max(),
        volume=curve["measured"] + l["extra_mm3"] + u["extra_mm3"],
        balance=l["force_mN"] - u["force_mN"] - 0.5 * G,
    )
    return row | sides, dict(traces=traces, history=history, surface=curve["points"])


def options():
    for h in (0.05, 0.1, 0.25):
        for t in (0.0, 5.0, 20.0, 50.0):
            for dp in (-10.0, -2.0, 0.0, 2.0, 10.0):
                yield dict(h=h, T=t, dp=dp)
    for t in (0.0, 20.0):
        for label in ("advance", "recede", "af"):
            yield dict(name=label, T=t)
        for g in (2.8, 2.9, 3.1, 3.2):
            yield dict(gap=g, T=t)
        for x in (0.0, 8.0):
            yield dict(x=x, T=t)
        for n in (15, 31, 39):
            yield dict(n=n, T=t)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--jobs", type=int, default=1)
    a = cli.parse_args()
    rows = []
    curves = []
    table = []
    with ThreadPoolExecutor(max_workers=a.jobs) as pool:
        for j, (r, trace) in enumerate(pool.map(couple, options())):
            rows.append(r)
            curves.append(trace)
            table.append(
                {k: v for k, v in r.items() if not isinstance(v, dict)}
                | {s + "_" + k: v for s in ("lower", "upper") for k, v in r[s].items()}
            )
            print(
                j,
                r["step"],
                r["h"],
                r["T"],
                r["dp"],
                r["name"],
                round(r["ring_gap_mm"], 4),
                round(r["lower"]["center"], 1),
                round(r["lower"]["uneven_um"], 2),
                flush=True,
            )
    csvfile("liner-contact", table)
    write("liner-contact", dict(rows=rows, curves=curves))


if __name__ == "__main__":
    main()
