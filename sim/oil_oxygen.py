"""Oxygen accessible to a fresh annulus under a separating liquid metal drop.

The measured outcome here is integrated flux to a specified sink, not oxide
growth, electrical charge or wetting. Space in micrometres, time in s.
Inputs use the uncharged normal-release calculation (sim.turn_rise).
"""

from dataclasses import dataclass
import math
import numpy as np
from scipy.interpolate import CubicSpline
from scipy.linalg import solve_banded
from .turn_field import R, WIDTH, NARROW
from .turn_rise import Release

BANDS = (WIDTH * 1000, NARROW * 1000)
RING = R * 1000
MASS = 187.44
DENSITY = 5.054
GAS = 8.31446261815324
MOLAR = 273.15 * GAS / 101.325  # L/mol
AIR = 0.2095
BUNSEN = 0.28
C0 = AIR * BUNSEN * 1000 / MOLAR  # mol/m³, 1 atm dry air above oil
NM_PER_UM = C0 * 1.0e-3 * (2.0 / 3) * MASS / DENSITY  # nm per µm of oxygenated oil


def release():
    case = Release(n=1440, L=19, N=37, setup=0.012)
    a = case.sc["a"] * 1.0e6
    t, h = [], []

    def keep(row, _, gap, p):
        t.append(row["t"])
        h.append(gap * a)

    case.run(fraction=0.007, monitor=keep)
    return case.f.r * a, np.array(t), np.asarray(h)


def grid(width, dr, limit):
    lo, hi = RING - width * 0.5, RING + width * 0.5

    # Align the sink to grid faces, irrespective of its width.
    def line(a, b, h):
        return np.linspace(a, b, math.ceil((b - a) / h) + 1)[1:]

    r = np.r_[
        0.0,
        line(0.0, lo - 100, 12 * dr),
        line(lo - 100, lo - 10, 4 * dr),
        line(lo - 10, lo, dr),
        line(lo, hi, dr),
        line(hi, hi + 10, dr),
        line(hi + 10, hi + 100, 4 * dr),
        line(hi + 100, limit, 12 * dr),
    ]
    if not np.all(np.diff(r) > 0):
        raise ValueError("annulus outside film")
    return r


@dataclass(frozen=True)
class Trial:
    ring: int = 0
    diff: float = 2000.0  # 2e-9 m²/s, hypothetical O2 diffusion from air data
    active: str = "ring"
    flow: str = "no-slip"
    rate: float | None = None  # interfacial speed µm/s, None = absorbing
    levels: int = 8
    dr: float = 0.75
    limit: float = 1260.0
    dt: float = 0.04  # relative bound on timestep
    static: bool = False
    external: float = 1.0
    grading: float = 1.8

    def __post_init__(self):
        if (
            self.ring not in (0, 1)
            or self.diff <= 0
            or self.active not in ("ring", "all")
            or self.flow not in ("no-slip", "plug")
            or self.dr <= 0
            or self.levels < 1
            or not 1 <= self.grading <= 3
            or (self.rate is not None and self.rate < 0)
            or self.dt <= 0
            or not 0 <= self.external <= 1
        ):
            raise ValueError("invalid transport case")


class FilmTransport:
    def __init__(self, config, edges=None):
        self.cfg = config
        self.width = BANDS[config.ring]
        self.e = grid(self.width, config.dr, config.limit) if edges is None else edges
        self.r = 0.5 * (self.e[1:] + self.e[:-1])
        self.nr = len(self.r)
        self.L = config.levels
        self.area = math.pi * np.diff(self.e**2)
        self.ring = abs(self.r - RING) < self.width / 2
        self.sink = (
            self.ring if config.active == "ring" else np.ones(self.nr, dtype=bool)
        )
        u = 1 - np.linspace(1.0, 0.0, self.L + 1) ** config.grading
        self.dz = np.diff(u)
        self.z = (u[1:] + u[:-1]) * 0.5
        F = u**2 * (3 - 2 * u) if config.flow == "no-slip" else u
        self.weights = np.diff(F)
        self.relative = (F - u)[1:-1]
        self.surface = self.area[self.ring].sum()
        if self.surface <= 0:
            raise ValueError("empty target")
        self.diffx = config.diff * 2 * math.pi * self.e[1:-1] / np.diff(self.r)
        self.mass = 0.0
        self.captured = 0.0
        self.used = 0.0
        self.added = 0.0

    def step(self, h0, h1, c, dt):
        """Conservative implicit FV in (r, z/h), radial thin-film limit.

        All matrix weights are integrated volumes. Advection follows the
        measured change in oil volume, so a uniform passive tracer stays
        uniform without needing a separate pressure interpolation.
        """
        nr, L = self.nr, self.L
        D = self.cfg.diff
        h = (h0 + h1) * 0.5
        delta = self.area * (h1 - h0)
        drive = -np.cumsum(delta)[:, None] * self.weights
        vert = delta[:, None] * self.relative
        vol = self.area * h1
        rhs = c * (self.area * h0)[:, None] * self.dz
        matrix = np.zeros((2 * L + 1, nr, L))
        a = matrix[L]
        a[:] = vol[:, None] * self.dz

        # z=h: a Robin sink; bottom reflecting. Boundary concentration is
        # eliminated across a half cell and a surface resistance in series.
        k = self.cfg.rate
        half = h * (self.dz[-1] / (2 * D))
        react = (
            dt * self.sink * self.area * (1 / half if k is None else k / (1 + k * half))
        )
        a[:, -1] += react
        if L > 1:
            base = (dt * D * self.area / h)[:, None] / np.diff(self.z)
            f = base + np.maximum(vert, 0.0)
            b = base + np.maximum(-vert, 0.0)
            a[:, :-1] += f
            a[:, 1:] += b
            matrix[L + 1, :, :-1] = -f
            matrix[L - 1, :, 1:] = -b
        # radial faces and reservoir, specified concentration for incoming oil
        b = self.diffx[:, None] * self.dz * dt * (0.5 * (h[1:] + h[:-1]))[:, None]
        f = b + np.maximum(drive[:-1], 0.0)
        b = b + np.maximum(-drive[:-1], 0.0)
        a[:-1] += f
        a[1:] += b
        matrix[2 * L, :-1, :] = -f
        matrix[0, 1:, :] = -b
        ext = (
            dt
            * 2
            * math.pi
            * self.e[-1]
            * D
            * h[-1]
            * self.dz
            / (self.e[-1] - self.r[-1])
        )
        outgoing = ext + np.maximum(drive[-1], 0.0)
        incoming = (ext + np.maximum(-drive[-1], 0.0)) * self.cfg.external
        a[-1] += outgoing
        rhs[-1] += incoming
        y = solve_banded(
            (L, L),
            matrix.reshape(2 * L + 1, -1),
            rhs.ravel(),
            overwrite_ab=True,
            overwrite_b=True,
            check_finite=False,
        ).reshape(nr, L)
        inc = react * y[:, -1]
        self.captured += inc[self.ring].sum()
        self.used += inc.sum()
        self.added += (incoming - outgoing * y[-1]).sum()
        self.mass = vol @ (y @ self.dz)
        return y, inc

    def run(self, source, times, monitor=None):
        xs, ts, profile = source
        if (
            self.e[-1] > xs[-1]
            or times[0] != 0
            or np.any(np.diff(times) <= 0)
            or times[-1] > ts[-1]
        ):
            raise ValueError("out of range")
        profiles = CubicSpline(xs, profile, axis=1)(self.r)
        shape = CubicSpline(ts, profiles)
        base = h = shape(0)
        start = self.area @ base
        avail = (self.area[self.ring] @ base[self.ring]) / self.surface
        c = np.ones((self.nr, self.L))
        self.mass = start
        t = 0.0
        out = []
        steps = 0
        for target in times:
            while target - t > 1.0e-13:
                # Max step decreases at the final stage of rapid unpeeling.
                dt = min(
                    target - t,
                    self.cfg.dt * (t + 1.0e-5),
                    self.cfg.dt * max(0.008, ts[-1] - t),
                )
                z = h if self.cfg.static else shape(t + dt)
                if np.min(z) <= 0:
                    raise ArithmeticError("gap")
                c, inc = self.step(h, z, c, dt)
                h = z
                t += dt
                steps += 1
                if not (c.min() > -1.0e-7 and c.max() < 1 + 1.0e-7):
                    raise ArithmeticError("concentration")
            mass_error = (self.mass + self.used - self.added - start) / start
            if abs(mass_error) > 1.0e-7:
                raise ArithmeticError(("balance", mass_error))
            reach = self.captured / self.surface
            out.append(
                dict(
                    t=target,
                    stock=avail,
                    depth=reach,
                    nm=reach * NM_PER_UM,
                    pmol=self.captured * C0 * 1.0e-6,
                    error=mass_error,
                    low=c.min(),
                    center=np.interp(RING, self.r, c[:, 0]),
                    minH=h[self.ring].min(),
                    maxH=h[self.ring].max(),
                    steps=steps,
                )
            )
            if monitor is not None:
                monitor(target, self, h, c)
        return out
