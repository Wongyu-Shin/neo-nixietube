"""Aperture test for a finite triangular mirror set. All geometry in mm.

Viewer at y=-distance, object at y=0. Trace from eye to a virtual flat
target, through finite first-surface reflectors. Count a ray only if it
ends at its intended point in the actual rear plane. Edge seams absorb.
"""

from dataclasses import dataclass

import numpy as np
from scipy.stats import qmc

C = np.sqrt(0.75)
N = np.array([[-C, 0.5], [C, 0.5], [0.0, -1.0]])
HEIGHT = 2.36
R = 1 / 0.3


@dataclass(frozen=True)
class Mirrors:
    width: float = 26.0
    long: float = 160.0
    gap: float = 6.0
    trim: float = 0.08
    side: float = 0.8
    eye: float = 11.0
    dist: float = 235.0
    apex: float = 4.3
    shift: float = HEIGHT
    cover: float = 1.4  # sum of two plane covers of the same index
    front: float = 1.40
    index: float = 1.49

    @property
    def b(self):
        return np.array([0.0, 0.0, self.width * C])

    @property
    def near(self):
        return self.long + self.gap

    @property
    def viewer(self):
        return np.array([self.side, self.eye])


def copies():
    # In the central rosette the top mirror is not needed. Two other planes
    # meet at 60 degrees. Fold each of the six targets back to the same sector.
    a, b = tuple(np.eye(2) - 2 * np.outer(n, n) for n in N[:2])
    return np.stack([np.eye(2), a, a @ b, a @ b @ a, b @ a, b])


def position(m, deg, pinned=False, lag=0.0):
    """At rest the lower center of the ball is the turning axis of the wheel.
    +deg is clockwise looking from the viewer toward y=0.
    """
    z = np.radians(deg)
    a = np.array([np.sin(z), np.cos(z)])
    center = np.array([0.0, m.apex]) + m.shift * a
    phi = np.radians(np.clip(deg, -lag, lag))
    return center, center - (
        a if pinned else np.array([np.sin(phi), np.cos(phi)])
    ) * HEIGHT


def steer(m, xy):
    eye = m.viewer
    d = (xy - eye) / m.dist
    for _ in range(4):
        r = np.sqrt(m.index**2 + (m.index**2 - 1) * np.sum(d * d, axis=1))
        d = (xy - eye) / (m.dist - m.cover + m.cover / r[:, None])
    return d


def reflect(m, d, bounce=None):
    if m.near >= m.dist:
        raise ValueError("Viewer must be outside tube")
    p = m.viewer + (m.dist - m.near) * d
    rem = np.full(len(d), m.long, dtype=float)
    hits = np.zeros(len(d), dtype=int)
    valid = np.min(p @ N.T + m.b, axis=1) >= -1.0e-10
    for _ in range(14):
        dist = p @ N.T + m.b
        speeds = d @ N.T
        paths = np.full_like(speeds, np.inf)
        np.divide(-dist, speeds, out=paths, where=speeds < -1e-10)
        which = paths.argmin(1)
        first = paths.min(1)
        pick = valid & (first < rem) & (rem > 1.0e-11)
        if not np.any(pick):
            break
        w = which[pick]
        p[pick] += first[pick, None] * d[pick]
        rem[pick] -= first[pick]
        normals = N[w]
        if bounce is not None:
            bounce(
                np.flatnonzero(pick), d[pick], normals, w, p[pick], rem[pick] + m.gap
            )
        d[pick] -= 2 * normals * np.sum(normals * d[pick], axis=1)[:, None]
        hits[pick] += 1
        # Shorten each reflecting edge by trim at both ends.
        q = p[pick] @ N.T + m.b
        q[np.arange(len(w)), w] = np.inf
        valid[pick] &= (q.min(axis=1) > m.trim * C) & (w != 2)  # matte upper closure
    else:
        raise ArithmeticError("Unexpected bounce count")
    edge = p + d * rem[:, None]
    return edge, d, valid, hits


def land(m, xy, bounce=None):
    p, d, valid, hits = reflect(m, steer(m, xy), bounce)
    # Reject rays which would strike the edges of the U-shaped guide mask.
    for y in (5.18, 4.16):
        px, pz = (p + (m.gap - y) * d).T
        valid &= ~(
            (pz >= 2.54)
            & (pz <= 25.86)
            & (abs(px) <= 5.55)
            & ((abs(px) >= 3.39) | (pz >= 8.8))
        )
    # The plane faces of the front cover are parallel to the observation window.
    glass = d / np.sqrt(m.index**2 + (m.index**2 - 1) * np.sum(d * d, axis=1))[:, None]
    exit = p + (m.gap - m.front - m.cover) * d + m.cover * glass
    return exit + m.front * d, exit, valid, hits


def disk(level=10):
    a = qmc.Sobol(2, scramble=False).random_base2(level)
    theta = 2 * np.pi * a[:, 0]
    return np.sqrt(a[:, 1, None]) * np.column_stack([np.cos(theta), np.sin(theta)])


def coverage(m, deg, unit, radius=0.80, pinned=False, lag=0.0):
    center, ball = position(m, deg, pinned, lag)
    targets = ball + unit * radius
    # A central first-surface fold is visible only if the intended object is
    # accessible along the final segment as well as at its image-plane point.
    clones = targets @ copies()
    originals = np.broadcast_to(targets, clones.shape).reshape(-1, 2)
    q, exit, valid, hits = land(m, clones.reshape(-1, 2))
    inside = (
        np.maximum(
            np.linalg.norm(q - center, axis=1), np.linalg.norm(exit - center, axis=1)
        )
        < R
    )
    correct = np.linalg.norm(q - originals, axis=1) < 1e-6
    good = valid & inside & correct
    dims = (6, len(unit))
    counts = good.reshape(dims).mean(1)
    return dict(
        deg=deg,
        profile=counts,
        mean=counts.mean(),
        minimum=counts.min(),
        light=(good * 0.9**hits).reshape(dims).mean(1),
        obstructed=1 - valid.mean(),
        folded=(valid & ~correct).mean(),
        bore=(valid & correct & ~inside).mean(),
    )


def separation(m, deg, lag):
    """Nearest distinct target center in the central folded orbit.
    Assumes the center remains in the primary sector.
    """
    _, ball = position(m, deg, lag=lag)
    return ball[1] - np.sqrt(3) * abs(ball[0])


def meeting(m, lag, d):
    """First intersection of two equivalent circular projections on the
    initial slow pass. No pinning model is fitted to the movie.
    """
    if not np.isclose(m.shift, HEIGHT):
        raise ValueError("Pivot radius must equal the arm")
    v = np.cos(np.radians(60 + lag)) + (d - m.apex) / (2 * HEIGHT)
    if d >= m.apex:
        return 0.0
    return np.degrees(np.arccos(v)) - 60 if v >= -1 else None


def sweep(m, angles, threshold):
    # Quasistatic Coulomb play. Ball center in lab coordinates trails by
    # at most threshold. If contact sticks, phase changes with the wheel.
    phase = 0.0
    old = 0.0
    for deg in angles:
        phase = np.clip(phase + deg - old, -threshold, threshold)
        old = deg
        a = np.radians([deg, phase])
        x = m.shift * np.sin(a[0]) - HEIGHT * np.sin(a[1])
        z = m.apex + m.shift * np.cos(a[0]) - HEIGHT * np.cos(a[1])
        yield dict(deg=deg, lag=phase, x=x, z=z, separation=z - np.sqrt(3) * abs(x))


def acrylic(theta, t, n=1.49, metal=0.90):
    c = np.cos(np.radians(theta))
    sw = np.sin(np.radians(theta))
    h = np.sqrt(n * n - sw * sw)
    front = np.array(
        [((c - h) / (c + h)) ** 2, ((n * n * c - h) / (n * n * c + h)) ** 2]
    )
    once = metal * (1 - front) ** 2
    total = front + once / (1 - metal * front)
    return dict(
        theta=theta,
        t=t,
        first=front.mean(),
        back=once.mean(),
        total=total.mean(),
        slide=2 * t * sw / h,
        split=2 * t * c * sw / h,
    )
