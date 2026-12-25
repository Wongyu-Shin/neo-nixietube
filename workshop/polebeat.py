"""Two independent pairs on the same four-pole base.

Opposite winding on the east-west pair, same direction north-south. Currents
are sinusoidal with RMS phasors. J cross B retains both terms at the beat
frequency and the two time means. Fast (~2 kHz and up) ripples omitted.
"""

from dataclasses import replace
from math import pi
import numpy as np
from scipy.spatial import cKDTree
from scipy.sparse import csr_matrix
from .swirl import Domain, Liquid
from .poleflow import COIL
from .polereaction import Feedback
from .transfer import centered


def domain(wave, n, curved=True):
    r = wave.metal.radius
    z = wave.top * 1.0e3
    H = z.max() if curved else wave.depth
    nz = round(n * H / r)
    c = Liquid(radius=r, height=H)

    def mask(x, y):
        return y <= np.interp(x, wave.x, wave.top)

    return Domain(c, n, nz, shape=mask if curved else None)


def remap(b, g):
    """Sample cell-centred loads at FEM centroids. Local linear reproduction in
    the interior with positive bilinear weights, renormalise near cut edges."""
    i, j = g.pos[:, 0] / b.dr - 0.5, g.pos[:, 1] / b.dz - 0.5
    nearest = cKDTree(np.column_stack((b.ir, b.iz)))
    d, k = nearest.query(np.column_stack((i, j)), k=5)
    weights = np.maximum(1 - abs(b.ir[k] - i[:, None]), 0) * np.maximum(1 - abs(b.iz[k] - j[:, None]), 0)
    weights[weights.sum(1) == 0, 0] = 1.0
    weights /= weights.sum(1)[:, None]
    return csr_matrix((weights.ravel(), (np.arange(len(i)).repeat(5), k.ravel())), shape=(len(i), b.n))


def spectrum(mode, hz):
    b = mode.b
    return {
        v.m: np.stack(centered(b, v.current_density(hz) / b.sq, v.m, 2 * pi * hz)[1:]).transpose(0, 2, 1)
        for v in mode.modes
    }


def product(a, b, m, both=True):
    """Complex-force amplitudes as coefficients of exp(i m theta)."""
    total = 0.0
    for j, (current, field) in a.items():
        if j - m in b:
            other, otherfield = b[j - m].conj()
            total = total + np.cross(current, otherfield)
            if both:
                total += np.cross(other, field)
    return total


def project(a, b, m=1, both=True):
    """cos(m theta) on radius and height, sin(m theta) on azimuth."""
    pos = product(a, b, m, both)
    neg = product(a, b, -m, both)
    return pos * np.array([1, 1j, 1]) + neg * np.array([1, -1j, 1])


def pair(circuit, f):
    return 2 * circuit.c.R - 2j * pi * f * circuit.L + circuit.match(f)["added"]


class Base:
    def __init__(self, wave, gap, n=16, curved=True, res=(12, 16, 3), cut=9, nt=48, c=COIL):
        b = self.b = domain(wave, n, curved)
        self.mass = b.mass * 1.0e3
        self.c = c = replace(c, gap=gap)
        self.circuits = [
            Feedback(
                b, c, [m for m in sorted(range(-cut, cut + 1), key=abs) if m % 4 == q], res=res, nt=nt
            )
            for q in range(3)
        ]
        self.map = remap(b, wave)
        self.basis(wave)

    def basis(self, wave):
        self.g = wave
        op = self.map
        self.weights = np.array([op.T @ (wave.dv[:, None] * wave.u[:, k]) for k in range(3)])
        self._stored = {}

    def drive(self, q, f):
        if (q, f) not in self._stored:
            branch = self.circuits[q]
            self._stored[q, f] = (spectrum(branch, f), pair(branch, f))
        return self._stored[q, f]

    def odd(self, f):
        v, Z = self.drive(1, f)
        a = {m: 0.5 * data for m, data in v.items()}
        for m, data in v.items():
            a[-m] = 0.5 * data * np.array([[-1, 1, -1], [1, -1, 1]])[:, None, :]
        return a, Z

    def even(self, f, along=False):
        u, Z0 = self.drive(0, f)
        v, Z2 = self.drive(2, f)
        a = {m: 0.5 * data for m, data in u.items()}
        a.update({m: (0.5 if along else -0.5) * data for m, data in v.items()})
        return a, (Z0 + Z2) * 0.5

    def force(self, f1, f2, amps=3.0, V=12.0):
        a, z1 = self.odd(f1)
        b, z2 = self.even(f2)
        A = min(amps, V / abs(z1))
        B = min(amps, V / abs(z2))
        power = 2 * self.c.R * (A * A + B * B)
        loss = A * A * (z1.real - 2 * self.c.R) + B * B * (z2.real - 2 * self.c.R)
        f = project(a, b, self.g.m) * A * B
        load = np.einsum("dij,id->j", self.weights, f)
        return load, np.array(
            [A, B, A * abs(z1), B * abs(z2), power, loss, A * A * abs(z1) + B * B * abs(z2)]
        )
