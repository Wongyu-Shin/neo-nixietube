"""Directly heated oxide-on-W emitters. SI except where a unit is named.

P. Tolias, arXiv:1703.06302, sections II B-E, bulk solid tungsten fits.
The gas link interpolates free molecular and continuum conductances.
It is a sensitivity calculation, not a calibration of an oxide surface.
"""

from dataclasses import dataclass
from functools import cached_property
from math import pi

import numpy as np
from scipy.linalg import solve_banded
from scipy.constants import Stefan_Boltzmann, R, Boltzmann, elementary_charge

ROOM = 300.0
REF = 273.15 + 645
M_NE = 0.0201797
KE = Boltzmann / elementary_charge
TORR = 101325.0 / 760


def rho(t):
    return 1e-8 * (
        -0.968 + t * (0.019274 + t * (7.826e-6 + t * (-1.8517e-9 + 2.079e-13 * t)))
    )


def kappa(t):
    return 149.441 + t * (-0.045466 + t * (13.193e-6 - 1.484e-9 * t)) + 3.866e6 / t**2


def int_k(t):
    return (
        t * (149.441 + t * (-0.045466 / 2 + t * (13.193e-6 / 3 - 1.484e-9 / 4 * t)))
        - 3.866e6 / t
    )


def cp(t):
    return (
        21.868372
        + t * (0.008068661 + t * (-3.756196e-6 + t * 1.075862e-9))
        + 1.406637e4 / t**2
    ) / 0.18384


def strain(t):
    z = t - 293.15
    return z * (4.64942e-6 + z * (2.99884e-11 + 1.95525e-13 * z))


def emission(t, barrier=0.9):
    """Relative saturation law, normalised at 645 C; no assumed prefactor."""
    return (t / REF) ** 2 * np.exp((barrier / KE) * (1 / REF - 1 / t))


def neon_k(t):
    # Kestin et al. values tabulated in the NIST reference-correlation note.
    return np.interp(
        t,
        [298.15, 373.15, 473.15, 573.15, 673.15, 773.15],
        [0.04924, 0.05784, 0.06743, 0.07679, 0.08534, 0.09339],
    )


@dataclass(frozen=True)
class Wire:
    length_mm: float = 36.0
    core_um: float = 10.0
    coat_um: float = 1.0
    torr: float = 12.0
    alpha: float = 0.4
    epsilon: float = 0.5
    cold: float = ROOM
    radius_mm: float = 1.5
    coat_cap: float = 1.8e6  # assumed volumetric heat capacity in J/m³/K
    cells: int = 360  # intervals over the full span

    def __post_init__(self):
        if not (
            0 < self.core_um
            and 0 <= self.coat_um
            and self.torr >= 0
            and 0 <= self.alpha <= 1
            and 0 <= self.epsilon <= 1
            and self.cells % 2 == 0
            and self.cells >= 6
            and self.length_mm > 0
            and self.radius_mm * 2e-3 > self.diameter
            and self.cold >= ROOM
            and self.coat_cap >= 0
        ):
            raise ValueError("inconsistent wire parameters")

    @property
    def diameter(self):
        return (self.core_um + 2 * self.coat_um) * 1e-6

    @property
    def length(self):
        return 1e-3 * self.length_mm

    @property
    def step(self):
        return self.length / self.cells

    @property
    def metal(self):
        return pi / 4 * (1e-6 * self.core_um) ** 2

    @cached_property
    def x(self):
        return np.linspace(-self.length / 2, self.length / 2, self.cells + 1)

    def capacity(self, t):
        return (
            19250 * self.metal * cp(t)
            + (pi / 4 * self.diameter**2 - self.metal) * self.coat_cap
        )

    def gas_coeff(self, t):
        """Two conductances per unit length, W m^-1 K^-1, in series."""
        mol = (
            pi
            * self.diameter
            * self.alpha
            * TORR
            * self.torr
            * np.sqrt(2 * R / (pi * M_NE * self.cold))
        )
        cont = (
            2
            * pi
            * neon_k((t + self.cold) / 2)
            / np.log(2e-3 * self.radius_mm / self.diameter)
        )
        return mol * cont / (mol + cont)

    def gas(self, t):
        return (t - self.cold) * self.gas_coeff(t)

    def radiation(self, t):
        return (
            pi * self.diameter * self.epsilon * Stefan_Boltzmann * (t**4 - self.cold**4)
        )

    def load(self, t):
        return self.gas(t) + self.radiation(t)

    def derivative(self, t, amps2):
        eps = 0.002
        return (self.source(t + eps, amps2) - self.source(t - eps, amps2)) / (2 * eps)

    def resistance(self, t):
        return np.trapezoid(rho(t), dx=self.step) / self.metal

    def source(self, t, amps2):
        return amps2 * rho(t) / self.metal - self.load(t)

    def residual(self, t, amps2):
        return self.metal * np.diff(int_k(t), n=2) / self.step**2 + self.source(
            t[1:-1], amps2
        )

    def jacobian(self, t, amps2):
        # Derivative of axial heat divergence plus the local source, both
        # per unit length, at fixed wire current. The two contacts are fixed.
        d = kappa(t[1:-1]) * self.metal / self.step**2
        m = np.zeros((3, len(d)))
        m[0, 1:] = d[1:]
        m[1] = self.derivative(t[1:-1], amps2) - 2 * d
        m[2, :-1] = d[:-1]
        return m

    def steady(self, target=REF):
        """Invert for heater current and T(x), with T(centre) given."""
        if not self.cold < target < 1220:
            raise ValueError("target outside screening range")
        loss = self.load(target)
        if loss == 0:
            # With only the two end sinks the constant-property solution is parabolic.
            t = self.cold + (target - self.cold) * (1 - (2 * self.x / self.length) ** 2)
            loss = 8 * self.metal * (int_k(target) - int_k(self.cold)) / self.length**2
        else:
            L = np.sqrt(self.metal * kappa(target) * (target - self.cold) / loss)
            t = self.cold + (target - self.cold) * (
                1 - np.cosh(self.x / L) / np.cosh(self.x[-1] / L)
            )
        amps2 = self.metal * loss / rho(target)
        for _ in range(40):
            f = self.residual(t, amps2)
            c = self.cells // 2
            if np.abs(f).max() < 5.0e-8 and abs(t[c] - target) < 1.0e-7:
                if (
                    amps2 <= 0
                    or np.any(t < self.cold - 1.0e-5)
                    or np.max(t) > target + 1.0e-5
                ):
                    raise ArithmeticError("nonphysical steady branch")
                return t, np.sqrt(amps2)
            dy, dz = solve_banded(
                (1, 1),
                self.jacobian(t, amps2),
                np.stack((-f, rho(t[1:-1]) / self.metal), axis=1),
            ).T
            du = (dy[c - 1] + t[c] - target) / dz[c - 1]
            dt = dy - dz * du
            scale = min(1.0, 100.0 / max(1.0, np.abs(dt).max()))
            t[1:-1] += dt * scale
            amps2 += du * scale
        raise ArithmeticError("filament equilibrium")

    def power(self, t, amps):
        """Endpoint half-cells dissipate their own Joule heat via the contacts."""
        w = self.step
        return dict(
            input=self.resistance(t) * amps**2,
            gas=np.trapezoid(self.gas(t), dx=w),
            radiation=np.trapezoid(self.radiation(t), dx=w),
            ends=self.metal / w * (int_k(t[1]) + int_k(t[-2]) - 2 * int_k(self.cold))
            + w * amps**2 * rho(self.cold) / self.metal,
        )
