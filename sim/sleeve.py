"""Which pickup geometry changes the field we aim to observe the least?

The shield remains, including in the control. Sparse direct solves collapse
the charged metal to a floating potential. No sensors inside the gas.
"""

from __future__ import annotations

from dataclasses import dataclass, replace
from functools import lru_cache
import numpy as np
from .bounce import Mesh, Vessel, Drop, area_average
from .bounce_report import PATCH


@dataclass(frozen=True)
class Layout:
    base: str = "none"
    side: str = "split"
    view: float = 4.0
    guard: bool = True
    distance: float = 3.0
    inner: float = 2.2

    def mesh(self, drop, h, flip=False, radial=()):
        if self.side not in ("three", "split", "none"):
            raise ValueError("band layout")
        if self.base not in ("none", "ring", "disk", "both"):
            raise ValueError("base layout")
        cell = Vessel(
            view=self.view,
            guard=self.guard,
            bands=(14.15, 24.0) if self.side == "split" else (8.0, 14.0, 24.0),
            shield=self.distance,
            pad=self.inner - 0.30,
            radial=tuple(radial),
        )
        m = Mesh(cell, drop, h=h, flip=flip)
        # Empty rows of the prescribed electrode block are allowed.
        # The metal still has the last index, hence free DOFs are unchanged.
        index = m.index
        if self.base in ("none", "ring"):
            index[index == 1] = -1
        if self.base in ("none", "disk"):
            index[index == 2] = -1
        if self.side == "none":
            index[(index >= 3) & (index < len(cell.names))] = -1
        return m


CONTROL = Layout(side="none", guard=False)
ORIGINAL = Layout("both", "three")
SIDE = replace(ORIGINAL, base="none")
CLEAR = Layout()
SETUPS = {
    "bare": CONTROL,
    "base": replace(CONTROL, base="both"),
    "all": ORIGINAL,
    "side": SIDE,
    "pair": CLEAR,
    "low": replace(CLEAR, view=3.4),
    "high": replace(CLEAR, view=7.0),
    "ring": replace(CLEAR, base="ring"),
    "outer": replace(CLEAR, base="ring", inner=3.9),
    "thin": replace(CLEAR, guard=False),
    "disk": replace(CLEAR, base="disk"),
}


def distribution(m, radius=PATCH, inner=0.0):
    if not 0 <= inner < radius:
        raise ValueError("footprint")
    eye = np.eye(len(m.r))
    f = area_average(m.r, eye, radius)
    if inner:
        g = area_average(m.r, eye, inner)
        f = (f * radius**2 - g * inner**2) / (radius**2 - inner**2)
    if f.min() < -1e-11 or abs(f.sum() - 1) > 1e-12:
        raise ArithmeticError("surface charge")
    return f


@dataclass
class Solved:
    mesh: Mesh
    phi: np.ndarray
    charge: np.ndarray
    voltage: float
    energy: float
    footprint: np.ndarray

    @property
    def drop(self):
        return self.mesh.drop

    @property
    def gap(self):
        return self.drop.center - self.drop.axes[1]

    @property
    def surface(self):
        return self.voltage - self.phi[self.mesh.face]

    @property
    def gain(self):
        return -self.charge[3:].sum()

    def report(self):
        face = self.surface
        return dict(
            gap=self.gap,
            axis=face[0],
            swing=float(np.ptp(self.phi)),
            mean=float(self.footprint @ face),
            energy=self.energy,
            gain=self.gain,
            plate=-self.charge[1:3].sum(),
            floating=self.voltage,
        )


@lru_cache(maxsize=4)
def solve(layout=ORIGINAL, drop=Drop(), h=0.10, radius=PATCH, inner=0.0, flip=False):
    m = layout.mesh(drop, h, flip)
    f = distribution(m, radius, inner)
    ch, v, energy, u = m.direct(1.0, -f, field=True)
    out = Solved(m, u, ch, v, energy, f)
    if abs(f @ out.surface - 2 * energy) > 5e-8 or abs(ch.sum()) > 5e-8:
        raise ArithmeticError("energy or total charge")
    return out
