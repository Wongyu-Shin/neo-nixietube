"""Momentum and induction checks independent of the sloshing response."""

from math import pi
import numpy as np
from .poles import field, direct, cloud, MU0
from .polebeat import Base, project
from .rock import Slosh
from .swirlcheck import sheet


def exterior(g, hz, theta):
    """Return B just from the four windings and the induced rod poles.
    Cartesian Biot-Savart + pole sum, independent of the in-pool curl."""
    b = g.b
    js = [m.current_density(hz) for m in g.modes]
    source = cloud(g.g, g.charge + g.poles(js))
    phase = g.phase
    x, y = np.cos(theta), np.sin(theta)
    points = np.stack(
        [x * b.rc[:, None], y * b.rc[:, None], np.broadcast_to(b.zc[:, None], (b.n, len(x)))], axis=2
    )
    flat = points.reshape(-1, 3)
    B = np.empty_like(flat, dtype=complex)
    for i in range(0, len(flat), 96):
        a = flat[i : i + 96]
        B[i : i + len(a)] = MU0 * (field(a, g.c, phase=phase) + direct(a, source, phase))
    X, Y, Z = B.reshape(points.shape).T
    cyl = np.stack([X * x[:, None] + Y * y[:, None], -X * y[:, None] + Y * x[:, None], Z], axis=2)
    # Use quarter-turn symmetry to recover the spatial harmonics.
    return {m: np.tensordot(np.exp(-1j * theta * m) / len(x), cyl, axes=1) for m in g.orders}


def audit(base, hz=1900.0, az=16):
    t = (np.arange(az) + 0.5) * 0.5 * pi / az
    E = [exterior(g, hz, t) for g in base.circuits]
    a, _ = base.odd(hz)
    b, _ = base.even(hz)

    def replaceB(v, q):
        zero = {m: val.copy() for m, val in v.items()}
        for k, val in q.items():
            zero[k][1] = val
        return zero

    ap = replaceB(
        a,
        {
            **{m: B * 0.5 for m, B in E[1].items()},
            **{-m: B * np.array([0.5, -0.5, 0.5]) for m, B in E[1].items()},
        },
    )
    bp = replaceB(
        b, {**{m: B * 0.5 for m, B in E[0].items()}, **{m: B * (-0.5) for m, B in E[2].items()}}
    )

    def fx(x, y):
        force = project(x, y)
        return 0.5 * base.b.vol @ (force[:, 0] - force[:, 1])

    return fx(a, b), fx(ap, bp)


def fieldcheck(path=None):
    wave = Slosh(120)
    rows = []
    for n in [12, 24, 36, 48, 60]:
        b = Base(wave, 5, n)
        t, v = audit(b, az=12)
        e, w = zip(*(g.residual(1900.0) for g in b.circuits))
        rows.append([n, t.real, t.imag, v.real, v.imag, abs(t / v - 1), max(e), max(map(abs, w))])
        print("balance", n, rows[-1][-3], flush=True)
    sheet(
        "rock-force",
        "radial total_Re_N_per_A2 total_Im_N_per_A2 external_Re_N_per_A2 external_Im_N_per_A2 relative_error current_residual power_residual_W_at_1A",
        rows,
    )
    return rows
