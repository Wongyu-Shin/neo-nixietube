"""How far can an oxide-free pool reach on an unbounded level plate?

Young–Laplace profiles integrated in meridian arc length (mm), including
overhang past a vertical tangent. No confining wall or forced motion.
"""

from math import pi
from dataclasses import dataclass
import numpy as np
from scipy.optimize import brentq
from scipy.integrate import solve_ivp
from .swirl import RHO, G
from .meniscus import Glass


@dataclass(frozen=True)
class Puddle:
    mass: float
    angle: float
    foot: float
    height: float
    radius: float
    shoulder: float
    pressure: float
    force_error: float
    points: np.ndarray


def profile(grams, angle, rho=RHO, sigma=Glass().sigma, gravity=G, samples=120, rtol=1.0e-9):
    """grams, angle in degrees through the liquid. Height above solid plane."""
    assert 0.01 <= grams <= 125 and 10 <= angle <= 170 and gravity >= 0 and sigma > 0
    d = rho * gravity / sigma * 1.0e-6
    target = grams * 1.0e6 / rho
    theta = np.deg2rad(angle)
    e = 1.0e-5

    def state(logc, keep=False):
        c = np.exp(logc)

        def ode(_, y):
            r, x, a, v = y
            h = np.sin(a)
            return (np.cos(a), h, 2 * c + d * x - h / r, pi * r * r * h)

        def plate(_, y):
            return y[2] - theta

        def peak(_, y):
            return y[2] - pi / 2

        plate.terminal = True
        seed = [e, 0.5 * c * e**2, c * e, pi * 0.25 * c * e**4]
        q = solve_ivp(
            ode, [e, 200.0], seed, rtol=rtol, atol=rtol * 1.0e-3, events=[plate, peak], dense_output=keep
        )
        assert q.success
        return q

    def residual(s):
        q = state(s)
        return (q.y[3, -1] - target) if q.status else target

    c = brentq(residual, -18.0, 2.0, xtol=2.0e-11)
    result = state(c, True)
    foot, height, _, volume = result.y[:, -1]
    assert result.status and abs(volume / target - 1) < 2.0e-7
    rad, dip = result.y_events[1][0][:2] if angle > 90 else [foot, height]
    x, z, _, _ = result.sol(np.linspace(e, result.t[-1], samples))
    x[0] = z[0] = 0.0
    pressure = sigma * 2000 * np.exp(c) + rho * gravity * 0.001 * height
    force = pressure * pi * (0.001 * foot) ** 2 - 2 * pi * 0.001 * foot * sigma * np.sin(theta)
    balance = force - gravity * 0.001 * grams
    return Puddle(
        grams,
        angle,
        foot,
        height,
        rad,
        height - dip,
        pressure,
        balance,
        np.column_stack((x, height - z)),
    )
