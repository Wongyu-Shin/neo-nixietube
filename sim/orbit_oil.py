"""Deeper checks of the 4 mm candidate with two tensioned diaphragms."""

from __future__ import annotations

from itertools import product
from math import pi
import numpy as np
from .orbit_lock import Current, play
from .orbit import G, L, R
from .orbit_season import T, fluid, relax
from .feedback_report import csvfile
from .pulse_report import write


def setup(temp):
    rho, _ = fluid(10, temp)
    amp = 1000 * rho * (G / 1000) * (0.019) ** 3 / (8 * 15.0)
    speed = relax(10, temp, 4.0, 1.0)
    return speed, amp


def screens():
    full = []
    report = []
    for free in (0, 1):
        field = Current("oil" + str(free))
        conditions = []
        temps = []
        for t, angle, z, mode, scale, lag, x in product(
            T,
            (-0.5, 0.0, 0.5),
            (-3.0, 3.0),
            ((1.0, 1.0), (0.85, 1.15), (1.15, 0.85)),
            (0.93, 1.07),
            (0.07, 0.20),
            (-1.0, 1.0),
        ):
            conditions.append((angle, z, *mode, scale, lag, x))
            temps.append(t)
        temperatures = np.array(temps)
        speed, b = setup(temperatures)
        for style in ("fixed", "variable"):
            logs, _ = play(
                field,
                conditions,
                speed=speed,
                amp=b,
                adaptive=style == "variable",
                dt=0.025,
            )
            for i, s in enumerate(logs):
                s.update(t=temps[i], mobile=bool(free), style=style)
            full.extend(logs)
            for t in T:
                selected = [s for s in logs if s["t"] == t]
                kept = [s for s in selected if s["ok"]]
                feed = setup(t)[0] * field(0.0, 0.0)[0]
                report.append(
                    dict(
                        t=t,
                        mobile=bool(free),
                        style=style,
                        n=len(selected),
                        ok=len(kept),
                        speed=feed,
                        peak=max([r["peak"] for r in kept], default=None),
                        radial=sum(s["status"] == 2 for s in selected),
                        axial=sum(s["status"] == 1 for s in selected),
                        rms=max([s["rms"] for s in kept], default=None),
                    )
                )
            print(style, free, sum(v["ok"] for v in logs), len(conditions), flush=True)
    csvfile("orbit-oil-grid", full)
    csvfile("orbit-oil", report)
    return report


def thermal():
    rows = []
    for t in (18.0, 20.0, 25.0, 30.0):
        u, b = setup(t)
        rho, mu = fluid(10, t)
        v = pi * R**2 * L
        dv = (v - pi * 4**3 / 6) * (fluid(10, 20.0)[0] / rho - 1)
        growth = v * ((1 + 70e-6 * (t - 20.0)) ** 3 - 1)
        # Symmetric unloaded volume division at the same tension. Constant
        # radius and a common pressure. Compare paired equal and unequal gains.
        for left, right in ((1.0, 1.0), (0.85, 1.15), (1.15, 0.85)):
            for bias in (-50.0, 0.0, 50.0):
                net = dv - growth + bias
                aa = 2 * net / (pi * 19**2 * (left + right))
                line = np.linspace(-1.0, 1.0, 1001)
                shape = (1 - line * line) * (aa - b * line)
                rows.append(
                    dict(
                        t=t,
                        rear=left,
                        front=right,
                        bias=bias,
                        liquid=dv,
                        housing=growth,
                        demand=net,
                        B=b,
                        nominal=aa,
                        maximum=max(abs(shape)) * max(left, right),
                        gap=4.0 - max(0.0, -min(shape)) * max(left, right),
                        slope=2 * (abs(aa) + abs(b)) / 19 * max(left, right),
                    )
                )
    csvfile("orbit-oil-heat", rows)
    return rows


def picture():
    field = Current("oil0")
    speed, amp = setup(24.0)
    spec, tracks = play(
        field,
        [(0.0, 4.0, 1.0, 1.0, 1.0, 0.12, 0.0)],
        speed=speed,
        amp=amp,
        adaptive=True,
        save=0.05,
    )
    track = tracks[:, 0]
    x, y = track[:, 1], track[:, 2]
    phase = np.unwrap(np.arctan2(y, x - 6.0))
    start = 2400
    stop = int(np.argmin(abs(phase - phase[start] - 2.0 * pi)))
    # Full-speed 20 Hz samples over a rounded period.
    print("period", start, stop, spec[0], flush=True)
    csvfile(
        "orbit-oil-trace",
        [dict(t=t, x=x, y=y, z=z, omega=w) for t, x, y, z, w in track],
    )
    write(
        "orbit-oil-view",
        dict(
            first=int(start),
            last=stop,
            stats=spec[0],
            amplitude=amp,
            poses=np.round(track[start:stop, 1:5], 5),
            cycle=np.round(track[::2, 1:4], 5),
        ),
    )


def margins():
    angles = np.round(np.arange(0.0, 1.51, 0.1), 1)
    output = []
    curves = []
    for f in (0, 1):
        cur = Current("oil" + str(f))
        cond = []
        temps = []
        for t, gain, angle, diff, scale, depth in product(
            (18.0, 24.0, 30.0),
            (0.5, 0.7, 1.0, 1.25, 1.5),
            angles,
            (-0.15, 0.15),
            (0.93, 1.07),
            (-3.0, 3.0),
        ):
            # Symmetry under reversal of tilt and reflection through mid-plane.
            cond.append(
                (angle, depth, gain * (1 + diff), gain * (1 - diff), scale, 0.2, -1.0)
            )
            temps.append(t)
        temps = np.array(temps)
        u, b = setup(temps)
        logs, _ = play(cur, cond, adaptive=True, speed=u, amp=b)
        for t, r in zip(temps, logs):
            gain = 0.5 * (r["rear"] + r["front"])
            r.update(temp=t, mobile=bool(f), gain=round(gain, 3))
            output.append(r)
        for t in (18.0, 24.0, 30.0):
            for gain in (0.5, 0.7, 1.0, 1.25, 1.5):
                small = [r for r in logs if r["temp"] == t and r["gain"] == gain]
                counts = [sum(r["ok"] for r in small if r["tilt"] == a) for a in angles]
                assert len(small) == len(angles) * 8
                i = next((i for i, n in enumerate(counts) if n != 8), len(angles))
                curves.append(
                    dict(
                        t=t,
                        gain=gain,
                        free=bool(f),
                        allPass=angles[i - 1] if i else None,
                        counts=counts,
                    )
                )
    csvfile("orbit-oil-margin", output)
    write("orbit-oil-margin", dict(angles=angles, curves=curves))


def run():
    picture()
    margins()
    data = screens()
    heat = thermal()
    write("orbit-oil", dict(result=data, heat=heat))


if __name__ == "__main__":
    run()
