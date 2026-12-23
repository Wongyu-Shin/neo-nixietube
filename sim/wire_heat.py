"""From one filament to the two-branch controller and its optical error."""

import argparse
from pathlib import Path
from concurrent.futures import ProcessPoolExecutor
import csv
import json
import numpy as np
from scipy.constants import Stefan_Boltzmann
from scipy.optimize import brentq
from dataclasses import replace
from .electron import WEB, LAB
from .filament import REF, emission, KE
from .filament_time import Drive
from .wire_drive import Bundle, tension
from .wire_runs import resolve, source, instrument
from .wire_trials import serial


def pair(**kw):
    args = dict(
        nominal=replace(source(instrument()).wire, cells=220),
        core=(0.0, 0.0),
        alpha=(0.0, 0.0),
        barrier=(0.0, 0.0),
        series=(0.4, 0.4),
        shared=0.16,
    )
    args.update(kw)
    return Bundle(**args)


def summary(g):
    w = g.nominal
    t, i = w.steady()
    p = w.power(t, i)
    r = g.resistance(g.hot)
    v = g.rms
    cool = g.resistance([w.cold + w.x * 0] * len(g.wires))
    mean_area_mm2 = (
        np.pi * w.diameter * 1e3 * len(g.wires) * np.trapezoid(emission(t), x=w.x * 1e3)
    )
    needed = 1000.0 / mean_area_mm2  # microamp/mm² = A/m²
    return dict(
        **p,
        amps=i,
        coreR=w.resistance(t),
        coldR=w.resistance(w.x * 0 + w.cold),
        pairR=r,
        radius=w.radius_mm,
        shared=g.shared,
        coldPair=cool,
        vrms=v,
        peak=v * np.sqrt(2),
        rush=v * np.sqrt(2) / cool,
        total=v * v / r,
        net=len(g.wires) * p["input"],
        area=mean_area_mm2,
        needed=needed,
        coeff=needed / (REF**2 * np.exp(-0.9 / (KE * REF))),
    )


def equilibrium(w):
    t, i = w.steady()
    p = w.power(t, i)
    return dict(
        torr=w.torr,
        core=w.core_um,
        alpha=w.alpha,
        eps=w.epsilon,
        cold=w.cold,
        power=2 * p["input"],
        arms=i,
        volts=np.sqrt(2) * i * (w.resistance(t) + 0.72),
        ends=p["ends"] / p["input"],
        gas=p["gas"] / p["input"],
    )


def cases():
    for k, mode in [
        ("fixed", "plain"),
        ("boost", "voltage"),
        ("current", "current"),
        ("track", "track"),
    ]:
        yield k, mode, {}, {}, True
    for k, opt in [
        ("step", dict(dt=0.00002)),
        ("rplus", dict(sensor=0.1)),
        ("rminus", dict(sensor=-0.1)),
        ("vplus", dict(trim=1.005)),
        ("vminus", dict(trim=0.995)),
        ("v2plus", dict(trim=1.002)),
        ("v2minus", dict(trim=0.998)),
    ]:
        for mode in ["current", "track"]:
            yield k, mode, {}, opt, False
    for k, opt in [
        ("thin", dict(core=(-0.01, 0.01))),
        ("thick", dict(core=(-0.03, 0.03))),
        ("same", dict(core=(0.01, 0.01))),
        ("uneven", dict(alpha=(0.1, -0.1))),
        ("lead", dict(series=(0.4, 0.9))),
        ("work", dict(barrier=(-0.05, 0.05))),
        ("pairing", dict(barrier=(-0.01, 0.01))),
        ("drift", dict(barrier=(0.01, 0.01))),
        ("case", dict(cold=320.0)),
        ("warm", dict(cold=340.0)),
        ("gas", dict(alpha=(0.1, 0.1))),
        ("air", dict(alpha=(-0.1, -0.1))),
    ]:
        for calib in (False, True):
            yield k, "track", opt, {}, calib


def run(item):
    k, mode, opts, supply, calib = item
    ref = pair()
    if "cold" in opts:
        opts = dict(nominal=replace(ref.nominal, cold=opts["cold"]))
    g = replace(ref, **opts)
    data, rows, _ = g.run(None if calib else ref, mode=mode, **supply)
    r = rows[-1]
    keep = rows if k in ("fixed", "boost", "current", "track") else []
    wave = [
        [line[q] for q in ["ms", "r", "v", "on", "off", "peak", "current", "joule"]]
        for j, line in enumerate(keep)
        if j % 5 == 0 or j == len(keep) - 1 or abs(line["ms"] - data["switch"]) <= 0.04
    ]
    return dict(
        name=k,
        control=mode,
        calibrated=calib,
        **data,
        output=r["on"],
        gains=r["parts"],
        steady=g.rms,
        trace=wave,
    )


def source_position(w):
    t, _ = w.steady()
    return dict(y=w.x * 1e3, t=t, f=emission(t))


def optics(folder, rows):
    # Combine conditional fluxes from the two launch wires. Keeping the
    # gas field and launch distribution fixed isolates mismatch of supply.
    examples = [
        r
        for r in rows
        if r["calibrated"]
        and r["name"] in ["thin", "thick", "uneven", "work", "lead", "pairing"]
    ]
    out = []
    for digit in range(10):
        b, e, c = resolve(folder, f"cross-{digit}")
        frame = c.project()
        x = c.source
        for g in examples:
            for sign in (1, -1):
                gain = np.array(g["gains"])[::sign]
                # Remove common-mode gain to measure shape alone.
                u = gain[x] / gain.mean()
                r, _ = frame.capture(gain=u)
                out.append(
                    dict(
                        name=g["name"],
                        digit=digit,
                        sign=sign,
                        match=r["match"],
                        covered=r["covered"],
                        spill=r["spill"],
                        core=r["core"] / e["records"][-1]["core"],
                    )
                )
    return out


def load(heat, area=0.005, room=298.0, h=7.0, eps=0.8):
    # Assumed exposed isothermal shell, convection and radiation in parallel.
    return brentq(
        lambda t: (
            area * (h * (t - room) + eps * Stefan_Boltzmann * (t**4 - room**4)) - heat
        ),
        room,
        900.0,
    )


def main():
    p = argparse.ArgumentParser()
    p.add_argument("folder", type=Path)
    p.add_argument("--jobs", type=int, default=2)
    args = p.parse_args()
    with ProcessPoolExecutor(args.jobs) as pool:
        rows = list(pool.map(run, cases()))
    w = source(instrument()).wire
    ref = pair(nominal=w)
    main = summary(ref)
    params = [
        equilibrium(replace(w, **u))
        for u in [dict(torr=t) for t in [6, 8, 10, 12, 14, 16, 20, 24]]
        + [dict(alpha=a) for a in [0.15, 0.25, 0.6, 0.8, 1.0]]
        + [dict(core_um=d) for d in [6, 8, 12, 14]]
        + [dict(epsilon=e) for e in [0.2, 0.8]]
        + [dict(cold=c) for c in [320.0, 340.0]]
    ]
    pulse = Drive(w, count=2).ripple()
    fit = optics(args.folder, rows)
    report = dict(
        base=main,
        parameters=params,
        drive=rows,
        light=fit,
        ripple=pulse,
        force=tension(w),
        support=[
            dict(gauge=t, pre=pre, **tension(w, pre=pre, thick=t))
            for t in [0.045, 0.05, 0.055]
            for pre in [0.1, 0.2, 0.3, 0.4]
        ],
        temperature=source_position(w),
        enclosure=[
            dict(area=area, h=h, t=load(main["total"], area=area, h=h))
            for area in [0.005, 0.011]
            for h in [4, 7, 12]
        ],
    )
    (WEB / "comb-heat.json").write_text(
        json.dumps(report, default=serial, separators=(",", ":")) + "\n"
    )
    with (LAB / "p10-comb-switch.csv").open("w", newline="") as f:
        out = csv.writer(f)
        out.writerow(
            [
                "mode",
                "ms",
                "ohm",
                "applied_V",
                "relative_new",
                "relative_old",
                "peak_K",
                "A",
                "J",
            ]
        )
        for r in rows:
            out.writerows([[r["control"], *v] for v in r["trace"]])
    print(main)
    print("ready", [(r["name"], r["ready"]) for r in rows[:4]])


if __name__ == "__main__":
    main()
