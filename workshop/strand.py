"""Local meniscus around a fixed insulating cylinder immersed from above.

Lengths in mm. Liquid is outside the solid. s = sin(phi), positive
for depression at the solid (theta measured through the metal).
"""

from math import cos, radians, sqrt, log
from functools import lru_cache
import numpy as np
from scipy.special import k0, k1
from scipy.integrate import solve_bvp
from .contact import R, A, L


@lru_cache(None)
def depression(a, theta, extent=13.0, tol=2.0e-8):
    """In a flat bath find positive depression, radius, height, slope sine."""
    t = -cos(radians(theta))
    x0 = a / L

    def fun(x, y):
        u, s = y
        return np.stack((s / np.sqrt(np.maximum(1 - s * s, 1.0e-10)), u - s / x))

    def bound(left, right):
        return np.array([left[1] - t, right[1] + k1(extent) / k0(extent) * right[0]])

    x = np.geomspace(x0, extent, 170)
    y = np.array([-k0(x), k1(x)]) * (t / k1(x0))
    r = solve_bvp(fun, bound, x, y, tol=tol, max_nodes=8000)
    if not r.success:
        raise ArithmeticError(r.message)
    z = np.geomspace(x0, extent, 481)
    f, q = r.sol(z)
    return -f[0] * L, z * L, f * L, q


def james(a, theta):
    t = -cos(radians(theta))
    return a * t * (log(4 * L / (a * (1 + sqrt(1 - t * t)))) - np.euler_gamma)


def dead(a, r=R, b=A):
    return depression(a, b)[0] - depression(a, r)[0]
