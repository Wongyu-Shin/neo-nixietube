"""How much white reflection can one pair of straight masks keep?
All dimensions in mm. Tolerance applies to exclusion of the direct ray.
Throughput and colour use nominal dimensions.
"""

import numpy as np
from .rail_guard import height_bound
from .rail_light import Hood, patch, paths
from .rail_cases import save, table
from .rail_cap import Tracks
from .rail_law import slide

TOL = (0, 0.07, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35)
TOPS = np.arange(10.5, 15.01, 0.25)
LIPS = np.arange(50, 87) / 10
POS = np.arange(-30.0, 30.01, 0.5)


def masks(u):
    for i, top in enumerate(TOPS):
        low = height_bound(top, u) + u
        j = np.searchsorted(LIPS, low, side="right")
        if j < len(LIPS) and LIPS[j] < 8.6:
            yield i, j, dict(tol=u, top=top, sill=LIPS[j], slack=LIPS[j] - low)


def stack(rays, h=Hood()):
    # Channel membership depends on position but not on either mask.
    # A summed area table over two height coordinates evaluates all masks.
    a, b = len(TOPS), len(LIPS)
    i = np.searchsorted(TOPS, rays[:, 2], side="right")
    j = np.searchsorted(LIPS, rays[:, 7], side="left")
    code = i * (b + 1) + j
    x, y, w = rays[:, 0], rays[:, 1], rays[:, 3]
    lo, hi = np.minimum(x, y), np.maximum(x, y)
    half = h.thick / 2
    out = np.empty((len(POS), a, b, 3))
    for k, p in enumerate(POS):
        left = 6 * np.floor((lo + p + 45) / 6) - 45
        keep = (lo + p > left + np.where(left == -45, 0.0, half)) & (
            hi + p < left + 6 - np.where(left == 39, 0.0, half)
        )
        keep &= (lo + p > -45) & (hi + p < 45)
        group = np.searchsorted([-15, 15], y[keep] + p, side="right")
        tags = code[keep] * 3 + group
        box = np.bincount(
            tags, weights=w[keep], minlength=(a + 1) * (b + 1) * 3
        ).reshape(a + 1, b + 1, 3)
        out[k] = box[:-1, :0:-1].cumsum(axis=0).cumsum(axis=1)[:, ::-1]
    return out


def get_stat(rays, el, yaw, case):
    data = stack(rays)
    total = data.sum(axis=-1)
    ind = np.searchsorted([-15.0, 15.0], POS, side="right")
    main = data[np.arange(POS.size), :, :, ind]
    f = np.divide(main, total, out=np.zeros_like(main), where=total > 0)
    core = abs(abs(POS) - 15) >= 6
    for u in TOL:
        for i, j, r in masks(u):
            d = total[:, i, j]
            yield dict(
                **r,
                state=case,
                elevation=el,
                yaw=yaw,
                minimum=d.min(),
                mean=d.mean(),
                peak=d.max(),
                match=f[:, i, j].mean(),
                core=f[core, i, j].min(),
            )


def make():
    g = Tracks(n=32, m=88)
    z = g.solve(cycles=8)
    rows = []
    for case in ("level", "moving"):
        if case == "moving":
            z, _ = slide(g, "af", 0.3)
        surface = patch(g, z, 256, 1024)
        for el in (12.0, 20.0, 28.0):
            for yaw in (-16.0, 0.0, 16.0):
                rows.extend(get_stat(paths(surface, el, yaw), el, yaw, case))
    table("mask", rows)
    summary = []
    for u in TOL:
        for _, _, r in masks(u):
            rr = [v for v in rows if v["tol"] == u and v["top"] == r["top"]]
            a = next(
                s
                for s in rr
                if s["state"] == "level" and s["elevation"] == 20.0 and s["yaw"] == 0.0
            )
            summary.append(
                dict(
                    **r,
                    normal=a["mean"],
                    **{k: min(v[k] for v in rr) for k in ("match", "core", "minimum")},
                )
            )
    table("mask-choices", summary)
    save("mask", summary)
    for u in TOL:
        print(max((v for v in summary if v["tol"] == u), key=lambda s: s["minimum"]))


if __name__ == "__main__":
    make()
