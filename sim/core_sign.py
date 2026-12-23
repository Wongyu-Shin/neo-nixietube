"""A test for both polarities that does not reconstruct the full trail.

At a chosen upstream read, combine the centre and downstream signals so
the influence of a floating body of arbitrary charge cancels. Bound this
combination anywhere on either rail behind the centre of the droplet.
At the far downstream read, bound the remaining body signal separately.
"""

from dataclasses import replace
import numpy as np
from .core_mesh import Sample, RAIL, WET, state, footprint


def variants(kind):
    base = Sample(kind=kind, x=7.0)
    for group, params in [
        ("nominal", [{}]),
        (
            "grid",
            [
                dict(h=0.17, ratio=1.6),
                dict(h=0.12, ratio=1.55),
                dict(h=0.19, ratio=1.5),
                dict(depth=0.60),
                dict(depth=2.0),
            ],
        ),
        ("pose", [dict(x=7.0 + i) for i in (-0.1, 0.1)]),
        (
            "mount",
            [
                dict(wall=4.6),
                dict(wall=9.0),
                dict(eccentric=0.07),
                dict(eccentric=-0.07),
                dict(core_z=0.08),
                dict(core_z=-0.08),
                dict(box=1.15),
                dict(box=1.35),
                dict(moving=False),
            ],
        ),
        (
            "offset",
            [
                dict(centre=-0.5),
                dict(centre=0.5),
                dict(opening=19.0),
                dict(opening=21.0),
                dict(x=6.5),
                dict(x=7.5),
            ],
        ),
        (
            "stack",
            [
                dict(
                    x=7 + s * 0.1,
                    centre=-s * 0.5,
                    opening=20.0 - s,
                    core_z=t * 0.08,
                    eccentric=t * 0.07,
                    wall=7.2,
                )
                for s in (-1, 1)
                for t in (-1, 1)
            ],
        ),
    ]:
        for kw in params:
            yield group, replace(base, **kw)


def probes():
    for kind in ("soda", "af"):
        for _, p in variants(kind):
            yield p, "probe"


def past_limits(s, field, cut):
    """Min/max over affine boundary triangles clipped at X<=cut.
    The computed potential is piecewise linear on the *meshed* rails.
    No uniformity across either footprint or equality between rails required.
    """
    tri = s.faces[(s.tags == RAIL) | (s.tags == WET)]
    x = s.v[:, 0]
    nodes = np.unique(tri)
    v = field[nodes[x[nodes] <= cut]]
    # Endpoints of any additional clipped straight edges.
    i, j = tri.ravel(), np.roll(tri, -1, axis=1).ravel()
    cross = (x[i] - cut) * (x[j] - cut) < 0
    i, j = i[cross], j[cross]
    y = field[i] + (field[j] - field[i]) * ((cut - x[i]) / (x[j] - x[i]))
    all_values = np.r_[v, y]
    return float(min(all_values)), float(max(all_values))


def probe(s, adj):
    p = s.p
    g, z = state(p.kind, p.moving)
    line = footprint(g, z, 8192)
    a, b = np.argmin(line[:, 0]), np.argmax(line[:, 0])
    edge = line[(a + np.arange(1 + (b - a) % len(line))) % len(line)]
    if max(edge[:, 1]) > 1e-6:
        raise ArithmeticError("past strip extends beyond the search plane")
    body = s.nodes["drop"][0]
    c, r = adj["wire"], adj["right"]
    beta = r[body] / (c[body] + r[body])
    f = beta * c - (1 - beta) * r
    low, high = past_limits(s, f, p.x)
    return dict(
        beta=float(beta),
        low=low,
        high=high,
        offset=float(max(edge[:, 1])),
        zero=float(f[body]),
    )


def trial_bounds(beta_min, beta_max, y, ref_c, ref_r, total, delta, q0, noise):
    """Interval for the wall contribution including body at t=0,
    input error after zeroing and any common channel sign convention.
    """
    lo = min(beta_min, beta_max)
    hi = max(beta_min, beta_max)
    x, z = y
    r = [b * x - (1 - b) * z for b in (lo, hi)]
    correction = q0 * max(b * ref_c + (1 - b) * ref_r for b in (lo, hi)) + noise
    return min(r) - correction - delta * total, max(r) + correction + delta * total
