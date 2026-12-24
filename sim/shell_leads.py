"""Air-only differential capacitance bounds for two finite circular cylinders.

Lengths in millimetres. The inequalities compare specific fields or charges
with the exact electrostatic problem, not with an infinite transmission line.
The LP sets positive axial source weights. A separate partition verifies
potential over the entire bodies regardless of the optimality of those weights.
"""

from itertools import product
import numpy as np
from scipy.optimize import linprog
from scipy.special import roots_legendre

from .shell_files import table, save

EPS = 8.8541878188  # fF / mm
FACTOR = 2 * np.pi * EPS
LENGTH = [0.5, 1, 2, 3, 5, 8, 10, 15, 20, 30]
PITCH = [0.75, 2.13, 8]
RADIUS = [0.025, 0.05, 0.10]


def interaction(length, gap):
    return (2 / length) * (
        np.arcsinh(length / gap) - length / (np.hypot(length, gap) + gap)
    )


def energy(length, pitch, radius, n=40):
    """Trial surface charge uniform on the sides, no charge on the ends.
    Integrate the analytic logarithmic singularity exactly and use Gauss
    nodes only on the remaining regular integrand. The second estimate is
    a numerical cross-check, not needed for the lower bound.
    """
    a, d, l = radius, pitch, length
    u = np.log(2 * l / a) - 1 + 4 * a / (np.pi * l)
    lo = FACTOR / ((2 / l) * u - interaction(l, d))
    x, w = roots_legendre(n)
    phi = np.pi * (x + 1)
    w = w * 0.5
    q = np.hypot(1, 2 * a / l * np.sin(phi / 2)) - 1
    nominal = u + w @ (np.log1p(0.5 * q) - q)
    phase = np.exp(1j * phi)
    radial = abs(d + a * (phase[:, None] - phase[None, :]))
    mean = w @ interaction(l, radial) @ w
    return lo, FACTOR / ((2 / l) * nominal - mean)


def kernel(edges, pitch, radius, z):
    def h(x):
        return np.arcsinh(x / radius) - np.arcsinh(x / (pitch - radius))

    return (h(z - edges[:-1]) - h(z - edges[1:])) / np.diff(edges)


def upper(length, pitch, radius, n=56, parts=4096):
    """Nonnegative line segments and a separate piecewise enclosure."""
    if length <= 0 or radius <= 0 or pitch <= 2 * radius:
        raise ValueError("The cylinders must be disjoint.")
    t = np.linspace(0, 1, n + 1)
    # Allow strong end concentrations. Use the reflected source on the other half.
    mid = length / 2
    edges = mid * (0.08 * t + 0.92 * (1 - np.cos(0.5 * np.pi * t)))
    centres = (edges[1:] + edges[:-1]) / 2
    nodes = np.linspace(0, mid, n * 8 + 1)[:, None]
    witness = (
        kernel(edges, pitch, radius, nodes)
        + kernel(edges, pitch, radius, length - nodes)
    ) / 2
    fit = linprog(
        np.ones(n),
        A_ub=-witness,
        b_ub=-np.ones(len(nodes)),
        bounds=(0, None),
        method="highs",
    )
    if not fit.success:
        raise ArithmeticError(fit.message)
    w = np.maximum(fit.x, 0.0)
    w /= sum(w)

    # For each interval and segment the farther endpoint gives the smaller
    # potential. This follows by monotonicity on either side of the midpoint.
    def floors():
        spans = np.linspace(0, mid, parts + 1)
        for j in range(0, parts, 256):
            a = spans[j : min(j + 256, parts), None]
            b = spans[j + 1 : j + 257, None]
            z = np.where((a + b) / 2 >= centres, b, a)
            k = kernel(edges, pitch, radius, z) + kernel(
                edges, pitch, radius, length - a
            )
            yield np.min(k @ w) * 0.5

    return FACTOR / min(floors())


def run():
    rows = []
    for d, a, l in product(PITCH, RADIUS, LENGTH):
        low, trial = energy(l, d, a)
        high = upper(l, d, a)
        if not (0 < low <= trial <= high):
            raise ArithmeticError("Invalid lead bounds")
        rows.append(
            dict(
                length=l,
                pitch=d,
                radius=a,
                low=low,
                trial=trial,
                high=high,
                long=np.pi * EPS * l / np.arccosh(d / (2 * a)),
            )
        )
    table("leads", rows)
    save("leads", dict(rows=rows), digits=10)


if __name__ == "__main__":
    run()
