"""Does oxygen crossing the compensator reach the metal?

A one-dimensional finite-volume neck separates two stirred pools. Units
are mm, µL, days. Free and dissolved gas is tracked as µL (STP). Pool
and channel advection uses oil-equivalent volumes at 25 °C. Solubility
per unit oil mass, material properties and port cross section are fixed.
"""

from dataclasses import dataclass
from functools import lru_cache

import numpy as np
from scipy.linalg import expm

from .loupe_seal import (
    RING,
    DEPTH,
    Seat,
    AIR,
    BASE,
    VIEW,
    GA,
    BETA,
    GLASS,
    DECK,
    WALL,
    HOLE,
    NIT,
    OXY,
    REF,
    VM,
    FEP,
    P_ATM,
)


@dataclass(frozen=True)
class Path:
    seat: Seat
    r: float = HOLE
    diffusion: float = 2.0  # 10^-9 m²/s
    exposure: bool = False
    leak: float = 0.0  # effective gas exchange with air, µL(STP)/atm/day
    direct: float = 0.0  # edge bypass from air directly to viewing pool
    area_scale: float = 1.0  # permeability proxy
    amplitude: float = 0.0  # ± °C around 25, one cycle per day
    access: bool = False  # additional two diffusion end corrections
    turns: int | None = None
    taylor: bool = False
    cells: int = 12
    stages: int = 32

    @property
    def cross(self):
        return np.pi * self.r**2 * self.seat.copies

    @property
    def length(self):
        return (
            DECK
            + WALL
            + (
                self.seat.extra
                if self.turns is None
                else self.turns * (2.5 + 6.0 * np.deg2rad(330.0))
            )
        )

    @property
    def deck(self):
        return self.seat.area * DEPTH

    @property
    def port(self):
        return self.length * self.cross

    @property
    def area(self):
        return (
            self.seat.area * 0.001 * self.area_scale if self.seat.alpha == FEP else 0.0
        )

    @property
    def flow_k(self):
        return (
            self.diffusion
            * 86.4
            * self.cross
            / (self.length + (np.pi * self.r / 2 if self.access else 0.0))
        )

    def excess(self):
        return (
            BASE * BETA
            - 3 * GLASS * VIEW
            + GA * 1.0e-4
            + (self.deck + self.port) * (BETA - 3 * RING)
            + 3 * (RING - GLASS) * self.cross * WALL
        )

    def boundary(self, phase):
        dt = self.amplitude * np.sin(2 * np.pi * phase)
        view = (BASE + (3 * GLASS * VIEW - GA * 1e-4) * dt) / (1 + BETA * dt)
        neck = (
            self.port * (1 + 3 * RING * dt)
            + 3 * (GLASS - RING) * self.cross * WALL * dt
        ) / (1 + BETA * dt)
        plenum = self.deck + BASE - view + self.port - neck
        gas = (self.seat.headspace - self.excess() * dt) * 273.15 / (REF + dt)
        return np.array([gas, plenum, neck, view])


def interval(route, b, p_ext, permeance, sink, t0, t1):
    """Transfer matrix for an interval. State is equivalent gas volumes:
    rear gas, plenum, neck cells, viewing pool, captured, net in, one.
    """
    n = route.cells
    view = n + 2
    spent, flux, one = view + 1, view + 2, view + 3
    A = np.zeros((n + 6, n + 6))
    start, end = route.boundary(t0), route.boundary(t1)
    gas, back, neck, v = 0.5 * (start + end)
    cap = np.r_[gas, b * back, b * np.full(n, neck / n), b * v]
    k = route.area * permeance
    if route.exposure:
        A[1, one] = A[flux, one] = k * p_ext
        A[1, 1] = A[flux, 1] = -k / cap[1]
    else:
        A[0, one] = A[flux, one] = route.leak * p_ext
        A[0, 0] = A[flux, 0] = -route.leak / cap[0]
        A[0, 0] -= k / cap[0]
        A[1, 0] += k / cap[0]
        A[0, 1] += k / cap[1]
        A[1, 1] -= k / cap[1]
    # q > 0 corresponds to cooling, from plenum towards the viewing pool.
    _, _, qn, qv = (end - start) / (t1 - t0)
    dx = route.length / n
    for i in range(1, view):
        q = qv + qn * (1 - (i - 1) / n)
        at_end = i == 1 or i == view - 1
        h = (
            (0.5 * dx + (np.pi * route.r / 4 if route.access else 0.0))
            if at_end
            else dx
        )
        diff = route.diffusion * 86.4
        if route.taylor:
            diff *= 1 + (q * route.r / (diff * route.cross)) ** 2 / 48
        g = diff * route.cross / h
        # Solve the steady 1D advection-diffusion equation over a face.
        # The exponential fit has the correct zero-flow diffusion limit
        # and is less diffusive than a one-sided donor-cell flux.
        pe = abs(q) / g
        mixed = g if pe == 0 else (0.0 if pe > 700 else abs(q) / np.expm1(pe))
        forward = (mixed + max(0.0, q)) * b / cap[i]
        r = (mixed + max(0.0, -q)) * b / cap[i + 1]
        A[i, i] -= forward
        if sink and i + 1 == view:
            A[spent, i] += forward
        else:
            A[i + 1, i] += forward
            A[i, i + 1] += r
            A[i + 1, i + 1] -= r
    out = spent if sink else view
    A[out, one] += route.direct * p_ext
    A[flux, one] += route.direct * p_ext
    if not sink:
        A[out, view] -= route.direct / cap[view]
        A[flux, view] -= route.direct / cap[view]
    return expm(A * (t1 - t0))


@lru_cache(maxsize=128)
def day(route, b, p_ext, permeance, sink, span):
    stages = max(1, int(np.ceil(route.stages * span))) if route.amplitude else 1
    delta = span / stages
    op = np.eye(route.cells + 6)
    for j in range(stages):
        op = interval(route, b, p_ext, permeance, sink, j * delta, (j + 1) * delta) @ op
    return op


def trace(route, days, saturation=0.0, ppm=10.0, sink=False, nitrogen=False):
    if days < 0 or route.cells < 1 or route.r <= 0 or route.diffusion <= 0:
        raise ValueError("invalid route")
    b, permeance, external = (0.16, NIT, 1.0 - AIR) if nitrogen else (0.28, OXY, AIR)
    liquid = saturation if nitrogen else saturation * AIR
    gas = 1.0 - ppm * 1.0e-6 if nitrogen else ppm * 1.0e-6
    cap = route.boundary(0.0)
    n = route.cells
    z = np.r_[
        gas * cap[0],
        liquid * b * cap[1],
        np.full(n, liquid * b * cap[2] / n),
        liquid * b * cap[3],
        0.0,
        0.0,
        1.0,
    ]
    initial = z[:-2].sum()
    if sink:
        z[-3], z[-4] = z[-4], 0.0
    whole = int(days)
    args = (route, b, external, permeance, sink)
    if whole:
        z = np.linalg.matrix_power(day(*args, 1.0), whole) @ z
    if days > whole:
        z = day(*args, days - whole) @ z
    g, back, _, front = route.boundary(days - whole)
    v = z[-4] / (front * b)
    return dict(
        error=z[:-2].sum() - initial - z[-2],
        minimum=z[:-2].min(),
        head=external if route.exposure else z[0] / g,
        plenum=z[1] / (back * b),
        view=v,
        stored=z[-4] / VM,
        neck=z[2:-4].sum() / VM,
        reserve=z[1] / VM,
        capture=z[-3] / VM,
        net=z[-2] / VM,
    )


def bottle(route, days, sat=0.0, n2=1.0, ppm=10.0, sink=False):
    o = trace(route, days, sat, ppm, sink)
    n = trace(route, days, n2, ppm, False, True)
    return dict(
        **o,
        pressure=(o["head"] + n["head"]) * P_ATM,
        saturation=(o["view"] + n["view"]) * P_ATM,
        mass=max(abs(o["error"]), abs(n["error"])),
    )
