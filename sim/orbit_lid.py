"""Static diaphragm screening for a spinning liquid-filled cartridge.

Prescribed uniform initial tension, linearised slopes, vented dry side,
known fill volume, quasi-static response, flat reference at 20 C. No
strength, fatigue or fluid-structure certification. All internal units SI.
"""

from __future__ import annotations
import math
import numpy as np
from .orbit import R, L, G
from .feedback_report import csvfile
from .pulse_report import write


def membrane(temp=25.0, radius=19.0, tension=15.0, alpha=70.0, rpm=9.0, bias=0.0):
    """Input radius in mm, tension in N/m, linear expansion in ppm/K.
    Positive pressure and displacement towards the dry back.
    """
    if radius <= 0 or tension <= 0 or not (10 <= temp <= 40):
        raise ValueError("parameters")

    def rho(t):
        return 1277.0 - 0.654 * t

    g = G * 0.001
    b = radius * 0.001
    omega = rpm * math.pi / 30.0
    scale = (1 + alpha * 1.0e-6 * (temp - 20.0)) ** 3
    initial = math.pi * R**2 * L
    # The 4.19 microlitre test sphere is assumed constant-volume.
    liquid = (initial - 4 * math.pi / 3) * (rho(20.0) / rho(temp) - 1)
    shell = initial * (scale - 1)
    net = liquid - shell + bias
    C = rho(temp) * omega**2 * b**4 / (32 * tension)
    B = rho(temp) * g * b**3 / (8 * tension)
    A = 2 * net * 1.0e-9 / (math.pi * b * b) - 4 * C / 3
    p0 = 4 * tension * A / b**2
    # Extreme y on the disk at fixed radius is +/-r. Check both ends
    # and the real roots inside the disk on this vertical diameter.
    roots = np.roots([-4 * C, 3 * B, -2 * A, -B])

    def f(y):
        return (A - y * B) * (1 - y**2) + C * (1 - y**4)

    candidates = [(0.0, 1.0)] + [
        (f(y.real), y.real) for y in roots if abs(y.imag) < 1.0e-9 and abs(y.real) <= 1
    ]
    w1, y1 = min(candidates)
    w2, y2 = max(candidates)
    slope = (2 * (abs(A) + abs(B)) + 4 * abs(C)) / b
    return dict(
        temp=temp,
        radius=radius,
        tension=tension,
        alpha=alpha,
        rpm=rpm,
        bias=bias,
        liquid=liquid,
        shell=shell,
        net=net,
        A=A * 1000.0,
        B=B * 1000.0,
        C=C * 1000.0,
        pressure=p0,
        head=2 * rho(temp) * g * b,
        centre=1000 * (A + C),
        inward=-1000 * w1,
        outward=1000 * w2,
        yIn=y1 * radius,
        yOut=y2 * radius,
        slope=slope,
        space=3.25 - 1000 * w2,
        peakSpeed=omega * B * 2.0 / (3 * math.sqrt(3)) * 1000.0,
    )


def study():
    rows = []
    for n in (5.0, 10.0, 15.0, 20.0, 30.0, 50.0, 80.0):
        for r in np.arange(6.0, 19.01, 0.25):
            for temp in (15.0, 20.0, 25.0, 30.0):
                for alpha in (0.0, 70.0):
                    for bias in (-50.0, 0.0, 50.0):
                        rows.append(membrane(temp, r, n, alpha, 12.0, bias))
    csvfile("orbit-lid", rows)
    worst = []
    for n in (5.0, 10.0, 15.0, 20.0, 30.0, 50.0, 80.0):
        for r in np.arange(6.0, 19.01, 0.25):
            cases = [s for s in rows if s["tension"] == n and s["radius"] == r]
            worst.append(
                dict(
                    tension=n,
                    radius=r,
                    shift=max(max(v["inward"], v["outward"]) for v in cases),
                    slope=max(v["slope"] for v in cases),
                    load=max(abs(v["pressure"]) for v in cases),
                    moving=max(v["peakSpeed"] for v in cases),
                )
            )
    csvfile("orbit-lid-envelope", worst)
    choice = [
        min([v for v in worst if v["tension"] == n], key=lambda s: s["shift"])
        for n in (5, 10, 15, 20, 30, 50, 80)
    ]
    print(choice, membrane())
    write(
        "orbit-lid",
        dict(
            reference=membrane(),
            choice=choice,
            selected=[v for v in worst if v["tension"] in (5.0, 15.0, 30.0, 80.0)],
        ),
    )


if __name__ == "__main__":
    study()
