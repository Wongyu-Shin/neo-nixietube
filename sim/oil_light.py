"""Whole-field loss in a prism / silicone oil / oxide / EGaIn sandwich.

All lengths in this file are nm unless explicitly millimetres. The gap is
normal to the local plane. No beam-steering contribution from the slopes
is assumed. The detector integrates linear power, not brightness in sRGB.
"""

from __future__ import annotations

from dataclasses import dataclass
from functools import lru_cache
from itertools import product
from pathlib import Path

import numpy as np
from scipy.stats import qmc

from .interface import Experiment, dielectric

ANGLES = np.arange(70.0, 81.0)
REF = Experiment(medium=1.403)
VIEW = 3.0  # mm, side length of the object-space collection square
ERR = 0.002  # absolute equivalent lost area, mm^2
TOL = 0.02  # relative to reported loss, on each channel
PLATE = Path("web/public/lab/metal-orbit-rest-film.csv")


def variants(mode, count=256, seed=60729):
    """Rows are *joint* material states. Values are engineering challenges."""
    if mode == "corners":
        s = np.array(list(product((-1.0, 1.0), repeat=7)))
    elif mode == "center":
        s = np.zeros((1, 7))
    elif mode == "sobol":
        n = int(np.log2(count))
        if 2**n != count:
            raise ValueError("power of two required")
        s = qmc.Sobol(7, scramble=True, seed=seed).random_base2(n) * 2 - 1
    else:
        raise ValueError(mode)
    return [
        Experiment(
            glass=1.515 + 0.0005 * u[0],
            medium=1.403 + 0.002 * u[1],
            thickness=3 + u[2],
            plasma=13.5 + 0.15 * u[3],
            scattering=1.05 + 0.04 * u[4],
            zero=0.10 * u[5],
            led=633 + u[6],
        )
        for u in s
    ]


@dataclass
class Loss:
    """Above critical incidence L = 1 - R = N x / |1 + z x|^2.

    x is exp(-beta*gap). Each angle has an independent quadrature over
    wavelength and incidence. The separation of x from the Fresnel terms
    makes a uniform-in-thickness interpolation error bound possible.
    """

    rate: np.ndarray
    weight: np.ndarray
    d1: np.ndarray
    d2: np.ndarray
    limit: np.ndarray

    def value(self, h):
        d = np.asarray(h)
        e = np.exp(-self.rate[..., None] * d.ravel())
        out = (
            self.weight[..., None]
            * e
            / (1 + (self.d1[..., None] + self.d2[..., None] * e) * e)
        ).sum(axis=2)
        return out.reshape(out.shape[:2] + d.shape)

    def table(self, h, max_cells=1300000):
        # Bound temporary memory for the parameter sweep.
        n = max(1, max_cells // self.rate.size)
        return np.concatenate(
            [self.value(h[i : i + n]) for i in range(0, len(h), n)], axis=-1
        )

    def tail(self, h):
        # A chord bound ends at h. The residual to infinity is nonnegative
        # and decreasing if |z| exp(-beta h)<1 for every quadrature node.
        if np.any(self.d2 * np.exp(-2 * self.rate * h) >= 1.0):
            raise ValueError("tail begins before maximum")
        return self.value(h)


def make(states, angles=ANGLES, n=5, pol="p"):
    if pol not in ("s", "p"):
        raise ValueError("polarization")

    def col(name):
        return np.array([getattr(s, name) for s in states])[:, None, None]

    a, w = np.polynomial.hermite.hermgauss(n)
    a *= np.sqrt(2.0)
    weights = np.outer(w, w).ravel() / np.pi
    grid = np.tile(a, n)
    source = col("led") + col("wavelength_spread") * grid
    theta = (
        np.asarray(angles)[None, :, None]
        + col("zero")
        + col("angle_spread") * np.repeat(a, n)
    )
    k = 2 * np.pi / source
    eps = [
        col("glass") ** 2,
        col("medium") ** 2,
        col("oxide") ** 2,
        np.stack([dielectric(source[i], s) for i, s in enumerate(states)]),
    ]
    t = eps[0] * np.sin(np.deg2rad(theta)) ** 2
    if np.any(t <= eps[1]):
        raise ValueError("requires evanescent incidence")
    z = [np.sqrt(e - t + 0j) for e in eps]
    y = z if pol == "s" else [e / j for e, j in zip(eps, z)]
    u, b, c = [(left - right) / (left + right) for left, right in zip(y, y[1:])]
    c *= np.exp(2j * k * z[2] * col("thickness"))
    v = (b + c) / (1 + b * c)
    rate = 2 * k * z[1].imag
    w = u * v
    numer = -4 * u.imag * v.imag
    if np.any(numer < 0):
        raise ArithmeticError("negative absorption")
    # For x >= 0, |1+w*x|^2 >= (1+cos(arg w)) (1+|w|*x)^2 / 2.
    # For one component f, f''/f/beta^2 = 2(1-q^2)^2/D^2 -(1+q^2)/D
    # with q=|w| x. 0 <= f <= 1. Hence |f''| <= 4 beta^2/(1+cos).
    bound = (weights * 4 * rate**2 / (1 + w.real / abs(w))).sum(axis=2)
    return Loss(rate, numer * weights, 2 * w.real, abs(w) ** 2, bound)


@lru_cache(maxsize=1)
def profiles():
    return np.genfromtxt(PLATE, delimiter=",", names=True)


def profile(key, seconds):
    all_rows = profiles()
    q = all_rows[(all_rows["id"] == key) & (all_rows["t"] == seconds)]
    if len(q) < 3:
        raise ValueError("missing profile")
    return q["r"], q["h"] * 1000


def observed(model, key, seconds):
    r, h = profile(key, seconds)
    return model.table(h) @ (2 * np.pi * r * np.diff(r)[0])


def entrance(angle, glass=REF.glass):
    return np.rad2deg(np.arcsin(glass * np.sin(np.deg2rad(np.asarray(angle) - 45))))
