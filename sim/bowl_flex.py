"""Image degradation of a printed target photographed through two bent sheets.

The mirror faces intersect at the line between their lower edges in the
nominal fixture. Reflecting area starts trim mm from either edge. The
actual midpoints may be displaced relative to the two ends. No cell,
window, illumination mask, or fluid enters this paper-test calculation.
"""

import numpy as np

from .bowl_aperture import steer, disk
from .bowl_gloss import ANGLES, layout, three, jones, powers, dot, direction


def crossings(const, lin, quad):
    # Smallest nonnegative root at which clear space gives way to solid.
    disc = lin * lin - 4 * quad * const
    s = np.sqrt(np.maximum(disc, 0))
    out = np.full_like(lin, np.inf)
    good = (disc > 0) & (const >= -1e-9)
    a = good & (lin < 0.0)
    np.divide(2 * np.maximum(0.0, const), -lin + s, out=out, where=a)
    np.divide(-lin - s, 2 * quad, out=out, where=good & ~a & (quad < 0.0))
    return out


def paper(m, targets, open_error=0.0, bend=(0.0, 0.0), index=1.49):
    if m.cover != 0:
        raise ValueError("Paper lies in open air")
    u = np.radians(30.0 + open_error / 2)
    c, s = np.cos(u), np.sin(u)
    edges = np.array([[-c, s], [c, s]])
    along = np.array([[s, c], [-s, c]])
    curved = 4 * np.asarray(bend) / m.long**2
    d = steer(m, targets)
    p = m.viewer + (m.dist - m.near) * d
    rem = np.full(len(d), m.long, dtype=float)
    k = three(d)
    e = direction(np.column_stack((k[:, 2], np.zeros(len(k)), -k[:, 0])))
    E = np.stack((e, np.cross(k, e)), axis=1)
    valid = (np.min(p @ edges.T, axis=1) >= -1.0e-9) & (p[:, 1] <= m.width * c)
    hits = np.zeros(len(d), int)
    for _ in range(16):
        old = m.long - rem
        const = p @ edges.T - old[:, None] * rem[:, None] * curved
        lin = d @ edges.T - (m.long - 2 * old[:, None]) * curved
        lengths = crossings(const, lin, curved)
        who = lengths.argmin(1)
        first = lengths.min(1)
        advance = np.minimum(rem, first)
        p += advance[:, None] * d
        rem = np.maximum(0.0, rem - advance)
        valid &= p[:, 1] < m.width * c
        i = np.flatnonzero(valid & (rem > 1.0e-8))
        if not len(i):
            break
        a = who[i]
        z = dot(p[i], along[a])
        valid[i] &= (z >= m.trim) & (z <= m.width - m.trim)
        normal = direction(
            np.column_stack((edges[a], curved[a] * (m.long - 2 * rem[i])))
        )
        k[i], E[i], _ = jones(k[i], normal, E[i], index)
        d[i] = k[i, :2] / k[i, 2, None]
        hits[i] += 1
    else:
        # rays along the edge of a bent sheet may be trapped
        valid &= rem < 1.0e-8
    return p + m.gap * d, hits, valid, powers(E)[0]


def sharpness(m, source, error, bend, index=1.49):
    shape, target, original, bore = source
    landing, hits, valid, intensity = paper(m, target, error, bend, index)
    # The background is a uniform white card with one black spot.
    center = bore - np.array([0.0, 2.36])
    # Radius of largest interior patch evaluated is 0.8, actual paper dot radius 1.075.
    accept = valid & (np.linalg.norm(landing - center, axis=1) < 1.075)
    error_mm = np.linalg.norm(landing - original, axis=1)
    good = accept & (error_mm <= 0.10)
    dims = shape
    light = (intensity * accept).reshape(dims).mean(2)
    retain = accept.reshape(dims).mean(2)
    exact = good.reshape(dims).mean(2)
    sel = valid & (hits > 0)
    return dict(
        angle=error,
        right=bend[0],
        left=bend[1],
        dark=light.min(),
        mark=retain.min(),
        sharp=exact.min(),
        p95=np.quantile(error_mm[sel], 0.95) if sel.any() else None,
        mean=light.mean(),
        profile=light,
    )


def paper_series(m, level, angles=ANGLES):
    source = layout(m, angles, disk(level))
    for error in [-2.0, -1.0, -0.5, -0.25, 0.0, 0.25, 0.5, 1.0, 2.0]:
        for bow in (0.0, 0.025, 0.05, 0.10, 0.15, 0.20, 0.30, 0.50):
            for right in (1.0, -1.0) if bow else (1.0,):
                for left in (1.0, 0.0, -1.0) if bow else (1.0,):
                    row = sharpness(m, source, error, (bow * right, bow * left))
                    row.pop("profile")
                    yield row
