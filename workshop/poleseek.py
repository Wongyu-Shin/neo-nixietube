"""Coarse sweep at a shared 8 mm board-to-liquid separation.

Rank by starting torque only; the shortlist is checked with the ferrite
feedback and the actual heat, phase voltage, and velocity time histories.
"""

from itertools import product
from math import pi
import numpy as np
from .swirl import Liquid, Domain, Series, RHO
from .winding import supply
from .poles import Rod, solve, cloud, potentials, pair_L

SAMPLES = ((9.0, 10.0), (13.0, 20.0))
LIMITS = ((12.0, 3.0), (15.0, 5.0), (25.0, 2.05))
FREQ = np.arange(200.0, 8100.0, 100.0)


def sample(r, grams, n=8, nz=8):
    return Domain(Liquid(radius=r, height=grams * 1e6 / (pi * r * r * RHO)), n, nz)


def screen(b, c, source, L, nt=36, orders=(1, -3, 5, -7), steps=6):
    a, v = potentials(b, c, orders, source, nt=nt)
    paths = [Series(b, m, d, steps) for m, d in zip(orders, (a + v).T)]
    q = supply(c, L, paths, FREQ)
    for V, A in LIMITS:
        amps = np.minimum(min(A, np.sqrt(15 / (4 * c.R))), V / q["voltage"])
        T = amps * amps * q["torque"]
        j = int(T.argmax())
        yield [
            b.c.radius,
            b.mass * 1000,
            V,
            A,
            FREQ[j],
            amps[j],
            q["voltage"][j] * amps[j],
            2 * amps[j] ** 2 * q["voltage"][j],
            amps[j] ** 2 * c.R * 4,
            q["metal"][j] * amps[j] ** 2,
            T[j] * 1e6,
        ]


def coils():
    for length, d, rows, layers in product(
        (25.4, 70.0), (0.5, 0.7, 0.9, 1.0), (2, 4, 6, 8), (4, 8, 12, 16, 20, 24)
    ):
        pitch = round(d + 0.1, 1)
        if layers * pitch > min(22.0, length - 3.2):
            continue
        yield Rod(
            length=length,
            mu=125 if length < 30 else 2300.0,
            wire=d,
            pitch=pitch,
            rows=rows,
            layers=layers,
        )


def sweep():
    bodies = [sample(r, m, n=7, nz=7) for r, m in SAMPLES]
    for c in coils():
        g, v, _ = solve(c, (10, 14, 3))
        source = cloud(g, v)
        L = pair_L(c, source, nt=36)
        for liquid in bodies:
            for value in screen(liquid, c, source, L):
                yield [c.length, c.wire, c.rows, c.layers, c.turns, c.offset, c.R, L * 1e3, *value]


if __name__ == "__main__":
    from .swirlcheck import sheet

    sheet(
        "rod-screen",
        "length_mm wire_mm rows layers turns offset_mm R_ohm L_pair_mH radius_mm mass_g max_V max_A f_Hz current_A V_pair VA_total copper_W alloy_W torque_uNm",
        list(sweep()),
    )
