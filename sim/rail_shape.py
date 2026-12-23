"""Sample the optimised capillary surface for measurements and rendering."""

import numpy as np
from scipy.signal import resample
from .rail_cap import radial


def surface(g, z, n=96, m=320):
    """Interpolate the Cartesian geometry of the solved quadrature surface."""
    x = g.map(z)[0]
    return resample(radial(g.s, x)(np.linspace(0, 1, n + 1)), m, axis=1) + [0, 0, g.h]


def footprint(g, z, m=384):
    return resample(g.dir * z[0, :, None], m, axis=0)


def measures(g, z):
    x = surface(g, z, 128, 384)
    s = footprint(g, z, 768)[:, 0]
    # Total variation of arc across both closed boundaries / 2.
    swept = np.sum(abs(s - np.roll(s, 1)))
    return dict(
        top=x[..., 2].max(),
        bottom=x[..., 2].min(),
        span=2 * x[..., 0].max(),
        long=np.ptp(x[..., 1]),
        swept=swept,
        turns=swept / (2 * np.ptp(s)),
        clear=np.min(np.hypot(x[..., 0] - g.c, x[..., 2])) - g.a,
    )


def trace(g, z, step=2):
    # Points from the upper seam at x=0 to contact on the outside,
    # and from contact on the inside to x=0 at bottom.
    x = surface(g, z, 48, 192)
    b = footprint(g, z, 96)
    return dict(
        outer=x[::-step, 0, ::2].round(5).tolist(),
        inner=x[::step, 96, ::2].round(5).tolist(),
        side=x[-1, :, 1:].round(5).tolist(),
        border=b.round(5).tolist(),
        phi=g.phi,
    )


def shell(g, z, n=26, m=96, k=10):
    """Watertight, outward oriented mesh including the two wet patches.
    Merge the reflection seam, keep the contact edges as separate normals
    when exporting the object. The cylinder cap uses the unrolled footprint.
    """
    x = surface(g, z, n, m)
    b = footprint(g, z, m)
    pts = []
    tri = []

    def ring(v):
        indices = np.arange(len(v)) + len(pts)
        pts.extend(v)
        return indices

    rim = x[-1]
    rim[:, 0] = 0.0
    seam = ring(rim)
    for flip in (1, -1):
        q = np.array([flip, 1, 1])
        faces = []

        def layer(a, b):
            for i in range(m):
                j = (i + 1) % m
                faces.extend(([a[i], a[j], b[j]], [a[i], b[j], b[i]]))

        band = [ring(r * q) for r in x[:-1]] + [seam]
        for i in range(n):
            layer(band[i], band[i + 1])
        last = band[0]
        for r in range(k - 1, 0, -1):
            s, y = b.T * r / k
            phi = g.phi + s / g.a
            row = ring(
                q * np.column_stack([g.c + g.a * np.sin(phi), y, g.a * np.cos(phi)])
            )
            layer(row, last)
            last = row
        centre = ring(
            [q * np.array([g.c + g.a * np.sin(g.phi), 0.0, g.a * np.cos(g.phi)])]
        )[0]
        for i in range(m):
            faces.append([last[(i + 1) % m], last[i], centre])
        tri.extend(faces if flip == 1 else [row[::-1] for row in faces])
    return np.array(pts), np.array(tri)


def validation(g, z, n=24, m=96, k=10):
    pts, tri = shell(g, z, n, m, k)
    a, b, c = pts[tri].transpose((1, 0, 2))
    v = np.einsum("ij,ij->i", a, np.cross(b, c)) / 6
    vc = (v[:, None] * (a + b + c) / 4).sum(axis=0) / v.sum()
    area = np.sum(np.linalg.norm(np.cross(b - a, c - a), axis=1)) * 0.5
    return dict(
        n=n,
        m=m,
        k=k,
        volume=v.sum(),
        height=vc[2],
        area=area,
        err=v.sum() / g.p.target - 1,
        triangles=len(tri),
    )
