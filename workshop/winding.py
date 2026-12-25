"""Self/mutual inductance and phase voltage of a four-spool rotating field."""

import numpy as np
from scipy.spatial.distance import cdist
from .swirl import MU0, loads, pi


def paths(c, q, n):
    x, y, z, u, v = c.quadrature(q, n=n).T
    return np.stack((x, y, z), axis=1), np.stack((0.0 * u, u, v), axis=1) * c.turns


def mutual(a, b, part=90):
    # Filament packs have finite cross section. Use interlaced integration
    # points in the source and receiving cross sections for self terms.
    p, du = a
    q, dv = b
    value = 0.0
    for i in range(0, len(p), part):
        inv = 1.0 / cdist(p[i : i + part], q)
        value += np.sum(inv * (du[i : i + part] @ dv.T))
    return value * MU0 / (4 * pi)


def inductance(c, q=6, n=8):
    # Integrate with unlike orders along both wires to avoid coincident nodes.
    p, u = paths(c, q, n)
    target = paths(c, q + 1, n + 1)
    invert = np.array([-1.0, -1.0, 1.0])
    direct = mutual((p, u), target)
    opposite = mutual((p * invert, u * invert), target)
    return 2 * (direct - opposite)


def supply(c, L, modes, f, rms=1.0, speed=0.0, temp=20.0, extra=0.0):
    # Per phase, two opposing windings in series, orthogonal pair in quadrature.
    # exp(-i w t). Projection of the reaction voltage on both phases.
    R = 2 * c.R * (1 + 0.00393 * (temp - 20.0))
    w = 2 * pi * f
    Z = R + extra - 1j * w * L
    for v in modes:
        s = w - v.m * speed
        Z += 0.5 * w * s * v.gain * sum(p / (1 - 1j * s * t) for p, t in zip(v.flux, v.time))
    moment, joule = loads(modes, f, rms, speed)
    power = 2 * Z.real * rms**2
    cop = 2 * R * rms**2
    assert np.allclose(power, cop + 2 * extra * rms**2 + moment * speed + joule)
    return dict(
        Z=Z,
        voltage=rms * abs(Z),
        angle=np.angle(Z, deg=True),
        VA=2 * abs(Z) * rms**2,
        input=power,
        copper=cop,
        metal=joule,
        mechanical=moment * speed,
        torque=moment,
    )
