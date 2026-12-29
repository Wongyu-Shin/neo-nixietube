"""Transverse-load screen for the uncut rod.

Euler–Bernoulli dry cantilever. SI inputs internally. Infer only the
co-normal force of the free surface at the contact line, plus the column
pressure of the liquid at rest. No assumed side load from the actuator.
"""

from math import pi, sqrt
from pathlib import Path
import sys
import numpy as np
from .contact import GAMMA
from .annulus import GRT, S0
from .wetcharge import HALF
from .stemmesh import compute


def beam(d=0.30, length=56.0, young=63.0, density=2230.0):
    r = d * 5.0e-4
    A = pi * r * r
    inertia = pi * r**4 / 4
    EI = young * 1.0e9 * inertia
    L = length * 0.001
    return dict(
        d=d,
        length=length,
        EI=EI,
        mass=L * A * density * 1.0e6,
        k=3 * EI / L**3,
        freq=1.875104068711961**2 / (2 * pi * L**2) * sqrt(EI / (density * A)),
        load=pi**2 * EI / (4.0 * L**2) * 1.0e3,
    )


def side(s, z, force, angle0=S0, half=HALF):
    """Surface tension vector on a circular post. Angles through the metal.
    q = dh/(a dφ). The unit co-normal times arc element is
    [sqrt(1+q²) sinθ e_r + q cosθ e_φ - cosθ e_z] a dφ.
    Use the angle of the appropriate patch, not a noisy normal recovered
    from a triangulation of the top. Forces returned in mN.
    """
    h = z[:, s.inner]
    m = h.shape[1] - 1
    assert not m % force.shape[1]
    dphi = pi / m
    phi = (np.arange(m) + 0.5) * dphi
    q = np.diff(h, axis=1) / (s.a * dphi)
    cs = angle0 - np.repeat(force, m // force.shape[1], axis=1) * half
    sn = np.sqrt(1.0 - cs**2)
    c = 2.0 * s.a * dphi
    cont = c * GAMMA * np.sum(sn * np.hypot(q, 1.0) * np.cos(phi) - cs * q * np.sin(phi), axis=1)
    vertical = -c * GAMMA * cs.sum(1)
    static = s.rest[s.inner]
    p = s.solve()[1]
    load = (p - GRT * static * 0.5) * static
    column = -c * np.sum(0.5 * (load[1:] + load[:-1]) * np.cos(phi))
    return cont, vertical, column


def screen(s, z, force, hz=8.20, length=56.0):
    b = beam(2 * s.a, length)
    edge, up, static = side(s, z, force)
    reach = length + s.lower - z[:, s.inner].mean(axis=1)
    # Displacement at the free end under a transverse force at x=reach.
    lever = (reach / length) ** 2 * (1.5 - 0.5 * reach / length)
    flex = (edge + static) * lever / b["k"]
    peak = int(np.argmax(abs(flex)))
    last = flex[len(flex) // 2 :]
    harmonic = np.fft.rfft(last) / len(last)
    near = round(b["freq"] / hz)
    return dict(
        **b,
        zMin=up.min(),
        zMax=up.max(),
        bias=static,
        side=abs(edge).max(),
        peak=peak,
        shift=abs(flex).max(),
        span=np.ptp(last),
        reachMin=reach.min(),
        reachMax=reach.max(),
        harmonic=near,
        fundamental=abs(harmonic[1]) * 2,
        close=abs(harmonic[near]) * 2,
        forceAtTenth=0.1 * b["k"],
        misalign=length * np.tan(np.radians(0.5)),
    )


if __name__ == "__main__":
    print(screen(*compute(Path(sys.argv[1]))[:3]))
