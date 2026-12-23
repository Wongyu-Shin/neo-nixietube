"""Reynolds resistance of the rear face with a ring of circular vent holes.

The sector uses cell-centred radial/azimuthal finite volumes and reflecting
conditions at the two angular edges. The gap opens into a free plenum at
the boss radius. Flow through each bore is lumped as a linear resistor.
Solve for two Dirichlet problems only; vary gap and tube resistance using
the discrete reciprocity of the surface pressure matrix.
"""

from dataclasses import dataclass
from math import pi, log
from functools import lru_cache
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve

from .head_plate import MU, Device


@dataclass(frozen=True)
class Ports:
    count: int = 12
    r: float = 0.005
    half: float = 0.000275
    body: float = 0.0016
    extra: float = 1.2


@dataclass(frozen=True)
class Resistance:
    radius: float
    short: float
    blocked: float
    route: float
    tube: float
    flux: float
    cells: int
    area: float

    def factor(self, gap, drag=1.0):
        # Normalized to the solid disk reference at the *current* gap.
        y = self.route * gap**3
        return (
            self.short + (self.blocked - self.short) * drag * y / (self.tube + drag * y)
            if self.tube
            else self.blocked
        )

    def pressure_ratio(self, gap, drag=1.0):
        y = self.route * gap**3
        return drag * y / (self.tube + drag * y) if self.tube else 1.0

    def escaped(self, gap, drag=1.0):
        return self.flux * (1 - self.pressure_ratio(gap, drag))


def slot(r=0.005, radius=0.008):
    return 1 - (radius**2 - r**2) ** 2 / (radius**4 * log(radius / r))


@lru_cache(maxsize=36)
def resistance(ports=Ports(), nr=256, radius=0.008):
    n = max(ports.count, 1)
    nt = max(2, int(np.ceil(nr * pi / n)))
    dr, da = radius / nr, pi / (nt * n)
    radial = (np.arange(nr) + 0.5) * dr
    angle = (np.arange(nt) + 0.5) * da
    r = radial[:, None] + np.zeros(nt)
    area = r * dr * da
    holes = (r - ports.r) ** 2 + 2 * r * ports.r * (1 - np.cos(angle)) < ports.half**2
    if not ports.count:
        holes[:] = False
    ID = np.arange(r.size).reshape(r.shape)

    def connects(a, b, c):
        i, j, s = a.ravel(), b.ravel(), np.broadcast_to(c, a.shape).ravel()
        return np.r_[i, j, i, j], np.r_[i, j, j, i], np.r_[s, s, -s, -s]

    gx = connects(ID[:-1], ID[1:], (r[:-1] + dr / 2) * da / dr)
    gt = connects(ID[:, :-1], ID[:, 1:], dr / (r[:, :-1] * da))
    out = ID[-1]
    go = (out, out, np.full(nt, 2 * da * radius / dr))
    x, y, z = [np.concatenate(c) for c in zip(gx, gt, go)]
    lap = coo_matrix((z, (x, y)), shape=(r.size, r.size)).tocsc()
    open_id = ~holes.ravel()
    free = lap[open_id][:, open_id]
    active = area.ravel()[open_id]
    hit = area[holes].sum()
    norm = pi * radius**4 / 8  # ∫pressure dA for -Laplacian(p) = 1
    load = np.zeros_like(active)
    if hit:
        load = -lap[open_id][:, ~open_id].sum(axis=1).A1
    p, w = spsolve(free, np.column_stack([active, load])).T
    fixed = 2 * n * np.dot(active, p)
    flux = 2 * n * (hit + np.dot(active, w))
    leakage = 2 * n * (np.dot(load, 1 - w))
    if ports.count and not hit:
        raise ValueError("Increase resolution to capture vent.")
    if not hit:
        return Resistance(
            radius, fixed / norm, fixed / norm, 0.0, 0.0, 0.0, r.size, 0.0
        )
    tube = n * pi * ports.half**4 / (8 * MU * (ports.body + ports.extra * ports.half))
    closed = fixed + flux**2 / leakage
    return Resistance(
        radius,
        float(fixed / norm),
        float(closed / norm),
        float(leakage / (12 * MU)),
        float(tube),
        float(flux / (pi * radius**2)),
        int(r.size),
        float(hit * 2 / (pi * ports.half**2)),
    )


VENTED = Device(gap=50.0e-6, read=0.0045, cal_a=0.0055, cal_b=0.00745)
