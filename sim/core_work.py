"""Gravity against field energy. Independent continuum inequality and
interval tests for the discrete sequence. Length in mm, energy in pJ.
"""

from dataclasses import dataclass, asdict
from math import log, pi, asin, degrees, sin, radians, sqrt
import numpy as np
from .gallium import EPS0, G
from .core_mesh import state
from .rail_shape import surface

STROKE = 60.0
MASS = 0.22
FORCE = MASS * G  # mN


@dataclass(frozen=True)
class TestFunction:
    axial: float = 2.4
    transverse: float = 2.55
    low: float = -1.0
    high: float = 4.15
    ramp: float = 1.9
    side: float = 3.3
    down: float = 2.2
    up: float = 3.4
    inner: float = 0.40
    bore: float = 0.50
    outer: float = 1.0

    def __post_init__(self):
        if not (
            0
            < self.inner
            < self.bore
            < self.outer
            <= min(-self.low, self.high, self.transverse - 1.5)
        ):
            raise ValueError("rails")
        if min(self.ramp, self.side, self.down, self.up, self.axial) <= 0:
            raise ValueError("slope")
        if (
            30 + self.axial + self.ramp >= 48.25
            or self.transverse + self.side >= 7.75
            or self.low - self.down <= -3.25
            or self.high + self.up >= 11.25
        ):
            raise ValueError("ground")

    def fits(self, kind):
        g, z = state(kind, True)
        y, x, h = surface(g, z, 160, 720).reshape(-1, 3).T
        return dict(
            x=float(max(abs(x))),
            y=float(max(abs(y))),
            lowest=float(min(h)),
            highest=float(max(h)),
            outside=float(min(np.hypot(y - 1.5, h))),
            margin=float(
                min(
                    self.axial - max(abs(x)),
                    self.transverse - max(abs(y)),
                    min(h) - self.low,
                    self.high - max(h),
                )
            ),
        )

    def resistance(self, er):
        if er < 1:
            raise ValueError("material")
        return log(self.bore / self.inner) + log(self.outer / self.bore) / er

    def trace(self, r, er):
        a = self.resistance(er)
        return (
            log(min(self.bore, r) / self.inner) + log(max(1, r / self.bore)) / er
        ) / a

    def norm(self, er):
        # v = F(x)*G(y,z). Replace G inside each of the two unit disks by
        # its continuous coaxial profile. The disk centres are y=+/-1.5.
        inv = 1.0 / self.resistance(er)

        def integral(r, eps):
            # Primitive of eps*r*(a+b*ln(r))^2, b=inv/eps.
            u = self.trace(r, er)
            b = inv / eps
            return 0.5 * r * r * eps * (u * u - b * u + 0.5 * b * b)

        radial = (
            integral(self.bore, 1)
            - integral(self.inner, 1)
            + integral(self.outer, er)
            - integral(self.bore, er)
        )
        h = self.high - self.low + (self.up + self.down) / 3
        w = 2 * self.transverse + 2 * self.side / 3
        area = w * h - 2 * pi * self.outer**2 + 4 * pi * radial
        lateral = 2 * h / self.side + w * (1 / self.down + 1 / self.up) + 4 * pi * inv
        axial = 2 * area / self.ramp
        cross = 2 * (self.axial + self.ramp / 3) * lateral
        return dict(
            radial=radial,
            area=area,
            lateral=lateral,
            axial=axial,
            cross=cross,
            pF=EPS0 * (axial + cross),
        )

    def minimum(self, er, width):
        # At the end of a stroke, a rear contact point has passed x0+e
        # where e<=axial. The charge within the support of the trial is
        # at most density * width * (2*axial + ramp/2).
        length = STROKE - 2 * self.axial - self.ramp / 2
        if length <= 0:
            raise ValueError("length")
        c = self.norm(er)
        q = length * width
        return dict(**c, distance=length, pC=q, minimum=q * q / (2 * c["pF"]))


def gravity(deg, length=STROKE):
    if not 0.0 <= deg <= 90.0 or length < 0:
        raise ValueError("inclination")
    return FORCE * 1.0e6 * length * sin(radians(deg))


def angle(work_per_mm):
    value = max(0.0, work_per_mm) / (FORCE * 1.0e6)
    return degrees(asin(value)) if value <= 1.0 else None


def prices(x, energy, step):
    """Use secants as interval work per mm. The largest one is
    necessary on that grid for a slow stroke without kinetic carry-over.
    """
    n = round(step / (x[1] - x[0]))
    if not 0 < n < len(x) or not np.allclose(x[n:] - x[:-n], step):
        raise ValueError("interval")
    density = (energy[n:] - energy[:-n]) / step
    i = int(np.argmax(density))
    return dict(
        step=step,
        start=x[i],
        end=x[i + n],
        work=density[i],
        rate=max(0.0, density[i]) / (FORCE * 1e6),
    )


def report(kind, rows, tilt):
    x = np.asarray([r["sample"]["x"] for r in rows])
    e = np.asarray([r["energy"] for r in rows])
    if x[0] != -30.0 or x[-1] != 30.0 or e[0] != 0:
        raise ValueError("trajectory")
    function = TestFunction()
    limits = function.minimum(7.2, rows[-1]["width"])
    if e[-1] < limits["minimum"]:
        raise ArithmeticError("energy below lower bound")
    geo = function.fits(kind)
    if geo["margin"] < 0 or geo["outside"] < 0.99999:
        raise ArithmeticError("shape")
    stats = []
    for dist in (1, 2, 5, 10, 20, 60):
        q = prices(x, e, dist)
        w = q["work"]
        stats.append(
            {
                **q,
                "density": sqrt(gravity(tilt, 1) / w),
                "vertical": sqrt(gravity(90, 1) / w),
            }
        )
    return dict(
        geometry=geo,
        test=asdict(function),
        lower=limits,
        intervals=stats,
        angle=tilt,
        gravity=gravity(tilt),
        vertical=gravity(90),
        unit=e[-1],
    )
