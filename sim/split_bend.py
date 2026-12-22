"""Rectangular glass carriers in an equal-pressure cell.

Linear Kirchhoff plate with simply supported rim. Uniform pressure inside
each wet disk and an opposing ring force at its edge. Optional frictionless
buttons constrain *mean* displacement over a small circular area. This is a
compliance check. Local indentation, fracture, bonds and sealing are outside
the calculation. Lengths mm, force mN, pressure Pa.
"""

from __future__ import annotations
from math import sin, radians
from functools import lru_cache
from itertools import product

import numpy as np
from scipy.special import j0, j1
from scipy.optimize import nnls

from .gallium import GAMMA, ANGLES
from .ring_bend import MODULUS, NU
from .split_path import PLATES, opening, FINAL
from .feedback_report import csvfile
from .pulse_report import write

X, Y, shift = 30.0, 40.0, 7.0
BUTTON = 0.35
# The entries include the intervals next to the outer frame.
PATTERNS = {
    "edge": (1, 1),
    "six": (3, 4),
    "aligned": (3, 4),
    "twelve": (4, 5),
    "twenty": (5, 6),
    "thirty": (6, 7),
}


def disk(u):
    return 2 * j1(u) / u


class Navier:
    def __init__(
        self,
        w=X,
        h=Y,
        n=60,
        thickness=0.1,
        pattern="edge",
        radius=BUTTON,
        positions=None,
    ):
        if n < 2 or min(w, h, thickness, radius) <= 0 or pattern not in PATTERNS:
            raise ValueError("supports")
        self.w, self.h, self.t, self.r = w, h, thickness, radius
        self.D = MODULUS * 1e-3 * thickness**3 / (12 * (1 - NU**2))
        self.k = np.pi * np.arange(1, n + 1) / w
        self.l = np.pi * np.arange(1, round(n * h / w) + 1) / h
        self.f = np.hypot(self.k[:, None], self.l[None, :])
        self.inv = 4 / (w * h * self.D * self.f**4)
        a, b = PATTERNS[pattern]
        self.points = np.array(
            [(w * i / a, h * j / b) for i, j in product(range(1, a), range(1, b))]
        ).reshape(-1, 2)
        if pattern == "aligned":
            self.points = np.array(
                [
                    (w / 2 + dx, h / 2 + dy)
                    for dx, dy in product((-4.75, 4.75), (-7.0, 0.0, 7.0))
                ]
            )
        if positions is not None:
            nodes = np.array(positions, dtype=float).reshape(-1, 2)
            if not np.all((nodes >= radius) & (nodes <= [w - radius, h - radius])):
                raise ValueError("support outside plate")
            self.points = nodes
        if len(self.points):
            self.modes = np.stack(
                [
                    (self.base(i, j) * disk(self.f * radius)).ravel()
                    for i, j in self.points
                ]
            )
            self.A = (self.modes * self.inv.ravel()) @ self.modes.T
            self.L = np.linalg.cholesky(self.A)
        self.pattern = pattern

    def base(self, x, y):
        return np.sin(x * self.k)[:, None] * np.sin(y * self.l)[None, :]

    def uniform(self, pressure):
        return (
            0.001
            * pressure
            * np.outer(
                (1 - np.cos(self.w * self.k)) / self.k,
                (1 - np.cos(self.h * self.l)) / self.l,
            )
        )

    def load(self, c, y, w=1.2):
        r = c.daughter["base_width"] / 2
        a = c.radius + opening(y, w) / 2
        b = self.h / 2 + y - shift
        if max(r + a - self.w / 2, r - b, b + r - self.h) >= 0:
            raise ValueError("outside aperture")
        # Pressure in Pa equals 0.001 mN/mm² per Pa.
        P = 0.001 * c.daughter["pressure_Pa"] * np.pi * r * r
        ring = -2 * np.pi * r * GAMMA * sin(radians(np.mean(ANGLES[c.kind])))
        if abs(P + ring - c.daughter["high_mN"]) > 1.0e-6:
            raise ArithmeticError("disk and contact-line force")
        modal = P * disk(self.f * r) + ring * j0(self.f * r)
        return modal * (self.base(self.w / 2 - a, b) + self.base(self.w / 2 + a, b))

    def solve(self, load, slack=0.0):
        # Gap measured normal to one plate. Each contact can push but not pull.
        if np.any(np.asarray(slack) < 0):
            raise ValueError("negative gap")
        free = self.inv * load
        if not len(self.points):
            return free, np.zeros(0)
        rhs = self.modes @ free.ravel() - slack
        forces, _ = nnls(self.L.T, np.linalg.solve(self.L, rhs))
        u = free.ravel() - self.inv.ravel() * (forces @ self.modes)
        gap = slack - self.modes @ u
        if min(gap) < -1e-8 or max(abs(gap * forces)) > 1e-7:
            raise ArithmeticError("unilateral supports")
        return u.reshape(free.shape), forces

    def map(self, coef, px=120, py=160):
        x = np.sin(np.outer(np.linspace(0, self.w, px + 1), self.k))
        y = np.sin(np.outer(np.linspace(0, self.h, py + 1), self.l))
        return x @ coef @ y.T

    def state(self, c, y, slack=0.0, px=120, py=160):
        v, forces = self.solve(self.load(c, y), slack)
        z = self.map(v, px, py)
        r = c.daughter["base_width"] / 2
        m = c.radius + opening(y) / 2
        b = self.h / 2 + y - shift
        mean = (v * disk(self.f * r) * self.base(self.w / 2 + m, b)).sum()
        return (
            dict(
                n=len(self.k),
                count=len(forces),
                play=slack * 1000,
                high=z.max() * 1000,
                low=z.min() * 1000,
                growth=2 * mean * 1000,
                ratio=max(abs(z.min()), z.max()) / self.t,
                contact=int((forces > 1e-7).sum()),
                force=forces.max(initial=0.0),
                sum=forces.sum(),
            ),
            z,
            forces,
        )


@lru_cache(maxsize=10)
def plate(t, name, n=60):
    return Navier(n=n, thickness=t, pattern=name)


def heatmap(z):
    """Browser-only, symmetric half pane. 63 levels scaled to the absolute peak.
    All tabulated extrema and CSV figures use the full unquantised pane.
    """
    assert z.shape == (121, 161) and np.max(np.abs(z - z[::-1])) < 1.0e-8
    u = z[:61:3, ::4].T
    scale = max(np.max(np.abs(z)), 1.0e-15)
    codes = np.rint(31 * u / scale).astype(int).ravel() + 31
    letters = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ_"
    return "".join(letters[i] for i in codes)


def report():
    rows = []
    maps = []
    for tag in ["base", "light", "large", "tall"]:
        c = PLATES[tag]
        for key in PATTERNS:
            for slack in [0.0] if key == "edge" else [0.0, 0.005, 0.02]:
                b = plate(c.thickness, key)
                for y in np.arange(0.0, FINAL + 0.01, 1.0):
                    r, z, f = b.state(c, y, slack)
                    rows.append(dict(tag=tag, support=key, y=y, **r))
                    if y in (0.0, 7.0, 14.0):
                        maps.append(
                            dict(
                                tag=tag,
                                key=key,
                                y=y,
                                play=slack * 1000,
                                peak=r["high"],
                                profile=heatmap(z),
                                buttons=np.column_stack((b.points, f)),
                            )
                        )
    check = []
    for n, pattern in product(
        [24, 36, 48, 60, 90, 120], ["edge", "six", "aligned", "twenty"]
    ):
        b = Navier(n=n, pattern=pattern)
        for y in [0.0, 7.0, 14.0]:
            r, _, _ = b.state(PLATES["large"], y, 0.0, 240, 320)
            check.append(dict(tag="large", support=pattern, y=y, **r))
    csvfile("split-bend", rows + check)
    write(
        "split-bend",
        dict(maps=maps, check=check, rows=rows, x=X, y=Y, cy=shift, radius=BUTTON),
    )


if __name__ == "__main__":
    report()
