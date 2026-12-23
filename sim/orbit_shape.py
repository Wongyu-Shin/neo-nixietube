"""Sample the actual curved boundary as a check of the flat perturbation.

Force-free rotation plus sedimentation at 12 azimuths, in a quasi-steady
Stokes flow. This is a local vector field test; it does not integrate a
deforming free surface or the inertial terms of the carrier liquid.
"""

from __future__ import annotations
import numpy as np
from math import pi, cos, sin, hypot
from .orbit import material, L, G
from .orbit_lid import membrane
from .orbit_wall import Chamber
from .orbit_lock import Current
from .feedback_report import csvfile
from .pulse_report import write


def geometry(gain, omega):
    m = membrane(20.0, rpm=omega * 30 / pi)

    def move(p):
        wet = abs(p[:, 2]) >= L * 0.5 - 1.0e-8
        ix = p[wet, :2]
        r2 = np.sum(ix * ix, axis=1) / 19.0**2
        q = p.copy()
        shift = ((m["A"] - m["B"] * ix[:, 1] / 19.0) + m["C"] * (1 + r2)) * np.maximum(
            0, 1 - r2
        )
        q[wet, 2] += np.sign(p[wet, 2]) * gain * shift
        return q

    def drive(p):
        # The closest last ring on the side lies outside the disk.
        speed = np.zeros((len(p), 3, 1))
        limit = np.maximum(0, 1.0 - (p[:, :2] ** 2).sum(axis=1) / 19.0**2)
        speed[:, 2, 0] = (
            -np.sign(p[:, 2]) * omega * m["B"] * gain * p[:, 0] / 19.0 * limit
        )
        return speed.reshape(-1, 1)

    return move, drive


def test_ring(cur, n=8, gain=1.0, kind="metal", d=2.0, free=False):
    speed = material(kind, d)["u"]
    spin = cur.feed / 8.0 * np.sign(speed)
    amp = membrane(20.0)["B"] * gain
    shape, drive = geometry(gain, spin)
    drum = Chamber(n, 1.7, 3, shape=shape).driving(drive)
    rows = []
    for z in (-6.0, -4.0, -1.0, 0.0, 1.0, 4.0, 6.0):
        for angle in range(0, 360, 30):
            x, y = 8.0 + 6.0 * cos(angle * pi / 180.0), 6.0 * sin(angle * pi / 180.0)
            m = drum.mobility(
                d * 0.5, x, z, nodes=112, gap=0.33, free=free, y=y, full=True
            )
            grav = speed * np.array([x * spin**2 / G, y * spin**2 / G - 1.0, 0.0])
            flow = m["response"][2]
            sediment = (m["matrix"] @ grav)[2]
            actual = sediment + flow
            estimate = None
            if kind == "metal":
                r = hypot(x, y)
                g = cur(r, z)
                estimate = g[3] * np.dot(grav[:2], [x, y]) / r + spin * amp * x / r * (
                    g[6] + g[9]
                )
            rows.append(
                dict(
                    kind=kind,
                    d=d,
                    free=free,
                    n=n,
                    gain=gain,
                    z=z,
                    angle=angle,
                    x=x,
                    y=y,
                    flow=flow,
                    gravity=sediment,
                    net=actual,
                    linear=estimate,
                    wall=m["wall"],
                    drive=m["wallDrive"],
                    surface=m["boundary"],
                )
            )
    return rows


def run():
    cur = Current()
    report = []
    rows = []
    for kind, d, free, n in (
        ("metal", 2.0, False, 7),
        ("metal", 2.0, False, 9),
        ("air", 4.3007, False, 8),
        ("air", 3.2742, True, 8),
    ):
        samples = test_ring(cur, n, 1.0, kind, d, free)
        rows.extend(samples)
        for z in sorted({s["z"] for s in samples}):
            q = [v for v in samples if v["z"] == z]
            result = dict(
                kind=kind,
                d=d,
                free=free,
                n=n,
                z=z,
                mean=float(np.mean([v["net"] for v in q])),
                linear=None
                if kind == "air"
                else float(np.mean([v["linear"] for v in q])),
                low=min(v["net"] for v in q),
                high=max(v["net"] for v in q),
                weight=float(np.mean([v["gravity"] for v in q])),
                normal=float(np.mean([v["flow"] for v in q])),
            )
            report.append(result)
            if abs(z) == 4.0:
                print(result, flush=True)
        csvfile("orbit-bowed", rows)
    write("orbit-bowed", report)


if __name__ == "__main__":
    run()
