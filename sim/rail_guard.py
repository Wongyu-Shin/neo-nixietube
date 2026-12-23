"""Direct-light rejection by a continuous oblique absorber across a comb.
Dimensions and the independent illustrative error allowance u in mm.
"""

from dataclasses import asdict
import numpy as np
from scipy.optimize import brentq
from .rail_light import Hood, patch, paths, evaluate, series
from .rail_cases import save, table
from .rail_cap import Tracks
from .rail_law import slide


def height_bound(top, u=0.0, index=1.47, hood=Hood()):
    """Upper bound on height at the near slit for a ray reaching a rail.

    The ray crosses the window with a lateral offset no greater than the
    one at normal incidence, expressed as an effective air thickness.
    Solve the line tangent to the upper/front envelope of both circles.
    """
    h = hood
    delta = (h.glass - u) * (1 - 1 / index)
    source = top + u
    rise = source - u
    radius = 1.0 + u
    length = h.rear - u + 1.5 + u - delta
    slope = (rise * length - radius * np.sqrt(rise**2 + length**2 - radius**2)) / (
        length**2 - radius**2
    )
    return source - slope * (h.rear - h.lip - 2 * u)


def allowance(hood=Hood()):
    h = hood

    def margins(u):
        a = height_bound(h.split, u, hood=h)
        b = height_bound(h.upper, u, hood=h)
        return dict(
            tolerance=u,
            lower=a,
            upper=b,
            gapLow=h.sill - u - a,
            gapHigh=h.centre + h.blade / 2 - u - b,
        )

    rows = [margins(i / 1000) for i in range(201)]
    lim = {k: brentq(lambda u: margins(u)[k], 0.0, 0.2) for k in ["gapLow", "gapHigh"]}
    return rows, lim


def shield(rays, mode="twin", hood=Hood()):
    h = hood
    light = rays[:, 2]
    lip = rays[:, 7]
    t = h.blade / 2
    if mode == "none":
        return rays
    if mode == "single":
        return rays[lip > h.centre + t]
    if mode != "twin":
        raise ValueError(mode)
    # An air ray and the absorber are both linear in Y. It is sufficient to
    # check which side the ray is on at each of the two endpoints.
    upper = (lip > h.centre + t) & (light > h.split + t)
    lower = (lip > h.sill) & (lip < h.centre - t) & (light < h.split - t)
    return rays[lower | upper]


def make():
    data, lim = allowance()
    table("tolerance", data)
    rows = []
    runs = []
    convergence = []
    g = Tracks(n=32, m=88)
    z = g.solve(cycles=8)
    for n in [96, 192, 384, 576]:
        a = paths(patch(g, z, n, n * 4))
        for name in ("none", "single", "twin"):
            convergence.append(
                dict(
                    mode=name,
                    n=n,
                    m=4 * n,
                    **evaluate(series(shield(a, name), 6.0, delta=1.0)),
                )
            )
    for case in ("level", "moving"):
        if case == "moving":
            z, _ = slide(g, "af", 0.3)
        samples = patch(g, z, 256, 1024)
        for elev in (12.0, 20.0, 28.0):
            for yaw in (-16.0, 0.0, 16.0):
                a = paths(samples, elev, yaw)
                for mode in ("none", "single", "twin"):
                    v = series(shield(a, mode), 6.0, elev, yaw)
                    rows.append(dict(state=case, mode=mode, **evaluate(v)))
                    if mode == "twin":
                        runs.extend([dict(state=case, **r) for r in v])
    table("baffles", rows)
    table("aim", runs)
    table("mesh", convergence)
    save(
        "baffle",
        dict(
            settings=asdict(Hood()),
            data=data,
            limits=lim,
            stats=rows,
            refine=convergence,
        ),
    )
    print(lim)
    for r in rows:
        if r["yaw"] == 0.0 and r["elevation"] == 20.0:
            print(r)


if __name__ == "__main__":
    make()
