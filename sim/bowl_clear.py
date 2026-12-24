"""Find a clear disk for one-sided travel through two finite flat sheets.

Unfold the mirrors across the three lines at 60 degrees. On each line
the eye is on the positive side. The ray in the unfolded plane is a
segment from e to v. The entrance has to stay in the eye's sector, the
exit and target in the conjugate sector. At each crossing, require
|det(e,v)| >= trim * n.(e-v). This handles the lost inner edge even
when the direction is nearly parallel to a boundary.
"""

from itertools import product
import numpy as np
from .bowl_aperture import Mirrors, HEIGHT, copies, C, position
from .bowl_report import table, save

LINES = np.array([[-C, 0.5], [C, 0.5], [0.0, 1.0]])


def span(a, limit=30.0, p=4.3):
    """Minimize a.x over 0 <= beta <= theta <= limit in the upper half plane."""
    if not 0 <= limit <= 60:
        raise ValueError("Angle outside one pass")
    x, z = a[..., 0], a[..., 1]
    t = np.radians(limit)
    last = x * np.sin(t) + z * np.cos(t)
    # f(u)=x sin(u)+z cos(u). There is at most one stationary point inside.
    u = np.clip(np.arctan2(x, z), 0, t)
    v = np.clip(np.arctan2(-x, -z), 0, t)
    high = np.maximum(np.maximum(z, last), x * np.sin(u) + z * np.cos(u))
    low = np.minimum(np.minimum(z, last), x * np.sin(v) + z * np.cos(v))
    return p * z + HEIGHT * np.minimum(0, np.minimum(low - z, last - high))


def edge_room(eyes, distance, trim=0.08, near=166.0, gap=6.0, half=26.0, limit=30.0):
    """Rows of results over matching eye position and axial distance arrays.

    Negative numbers mean there is no certificate from this orientation.
    Outer-edge condition is conservative. No cell, cover or scatter here.
    """
    e = np.atleast_2d(eyes).astype(float)
    d = np.broadcast_to(np.asarray(distance), e.shape[:1])
    if (
        d.min() <= near
        or np.min(e @ LINES.T) <= 0
        or trim < 0
        or gap < 0
        or near <= gap
    ):
        raise ValueError("Bad viewing geometry")
    along = np.column_stack((-e[:, 1], e[:, 0]))
    bounds = {k: np.full(len(e), np.inf) for k in ("near", "exit", "edge", "sector")}
    for R in copies():
        for n in LINES:
            a = R @ n
            s = np.sign(a[1])
            h = e @ n
            # Signs correspond to the centre position at the start of the pass.
            bounds["near"] = np.minimum(
                bounds["near"], near * h / (d - near) + span(a, limit)
            )
            bounds["exit"] = np.minimum(
                bounds["exit"], gap * h * s / (d - gap) + span(s * a, limit)
            )
            bounds["sector"] = np.minimum(bounds["sector"], span(s * a, limit))
            if s < 0:
                # A nonzero clearance certificate uses one common sign along each
                # entire leg. Try both orientations, valid even for trim=0.
                def margin(sign):
                    vec = sign * along + trim * n
                    return (span(vec @ R.T, limit) - trim * h) / np.linalg.norm(
                        vec, axis=1
                    )

                good = np.maximum(margin(1.0), margin(-1.0))
                bounds["edge"] = np.minimum(bounds["edge"], good)
    # The unfolded and folded radii coincide. Norm is convex along the ray.
    radius = min(half * C, half - trim)
    bounds["outer"] = np.where(
        np.linalg.norm(e, axis=1) < radius, radius - (4.3 + 2 * HEIGHT), -np.inf
    )
    return bounds


def box(eyes, dist, xy=0.6, axial=3.0, **kwargs):
    points = np.asarray(eyes)
    length = np.broadcast_to(np.asarray(dist), points.shape[:1])
    corners = np.array(list(product((-1, 1), repeat=3)))
    shots = (points[:, None, :] + xy * corners[None, :, :2]).reshape(-1, 2)
    distances = (length[:, None] + axial * corners[None, :, 2]).ravel()
    # Same branch of the signed seam inequality must hold throughout the
    # box. At rest, the six targets have directions 0, ±60, ±120,
    # 180 degrees. Every permitted eye in (0,30) degrees is on a
    # fixed side of each target line, so positive margins obtained
    # at different corners must use the same sign.
    if np.min(shots[:, 0]) <= 0:
        raise ValueError("Position box straddles the seam")
    capacities = edge_room(shots, distances, **kwargs)
    return {k: v.reshape(-1, 8).min(1) for k, v in capacities.items()}


PHONE = Mirrors(side=6.75, eye=19.0, dist=208.0, gap=2.0, trim=0.30, cover=0.0)


def query(m, xy=1.5, axial=5.0, spacer=0.5, limit=30.0):
    # Near is worst at the smallest gap. The last bounce must clear
    # the largest gap. Use an envelope valid for both at once.
    a = box(
        [[m.side, m.eye]],
        m.dist,
        xy,
        axial,
        near=m.near - spacer,
        gap=m.gap + spacer,
        trim=m.trim,
        half=m.width,
        limit=limit,
    )
    result = {k: v[0] for k, v in a.items()}
    return dict(
        x=m.side,
        h=m.eye,
        d=m.dist,
        xy=xy,
        axial=axial,
        trim=m.trim,
        long=m.long,
        limit=limit,
        gap=m.gap,
        r=min(result.values()),
        **result,
    )


def verify(m, level=8):
    """The separate bent-mirror solver, used with flat faces, checks
    all 8 corners, both gap extremes, and several edge/interior motions.
    """
    from dataclasses import replace
    from .bowl_flex import paper

    a = np.linspace(0, 2 * np.pi, 2**level, endpoint=False)
    ring = 0.71 * np.column_stack([np.cos(a), np.sin(a)])
    positions = np.array(
        [
            position(m, t, lag=b)[1]
            for t in range(0, 31, 2)
            for b in set((0.0, t / 2, float(t), min(t, 17.4)))
        ]
    )
    target = (positions[:, None, :] + ring).reshape(-1, 2)
    rays = (target @ copies()).reshape(-1, 2)
    truth = np.tile(target, (6, 1))
    worst = 0.0
    dim = 1.0
    for dx, dh, dd, dg in product((-1, 1), repeat=4):
        cfg = replace(
            m,
            side=m.side + dx * 1.5,
            eye=m.eye + dh * 1.5,
            dist=m.dist + dd * 5.0,
            gap=m.gap + dg * 0.5,
        )
        p, hits, clear, power = paper(cfg, rays)
        if not clear.all():
            raise ValueError("Edge clipping")
        worst = max(worst, np.linalg.norm(p - truth, axis=1).max())
        dim = min(dim, power.min())
    assert worst < 1e-8
    return dict(n=16 * len(rays), miss=worst, dim=dim)


def candidates():
    a = np.array(
        [
            [x, h, d]
            for x in np.arange(2.5, 7.01, 0.25)
            for h in np.arange(9.0, 19.1, 0.5)
            for d in np.arange(205.0, 236.0, 1.0)
            if x + 1.5 < (h - 1.5) / np.sqrt(3) and np.hypot(x + 1.5, h + 1.5) < 22.5
        ]
    )
    rows = []
    for g in (2.0, 3.0, 6.0):
        b = box(a[:, :2], a[:, 2], 1.5, 5.0, trim=0.30, gap=g + 0.5, near=160 + g - 0.5)
        capacity = np.min(list(b.values()), axis=0)
        j = np.argmax(capacity)
        rows.append(
            dict(
                gap=g,
                n=len(a),
                enough=int(np.sum(capacity >= 0.65)),
                best=capacity[j],
                where=a[j],
            )
        )
    return rows


def main():
    from dataclasses import replace

    summary = candidates()
    choices = [
        query(replace(PHONE, dist=dist, trim=t, gap=g), xy=xy)
        for xy in (1.0, 1.5)
        for t in (0.08, 0.15, 0.20, 0.25, 0.30, 0.35)
        for dist in (205.0, 208.0, 210.0, 215.0)
        for g in (2.0, 3.0, 6.0)
    ]
    table("clear", choices)
    check = verify(PHONE)
    data = query(PHONE)
    assert data["r"] > 0.71
    print(summary, data, check)
    save("clear", dict(main=data, cases=choices, grids=summary, test=check))


if __name__ == "__main__":
    main()
