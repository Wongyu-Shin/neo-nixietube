"""A concentric charge pickup at the existing screen plane.

Replace part of the grounded screen by two electrodes at nominally identical
potential. The finite insulating slots open onto a dielectric with a grounded
back. Keep the support and the 4 mm separation from the wet face unchanged.
"""

from __future__ import annotations
from dataclasses import dataclass
from functools import lru_cache

import numpy as np
from .bounce import area_average, Drop, Mesh, Vessel, grid
from .bounce3d import weighting
from .rings import triangles, _laplace


@dataclass(frozen=True)
class Pickup:
    first: float = 2.25  # slot centres in mm
    outer: float = 4.5
    slot: float = 0.20
    board: float = 0.8
    eps: float = 4.4

    def mesh(self, drop=Drop(), h=0.15, flip=False, radial=()):
        w = self.slot / 2
        if not (
            0.025 < w < self.first
            and self.outer - self.first > self.slot
            and self.outer + w < 5.0
            and self.eps >= 1.0
            and self.board > 0.0
        ):
            raise ValueError("board dimensions")
        # Resolve both slits with at least four intervals.
        knots = tuple(
            u + j * w * 0.5 for u in (self.first, self.outer) for j in range(-2, 3)
        )
        m = Mesh(
            Vessel(bands=(14.15, 24.0), radial=knots + tuple(radial)), drop, h, flip
        )
        idx = m.index
        idx[(idx == 1) | (idx == 2)] = -1
        z0 = m.p[:, 1].min()
        plane = np.flatnonzero(m.p[:, 1] == z0)
        r = m.p[plane, 0]
        if np.min(np.diff(r)) <= 0:
            raise ArithmeticError("interface not sorted")
        rows = grid([z0 - self.board, z0], h)[:-1]
        nodes = np.stack(np.meshgrid(r, rows), axis=-1).reshape(-1, 2)
        labels = np.full((len(rows), len(r)), -1)
        labels[0, :] = labels[:, -1] = 0
        bottom = np.arange(len(nodes)).reshape(-1, len(r)) + len(m.p)
        tri = triangles(np.vstack((bottom, plane)), flip)
        idx[plane] = -1
        eps = 1.0e-9
        idx[plane[r <= self.first - w + eps]] = 1
        idx[plane[(r >= self.first + w - eps) & (r <= self.outer - w + eps)]] = 2
        idx[plane[r >= self.outer + w - eps]] = 0
        m.index = np.r_[idx, labels.ravel()]
        m.p = np.vstack((m.p, nodes))
        m.tri = np.vstack((m.tri, tri))
        m.eps = np.r_[m.eps, np.full(len(tri), self.eps)]
        m.K = _laplace(m.p, m.tri, m.eps)
        return m


@lru_cache(maxsize=8)
def quadrature(n):
    if n < 3:
        raise ValueError("order")
    return np.polynomial.legendre.leggauss(n)


def disk_weights(modes, r, a, shift=0.0, order=10):
    """Mean over a disk translated parallel to the x-axis. For other azimuths
    multiply each cosine coefficient by cos(m theta). Integrate angular
    support analytically and radial P1 hat functions by Gauss quadrature.
    """
    if a <= 0 or shift < 0 or shift + a > r[-1] + 1.0e-10:
        raise ValueError("disk beyond inner wall")
    weights = np.zeros((modes + 1, len(r)))
    if shift == 0:
        weights[0] = area_average(r, np.eye(len(r)), a)
        return weights
    start = abs(a - shift)
    if a > shift:
        weights[0] = area_average(r, np.eye(len(r)), start) * (start / a) ** 2
    ends = np.r_[start, r[(r > start + 1.0e-12) & (r < a + shift - 1.0e-12)], a + shift]
    x, w = quadrature(order)
    # Sine map resolves square-root endpoints of the angular support.
    delta = 0.5 * np.diff(ends)[:, None]
    t = np.pi * 0.5 * x
    rho = (ends[:-1, None] + delta * (1.0 + np.sin(t))).ravel()
    dr = (delta * (np.pi * 0.5) * np.cos(t) * w).ravel()
    half = np.arccos(np.clip((rho**2 + shift**2 - a**2) / (2 * rho * shift), -1.0, 1.0))
    k = np.searchsorted(r, rho).clip(1, len(r) - 1)
    d = (rho - r[k - 1]) / (r[k] - r[k - 1])
    for i in range(modes + 1):
        window = half if i == 0 else np.sin(i * half) / i
        q = 2 * window * rho * dr / (np.pi * a * a)
        weights[i] += np.bincount(k - 1, q * (1 - d), minlength=len(r)) + np.bincount(
            k, q * d, minlength=len(r)
        )
    if abs(weights[0].sum() - 1.0) > 1.0e-7:
        raise ArithmeticError("disk quadrature")
    return weights


@lru_cache(maxsize=1200)
def coefficients(modes, r, outer, inner, shift):
    if not 0 <= inner < outer:
        raise ValueError("ring")
    out = disk_weights(modes, np.asarray(r), outer, shift)
    if inner:
        core = disk_weights(modes, np.asarray(r), inner, shift)
        out = (out * outer**2 - core * inner**2) / (outer**2 - inner**2)
    return out


# Two current signs are inverted for the shield, so a positive drop gives
# positive nominal outputs in all three channels (centre, annulus, sleeve).
SIGNS = np.array([1.0, 1.0, -1.0])


@dataclass
class Response:
    r: np.ndarray
    metal: np.ndarray
    plate: np.ndarray
    cap: np.ndarray

    def profile(self, radius=1.56, inner=0.0, dx=0.0):
        modes = len(self.plate) - 1
        c = coefficients(modes, tuple(self.r), radius, inner, dx)
        gain = np.einsum("ij,ijk->ik", c, self.plate)
        gain[0] -= self.metal
        return gain * SIGNS

    def read(self, radius=1.56, inner=0.0, dx=0.0, angle=0.0):
        a = self.profile(radius, inner, dx)
        return np.cos(angle * np.arange(len(a))) @ a


def response(m, shift=0.0, modes=2):
    excitation = np.zeros((len(m.cell.names), 3))
    excitation[1:3, :2] = np.eye(2)
    excitation[3:, 2] = 1.0
    node, plate, cap, _ = weighting(
        m, excitation, shift, modes, angles=max(16, 4 * modes + 4)
    )
    return Response(m.r, node, plate, excitation.T @ cap)
