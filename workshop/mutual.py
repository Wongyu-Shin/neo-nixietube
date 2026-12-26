"""Dry measurement of an off-centre pole. The second winding is a removable probe.
Both windings are in air, with no vessel or liquid. Lengths in mm at the API.
"""

from dataclasses import dataclass
import numpy as np
from .poles import Winding, panels, response, normal_drive, field, cloud, dot, linkage


@dataclass(frozen=True)
class Pickup(Winding):
    rows: int = 4
    layers: int = 6
    # Distance from the upper face of the post to the bottom of the winding pack
    above: float = 8.0

    def wind(self):
        a, z = super().wind()
        return a, -z + 0.001 * (self.above - 2 * self.gap - self.setback)


def couple(c, p, res=(16, 18, 4), nt=96):
    assert c.gap == p.gap and p.above > 0
    # The coil centres lie on the x axis, and can have signed offsets.
    d = v = None
    if c.mu != 1:
        g = panels(c, *res)
        R = response(g, c.mu, False)
        d = normal_drive(g, c, False)
        v = dot(field(g.xyz, p, False), g.N)

    def flux(source, normal, target):
        extra = None if normal is None else cloud(g, (R @ normal)[:-1])
        return (
            linkage(source, *target.wind(), offset=target.offset * 0.001, nt=nt, core=extra, ring=False)
            * 1e6
        )

    a = flux(c, d, c)
    b = flux(p, v, p)
    M = flux(c, d, p)
    N = flux(p, v, c)
    assert a * b > M * M
    return dict(
        drive=a,
        probe=b,
        mutual=M,
        reverse=N,
        plus=a + b + 2 * M,
        minus=a + b - 2 * M,
        coupling=M / np.sqrt(a * b),
        contrast=2 * M / (a + b),
        dc=c.R + p.R,
        shift=c.shift,
        tip=p.above,
        x=p.shift,
        mu=c.mu,
        senseLength=p.copper,
        loadLength=c.copper,
    )
