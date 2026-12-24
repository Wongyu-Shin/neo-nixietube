"""A six-centre inclinometer from two mirrors and one flat mark.

Use determinant cross ratios of ordered pencils. Only the intersections
of true projected points are constrained. A segmented blob centre can
systematically miss the image of the true centre.
"""

import numpy as np
from .bowl_aperture import Mirrors, HEIGHT, position, copies
from .bowl_report import save, table


def projected(xy):
    # Axial image plane in design mm, translated/rotated to a consistent
    # winding. Both winding directions yield the same unsigned angle.
    return xy @ copies()[[0, 1, 4, 3, 2, 5]]


def median_sign(a):
    return np.median(a, axis=-1)


def areas(pts, j, k, last, bound):
    a = pts[..., j, :]
    b = pts[..., k, :]
    c = pts[..., last, :]
    u = b - a
    v = c - a
    size = abs(u[..., 0] * v[..., 1] - u[..., 1] * v[..., 0])
    delta = (
        bound * sum(np.linalg.norm(x, axis=-1) for x in (u, v, u - v)) + 3 * bound**2
    )
    return size, np.maximum(0, size - delta), size + delta


def pivot(u):
    return np.degrees(np.arcsin(np.sqrt(0.75 * np.clip(u, 0, 1))))


def angle(pts, bound=0.0):
    """Bound |gamma| and estimate it in degrees. Input must be cyclic."""
    est = []
    lo = []
    hi = []
    for i in range(6):
        a, b, c, d, e, f = (np.arange(6) + i) % 6
        for k in (e, f):
            r, s, t, u = [
                areas(pts, k, h, j, bound) for h, j in ((a, b), (c, d), (a, c), (b, d))
            ]
            with np.errstate(divide="ignore", invalid="ignore"):
                q = r[0] * s[0] / (t[0] * u[0])
                lower = r[1] * s[1] / (t[2] * u[2])
                upper = r[2] * s[2] / (t[1] * u[1])
            even = i % 2 == 0
            est.append((pivot(q) - 30) * (-1 if even else 1))
            lo.append(30 - pivot(upper) if even else pivot(lower) - 30)
            hi.append(30 - pivot(lower) if even else pivot(upper) - 30)
            hi[-1] = np.where(lower > 1 + 1.0e-12, -100.0, hi[-1])
    values = np.stack(est, -1)
    a = np.max(lo, axis=0)
    b = np.min(hi, axis=0)
    return (
        abs(median_sign(values)),
        np.maximum(0.0, np.maximum(a, -b)),
        np.maximum(abs(a), abs(b)),
        a <= b + 1e-10,
        np.ptp(values, axis=-1),
    )


def phase(theta, gamma, ratio=Mirrors().apex / HEIGHT):
    g = np.radians(gamma)
    return gamma + np.degrees(
        np.arcsin(np.clip(np.sin(np.radians(theta) - g) - ratio * np.sin(g), -1.0, 1.0))
    )


def direct(pts):
    edges = np.linalg.norm(pts - np.roll(pts, 1, axis=-2), axis=-1)
    a = edges[..., ::2].mean(-1)
    b = edges[..., 1::2].mean(-1)
    return np.degrees(np.arctan2(abs(a - b), np.sqrt(3.0) * (a + b)))


def experiment(n=8192, seed=34143):
    rng = np.random.default_rng(seed)
    # These are planar chart homographies, intentionally stronger than the
    # weak perspective change of an aligned on-axis camera. All coordinates
    # lie on the same side of the line at infinity.
    t = rng.uniform(0, 2 * np.pi, n)
    c = np.cos(t)
    s = np.sin(t)
    scale = rng.uniform(28.0, 60.0, (n, 1, 1))
    rot = np.array([[c, -s], [s, c]]).transpose(2, 0, 1)
    dist = rng.uniform(0.6, 1, n)
    slope = rng.uniform(-0.073, 0.073, (n, 1, 2))
    phi = rng.uniform(0, 2 * np.pi, (n, 6))
    clicks = np.stack((np.cos(phi), np.sin(phi)), axis=-1) * np.sqrt(
        rng.uniform(0.0, 1.0, (n, 6, 1))
    )
    summary = []
    for theta, beta in [
        (15.0, 0.0),
        (20.0, 8.0),
        (25.0, 17.4),
        (25.0, 25.0),
        (30.0, 17.4),
    ]:
        z = projected(position(Mirrors(), theta, lag=beta)[1])
        local = z @ rot
        denom = 1 + np.sum(local * slope, -1, keepdims=True)
        assert denom.min() > 0.50
        plane = local / denom
        plane[..., 1] *= dist[:, None]
        for noise in (0.0, 0.5, 1.0, 2.0, 4.0):
            y = scale * plane + clicks * noise
            nominal, low, high, valid, residual = angle(y, noise)
            truth = np.degrees(np.arctan2(*z[0]))
            assert np.all(valid & (low <= truth + 1.0e-8) & (high >= truth - 1.0e-8))
            a = np.maximum(0.0, phase(theta, high))
            b = np.minimum(theta, phase(theta, low))
            width = b - a
            assert width.min() >= -1e-8 and np.all(
                (a <= beta + 1e-7) & (b >= beta - 1e-7)
            )
            err = abs(phase(theta, nominal) - beta)
            baseline = abs(phase(theta, direct(y)) - beta)
            summary.append(
                dict(
                    theta=theta,
                    beta=beta,
                    pixels=noise,
                    n=n,
                    maxerr=err.max(),
                    p95=np.quantile(err, 0.95),
                    direct=np.quantile(baseline, 0.95),
                    width=np.quantile(width, 0.95),
                    median=np.median(width),
                    spread=np.quantile(residual, 0.95),
                )
            )
    return summary


def main():
    rows = experiment()
    table("centres", rows)
    save("centres", dict(errors=rows))
    print("Tested", len(rows), "pose and click settings.")


if __name__ == "__main__":
    main()
