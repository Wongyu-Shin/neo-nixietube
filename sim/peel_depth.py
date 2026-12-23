"""What cannot be inferred from a single view of a liquid bridge?

Integrate a stack of offset elliptical sections. The front orthographic
silhouette is exactly the measured one for every member of the family.
"""

import numpy as np
from .peel_frames import frusta


def elliptic_volume(z, a, b):
    """Axes a and b vary linearly between samples. Product is quadratic."""
    return (
        np.pi
        / 6
        * np.sum(
            np.diff(z)
            * (
                2 * a[1:] * b[1:]
                + a[1:] * b[:-1]
                + a[:-1] * b[1:]
                + 2 * a[:-1] * b[:-1]
            )
        )
    )


def axes(p, volume, tilt):
    if not abs(tilt) < 1 or volume <= 0:
        raise ValueError("Positive volume and |tilt|<1 required.")
    b = p.r * (1 + tilt * (2 * p.z / p.z[-1] - 1))
    return b * volume / elliptic_volume(p.z, p.r, b)


def elliptic(p, b, n=96, quadrature=3):
    """Integrate |partial_phi X cross partial_s X| on each segment (s=0..1).

    X=(x+s*dx + (a+s*da) cos(phi), (b+s*db) sin(phi), z+s*dz).
    """
    if n < 4 or quadrature < 1 or np.any(b < 0):
        raise ValueError("Invalid angular or axial resolution or axis")
    x, z, a = p.x, p.z, p.r
    dx, dz, da, db = (np.diff(t)[:, None] for t in (x, z, a, b))
    phi = np.arange(n) * (2 * np.pi / n)
    c, s = np.cos(phi), np.sin(phi)
    nodes, weights = np.polynomial.legendre.leggauss(quadrature)
    area = 0.0
    for alpha, w in zip((nodes + 1) * 0.5, weights * 0.5):
        u = (a[:-1, None] + alpha * da) * s
        v = (b[:-1, None] + alpha * db) * c
        area += (
            w
            * (2 * np.pi / n)
            * np.sum(
                np.sqrt(
                    (u * dz) ** 2
                    + (v * dz) ** 2
                    + (v * (dx + c * da) + u * db * s) ** 2
                )
            )
        )
    return elliptic_volume(z, a, b), area, np.pi * a[0] * b[0], np.pi * a[-1] * b[-1]


def pair(start, end, mult=1, tilt0=0, tilt1=0, n=96):
    volume = mult * frusta(start)[0]
    shapes = [
        elliptic(p, axes(p, volume, t), n) for p, t in ((start, tilt0), (end, tilt1))
    ]
    (_, f, b, g), (_, F, B, G) = shapes
    return dict(
        depth=mult,
        u=tilt0,
        v=tilt1,
        volume=volume,
        start=f + b,
        end=F + B,
        total=(F + B) / (f + b),
        with_top=(F + B + G) / (f + b + g),
        released=b - B,
        side=F - f,
        need=F + B - f - b,
        top_delta=G - g,
    )


def depth_test(start, end):
    variants = []
    for mult in (0.8, 1.0, 1.2):
        vol = mult * frusta(start)[0]
        a, b = [
            {t: elliptic(p, axes(p, vol, t))[1:] for t in np.arange(-4, 5) * 0.05}
            for p in (start, end)
        ]
        for m, (f, r, g) in a.items():
            for h, (F, R, G) in b.items():
                variants.append(
                    dict(
                        depth=mult,
                        u=m,
                        v=h,
                        volume=vol,
                        total=(F + R) / (f + r),
                        with_top=(F + R + G) / (f + r + g),
                        released=r - R,
                        side=F - f,
                        need=F + R - f - r,
                        top_delta=G - g,
                    )
                )
    return variants
