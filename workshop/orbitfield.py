"""Virtual-ground electrodes and uninstrumented glass. Print pC, V, pJ at
one microcoulomb per square metre for reproducible linear rescaling."""

from math import pi
import numpy as np
from . import save
from .orbitstudy import numbers
from .quadrant import Barrel, Surface, Rings, Pickup, PER, DT, check_linear, weight_check
from .swirlcheck import sheet

MESH = [(24, 0.6), (48, 0.78), (48, 1.0), (72, 1.0), (96, 1.0), (96, 1.25), (120, 1.5), (144, 1.75)]
SELECT = (96, 1.25)
TIMES = (np.inf, 0.1, 0.01, 0.001)


def reference():
    rows = []
    for n, scale in MESH:
        g = Barrel(Surface(n), 0, scale)
        prec = Rings(g)
        d, _ = Pickup(g, 0, prec).measure()
        instrument = Pickup(g, 60, prec)
        b, _ = instrument.measure()
        z, x, y = check_linear(g)
        rec = weight_check(instrument)
        assert abs(z) < 1.0e-8 and max(abs(x), abs(y)) < 0.004 and rec < 1.0e-6
        rows.append(
            [
                n,
                scale,
                d["nodes"],
                d["pC"],
                d["volts"],
                d["energy"],
                b["volts"],
                *b["image"],
                z,
                x,
                y,
                rec,
            ]
        )
        print("check", n, scale, rows[-1][4], b["image"][0], rec, flush=True)
        del d, b, instrument, g, prec
    sheet(
        "orbit-electric-grid",
        "angles radial_scale nodes wall_pC bare_V bare_pJ test_V E_pC N_pC W_pC S_pC z_check x_check y_check reciprocity",
        rows,
    )
    return rows


def alternatives():
    rows = []
    n, scale = SELECT
    s = Surface(n)
    for reach, eps in [(45.0, 4.6), (75.0, 4.6), (110.0, 4.6), (75.0, 4.0), (75.0, 6.0)]:
        g = Barrel(s, 0, scale, reach, eps)
        pre = Rings(g)
        for pad in [0, 60]:
            d, _ = Pickup(g, pad, pre).measure()
            rows.append([reach, eps, pad, d["volts"], d["energy"], *d["image"]])
        del g, pre
    sheet("orbit-glass", "outer_radius_mm permittivity arc_deg V pJ E_pC N_pC W_pC S_pC", rows)
    return rows


def summary(rows):
    signals = np.array([r["image"] for r in rows])
    a = signals[:, 0] - signals[:, 2]
    b = signals[:, 1] - signals[:, 3]
    signal = a + 1j * b
    c = np.fft.fft(signal) / len(signal)
    return dict(
        total=np.ptp(signals.sum(1)),
        lateral=np.ptp(a),
        vertical=np.ptp(b),
        circular=abs(c[1]),
        reverse=abs(c[-1]),
        phase=np.rad2deg(np.angle(c[1])),
        ratio=abs(c[-1] / c[1]),
        turns=(np.angle(np.roll(signal, -1) * signal.conj()).sum() / (2 * pi)),
    )


def trace():
    n, scale = SELECT
    s = Surface(n)
    layers = [[] for _ in TIMES]
    rows = []
    for j in range(PER):
        g = Barrel(s, j, scale)
        pre = Rings(g)
        open_glass = Pickup(g, 0, pre)
        probe = Pickup(g, 60, pre)
        for tau, out in zip(TIMES, layers):
            a, u = open_glass.measure(tau)
            b, _ = probe.measure(tau)
            check = max(a["err"], a["work"], b["err"], b["work"])
            row = dict(
                pC=a["pC"],
                volts=a["volts"],
                energy=a["energy"],
                probe=b["volts"],
                image=b["image"],
                far=b["far"],
                error=check,
            )
            out.append(row)
            rows.append(
                [
                    j + PER,
                    j * DT,
                    "inf" if np.isinf(tau) else tau,
                    a["pC"],
                    a["volts"],
                    a["energy"],
                    b["volts"],
                    *b["image"],
                    b["far"],
                    check,
                ]
            )
        print("reading", j, a["nodes"], flush=True)
        del g, pre, open_glass, probe, u
    sheet(
        "orbit-sense",
        "frame phase_s decay_s wall_pC bare_V bare_pJ test_V E_pC N_pC W_pC S_pC far_pC residual",
        rows,
    )
    return [
        dict(ms=0 if np.isinf(tau) else int(1000 * tau), rows=r, stats=summary(r))
        for tau, r in zip(TIMES, layers)
    ]


def publish(data, grid, sensitivity):
    save("orbitField", numbers(dict(mesh=SELECT, dt=DT, data=data, grid=grid, sensitivity=sensitivity)))


if __name__ == "__main__":
    publish(trace(), reference(), alternatives())
