"""A travelling crest from four still windings. RMS amplitudes, exp(-i omega t)."""

from dataclasses import dataclass
from math import pi
import numpy as np
from .rim import Rim, grid
from .polebeat import product
from .rock import RADIUS, DEPTH
from .meniscus import Glass


class Complete(Rim):
    """Real Fourier basis 1, cos θ ... cos Mθ, sin θ ... sin Mθ.

    One independently constrained arc per basis function, uniform around
    the full circumference. Unlike Rim there is no assumed mirror plane.
    """

    def __init__(self, path, order=6, count=10, r=36, metal=Glass(radius=RADIUS), height=DEPTH):
        super().__init__(path, order + 1, count, r, metal, height)
        n = self.n = 2 * order + 1
        self.t = 2 * n
        self.harm = np.r_[0 : order + 1, 1 : order + 1]
        self.delta = pi / 2 * (np.arange(n) > order)
        self.waves += [self.waves[j] for j in range(1, order + 1)]
        self.freq = self.freq[self.harm]
        self.modes = self.modes[self.harm]
        self.limit = self.ref.limit[0] * 2 / n
        self.angles = 2 * grid(n)
        self.phase = np.cos(np.outer(self.angles, self.harm) - self.delta)
        self.E = (self.phase[:, :, None] * self.modes[None, :, -1]).reshape(n, n * count)
        theta = np.outer(2 * grid(self.t), self.harm) - self.delta
        slope, arc = self.area[:2]
        self.area = [
            slope[:, self.harm],
            arc[:, self.harm],
            np.cos(theta),
            np.sin(theta),
            *self.area[4:],
        ]
        self.area[-1] *= (order + 1) / self.n  # replace the original angular quadrature weight

    def heights(self, hist, theta=None):
        phi = self.phase if theta is None else np.cos(np.outer(theta, self.harm) - self.delta)
        return np.einsum("an,tnk,nrk->tar", phi, hist, self.modes, optimize=True) * 1000


@dataclass(frozen=True)
class Orbit:
    """Three current frequencies, balanced phasors on the four windings."""

    speed: float = 6.2
    carrier: float = 4000.0
    current: float = 3.0
    phase: float = 2 * pi / 3
    reverse: int = 1
    balance: float = 0.5
    east: float = 1.0

    def bands(self):
        if not (self.carrier > self.speed > 0 and self.reverse in (-1, 1) and 0 <= self.balance <= 1):
            raise ValueError("invalid bands")
        k = np.arange(-1, 2)
        a = np.sqrt(0.5 * self.balance) * np.exp(1j * self.phase)
        mix = self.current * np.array([a, np.sqrt(1 - self.balance), a])
        phasors = np.exp(0.5j * pi * self.reverse * np.outer(k, np.arange(4))) * mix[:, None]
        phasors[:, 0] *= self.east
        return self.carrier + self.speed * k, phasors


def getband(b, k, f):
    if k != 3:
        return b.drive(k, f)
    # A reflection changes the azimuthal basis and reverses the winding.
    v, Z = b.drive(1, f)
    a = {-m: data * np.array([[-1, 1, -1], [1, -1, 1]])[:, None, :] for m, data in v.items()}
    return a, Z


def currents(b, s):
    frequencies, amps = s.bands()
    V = np.zeros_like(amps)
    fields = []
    dissipated = 0.0
    for t, hz in enumerate(frequencies):
        spatial = {}
        roots = np.fft.fft(amps[t]) / 4
        for j, coeff in enumerate(roots):
            if abs(coeff) < 1.0e-13:
                continue
            pair, Z = getband(b, j, hz)
            # Each spatial residue has one four-port eigenvalue, half
            # of the phase-pair series impedance. Reflect 3 onto 1.
            V[t] += Z * 0.5 * coeff * (1j ** (np.arange(4) * j))
            spatial.update({m: coeff * d for m, d in pair.items()})
            branch = b.circuits[1 if j == 3 else j]
            dissipated += abs(coeff) ** 2 * branch.match(hz)["watts"].sum()
        fields.append(spatial)
    theta = 2 * pi * np.arange(4096) / 4096
    wave = np.exp(-1j * np.outer(theta, np.arange(-1, 2)))
    u, v = np.linalg.norm(amps, axis=0), np.linalg.norm(V, axis=0)
    heat = b.c.R * (u @ u)
    power = np.vdot(amps, V).real
    monitor = dict(
        amps=u.max(),
        peakA=abs(wave @ amps).max(),
        volts=v.max(),
        peakV=abs(wave @ V).max(),
        va=u @ v,
        copper=heat,
        metal=power - heat,
        integral=dissipated,
    )
    return fields, monitor


def projection(q, signal):
    """Project J×B onto the real surface modes. Keep all difference terms.

    If p>0, combine J_hi×B_lo* and J_lo*×B_hi before taking a real
    part. At DC each pair contributes only once. The angular velocity
    basis has a sine where the other two have a cosine.
    """
    fields, monitor = currents(q.base, signal)
    C = np.zeros((3, q.n, q.l), complex)
    tau = 0.0
    for ia, high in enumerate(fields):
        for ib, low in enumerate(fields[: ia + 1]):
            p = ia - ib
            v = {}
            for j, (m, d, W) in enumerate(zip(q.harm, q.delta, q.projection)):
                for u in [m, -m]:
                    if u not in v:
                        v[u] = product(high, low, u, both=p > 0)
                if np.ndim(v[m]) == 0 and np.ndim(v[-m]) == 0:
                    continue
                F = v[m] * np.exp(1j * d) * np.array([1, 1j, 1]) + v[-m] * np.exp(-1j * d) * np.array(
                    [1, -1j, 1]
                )
                if m == 0:
                    F *= 0.5
                    if p == 0:
                        tau += (q.base.b.vol * q.base.b.rc) @ v[0][:, 1].real
                C[p, j] += np.einsum("dij,id->j", W, F)
    monitor["torque"] = tau
    C[0] = C[0].real
    return C, monitor


def cycle(q, signal, per=128, cycles=19, loss=0.005, window=1.0, nonlinear=True, coeff=None):
    if coeff is None:
        coeff, _ = projection(q, signal)
    mats = coeff.reshape(len(coeff), -1)
    x = 2 * pi * (np.arange(per) + 0.5) / per
    f = (np.exp(-1j * np.outer(x, np.arange(len(coeff)))) @ mats).real.reshape(per, q.n, q.l)
    return q.advance(
        1 / (per * signal.speed), np.tile(f, (cycles, 1, 1)), signal.speed, loss, nonlinear, window
    )
