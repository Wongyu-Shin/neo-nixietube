"""Induction during a single, optically observed separation from glass.

Conforming axisymmetric FEM, linear triangles. mm, V, pC, pF, pJ. The charge
step and rebound are hypotheses. This code predicts the image charge on the
outside of the cell conditional on both, never the electrification itself.
"""

from __future__ import annotations

from dataclasses import dataclass
from math import ceil, pi
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import splu
from .rings import _laplace, _dirichlet, triangles, line_weights


@dataclass(frozen=True)
class Vessel:
    bore: float = 4.0  # inside radius
    floor: float = 1.0
    eps: float = 4.6
    height: float = 37.0
    wall: float = 1.0
    shield: float = 3.0  # clearance behind electrodes
    pad: float = 1.9
    slot: float = 0.30
    view: float = 4.0
    bands: tuple[float, ...] = (8.0, 14.0, 24.0)
    guard: bool = True
    support: bool = True
    radial: tuple[float, ...] = ()

    def check(self):
        if not (
            self.bore >= 2.75
            and self.wall > 0
            and self.floor > 0
            and self.shield > 0
            and self.eps >= 1
        ):
            raise ValueError("invalid glass or shield")
        if any(not 0 < x < self.bore + self.wall for x in self.radial):
            raise ValueError("radial knot")
        if not (self.pad > 0 and 0 < self.slot < self.bore - self.pad):
            raise ValueError("disk and skirt overlap")
        if not (
            self.view > 0
            and self.bands
            and self.height > self.bands[-1]
            and min(np.diff((self.view, *self.bands))) > self.slot
        ):
            raise ValueError("check the viewing window and band edges")

    @property
    def names(self):
        return (
            "shield",
            "disk",
            "skirt",
            *(f"band{i + 1}" for i in range(len(self.bands))),
        )


@dataclass(frozen=True)
class Drop:
    center: float = 2.0
    stretch: float = 1.0
    a: float = 0.98  # equal-volume radius

    @property
    def axes(self):
        if min(self.a, self.stretch) <= 0:
            raise ValueError("positive size and stretch required")
        return np.array([self.a / np.sqrt(self.stretch), self.a * self.stretch])


def grid(bounds, h):
    keys = np.unique(np.asarray(bounds, dtype=float).round(10))
    return np.concatenate(
        [
            np.linspace(a, b, ceil((b - a) / h - 1e-10) + 1)[:-1]
            for a, b in zip(keys, keys[1:])
        ]
        + [keys[-1:]]
    ).round(10)


def area_average(r, values, radius):
    """Mean in a disk, exact for linear interpolation and arbitrary cutoff."""
    if not 0 < radius <= r[-1]:
        raise ValueError("patch must lie on floor")
    i = np.searchsorted(r, radius)
    x = (radius - r[i - 1]) / (r[i] - r[i - 1])
    w = line_weights(np.r_[r[:i], radius])
    w[-2] += w[-1] * (1 - x)
    w[-1] *= x
    return w @ values[: i + 1] / (pi * radius**2)


class Mesh:
    def __init__(self, vessel=Vessel(), drop=Drop(), h=0.20, flip=False):
        vessel.check()
        c = self.cell = vessel
        self.drop = drop
        a, b = drop.axes
        d = drop.center
        top = c.height
        if not (0 < h <= 0.5 and b < d < top - b and a < c.bore and max(a, b) < 2.25):
            raise ValueError("body outside the free-flight domain")
        side = c.bore + c.wall
        lid = top + c.wall
        base = -c.floor
        rmax, zlo, zhi = np.round(
            [side + c.shield, base - c.shield, lid + c.shield], 10
        )
        # All adjacent blocks have exactly the same break points on their seam.
        rp = grid(
            [0, c.pad, c.pad + c.slot, 2.50, c.bore, side - 0.15, side, *c.radial], h
        )
        re = grid([side, rmax], h * 1.3)
        bore = rp[rp <= c.bore]
        rc = bore[bore <= 2.5]
        bands = list(zip((c.view, *c.bands[:-1]), np.array(c.bands) - c.slot))
        z0 = grid([zlo, base], 1.25 * h)
        zg = grid([base, 0], h)
        limit = min(top, max(36.0, c.bands[-1] + 3.0))
        keys = np.array([0, *np.ravel(bands), limit, top])
        w = grid(keys[keys <= limit], h)
        z = np.r_[w, grid(keys[keys >= limit], max(h, 0.48))[1:]]
        zt = grid([top, lid], h * 1.5)
        zu = grid([lid, zhi], h * 1.5)
        points, nodes, eps = [], [], []
        offset = 0

        def push(xy, k):
            nonlocal offset
            idx = np.arange(xy.size // 2).reshape(xy.shape[:2]) + offset
            offset += idx.size
            tri = triangles(idx, flip)
            points.append(xy.reshape(-1, 2))
            nodes.append(tri)
            eps.append(np.full(len(tri), k))
            return idx

        def rect(r, y, k=1.0):
            if min(len(r), len(y)) >= 2:
                return push(np.stack(np.meshgrid(r, y), axis=-1), k)

        rect(rp[rp <= 2.50], z0)
        rect(rp[(rp >= 2.5) & (rp <= c.bore)], z0, c.eps if c.support else 1.0)
        rect(rp[rp >= c.bore], z0)
        floor = rect(rp, zg, c.eps)[-1, : len(bore)]
        rect(rp[rp >= c.bore], z, c.eps)
        rect(rp, zt, c.eps)
        rect(rp, zu)
        rect(re, np.r_[z0[:-1], zg[:-1], z[:-1], zt[:-1], zu])

        # Grid contours follow the analytic ellipsoid and meet the straight seams.
        low = int(np.argmin(abs(z - max(0.0, d - 2.5))))
        high = int(np.argmin(abs(z - min(top, d + 2.5))))
        rect(bore, z[: low + 1])
        rect(bore, z[high:])
        rect(bore[bore >= 2.5], z[low : high + 1])
        B = np.vstack(
            [
                np.c_[rc, np.full(len(rc), z[low])],
                np.c_[np.full(high - low - 1, rc[-1]), z[low + 1 : high]],
                np.c_[rc[::-1], np.full(len(rc), z[high])],
            ]
        )
        origin = np.array([0.0, d])
        vec = B - origin
        u = 1 / np.linalg.norm(vec / drop.axes, axis=1)
        if u.max() >= 1:
            raise ArithmeticError("enlarge the radial patch")
        layer = np.linspace(0.0, 1.0, ceil(2.10 / h) + 1)
        xy = (
            origin
            + (u[:, None] + (1 - u[:, None]) * layer)[..., None] * vec[:, None, :]
        )
        metal = push(xy, 1.0)[:, 0]

        p, inverse = np.unique(np.vstack(points).round(10), axis=0, return_inverse=True)
        inverse = inverse.ravel()
        tri = inverse[np.vstack(nodes)]
        self.p, self.tri, self.eps = p, tri, np.concatenate(eps)
        self.K = _laplace(p, tri, self.eps)
        self.face = inverse[floor]
        self.r = bore
        idx = np.full(len(p), -1, dtype=int)
        r, y = p.T
        tol = 1e-9
        idx[(r >= rmax - tol) | (y <= zlo + tol) | (y >= zhi - tol)] = 0
        bottom = abs(y - base) < tol
        idx[bottom & (r <= c.pad + tol)] = 1
        idx[bottom & (r >= c.pad + c.slot - tol) & (r <= side - 0.15 + tol)] = 2
        for i, (za, zb) in enumerate(bands):
            idx[(abs(r - side) < tol) & (y >= za - tol) & (y <= zb + tol)] = 3 + i
        if c.guard:
            idx[(abs(r - side) < tol) & (y >= c.bands[-1] - tol) & (y <= top + tol)] = 0
        idx[inverse[metal]] = len(c.names)
        self.index = idx
        if np.any(np.bincount(idx + 1) == 0):
            raise ArithmeticError("missing conductor")

    def solution(self):
        C, U = _dirichlet(self.K, self.index)
        share = -C[-1, :-1] / C[-1, -1]
        # At fixed net charge the metal potential follows each sensed channel.
        reduced = C[:-1, :-1] + np.outer(C[:-1, -1], share)
        weighting = U[:, :-1] + U[:, [-1]] * share
        return Solution(
            self.r, share, weighting[self.face], reduced, C[-1, -1]
        ), weighting

    def direct(self, q_m, density, volts=None, *, field=False):
        """Independent Poisson solve. Collapse all metal nodes to one unknown.
        Density is a vector of already integrated pC loads on the face nodes.
        Returns electrode charges, metal potential and energy in pJ.
        With field=True append the nodal potential vector.
        """
        idx = self.index
        n = len(self.cell.names)
        free = idx == -1
        ix = idx.copy()
        ix[free] = n + 1 + np.arange(free.sum())
        P = coo_matrix((np.ones(len(ix)), (np.arange(len(ix)), ix))).tocsr()
        K = (P.T @ self.K @ P).tocsr()
        q = np.zeros(K.shape[0])
        q[n] = q_m
        q[ix[self.face]] += density
        u = np.zeros_like(q)
        if volts is not None:
            u[:n] = volts
        u[n:] = splu(K[n:, n:].tocsc()).solve((q - K @ u)[n:])
        charges = K @ u
        answer = charges[:n], u[n], float(0.5 * (charges @ u))
        return (*answer, u[ix]) if field else answer


@dataclass(frozen=True)
class Solution:
    r: np.ndarray
    metal: np.ndarray  # weighting potential on isolated droplet
    glass: np.ndarray  # weighting potentials along inner surface
    C: np.ndarray  # capacitance after eliminating the floating body
    self_pf: float

    def disk(self, radius):
        return area_average(self.r, self.glass, radius)

    def gain(self, radius):
        return self.disk(radius) - self.metal
