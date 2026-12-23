"""Quasi-static drift from a hydrostatically deflected rotating diaphragm.

The preloaded circular membrane deforms most near the lower quadrant. A
material point circles through a stationary height profile. The resulting
normal velocity drives an m=1 Stokes flow. A matched front membrane is
its reflected counterpart. Compare against a rigid drum at the same speed.
"""

from __future__ import annotations
import numpy as np
from .orbit import L
from .orbit_wall import Chamber
from .feedback_report import csvfile


def displacement(p, radius=19.0):
    """Unit rear-wall x and y harmonics (the factor omega * B is applied later)."""
    speed = np.zeros((len(p), 3, 2))
    active = p[:, 2] <= -L / 2 + 1.0e-9
    xy = p[active, :2] / radius
    speed[active, 2, :] = xy * np.maximum(0.0, 1 - (xy**2).sum(axis=1))[:, None]
    return speed.reshape(-1, 2)


def kernel(n, radii, depths, offset=1.7, extra=3, nodes=112, a=1.0, free=False):
    drum = Chamber(n, offset=offset, extra=extra).driving(displacement)
    rows = []
    for z in depths:
        for r in radii:
            q = drum.mobility(a, r, z, nodes=nodes, gap=0.33, free=free)
            v = q.pop("response")
            rows.append(
                dict(
                    **q,
                    radial=v[0],
                    depth=v[2],
                    tangent=v[4],
                    cross=max(abs(v[1]), abs(v[3]), abs(v[5])),
                )
            )
    return rows


COARSE = (0.0, 4.0, 8.0, 12.0, 14.0, 16.0, 18.0)
FINE = (0.0, 2.0, 4.0, 6.0, 8.0, 10.0, 12.0, 13.0, 14.0, 15.0, 16.0, 18.0)
DEPTHS = (-8.5, -7.0, -6.0, -4.0, -2.0, -1.0, 0.0, 1.0, 2.0, 4.0, 6.0, 7.0, 8.5)


def fields():
    for res, rs, zs in ((7, COARSE, DEPTHS[::2]), (9, FINE, DEPTHS)):
        # Keep both signs. Reflection is subsequently tested, not imposed
        # on the calculated field of a single moving wall.
        rows = kernel(res, rs, zs, nodes=144 if res > 7 else 112)
        print(
            res,
            len(rows),
            max(x["wallDrive"] for x in rows),
            max(x["wall"] for x in rows),
            flush=True,
        )
        csvfile("orbit-current-" + str(res), rows)
    audit = kernel(
        10, [0.0, 8.0, 14.0], [-6.0, -2.0, 0.0, 2.0, 6.0], nodes=144, offset=2.1
    )
    csvfile("orbit-current-audit", audit)


def thick_fields():
    for free in (False, True):
        rows = kernel(9, FINE, DEPTHS[1:-1], nodes=144, a=2.0, free=free)
        csvfile("orbit-current-oil" + str(int(free)), rows)
        print(
            "oil",
            free,
            max(s["wallDrive"] for s in rows),
            max(s["wall"] for s in rows),
            flush=True,
        )


if __name__ == "__main__":
    fields()
    thick_fields()
