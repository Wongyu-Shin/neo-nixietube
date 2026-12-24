"""Four reference marks fixed to the same paper as the observed cross."""

from itertools import product
import numpy as np
from .bowl_clear import LINES, PHONE
from .bowl_aperture import copies, position
from .bowl_report import save, table

# Printed centre, RGB colour, radius in millimetres.
TAGS = (
    (-0.12, 3.0, "#db1531"),
    (1.0, 3.0, "#059540"),
    (-0.55, 5.46, "#059b9b"),
    (1.85, 5.46, "#be0cbe"),
)
RADIUS = 0.15
KNOWN = np.array([q[:2] for q in TAGS])


def clear_mark(center, xy=1.0, drift=0.20):
    # Same unfolded disk estimate as the moving blue cross, specialized
    # to fixed marks and horizontal print registration error.
    m = PHONE
    candidates = np.array(list(product((-1.0, 1.0), repeat=4)))
    eyes = m.viewer + candidates[:, :2] * xy
    d = m.dist + 5 * candidates[:, 2]
    q = center + np.column_stack((drift * candidates[:, 3], np.zeros(len(d))))
    along = np.column_stack((-eyes[:, 1], eyes[:, 0]))
    bound = np.full(len(eyes), np.inf)
    for rot in copies():
        v = q @ rot
        for n in LINES:
            s = np.sign(v @ n)
            assert np.all(s == s[0])
            h = eyes @ n
            bound = np.minimum(bound, (m.near - 0.5) * h / (d - m.near + 0.5) + v @ n)
            bound = np.minimum(
                bound, (m.gap + 0.5) * h * s / (d - m.gap - 0.5) + abs(v @ n)
            )
            bound = np.minimum(bound, abs(v @ n))
            if s[0] < 0:
                g = np.sum(along * v, axis=1)
                if np.any(np.sign(g) != np.sign(g[0])):
                    return 0.0
                normal = np.sign(g[0]) * along + m.trim * n
                bound = np.minimum(
                    bound,
                    (abs(g) - m.trim * (h - v @ n)) / np.linalg.norm(normal, axis=1),
                )
    return bound.min()


def unwarp(points):
    # Project each group of four detected controls back to the flat design.
    # The unknown cross itself supplies the coordinate origin.
    u, v = np.moveaxis(points[..., :4, :] - points[..., 4:5, :], -1, 0)
    x, z = KNOWN.T
    zero = np.zeros_like(u)
    one = np.ones_like(u)
    first = np.stack((u, v, one, zero, zero, zero, -x * u, -x * v), axis=-1)
    last = np.stack((zero, zero, zero, u, v, one, -z * u, -z * v), axis=-1)
    sol = np.linalg.solve(np.concatenate((first, last), axis=-2), np.r_[x, z])
    return sol[..., [2, 5]]


def from_xy(xz, theta):
    t = np.radians(theta)
    x, z = xz[..., 0], xz[..., 1]
    p = PHONE.shift * np.sin(t) - x
    q = PHONE.apex + PHONE.shift * np.cos(t) - z
    return np.degrees(np.arctan2(p, q)), np.hypot(p, q) - PHONE.shift


def compare(n=4096):
    rng = np.random.default_rng(73133)
    hs, ws = rng.uniform(-0.20, 0.20, (2, n, 1, 1, 1))
    rotation = rng.uniform(-np.pi, np.pi, (n, 1, 1, 1))
    c = np.cos(rotation)
    s = np.sin(rotation)
    bias = np.concatenate((hs, ws), axis=-1)
    # Common unknown camera slope and foreshortening.
    slope = rng.uniform(-0.050, 0.050, (n, 1, 1, 2))
    vertical = rng.uniform(0.70, 1, (n, 1, 1, 1))
    noise = rng.normal(size=(n, 6, 5, 2))
    noise = (
        noise
        / np.linalg.norm(noise, axis=-1, keepdims=True)
        * np.sqrt(rng.random((n, 6, 5, 1)))
    )
    rows = []
    for theta, beta in [(30.0, 0.0), (30.0, 17.4), (30.0, 30.0)]:
        point = position(PHONE, theta, lag=beta)[1]
        plane = np.vstack((KNOWN, point))[None, None] + bias
        views = np.einsum(
            "nmki,mij->nmkj", np.broadcast_to(plane, (n, 6, 5, 2)), copies()
        )
        x, z = views[..., :1], views[..., 1:]
        nm = np.concatenate((c * x - s * z, s * x + c * z), axis=-1)
        skin = nm / (1 + np.sum(nm * slope, axis=-1, keepdims=True))
        skin[..., 1:] *= vertical
        for scale in [15.0, 30.0, 49.0]:
            for size in (0.0, 0.25, 0.50, 1.0):
                reading = scale * skin + size * noise
                coords = unwarp(reading)
                phi, r = from_xy(coords, theta)
                err = abs(np.median(phi, axis=1) - beta)
                # No projection errors are introduced by the ideal sheet fan itself.
                if size == 0:
                    assert err.max() < 1.0e-9
                rows.append(
                    dict(
                        angle=theta,
                        beta=beta,
                        n=n,
                        ppm=scale,
                        click=size,
                        p95=np.quantile(err, 0.95),
                        one=np.quantile(abs(phi[:, 0] - beta), 0.95),
                        spread=np.quantile(np.ptp(phi, axis=1), 0.95),
                        radial=np.quantile(abs(r), 0.95),
                    )
                )
    return rows


def main():
    limits = [clear_mark(p) for p in KNOWN]
    assert min(limits) > RADIUS
    rows = compare()
    save(
        "anchor",
        dict(
            controls=KNOWN,
            radius=RADIUS,
            colors=[a[2] for a in TAGS],
            limits=limits,
            rows=rows,
        ),
    )
    table("anchor", rows)
    print("Coverage tolerances", limits)
    print(rows[21])


if __name__ == "__main__":
    main()
