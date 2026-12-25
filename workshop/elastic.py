"""Static response of a bent round wire to gravity, SI internally.

Integrate the exact dead-load resultants on a thin inextensible centre
line, with an axial extension correction. Stations are clamped at the
edge of the slide. Neither sliding nor a weakened clamp is modeled.
"""

import numpy as np
from .choose import sample


def gravity(points, g=(0.0, 0.0, -9.80665), n=800, d=0.4, rho=7900.0, young=193e9, shear=77e9):
    p = np.array(points, float)
    grid = np.vstack([p[0], sample(p, n), p[-1]]) * 0.001
    if grid.shape[1] == 2:
        grid = np.column_stack([grid, np.zeros(len(grid))])
    a = np.pi * (d * 1.0e-3) ** 2 / 4
    area_moment = a * a / (4 * np.pi)
    dp = np.diff(grid, axis=0)
    ds = np.linalg.norm(dp, axis=1)[:, None]
    t = dp / ds
    mid = grid[:-1] + dp / 2
    f = np.asarray(g) * rho * a * ds

    # Integrate each force density about the cut at its midpoint. The half
    # element to the right of the cut has its centroid a quarter step away.
    def tail(x):
        return x[::-1].cumsum(axis=0)[::-1]

    force = tail(f) - f * 0.5
    moment = tail(np.cross(mid, f)) - np.cross(mid, tail(f)) + np.cross(0.25 * dp, 0.5 * f)

    def dot(v, w):
        return np.sum(v * w, axis=-1, keepdims=True)

    twist = dot(moment, t) * t
    curvature = (moment - twist) / (young * area_moment) + twist / (2 * shear * area_moment)
    inc = curvature * ds
    rot = inc.cumsum(axis=0) - inc * 0.5
    dilation = t * dot(force, t) * ds / (young * a)
    delta = np.vstack([np.zeros(3), (np.cross(rot, dp) + dilation).cumsum(axis=0)])
    return dict(
        curve=grid * 1000,
        deflection=delta * 1000,
        root=tail(np.cross(mid - grid[0], f))[0],
        length=ds.sum() * 1000,
        offset=np.linalg.norm(delta, axis=1).max() * 1000,
        mass=ds.sum() * a * rho * 1.0e6,
    )


def check_bars():
    out = []
    for length in [20.0, 35.0, 50.0, 90.0]:
        result = gravity([[0.0, 0.0], [length, 0.0]])
        w = 7900 * np.pi * 0.0002**2 * 9.80665
        exact = 1000 * w * (length * 0.001) ** 4 / (8 * 193.0e9 * np.pi * 0.0002**4 / 4)
        out.append([length, exact, result["offset"]])
    return np.array(out)
