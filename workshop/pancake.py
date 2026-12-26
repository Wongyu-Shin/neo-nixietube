"""Centre lines of stacked double pancakes for the open-air fixture.

All coordinates are mm. Two spirals are wound from the middle of one piece
of wire. Their inner transition is smooth and their free ends emerge on the
outside. The three double pancakes are connected in series on the bench.
"""

from math import pi, sin, cos, atan
import numpy as np
from scipy.optimize import brentq
from scipy.spatial import cKDTree

PITCH = 1.10
BASE = 5.60
SKIN = 1.07
RAMP = 0.18
LIFT = 0.32
BEND = 7.0
SEP = 1.35
END = 53.0
FORM = 5.10


def curve(t, a=RAMP, b=LIFT, p=PITCH):
    x = np.abs(t)
    radius = BASE + p * np.where(x >= a, x, (x * x / a + a) / 2.0)
    z = 0.5 * p * np.sin(0.5 * pi * np.clip(t / b, -1.0, 1.0))
    return radius, z


def throat(n):
    # Join the helical portion to two almost parallel tails. A 7 mm
    # centre-line radius rounds the *external* bends.
    def edge(u):
        r = BASE + PITCH * (n - u / (2 * pi))
        slope = pi / 2 - u - atan(PITCH / (2 * pi * r))
        return r, slope

    def miss(u):
        r, v = edge(u)
        return r * sin(u) - BEND * (1 - cos(v)) - SEP

    u = brentq(miss, 0.05, 0.85)
    r, v = edge(u)
    return u, v, r * cos(u) + BEND * sin(v)


def trace(n, res=80, end=END):
    u, v, c = throat(n)
    assert end > c
    stop = n - u / (2 * pi)
    t = np.linspace(-stop, stop, 2 * res * n + 1)
    r, z = curve(t)
    # Local +x will rotate to the front on the lower board.
    p = np.column_stack((r * np.cos(t * 2 * pi), r * np.sin(t * 2 * pi), z))
    a = np.linspace(-v, 0.0, 1 + max(6, round(res * v / (2 * pi))))
    exit = np.column_stack(
        (c + BEND * np.sin(a), -SEP - BEND * (1.0 - np.cos(a)), np.zeros_like(a) + 0.5 * PITCH)
    )
    np.testing.assert_allclose(exit[0], p[-1], atol=1.0e-10)
    straight = np.linspace(c, end, 2 + round((end - c) * res / 55))
    tail = np.vstack(
        (
            exit[1:],
            np.column_stack(
                (
                    straight[1:],
                    -SEP * np.ones(len(straight) - 1),
                    0.5 * PITCH * np.ones(len(straight) - 1),
                )
            ),
        )
    )
    return np.vstack((tail[::-1] * [1.0, -1.0, -1.0], p, tail))


def position(n, upper=False, x=0.0, y=0.0, floor=0.0, res=80, end=END):
    p = trace(n, res, end)
    direction = -1.0 if upper else 1.0
    for j in range(3):
        yield (
            p[:, [1, 0, 2]] * [direction, -direction, 1.0] + [x, y, floor + 1.0 + (1 + 2 * j) * PITCH]
        )


def curvature(line):
    a = np.diff(line, axis=0)
    s = a[:-1]
    t = a[1:]
    den = 2 * np.linalg.norm(np.cross(s, t), axis=1)
    idx = den > 1.0e-13
    return np.min(
        np.linalg.norm(s[idx], axis=1)
        * np.linalg.norm(t[idx], axis=1)
        * np.linalg.norm(s[idx] + t[idx], axis=1)
        / den[idx]
    )


def min_distance(q, *others):
    """Separation of nearby, non-neighbouring segments within and across wires."""
    lines = (q, *others)
    starts = np.vstack([line[:-1] for line in lines])
    ends = np.vstack([line[1:] for line in lines])
    dl = ends - starts
    lengths = np.linalg.norm(dl, axis=1)
    dist = np.cumsum(lengths) - lengths / 2
    if others:
        # Keep both ends of distinct wires in the search even at the join.
        dist += np.repeat(4.0 * np.arange(len(lines)), [len(line) - 1 for line in lines])
    mid = (starts + ends) / 2.0
    # Triangle inequality: a pair closer than one pitch has midpoints
    # at most a pitch plus one maximum segment length apart.
    a, b = cKDTree(mid).query_pairs(PITCH + lengths.max() + 0.05, output_type="ndarray").T
    # Neighbouring points on the same short stretch are not different turns.
    a, b = a[dist[b] - dist[a] > 3.0], b[dist[b] - dist[a] > 3.0]

    def dot(x, y):
        return np.einsum("ij,ij->i", x, y)

    v = dl[a]
    w = dl[b]
    p = starts[a] - starts[b]
    A = dot(v, v)
    B = dot(v, w)
    C = dot(w, w)
    D = dot(v, p)
    E = dot(w, p)
    closest = np.full_like(A, np.inf)
    det = A * C - B * B
    ok = det > 1.0e-12 * A * C
    s = (B * E - C * D) / np.where(ok, det, 1.0)
    t = (A * E - B * D) / np.where(ok, det, 1.0)
    inside = ok & (s >= 0.0) & (s <= 1.0) & (t >= 0.0) & (t <= 1.0)
    closest[inside] = (dot(p, p) + D * s - E * t)[inside]
    for edge in (0.0, 1.0):
        x = p + edge * v - np.clip((E + B * edge) / C, 0.0, 1.0)[:, None] * w
        y = p - edge * w + np.clip((B * edge - D) / A, 0.0, 1.0)[:, None] * v
        closest = np.minimum(closest, np.minimum(dot(x, x), dot(y, y)))
    return np.sqrt(closest.min())


def spread(n, res=256):
    # At any height the nearest *other* double pancake is at least one pitch
    # away vertically. For the same piece, exclude the short local arc.
    q = trace(n, res)
    top = np.hypot(q[:, 0], q[:, 1]).min()
    return dict(
        inner=top - 0.5 * SKIN,
        separation=min(PITCH, min_distance(q)),
        minimumRadius=curvature(q),
        length=np.linalg.norm(np.diff(q, axis=0), axis=1).sum(),
        edge=throat(n)[2],
        tilt=throat(n)[0] * 180 / pi,
    )


def linkage(lower, upper):
    """Neumann integral. Close the pairs at the end of the lead guides."""

    def elements(q):
        line = np.vstack((q, q[0]))
        return (line[1:] + line[:-1]) / 2, np.diff(line, axis=0)

    q, w = elements(upper)
    p, v = elements(lower)
    accum = 0.0
    for k in range(0, len(p), 96):
        diff = p[k : k + 96, None, :] - q
        d = np.sqrt(np.einsum("pqd,pqd->pq", diff, diff))
        accum += (np.einsum("pd,qd->pq", v[k : k + 96], w) / d).sum()
    return 1e-4 * accum  # mm -> m, mu0/(4pi) ≈ 1e-7, H -> uH


def mutual(x, y, height=16.2, res=40, end=END):
    # Three matching double pancakes per coil. Relative heights have
    # multiplicities 1,2,3,2,1. Opposite lead exits on the two decks.
    first = next(position(12, False, x=x, res=res, end=end))
    second = next(position(4, True, x=y, floor=height, res=res, end=end))
    return sum((3 - abs(k)) * linkage(first, second + [0, 0, 2 * k * PITCH]) for k in range(-2, 3))
