"""Pressure compensation for an isolated, upright, gas-only reference cell.

All mechanical quantities SI. A grounded metal shoulder outside a clear
radius R steps at 5.6 mm into a relief pocket of total depth 6 mm. A
second boss, on the ambient side, makes a piston-like metal gas boundary.
No fluid bridge or liquid reservoir in the calculation.
"""

from functools import lru_cache
from math import pi
import numpy as np
from scipy import linalg, optimize

from .head_plate import Device, TAU
from .head_motion import model

REAR = Device(a=0.012, b=0.017, rim=0.017)
T0 = 298.15
P0 = 101325.0
EXP = 17.0e-6
DEPTH = 0.006
POCKET = 0.0004


def window(r, t=0.0001, young=72.9e9, nu=0.21, strain=0.0):
    flex = young * t**3 / (12 * (1 - nu**2))
    # Small-deflection clamped circle under spatially uniform pressure.
    if abs(strain) < 1.0e-12:
        return r**4 / (64 * flex), pi * r * r / 3
    from scipy import special

    tension = young * strain * t / (1 - nu)
    x, w = np.polynomial.legendre.leggauss(48)
    q = (x + 1) / 2
    a = r * np.sqrt(abs(tension) / flex)
    if tension < 0 and a >= special.jn_zeros(1, 1)[0]:
        raise ValueError("Window compressive buckling.")
    bessel = special.i1 if tension > 0 else special.j1
    # Radial derivative for the regular solution of D Δ²w−T Δw=1.
    slope = (bessel(a * q) / bessel(a) - q) * r / (2 * tension)
    centre = -r * 0.5 * np.dot(w, slope)
    volume = -(r**3) * 0.5 * pi * np.dot(w, q * q * slope)
    return centre, volume / centre


@lru_cache(maxsize=40)
def rear(d=REAR, modes=7, n=40):
    elastic = model(d, modes, n, 512)
    return elastic, TAU * elastic.integrals[-1]


def chamber(
    radius=10,
    delta=1.0,
    bar=0.0,
    piston=REAR,
    t=100,
    modes=7,
    n=40,
    gas=0.0,
    box_exp=EXP,
    bonded=False,
):
    r = radius * 1.0e-3
    w, area = window(r, t * 1.0e-6, strain=(box_exp - 7.2e-6) * delta if bonded else 0)
    v0 = pi * r * r * DEPTH + gas * 1e-9
    if piston:
        if not r <= piston.a:
            raise ValueError("Clear cylinder exceeds rigid piston.")
        v0 += pi * (piston.b**2 - r**2) * POCKET
        elastic, f = rear(piston, modes, n)
    else:
        f = np.zeros(0)
    if v0 <= 0:
        raise ValueError("Non-positive gas volume")
    reference = P0 + bar
    content = P0 * v0 * (1 + delta / T0)
    vfixed = v0 * (1 + 3 * box_exp * delta)

    def state(z):
        p = z[-1] * 100
        q = z[:-1] * 1.0e-5
        vol = vfixed + area * w * p + f @ q
        computed = content / vol - reference
        if not piston:
            return np.array([(p - computed) / 100])
        return np.r_[(elastic.restore(q) - p * f) / 0.01, (p - computed) / 100]

    z = np.zeros(len(f) + 1)
    if piston and (delta or bar):
        z[0] = (content / reference - vfixed) / f[0] * 1.0e5
    ans = optimize.root(state, z, tol=1.0e-10)
    err = float(np.max(abs(ans.fun)))
    if err > 1e-7:
        # Re-start close to the flat branch when the pressure acts against
        # a large pre-tension or a large barometric offset.
        ans = optimize.least_squares(
            state,
            np.zeros_like(z),
            ftol=1.0e-13,
            gtol=1.0e-13,
            xtol=1.0e-13,
            max_nfev=1000,
        )
        err = float(np.max(abs(ans.fun)))
        if err > 1e-7:
            raise ArithmeticError((radius, delta, bar, piston, err))
    p = ans.x[-1] * 100
    front = w * p
    q = ans.x[:-1] * 1.0e-5
    bg = 0.0
    high = low = 0.0
    face = 0.0
    if piston:
        yy = elastic.form @ q
        bg = q[0]
        high, low = yy.max(), yy.min()
        face = np.max(np.abs(yy))
    expansion = DEPTH * box_exp * delta
    return dict(
        r=radius,
        T=delta,
        change=bar,
        t=t,
        stress=piston.stress * 1.0e-6 if piston else None,
        initial=v0 * 1e9,
        pressure=p,
        glass=front * 1e6,
        piston=bg * 1e6,
        rear_max=face * 1e6,
        volume=f @ q * 1e9,
        depth_error=max(abs(high + expansion), abs(low + expansion)) * 1e6
        + abs(front) * 1e6,
        residual=err,
    )


def compliance(d=REAR, modes=7):
    elastic, f = rear(d, modes)
    return f @ linalg.solve(elastic.elastic, f, assume_a="pos")


def temp_boundary(radius, bar, piston=REAR):
    """Positive temperature rise and fall before either allocation runs out."""

    def limit(sign):
        def term(x):
            row = chamber(radius, sign * x, bar, piston)
            return max(abs(row["glass"]) / 0.25, row["depth_error"] / 40) - 1

        if term(0) >= 0:
            return 0.0
        return optimize.brentq(term, 0, 5, xtol=1e-6)

    return limit(-1), limit(1)
