"""Which static axisymmetric surfaces can fit?

Arc length increases from the apex down toward the floor. Lengths are
normalised by the capillary length. c is the Laplace jump at the apex
in units of gamma/L. alpha is the tangent angle below horizontal.
All shape functions use SI material constants and accept mm and g.
"""

from dataclasses import dataclass
from math import pi, cos, sin, acos, sqrt, radians, degrees
import numpy as np
from scipy.integrate import solve_ivp
from scipy.optimize import brentq
from functools import lru_cache
from .meniscus import Glass
from .swirl import G, RHO

GLASS = Glass(radius=11.5)
A = GLASS.advance
R = GLASS.recede
MID = degrees(acos((cos(radians(R)) + cos(radians(A))) * 0.5))
GAMMA = GLASS.sigma
L = sqrt(GAMMA / (RHO * G)) * 1.0e3
GRAMS = RHO * (L * 1.0e-3) ** 3 * 1.0e3
ENERGY = GAMMA * L**2  # microjoules


@dataclass
class Arc:
    c: float
    data: object

    @property
    def final(self):
        return self.data.y[:, -1]

    def sample(self, n):
        x = self.data.sol(np.linspace(0, self.data.t[-1], n))
        if self.data.t[0] > 0:
            x[:, 0] = 0
        return x


def arc(c, angle, start=None, tol=2.0e-10):
    """State [radius, depth, tangent, volume, area, depth moment]."""
    assert c > 0
    t0 = 1.0e-6 if start is None else 0.0
    initial = (
        (t0, c * t0 * t0 * 0.25, c * t0 * 0.5, 0.0, pi * t0 * t0, 0.0)
        if start is None
        else (*start, 0.0, 0.0, 0.0)
    )

    def flow(t, y):
        r, z, a = y[:3]
        v = pi * r * r * sin(a)
        return cos(a), sin(a), c + z - sin(a) / r, v, 2 * pi * r, v * z

    def done(t, y):
        return y[2] - angle

    done.terminal = True
    sol = solve_ivp(
        flow,
        (t0, 28.0),
        initial,
        rtol=tol,
        atol=tol * 0.01,
        method="DOP853",
        events=done,
        dense_output=True,
    )
    if sol.status != 1 or sol.y[0].min() <= 0:
        raise ValueError("No positive radius at this angle")
    return Arc(c, sol)


@lru_cache(None)
def fixed(Rmm, angle=90.0):
    r = Rmm / L
    c = brentq(lambda c: arc(c, radians(angle)).final[0] - r, 1.0e-5, 2.0, xtol=2e-13)
    return arc(c, radians(angle))


def first_touch(diameter, angle):
    # All considered angles exceed 90 degrees. A free surface bulges
    # beyond the supporting contact disk. Touch occurs at a vertical tangent.
    eq = fixed(diameter / 2)
    edge = arc(eq.c, radians(angle))
    return edge.final[3] * GRAMS


def ring(mass, diameter, angle):
    """Wall-adhered branch in an ideal sharp 90-degree cup.

    The lower gas corner, if present, has the same pressure as the gas
    above the metal. No allowance is made for gas compression or a solid
    oxide. Use only if the lower and upper contact lines do not cross.
    """
    r = diameter / (2 * L)
    theta = radians(angle)
    top = fixed(diameter / 2, angle - 90.0)
    _, zt, _, vt, at, mt = top.final
    extra = mass / GRAMS - vt
    if extra <= 0:
        return None
    side = extra / (pi * r * r)
    bot = None
    if angle > 135.0:

        def tail(w):
            return arc(top.c, theta, (r, zt + w, 1.5 * pi - theta))

        def balance(w):
            return pi * r * r * w + tail(w).final[3] - extra

        if balance(0) > 0:
            return None
        side = brentq(balance, 0, side)
        bot = tail(side)
    z0 = zt + side
    rb, zb, _, vb, ab, mb = bot.final if bot else (r, z0, theta, 0.0, 0.0, 0.0)
    wall = 2 * pi * r * side
    vol = vt + pi * r * r * side + vb
    moment = mt + 0.5 * pi * r * r * side * (zt + z0) + mb
    assert abs(vol * GRAMS - mass) < 1e-8
    energy = (at + ab - cos(theta) * (wall + pi * rb * rb) + vol * zb - moment) * ENERGY
    displaced = pi * r * r * (zb - z0) - vb if bot else 0.0
    return (
        dict(
            mass=mass,
            angle=angle,
            height=zb * L,
            edge=(zb - zt) * L,
            depth=side * L,
            lift=(zb - z0) * L,
            rim=(r - rb) * L,
            pocket=displaced * L**3,
            energy=energy,
            pressure=(top.c + zb) * GAMMA / L * 1000,
        ),
        top,
        bot,
    )
