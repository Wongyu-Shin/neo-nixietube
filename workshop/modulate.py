"""Resolve the sidebands when opposite coils exchange lead and lag.

Keep the physical winding pairs. Evaluate phasors at each positive carrier
sideband first, demodulate, then take the real bilinear Lorentz force. Time
means and all difference tones are retained. No rotating or internal parts.
"""

from dataclasses import dataclass
from math import pi
import numpy as np
from .rim import grid


@dataclass(frozen=True)
class Signal:
    speed: float = 6.5
    carrier: float = 1900.0
    shape: float = 3.0
    phase: float = 0.20
    current: float = 3.0
    kind: str = "shift"

    def envelope(self, x):
        if self.kind == "two":
            return np.exp(-1j * x)
        if self.kind == "shift":
            return np.exp(1j * (self.phase + pi * 0.5 * np.tanh(self.shape * np.cos(x))))
        if self.kind == "same":
            return np.ones_like(x, dtype=complex)
        raise ValueError(self.kind)

    def fourier(self, cut=32):
        if self.kind == "two":
            return np.array([1]), np.array([1.0 + 0j])
        if self.kind == "same":
            return np.array([0]), np.array([1.0 + 0j])
        x = np.arange(4096) * 2 * pi / 4096
        spectrum = np.fft.ifft(self.envelope(x))
        k = np.arange(-cut, cut + 1)
        assert self.carrier > cut * self.speed
        return k, spectrum[k]


def analyze(r, signal, cut=32, nt=128):
    k, c = signal.fourier(cut)
    b = r.base
    size = b.b.n
    f = signal.carrier + signal.speed * k
    even, zb = b.even(signal.carrier)
    sector = 2 * max(map(abs, b.circuits[1].orders)) + r.n + 2
    order = max(abs(m) for g in b.circuits for m in g.orders)
    na = max(order + 1, sector // 2 + 1)
    theta = grid(na)
    combined = np.zeros((len(k), 2 * order + 1, 2, size, 3), complex)
    z = []
    # Do not retain three field reconstructions for every unused tone.
    for i, hz in enumerate(f):
        odd, Z = b.odd(hz)
        for m, val in odd.items():
            combined[i, m] = val
        z.append(Z)
        b._stored.pop((1, hz))
    z = np.asarray(z)
    bias = np.zeros_like(combined[0])
    for m, val in even.items():
        bias[m] = val
    A = signal.current
    u = A * c
    # Compare peak complex envelopes to RMS sine limits. The instantaneous
    # electrical waveform is bounded by sqrt(2) times these peak envelopes.
    time = np.arange(4096) * 2 * pi / 4096
    E = np.exp(-1j * np.outer(time, k))
    err = abs(E @ c - signal.envelope(time)).max()
    rmsA = np.linalg.norm(u)
    rmsV = np.linalg.norm(u * z)
    maxV = abs(E @ (u * z)).max()
    maxA = abs(E @ u).max()
    active = float(abs(u) ** 2 @ z.real + A * A * zb.real)
    copper = 2 * b.c.R * (rmsA * rmsA + A * A)
    monitor = dict(
        amps=rmsA,
        peakA=maxA,
        volts=rmsV,
        peakV=maxV,
        evenV=A * abs(zb),
        va=rmsV * rmsA + A * A * abs(zb),
        copper=copper,
        metal=active - copper,
        err=err,
    )
    # Direct angular synthesis independently checks project() and its signs.
    angles = np.exp(1j * np.outer(theta, np.r_[0 : order + 1, -order:0]))
    obs = np.outer(np.arange(r.n), theta)
    project = np.stack([np.cos(obs), np.sin(obs), np.cos(obs)], -1) / na
    project[1:] *= 2
    forces = np.empty((nt, r.n, r.l))
    nodes = np.arange(nt) * 2 * pi / nt
    Z = np.exp(-1j * np.outer(nodes, k)) * u
    for i in range(0, nt, 8):
        sl = slice(i, i + 8)
        waves = Z[sl] @ combined.reshape(len(k), -1)
        C = waves.reshape(-1, *bias.shape) + bias * A
        B = (angles @ C.reshape(len(C), len(angles[0]), -1)).reshape(len(C), na, 2, size, 3)
        field = np.cross(B[:, :, 0], B[:, :, 1].conj()).real
        # Sum in real space using cos on r,z and sin on the phi component.
        Q = np.stack([project[:, :, w] @ field[:, :, :, w] for w in range(3)], axis=2)
        for m, op in enumerate(r.projection):
            forces[sl, m, :] = Q[:, m].reshape(len(C), -1) @ op.reshape(-1, r.l)
    return np.fft.rfft(forces, axis=0) / nt, monitor


def synthesize(coeff, x, nkeep=None):
    """Real envelope at arbitrary times in radians. Nyquist term is unused."""
    n = min(len(coeff) - 1, nkeep + 1 if nkeep is not None else len(coeff))
    w = np.exp(1j * np.outer(x, np.arange(n)))
    w[:, 1:] *= 2
    return (w @ coeff[:n].reshape(n, -1)).real.reshape(len(x), *coeff.shape[1:])


def drive(r, coeff, s, per=160, cycles=19, loss=0.005, nonlinear=True, window=1.0, keep=None):
    dt = 1.0 / (s.speed * per)
    event = synthesize(coeff, (np.arange(per) + 0.5) * 2 * pi / per, keep)
    return r.advance(dt, np.tile(event, (cycles, 1, 1)), s.speed, loss, nonlinear, window)
