"""Induction during a symmetric split. Units mm, g, V, pC, pF, pJ.

No prescribed tribocharge. Two equal-area lobes share a potential until
electrical contact fails. The single-lobe calculation uses odd reflection
across x=0, even reflection across the equator z=0, and a distant grounded
box. Gravity along travel enters the force/energy screen. Static shape
calculations neglect gravity in the direction normal to the plates.
"""

from __future__ import annotations

from dataclasses import dataclass
from functools import lru_cache
from math import pi, radians, sin, cos

import numpy as np
from scipy.fft import dstn
from scipy.sparse.linalg import LinearOperator, cg

from .gallium import G, EPS0, ANGLES, GAMMA
from .bridge import bridge


@dataclass(frozen=True)
class Cell:
    mass: float = 0.50  # total in two daughters
    height: float = 1.0
    kind: str = "af"
    thickness: float = 0.17
    epsilon: float = 6.7
    film: float = 0.00017
    film_eps: float = 1.93
    air: float = 0.0
    inner: float = 0.4
    outer: float = 7.6
    half: float = 4.0

    def __post_init__(self):
        if not (
            self.kind in ANGLES
            and 0 < self.mass < 5
            and 0 < self.height < 5
            and 0 <= self.film
            and 0 < self.thickness
            and 0 <= self.air
            and min(self.epsilon, self.film_eps) >= 1
            and 0 < self.inner < self.outer
            and self.half > 0
        ):
            raise ValueError("cell")

    @property
    def electric(self):
        return self.thickness / self.epsilon + self.air + self.film / self.film_eps

    @property
    def parent(self):
        return shape(self.mass, self.height, self.kind)

    @property
    def daughter(self):
        return shape(self.mass / 2, self.height, self.kind)

    @property
    def radius(self):
        return float(self.daughter["diameter"] / 2)

    def balance(self, tilt=45, distance=10, coefficient=1.0):
        if not (0 <= tilt <= 90 and distance >= 0 and coefficient >= 0):
            raise ValueError("mechanical screen")
        drop = self.daughter
        a, r = ANGLES[self.kind]
        per_width = GAMMA * (cos(radians(r)) - cos(radians(a)))
        weight = self.mass * G
        pin = coefficient * 4 * drop["base_width"] * per_width
        before = coefficient * 2 * self.parent["base_width"] * per_width
        delta = 2 * drop["free_uJ"] - self.parent["free_uJ"]
        down = weight * sin(radians(tilt))
        return dict(
            start=before,
            drag=pin,
            ratio=pin / weight,
            weight=weight,
            extra=delta,
            gravity=down,
            ideal=down * distance,
            left=(down - pin) * distance - delta,
            stop=(delta + pin * distance) / (weight * distance) if distance else None,
            area=drop["bottom"],
            width=drop["base_width"],
            diameter=2 * self.radius,
            parallel=EPS0 * drop["bottom"] / self.electric,
        )


@lru_cache(maxsize=128)
def shape(mass, height, kind):
    return bridge(height, np.mean(ANGLES[kind]), mass=mass, gravity=0.0)


@dataclass(frozen=True)
class Grid:
    step: float = 0.2
    x: float = 16.0
    y: float = 24.0
    cover: float = 8.0
    depth: int = 0
    # Backing electrodes run on the *outer* surfaces. cover is the air
    # from their planes to the remote zero-potential boundary.


def stack(k, layers):
    """Fourier-mode Dirichlet-to-Neumann matrix of series dielectrics.

    k is the positive discrete wave number in the two lateral directions.
    The returned entries [left diagonal, right diagonal, negative link]
    give outward flux per area divided by eps0. Vertical transfer in each
    homogeneous outer layer is analytic. Interior joins have zero charge.
    """
    if np.min(k) <= 0:
        raise ValueError("nonzero sine modes only")
    a = b = c = None
    for t, e in layers:
        if e < 1.0 or t < 0:
            raise ValueError("layer")
        if not t:
            continue
        diag = k * e / np.tanh(k * t)
        decay = np.exp(-k * t)
        link = k * e * 2 * decay / (-np.expm1(-2 * k * t))
        if a is None:
            a = b = diag
            c = link
        else:
            den = b + diag
            a, b, c = a - c * c / den, diag - link * link / den, c * link / den
    if a is None:
        raise ValueError("empty stack")
    return a, b, c


class Modes:
    def __init__(self, c=Cell(), g=Grid()):
        if not (
            0 < g.step <= 0.5
            and g.x > c.outer + g.step
            and g.y > c.half + g.step
            and g.cover > 0
        ):
            raise ValueError("grid")
        self.c, self.g = c, g
        h = g.step
        nx, ny = round(g.x / h), round(g.y / h)
        self.x = h * np.arange(1, nx)
        self.y = h * np.arange(-ny + 1, ny)
        self.nx = nx
        self.ny = ny
        n = g.depth or max(2, int(np.ceil(c.height / (2 * h))))
        if n < 1:
            raise ValueError("vertical grid")
        self.z = np.linspace(0, c.height / 2, n + 1)
        dz = self.z[1]

        def lamb(m):
            return (2 * np.sin(np.arange(1, m) * pi / (2 * m)) / h) ** 2

        k2 = lamb(nx)[:, None] + lamb(2 * ny)[None, :]
        k = np.sqrt(k2)
        layers = [(c.film, c.film_eps), (c.thickness, c.epsilon), (c.air, 1.0)]
        aa, bb, cc = stack(k, layers)
        # All coefficients have units mm. Full gas cell between z planes.
        self.diag = np.empty((n + 2, *k.shape))
        self.diag[: n + 1] = h * h * (2 / dz + dz * k2)
        self.diag[0] *= 0.5
        self.diag[n] = self.diag[0] + h * h * aa
        self.diag[-1] = h * h * (bb + k / np.tanh(g.cover * k))
        self.link = [h * h / dz] * n + [h * h * cc]
        self.pivots = self.diag.copy()
        for j, v in enumerate(self.link):
            self.pivots[j + 1] -= v * v / self.pivots[j]
        if np.min(self.pivots) <= 0:
            raise ArithmeticError("nonpositive pivot")
        self.pivots = 1 / self.pivots

    @staticmethod
    def transform(x):
        return dstn(x, type=1, norm="ortho", axes=(1, 2), overwrite_x=True)

    def potential(self, s):
        v = self.transform(s)
        for j, y in enumerate(self.link):
            v[j + 1] += y * self.pivots[j] * v[j]
        v[-1] *= self.pivots[-1]
        for j in reversed(range(len(self.link))):
            v[j] = (v[j] + self.link[j] * v[j + 1]) * self.pivots[j]
        return self.transform(v)

    def charge(self, v):
        a = self.transform(v.copy())
        out = self.diag * a
        for j, y in enumerate(self.link):
            out[j] -= y * a[j + 1]
            out[j + 1] -= y * a[j]
        return self.transform(out)

    def masks(self, y=0.0, opening=0.0, offset=0.0, link=0.0):
        """opening is the minimum edge gap. A thin wire can join the twins."""
        c = self.c
        if opening < 0 or link < 0:
            raise ValueError("distance")
        x = c.radius + opening / 2
        if (
            x + c.radius + self.g.step >= self.g.x
            or abs(y) + c.radius + self.g.step >= self.g.y
        ):
            raise ValueError("metal near outer boundary")
        r, z = c.daughter["points"].T
        R = np.interp(c.height / 2 + self.z, z, r)
        A, B = self.x[:, None], self.y[None, :]
        body = (A - x) ** 2 + (B - y) ** 2 <= R[:, None, None] ** 2
        if link:
            body |= (A < x) & ((B - y) ** 2 + self.z[:, None, None] ** 2 <= link**2)
        pad = (
            (A >= c.inner - 1e-8)
            & (A <= c.outer + 1e-8)
            & (np.abs(B - offset) <= c.half + 1e-8)
        )
        if not body[-1].any() or not pad.any():
            raise ValueError("unresolved shape")
        return body, pad


class Twins:
    def __init__(self, m, *args, **kw):
        self.m = m
        body, pad = m.masks(*args, **kw)
        inside = body.copy()
        # Only gas-facing nodes of the metal can have net charge.
        inside[:, 0] = inside[:, -1] = False
        inside[:, :, 0] = inside[:, :, -1] = False
        inside[1:] &= body[:-1]
        inside[:-1] &= body[1:]
        inside[:, 1:] &= body[:, :-1]
        inside[:, :-1] &= body[:, 1:]
        inside[:, :, 1:] &= body[:, :, :-1]
        inside[:, :, :-1] &= body[:, :, 1:]
        inside[-1] = False
        sel = np.vstack([body & ~inside, pad[None, ...]])
        self.body, self.pad = body, pad
        self.j = np.flatnonzero(sel)
        self.bar = len(self.j) - int(pad.sum())
        self.mask = sel
        self.scale = np.ones(len(self.j))
        self.scale[self.bar :] = np.sqrt((m.c.epsilon + 1) / 2) if m.c.air == 0 else 1.0
        self.operator = LinearOperator((len(self.j), len(self.j)), self.mv, dtype=float)

    def response(self, q):
        a = np.zeros(self.mask.shape)
        a.flat[self.j] = q
        return self.m.potential(a)

    def mv(self, x):
        return self.response(x * self.scale).ravel()[self.j] * self.scale

    def solve(self, liquid, drive, tol=1e-8):
        c = np.zeros(len(self.j))
        c[: self.bar] = liquid
        c[self.bar :] = drive
        it = 0

        def count(x):
            nonlocal it
            it += 1

        a, status = cg(
            self.operator,
            c * self.scale,
            rtol=tol,
            atol=0,
            maxiter=2000,
            callback=count,
        )
        if status != 0:
            raise ArithmeticError("conjugate gradient")
        q = self.scale * a
        phi = self.response(q)
        residual = max(
            float(np.max(abs(phi[:-1][self.body] - liquid))),
            float(np.max(abs(phi[-1][self.pad] - drive))),
        )
        if residual > 1.0e-5:
            raise ArithmeticError(f"Dirichlet error {residual}")
        # Even reflection in z makes a pair of equally driven pads.
        total = 2 * EPS0 * np.array([q[: self.bar].sum(), q[self.bar :].sum()])
        return total, phi, it, residual

    def matrix(self, tol=1e-8):
        a, ma, i, p = self.solve(1.0, 0.0, tol)
        b, mb, j, q = self.solve(0.0, 1.0, tol)
        C = np.column_stack((a, b))
        if np.linalg.eigvalsh(C).min() <= 0 or abs(a[1] - b[0]) > 1e-5:
            raise ArithmeticError("reciprocity")
        return (
            C,
            ma,
            mb,
            dict(
                iterations=i + j,
                residual=max(p, q),
                cross=abs(a[1] - b[0]),
                points=len(self.j),
                area=self.body[-1].sum() * self.m.g.step**2,
            ),
        )

    def gas(self, half, sign=-1):
        """Return potential per volt on the right (sign=-1 for odd data)."""

        def unfold(data, parity):
            a = np.concatenate([data[::-1], data[1:]], axis=0)
            b = np.pad(a, ((0, 0), (1, 1), (1, 1)))
            back = b[:, 1:, :][:, ::-1, :]
            return np.ascontiguousarray(
                np.concatenate([parity * back, b], axis=1).transpose(0, 2, 1)
            )

        potential = unfold(half[:-1], sign)
        metal = unfold(self.body.astype(np.uint8), 1)
        return potential, metal
