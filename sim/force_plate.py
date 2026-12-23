"""Force on a grounded plane above retained charge at a glass/gas interface.

Lengths mm, charge pC, surface density pC/mm² = µC/m². A force in mg denotes
the weight of that mass at standard gravity. The input is a sheet of known
charge, not a model of how much is generated. See /gallium/force/proof.
"""

from dataclasses import dataclass
from math import pi, exp, e
import numpy as np
from scipy.integrate import quad
from scipy.special import j0

EPS = 8.8541878188  # pF/m
G = 9.80665  # µN/mg
CF = 2 * EPS * G
THICKNESS = 0.5
ER = 6.0
RADIUS = 8.0
TRACK = 4.0


def kernel(k, h, t=THICKNESS, er=ER, back=0.0):
    """Transmission for |k| in radians/mm. Extended continuously to 0."""
    k = np.asarray(k)
    with np.errstate(divide="ignore", invalid="ignore"):
        d = -np.expm1(-2 * k * h)
        factor = 2 * np.exp(-k * h) / (2 - d + er * d / np.tanh(k * t))
        if back:
            # Reading from outside a cell. The sheet is on the other side
            # of the glass; the bottom gas gap 'back' ends on a ground.
            a = -np.expm1(-2 * k * t)
            factor = (
                4
                * np.exp(-k * (t + h))
                / (
                    (2 - a) * (2 - d)
                    + er * a * d
                    + (a * (2 - d) / er + (2 - a) * d) / np.tanh(k * back)
                )
            )
    w0 = back / (back + t / er + h) if back else t / (t + er * h)
    return np.where(k == 0, w0, factor)


def vertical(k, h, n, t=THICKNESS, er=ER, back=0.0):
    """Discrete height with z pitch 1/n mm. Direct tridiagonal solve."""
    from scipy.linalg import solve_banded

    p, q = round(t * n), round(h * n)
    if not (abs(p - t * n) < 1e-9 and abs(q - h * n) < 1e-9 and p * q):
        raise ValueError("Layers must contain integer numbers of intervals.")
    g = round(back * n)
    if abs(g - back * n) > 1e-9:
        raise ValueError("Back gap must fall on mesh.")
    c = np.r_[np.ones(g), np.full(p, er), np.ones(q)]
    ab = np.zeros((3, g + p + q - 1))
    ab[0, 1:] = -c[1:-1]
    ab[1] = (c[:-1] + c[1:]) * (1 + 0.5 * (k / n) ** 2)
    ab[2, :-1] = -c[1:-1]
    b = np.zeros(g + p + q - 1)
    b[-1] = c[-1]
    return solve_banded((1, 1), ab, b)[(g or p) - 1]


def j(h, t=THICKNESS, er=ER, back=0.0, r=0.0):
    """Correlation of two induced profiles separated by r, in 1/mm²."""
    length = h + t if back else h

    def integ(u):
        return u * float(kernel(u / length, h, t, er, back)) ** 2 * j0(u * r / length)

    return quad(integ, 0, 32, epsabs=2e-13, limit=800)[0] / (2 * pi * length**2)


def radial_moments(h, t=THICKNESS, er=ER, back=0.0):
    """Second and fourth radial moments of the mass-normalized Green kernel."""
    scale = 1 + er * h / t
    a = (h**2 / 2 + er * (h**3 / (6 * t) + t * h / 3)) / scale
    b = (h**4 / 24 + er * (h**5 / (120 * t) + t * h**3 / 18 - h * t**3 / 45)) / scale
    if back:
        s = 1 + (h + t / er) / back
        v = h + t / er
        y = h**3 / 6 + h * t**2 / 2 + (t**3 / 6 + t * h**2 / 2) / er
        z = h**5 / 120 + h**3 * t**2 / 12 + h * t**4 / 24
        z += (t**5 / 120 + t**3 * h**2 / 12 + t * h**4 / 24) / er
        a = ((h**2 + t**2) / 2 + er * h * t + y / back + back * v / 3) / s
        b = (
            (h**4 + t**4) / 24
            + h**2 * t**2 / 4
            + er * (h**3 * t + t**3 * h) / 6
            + z / back
            + back * y / 3
            - back**3 * v / 45
        ) / s
    return 4 * a, 64 * (a**2 - b)


def guard(h, t=THICKNESS, er=ER, back=0.0, radius=RADIUS, track=TRACK):
    """Upper bound on missed unipolar mass fraction and force inflation."""
    d = radius - track
    if d <= 0:
        raise ValueError("The footprint must be inside the measuring disk.")
    m2, m4 = radial_moments(h, t, er, back)
    u, v = m2 / d**2, m4 / (2 * d**4)
    eta = min(u / e, 4 * v / e**2)
    peak = min(1 / e, 4 * u / e**2, 27 * v / e**3)
    if eta >= 1:
        return 1, float("inf")
    return eta, 1 + eta * peak * (radius / (d * (1 - eta))) ** 2


def gap_mm(h, t=THICKNESS, er=ER, back=0.0):
    return h + t / er + back


def load(y, area, h, volt=0.0, t=THICKNESS, er=ER, back=0.0):
    """Positive attraction. y=-induced density at zero bias in pC/mm²."""
    return area * np.sum((y + EPS * volt * 1e-3 / gap_mm(h, t, er, back)) ** 2) / CF


def air_drag(h, radius=RADIUS, speed=0.1, viscosity=1.82e-5):
    """Magnitude only, parallel disks with incompressible no-slip squeeze flow."""
    return 1.5 * pi * viscosity * radius**4 * speed / h**3 / G


@dataclass(frozen=True)
class Sample:
    """One resolved result. 'q' is minus the charge induced on the disk."""

    mg: float
    q: float
    max_field: float  # MV/m on the grounded plane
    missed: float  # mg lost outside the radius


def observe(y, step, select):
    values = y[select]
    pixel = step**2
    return Sample(
        float(np.sum(values**2) * pixel / CF),
        float(values.sum() * pixel),
        float(np.max(abs(values)) / EPS),
        float(np.sum(y[~select] ** 2) * pixel / CF),
    )


def wave(h, wavelength, density=10.0, area=32, t=THICKNESS, er=ER, back=0.0):
    return (
        float(kernel(2 * pi / wavelength, h, t, er, back) ** 2) * density**2 * area / CF
    )


def best_interval(h, t=THICKNESS, er=ER, back=0.0, n=4096):
    """Convex midpoint/trapezoid enclosures in x=(kh)² with an exp tail."""
    h0 = h
    h = h + t if back else h
    high = 16.0
    x = np.linspace(0.0, high, n + 1) ** 2
    w = kernel(np.sqrt(x) / h, h0, t, er, back) ** 2
    wm = kernel(np.sqrt((x[1:] + x[:-1]) / 2) / h, h0, t, er, back) ** 2
    mid = np.dot(wm, np.diff(x))
    top = np.dot((w[1:] + w[:-1]) / 2, np.diff(x))
    tail = (4 * high + 2) * exp(-2 * high)
    return mid / (4 * pi * h * h), (top + tail) / (4 * pi * h * h)
