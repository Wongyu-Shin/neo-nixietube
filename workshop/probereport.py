"""Geometric cross-check and synthetic serial packets for the air-only test.

The measured object is the magnetically linked dry pair. Distances in mm
include neither a real vessel nor a permeability assumption about a core.
"""

from dataclasses import replace
from itertools import product

import numpy as np

from . import save, PLANS
from .mutual import Pickup, couple, Winding
from .ringbench import Circuit, packet
from .diffusion import joined, couple as eddy, decay
from .rockstudy import numbers
from .swirlcheck import sheet

DRY = Winding(mu=1.0)
PICK = Pickup(mu=1.0)
LABELS = ("right", "middle", "left", "raised")
LOCATIONS = (10.0, 0.0, -10.0, 10.0)
EXTRA = (0.0, 0.0, 0.0, 30.0)
Q = 1.0e-6


def four(shift, gap=9.6):
    c = replace(DRY, shift=shift)
    return [couple(c, replace(PICK, shift=x, above=gap - c.setback), nt=48) for x in (10, -10)]


def pair(data):
    return [[m["plus"], m["minus"]] for m in data]


def geometry():
    # Two centres can each miss by 1 mm along the marked line.
    # Vary the two packs independently and the vertical separation together.
    for rb, rp, pb, pp, dh, dx, sR, sL in product((-1, 1), repeat=8):
        c = replace(DRY, bore=DRY.bore + 0.2 * rb, pitch=DRY.pitch + 0.05 * rp, shift=10.0 + dx)
        p = replace(PICK, bore=PICK.bore + 0.2 * pb, pitch=PICK.pitch + 0.05 * pp, above=8.0 + dh)
        a = couple(c, replace(p, shift=10.0 + sR), nt=48)
        b = couple(c, replace(p, shift=-10.0 + sL), nt=48)
        yield [
            c.bore,
            p.bore,
            c.pitch,
            p.pitch,
            p.above + c.setback,
            c.shift,
            a["x"],
            b["x"],
            a["drive"],
            a["probe"],
            a["mutual"],
            b["mutual"],
            a["contrast"],
            b["contrast"],
            a["contrast"] - b["contrast"],
        ]


def sensor():
    series = {}
    case = Circuit()
    for step, clear in ((0, 9.6), (10, 9.6), (20, 9.6), (0, 39.6), (20, 39.6)):
        for polarity, source in enumerate(joined(2, clear, step, 24)):
            calc = eddy(source, order=18).net
            pole, wave = decay(calc, case)
            hz = pole.imag / (2 * np.pi)
            s = 1j * 2 * np.pi * hz
            val = calc.impedance(s)
            series[step, clear, polarity] = dict(
                hz=hz, alpha=-pole.real, loss=val.real, reactive=1.0e6 * val.imag / s.imag, trace=wave
            )
    return series


def main():
    case = Circuit()
    series = sensor()
    ref = four(10.0)
    sweep = []
    for gap in [7.6, 8.6, 9.6, 10.6, 11.6, 13.6, 39.6]:
        for dx in range(-10, 11):
            rows = four(dx, gap)
            sweep.append([gap, dx, *(x["mutual"] for x in rows)])
    trials = list(geometry())
    values = np.array(trials)
    sheet(
        "probe-link",
        "drive_inner_radius_mm probe_inner_radius_mm drive_pitch_mm probe_pitch_mm gap_mm drive_x_mm right_x_mm left_x_mm drive_uH probe_uH right_M_uH left_M_uH right_contrast left_contrast difference",
        numbers(trials),
    )
    plan = []
    for key, L in zip("ABCD", sum(pair(ref), [])):
        hz, q, v1, v2 = case.panel(L * Q)
        index = "ABCD".index(key)
        real = series[0 if index < 2 else 20, 9.6, index % 2]
        plan.append(
            dict(
                key=key,
                L=L,
                hz=hz,
                quality=q,
                early=v1,
                late=v2,
                distributed={k: v for k, v in real.items() if k != "trace"},
            )
        )
    summary = dict(
        fields=ref,
        plan=plan,
        sweep=sweep,
        corners=len(trials),
        limits=[[min(a), max(a)] for a in values.T[-3:]],
        resistor=case.pull,
        capacitor=case.cap / Q,
        series=case.series,
        gap=DRY.setback + PICK.above,
    )
    save("probe-link", numbers(summary))
    for name, x, d in zip(LABELS, LOCATIONS, EXTRA):
        rng = np.random.default_rng(1278 + int(x + d))
        recording = []
        for i, key in enumerate("ABCD"):
            dx = abs(x - 10.0 if i < 2 else x + 10.0)
            trace = series[dx, 9.6 + d, i % 2]["trace"]
            recording.append(packet(key, *case.read(trace, rng)))
        (PLANS / f"dry-{name}.txt").write_text("".join(recording), encoding="ascii")
    print(numbers(summary["limits"]), numbers(plan))


if __name__ == "__main__":
    main()
