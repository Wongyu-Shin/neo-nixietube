"""Upper loss in a planar stack with a finite supported opening.

Comparison hypotheses: a positive charge layer with radius s. The exterior
sensing plane remains flat and grounded. In the gas region the additions
outside a clear vertical cylinder are grounded conducting solids. Positive
=> smaller induced magnitude, by Dirichlet comparison. A known cylinder
of depth d_min is clear; everything fits in the reference depth d_max.
No floating contacts, radial change of permittivity or extra sheet charge.
All distances in mm. See /gallium/force/window.
"""

from math import pi, e
import numpy as np
from .head_range import envelope


def moment_limits(h, t, er, d, dh, dt, de, dd):
    a = h + dh
    b = t + dt
    lo = er - de
    low = d - dd
    high = d + dd
    u = 1 + (h - dh + (t - dt) / (er + de)) / high
    linear = (
        (a * a + b * b) / 2
        + (er + de) * a * b
        + ((b**3 / 6 + b * a * a / 2) / lo + a**3 / 6 + b * b * a / 2) / low
        + high * (a + b / lo) / 3
    ) / u
    fourth = high**3 * (a + b / lo) / (45 * u)
    return 4 * linear, 64 * (linear**2 + fourth), 1 / (1 + (a + b / lo) / low)


def gap_loss(h, dh, t, dt, er, de, d, dd):
    # d(w²)/dd <= 2k²(h+t/e)/sinh(kd)^2. Integral of u³/sinh(u)²
    # is 3*zeta(3)/2 < 1.804. No subtractive numerical cancellation.
    return (2 * dd) * (h + dh + (t + dt) / (er - de)) * 1.804 / (pi * (d - dd) ** 4)


def extra(
    R,
    far=300,
    dh=2,
    t=100,
    dt=3,
    er=6,
    de=0.15,
    d=6,
    dd=0.05,
    support=4,
    read=8,
    sides=10,
    steps=2048,
):
    """Worst loss across orientations of an inscribed polygon.

    Average valid bounds for *every* rotation to eliminate any assumed
    source location. Round angle down (left endpoints, monotone).
    """
    apothem = R * np.cos(np.pi / sides)
    m = min(apothem, read)
    margin = m - support
    if margin <= 0 or sides < 3:
        raise ValueError("No clear support")
    h = far * 0.001
    dt, dh, t = dt * 0.001, dh * 0.001, t * 0.001
    m2, m4, wlo = moment_limits(h, t, er, d, dh, dt, de, dd)
    dj = gap_loss(h, dh, t, dt, er, de, d, dd)
    u = m2 / margin**2
    v = 0.5 * m4 / margin**4
    eta = min(u / e, 4 * v / e**2)
    peak = min(1 / e, 4 * u / e**2, 27 * v / e**3)
    a = (m / (1 - eta)) ** 2
    cap = 1 + eta * peak * a / margin**2
    theta = np.arange(steps) * pi / steps
    r = 2 * (apothem - support * np.maximum(0, np.cos(theta)))
    shape = np.minimum(
        1 / e, np.minimum(8 * m2 / (r**2 * e**2), 27 * (m4 + 2 * m2**2) / (e**3 * r**4))
    )
    lost = sides * float(np.mean(shape / (pi * r**2)))
    wall = 2 * pi * a * lost
    depth = pi * a * dj / wlo**2
    factor = float(cap / (1 - wall - depth)) if eta < 1 and wall + depth < 1 else None
    return dict(
        clear=R,
        far=far,
        sides=sides,
        inner=float(m),
        eta=float(eta),
        wall=float(wall),
        depth=float(depth),
        loss=lost,
        cap=float(cap),
        total=factor,
    )


def result(R, n, f, **kwargs):
    bound = extra(R, f, **kwargs)
    names = dict(t="t0", er="er0", d="d0")
    settings = {
        names.get(k, k): v
        for k, v in kwargs.items()
        if k in ("t", "dt", "er", "de", "d", "dd", "dh")
    }
    lo, _, base = envelope(f, **settings)
    _, hi, _ = envelope(n, **settings)
    return {
        **bound,
        "near": n,
        "original": hi * base / lo,
        "ratio": hi * bound["total"] / lo if bound["total"] else None,
    }
