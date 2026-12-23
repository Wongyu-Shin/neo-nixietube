"""Rear electrode and interference scales of the external detector.

These are translations between particular units, not instrument
specifications. In particular the data sheet's bare-board RMS noise
does not bound the error of one field measurement.
"""

from math import pi, sqrt, log
from functools import lru_cache

import numpy as np
from scipy.integrate import quad
from scipy.optimize import brentq
from .head_plate import MG, EPS, GRAVITY, plate, equilibrium
from .head_ports import VENTED
from .head_range import threshold, force
from .head_wall import result

# AD7747 Table 5, 16 kHz, ±3/8 Vdd, no external capacitor, 1000 points.
SAMPLES = (
    (22.0, 190.0, 821.0),
    (23.9, 146.0, 725.0),
    (40.0, 52.0, 411.0),
    (76.0, 37.0, 262.0),
    (124.0, 29.0, 174.0),
    (154.0, 24.0, 173.0),
    (184.0, 21.0, 141.0),
    (219.3, 18.0, 126.0),
)
VDD = 3.3
EXC = 3 / 8
CODE_PER_FF = 1024.0  # (2**24) / (2*8.192 pF in fF)


def cap(r, gap, tilt=0.0):
    """Farads with a planar electrode under a tilted disk (no fringing)."""
    z = tilt * r
    if gap <= abs(z):
        raise ValueError("No clearance")
    return EPS * pi * r * r * 2 / (gap + sqrt(gap * gap - z * z))


def back_force(d=VENTED, gap=None, supply=VDD, u=0.0, excitation=EXC, guard=0.0):
    """Positive rear pull. guard = optional additional driven area (m²)."""
    square = supply**2 * (0.25 + excitation**2)
    read = (pi * d.read**2 + guard) * square
    cal = pi * (d.cal_b**2 - d.cal_a**2) * u * u
    return EPS * (read + cal) / (2 * (d.gap if gap is None else gap) ** 2)


@lru_cache(maxsize=512)
def properties(d=VENTED):
    data = plate(d)
    k = data["k"]
    c = cap(d.read, d.gap)
    f = back_force(d)
    gain = c * MG / (k * d.gap) * 1e15  # fF per mg
    return dict(
        **data,
        c=c * 1e12,
        slope=gain,
        bias=f / MG,
        cal=(back_force(d, u=5) - f) / MG,
        neg=2 * f / (d.gap * k),
        sigma=0.029 / gain,
        drift=0.03 * gain,
        delta_nm=0.03 * MG / k * 1e9,
        tilt_rate=(0.03 / (d.disk_mass * 1e6)) * 1e6,
    )


def static(mg, d=VENTED, u=0.0, supply=VDD, lever=0.0):
    """Local equilibrium with the readout on and small changes in load.

    lever in mm. Angular response is about a diameter. The uniform rear
    attraction has no net torque here; its spatial gradient is small.
    """
    props = properties(d)

    def fun(x):
        return props["k"] * x + back_force(d, d.gap + x, supply, u) - MG * mg

    q = brentq(fun, -d.gap / 3, d.gap / 3, xtol=1e-16)
    angle = (d.moment_arm * GRAVITY + MG * mg * lever * 1e-3) / props["kt"]
    return q * 1e6, angle, cap(d.read, d.gap + q, angle) * 1e15


def dry_force(d=VENTED, gap=65, u=5):
    """Plate pressure weighted by the boss's static influence function."""
    from .head_plate import sample

    _, _, shape = equilibrium(d, 48)

    def kernel(r):
        return 2 * pi * r * sample(d, shape, np.array([r]))[0][0]

    area = pi * d.a**2 + quad(kernel, d.a, d.b, limit=160, epsabs=2e-13)[0]
    return area * EPS * u * u / (2 * (gap * 1e-6) ** 2 * MG), area


def plan(
    radius,
    n,
    f,
    delay,
    err=0.03,
    bg=0.0001,
    spread=0.0,
    mode="wide",
    edge=False,
    **kwargs,
):
    """Include tolerances twice for a sufficient worst-centre prediction.

    Error is the absolute force-equivalent bound. spread is a fractional
    gain uncertainty after factoring out an unknown common scale.
    """
    if edge:
        from .head_edge import open_result

        kr = open_result(radius, n, f, **kwargs)["ceiling"]
    elif "sides" not in kwargs and radius is None:
        kr = threshold(n, f, force(f, mode), err, bg, **kwargs)[0]
    else:
        kr = result(radius, n, f, **kwargs)["ratio"]
    if kr is None:
        return dict(ratio=None, minimum=None, need=None, center=None, worst=None)
    y = force(f, mode)
    x = force(n, mode)

    def target(reading):
        upper = kr * (sqrt((reading + err) / (1 - spread) + bg) + sqrt(bg)) ** 2
        return (1 + spread) * (upper + 2 * sqrt(bg * upper)) + err

    partial = target(y)
    z = target((1 + spread) * (y + 2 * sqrt(bg * y)) + err)
    required = (sqrt(bg) + sqrt(bg + (z + err) / (1 - spread))) ** 2

    def lifetime(bound):
        return 2 * delay / log(x / bound) if x > bound else None

    return dict(
        ratio=kr,
        minimum=partial,
        need=required,
        center=lifetime(partial),
        worst=lifetime(required),
    )
