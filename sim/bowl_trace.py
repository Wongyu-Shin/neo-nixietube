"""Geometry from the curved PDMS sequence (Chen & Lee, S3).

Our unit of observation is an image-plane pixel center. Radii are converted
only under the additional assumption that the published curvature is that
of the visible inner face of the arc.
"""

from dataclasses import dataclass
import numpy as np
from scipy.optimize import least_squares
from scipy.ndimage import gaussian_filter
from .bowl_sources import frames, check_clock, time_ms
from .bowl_controls import intervals

KAPPA = 0.3  # nominal wall curvature in mm^-1
ANGLE = np.arange(-88, 88.05, 0.2)
CUTS = [(30, 202), (40, 190), (52, 176)]


@dataclass(frozen=True)
class Arc:
    x: float
    y: float
    radius: float
    rms: float
    maximum: float

    @property
    def origin(self):
        return np.array([self.x, self.y])

    @property
    def ppm(self):
        return self.radius * KAPPA


def load(root):
    a = np.stack([f[..., 1].copy() for f in frames(root, 93)])
    clock = check_clock(a, 93)
    bg = a[:13].mean(axis=0)
    # No drop has reached the lower part of the frame. Source is absent later.
    bg[106:222, 115:395] = a[65:70, 106:222, 115:395].mean(axis=0)
    return a, bg, clock


def fit_wall(bg, min_x=200, max_x=765):
    x = np.arange(min_x, max_x)
    grad = -np.gradient(gaussian_filter(bg, (2, 3)), axis=0)
    # Wide search band around the high-contrast inner edge, before fitting a circle.
    seed = 651 - 407 * (1 - np.sqrt(1 - ((x - 496) / 347) ** 2))
    y = []
    for j, v in zip(x, seed):
        lo = int(max(206, v - 65))
        hi = int(min(677, v + 66))
        y.append(lo + np.argmax(grad[lo:hi, j]))
    fit = least_squares(
        lambda z: np.hypot(x - z[0], y - z[1]) - z[2], [495, 340, 306], loss="soft_l1"
    )
    return Arc(*fit.x, np.sqrt(np.mean(fit.fun**2)), np.max(abs(fit.fun)))


def edge(bg, f, wall, cut=40, ceiling=190):
    import cv2

    m = (bg[108:690] - f[108:690] > cut) & (f[108:690] < ceiling)
    n, labels, s, p = cv2.connectedComponentsWithStats(m.astype("uint8"))
    if n < 2:
        raise ValueError("Missing foreground")
    j = 1 + s[1:, -1].argmax()
    q = max(
        cv2.findContours(
            (labels == j).astype("uint8"), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE
        )[0],
        key=cv2.contourArea,
    )[:, 0]
    q[:, 1] += 108
    u, v = q.T
    pick = (v > 111) & (bg[v, u] > 196)

    def er(z):
        return np.hypot(u[pick] - z[0], v[pick] - z[1]) - z[2]

    fit = least_squares(
        er,
        [p[j, 0], p[j, 1] + 108, 101],
        bounds=([-100, -200, 89], [1024, 900, 114]),
        loss="soft_l1",
        f_scale=2.3,
    )
    return (
        q - wall.origin,
        fit.x[:2] - wall.origin,
        fit.x[2],
        np.sqrt(np.mean(fit.fun**2)),
        p[j] + [0, 108] - wall.origin,
    )


def heel(d, wall, depth=6, cut=40):
    import cv2

    v = wall.radius - depth + np.arange(-1, 2)
    angle = np.radians(ANGLE)
    x = wall.x + v[:, None] * np.sin(angle)
    y = wall.y + v[:, None] * np.cos(angle)
    mask = cv2.remap(d, x.astype("f"), y.astype("f"), cv2.INTER_LINEAR).mean(0) > cut
    runs = intervals(mask)
    if not len(runs):
        return None
    lo, hi = runs[np.argmax(np.diff(runs, axis=1))]
    return ANGLE[[lo, hi - 1]]


def angle(point):
    return np.degrees(np.arctan2(*np.asarray(point).T))


def support(q, wall, limits):
    """Restrict the reconstructed contour to the inside of the trough.

    Close the invisible last strip with the measured near-wall interval.
    The chord approximation lies inside a circle. Clip the other points to
    that circle. This operation does not establish microscopic contact.
    """
    import cv2

    q = q * (wall.radius / np.maximum(wall.radius, np.linalg.norm(q, axis=1)))[:, None]
    if limits is not None:
        a = np.radians(np.linspace(*limits, 57))
        q = np.vstack((q, wall.radius * np.column_stack([np.sin(a), np.cos(a)])))
    idx = cv2.convexHull(q.astype(np.float32), returnPoints=False).ravel()
    return q[idx]


def chords(hull, alpha, n=81):
    """Slice a convex hull into elliptical sections normal to the tangent."""
    t = np.radians(alpha)
    axes = np.array([[np.cos(t), np.sin(t)], [-np.sin(t), np.cos(t)]])
    u, v = (hull @ axes).T
    # Cosine distribution, high resolution at tips. Every retained wall chord
    # is on or inside the circle, including between adjacent stations.
    j, k = np.argmin(u), np.argmax(u)
    w = np.arange(j, j + len(u) + 1) % len(u)
    p = np.flatnonzero(w == k)[0]
    s = u[j] + (u[k] - u[j]) * 0.5 * (1 - np.cos(np.linspace(0, np.pi, n)))
    lines = []
    for ix in (w[: p + 1], w[p:][::-1]):
        lines.append(np.interp(s, u[ix], v[ix]))
    h = np.mean(lines, axis=0)
    r = abs(lines[0] - lines[1]) * 0.5
    r[0] = r[-1] = 0.0
    area = np.pi * r**2
    volume = np.trapezoid(area, s)
    center = np.array([np.trapezoid(c * area, s) / volume for c in (s, h)]) @ axes.T
    return np.stack((s, h, r), axis=1), center, volume


def extract(a, bg, wall, cut, ceiling, depth=6):
    out = []
    for i, f in enumerate(a):
        q, z, r, err, p = edge(bg, f, wall, cut, ceiling)
        ray = heel(bg - f, wall, depth, cut) if i >= 26 else None
        single = dict(
            i=i,
            ms=time_ms(93, i),
            x=z[0],
            y=z[1],
            axis=angle(z),
            r=r,
            rms=err,
            cx=p[0],
            cy=p[1],
            plane=angle(p),
            foot=ray,
        )
        if i >= 24:
            hull = support(q, wall, ray)
            base = angle(z) if i >= 27 else 0.0
            profile, com, volume = chords(hull, base)
            _, hcom, hvol = chords(hull, 0)
            single.update(
                section=base,
                profile=profile,
                volume=volume,
                mid=com,
                phi=angle(com),
                length=np.linalg.norm(com),
                horizontal=angle(hcom),
                hvol=hvol,
            )
        out.append(single)
    return out
