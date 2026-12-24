"""First variation of an unsupported conducting sphere at fixed centroid.
Use the Maxwell traction in the fluid. Gas or bath is a linear dielectric.
No surface shear modulus or permanent strain is assigned to an oxide."""

from dataclasses import dataclass
from functools import lru_cache
import numpy as np
from scipy.special import roots_legendre
from .shell_field import EPS

GAMMA = 0.5346  # N/m, low-oxygen liquid interface, comparison scale


def basis(x, order, ms):
    """Latitude part of real cosine harmonics. Y11 = sqrt(3) sin(t) cos(phi)."""
    x = np.array(x)
    a = np.zeros((ms + 1, order + 1, len(x)))
    a[0, 0] = 1.0
    s = np.sqrt((1 - x) * (1 + x))
    for m in range(ms + 1):
        if m:
            a[m, m] = (
                a[m - 1, m - 1] * s * (1 if m == 1 else np.sqrt((2 * m - 1) / (2 * m)))
            )
        if m < order:
            a[m, m + 1] = np.sqrt(2 * m + 1) * x * a[m, m]
    for ell in range(2, order + 1):
        stop = min(ell - 1, ms + 1)
        j = np.arange(stop)[:, None]
        a[:stop, ell] = (
            (2 * ell - 1) * x * a[:stop, ell - 1]
            - np.sqrt((ell - 1) ** 2 - j * j) * a[:stop, ell - 2]
        ) / np.sqrt(ell * ell - j * j)
    return a * np.sqrt(2 * np.arange(order + 1) + 1)[None, :, None]


@lru_cache(maxsize=5)
def quadrature(order, ms, degree):
    x, w = roots_legendre((2 * order + degree + 2) // 2)
    return x, w / 2, basis(x, max(order, degree), min(max(order, degree), 2 * ms))


def values(coeff, latitude, n):
    sums = np.einsum("mlt,ml->mt", latitude[: coeff.shape[0], : coeff.shape[1]], coeff)
    sums[1:] *= 0.5
    return np.fft.irfft(sums, n=n, axis=0, norm="forward")


def distances(v, x):
    return np.sqrt(v.inside**2 - v.orbit**2 * (1 - x * x)) - v.orbit * x - v.a


@dataclass
class Response:
    force: np.ndarray
    apex: float
    stress: float
    peak: float
    height: float
    reach: float
    where: float
    height_modes: np.ndarray
    pressure_modes: np.ndarray


def evaluate(v, sphere, gamma=GAMMA, degree=None):
    """Return force (nN) along increasing angle and radius, polar normal E
    (V/mm), traction (Pa), and unconstrained first variation (micrometres)."""
    ms, order = np.array(sphere.shape) - 1
    if degree is None:
        degree = 2 * order
    x, w, y = quadrature(order, ms, degree)
    n = 4 * ms + 4
    area = 4 * np.pi * v.a**2
    field = sphere / (area * EPS * v.liquid)
    tip = field[0] @ np.sqrt(2 * np.arange(order + 1) + 1)
    factor = 0.5e-3 * EPS * v.liquid
    pressure = factor * values(field, y, n) ** 2
    modes = np.fft.rfft(pressure, axis=0, norm="forward").real
    spec = np.einsum("mlt,mt->ml", y[:, : degree + 1], modes[: len(y)] * w)
    force = np.array([spec[1, 1], spec[0, 1]]) * area * 1000 / np.sqrt(3)
    height = np.zeros_like(spec)
    ell = np.arange(2, degree + 1)
    height[:, 2:] = spec[:, 2:] * v.a**2 / (gamma * (ell - 1) * (ell + 2))
    polar = height[0] @ np.sqrt(2 * np.arange(degree + 1) + 1)
    surf = values(height, y, n)
    ratios = surf / (1000 * distances(v, x))
    j, k = np.unravel_index(np.argmax(ratios), ratios.shape)
    reach = max(polar / (v.gap * 1000), ratios[j, k])
    where = (
        0.0
        if reach > ratios[j, k]
        else np.degrees(np.arccos(x[k])) * np.sign(np.cos(2 * np.pi * j / n))
    )
    return Response(
        force,
        tip,
        factor * tip**2,
        max(factor * tip**2, pressure.max()),
        polar,
        reach,
        where,
        height,
        spec,
    )
