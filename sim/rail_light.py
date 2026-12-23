"""Image of a baffled strip on the capillary surface.
Millimetres, X along tracks, observer towards -Y. Orthographic far field.
"""

from dataclasses import dataclass
import numpy as np

from .rail_cap import RAD, Tracks, contract, radial
from .glass_edge import alloy


@dataclass(frozen=True)
class Hood:
    inner: float = 7.75
    glass: float = 1.25
    index: float = 1.51
    rear: float = 24.0
    lip: float = 10.0
    baffle: float = 8.6
    fence: float = 11.0
    lower: float = 10.0
    upper: float = 15.0
    length: float = 90.0
    thick: float = 0.28
    sill: float = 6.40
    centre: float = 7.50
    split: float = 12.50
    blade: float = 0.12
    floor: float = -3.25
    roof: float = 11.25

    @property
    def outer(self):
        return self.inner + self.glass


def loss(c, n):
    kz = np.sqrt(n * n - 1 + c * c)
    s = (c - kz) / (c + kz)
    p = (n * n * c - kz) / (n * n * c + kz)
    return (abs(s) ** 2 + abs(p) ** 2) * 0.5


def patch(g, z, n=160, m=520):
    x, _, _, _, _, _, j, mag, *_ = g.geometry(z)
    # Concentrate samples near the apex without dropping the sides.
    t = (np.arange(m) + 0.5) / m * 2 * np.pi - np.pi
    a = t - 0.82 * np.sin(t)
    da = 2 * np.pi / m * (1 - 0.82 * np.cos(t))
    w = (np.arange(n) + 0.5) / n
    s = w + 0.57 * np.sin(w * np.pi) / np.pi
    ds = (1 + 0.57 * np.cos(w * np.pi)) / n
    phase = a[:, None] - g.t[None, :]
    # Cardinal trigonometric interpolation on an even grid.
    Q = (
        1
        + np.cos(g.m // 2 * phase)
        + 2 * sum(np.cos(i * phase) for i in range(1, g.m // 2))
    ) / g.m

    def interp(q):
        return np.einsum("ab,cbk->cak", Q, radial(g.s, q)(s), optimize=True)

    r = interp(x)
    r = np.stack([r[..., 1], -r[..., 0], r[..., 2] + g.h], axis=-1)
    jac = interp(j)
    size = np.linalg.norm(jac, axis=-1)
    normal = (
        np.stack([jac[..., 1], -jac[..., 0], jac[..., 2]], axis=-1) / size[..., None]
    )
    area = size * ds[:, None] * da

    def pair(v):
        v = v.reshape(-1, 3)
        return np.concatenate([v, v * [1, -1, 1]])

    return pair(r), pair(normal), np.tile(area.ravel(), 2)


def paths(sample, elev=20.0, yaw=0.0, hood=Hood(), wavelength=550.0):
    """Backward from the eye through two plane-parallel windows.
    Keep only reflections from the upper visible branch reaching the rear
    aperture. Emitter and baffles are applied separately from this map.
    """
    h = hood
    xyz, n, area = sample
    c = np.cos(elev * RAD)
    v = np.array([c * np.sin(yaw * RAD), -c * np.cos(yaw * RAD), np.sin(elev * RAD)])
    dot = contract(n, v)
    b = 2 * dot[:, None] * n - v
    valid = (dot > 0) & (b[:, 1] > 0) & (b[:, 2] > 0) & (xyz[:, 2] > 1.0)
    x, y, z = xyz[valid].T
    d = dot[valid]
    p, q, r = b[valid].T
    # Distances along the undeviated unit vector, including lateral walk
    # in each pane. All retained rays rise above the rail tops.
    glass_in = h.glass / np.sqrt(h.index**2 - 1 + v[1] ** 2)
    glass_out = h.glass / np.sqrt(h.index**2 - 1 + q**2)
    to_front = (-h.inner - y) / v[1] + glass_in
    to_back = (h.inner - y) / q + glass_out

    def X(dist):
        return x + p * (to_back + (dist - h.outer) / q)

    def Z(dist):
        return z + r * (to_back + (dist - h.outer) / q)

    ax, az = X(h.rear), Z(h.rear)
    direct = (
        (abs(ax) < h.length) & (az > h.lower) & (az < h.upper) & (Z(h.lip) < h.baffle)
    )
    direct &= (z + v[2] * to_front < h.roof) & (z + r * to_back < h.roof)
    x0, x1 = X(h.fence), ax
    transmission = (1 - loss(-v[1], h.index)) ** 2 * (1 - loss(q[direct], h.index)) ** 2
    metal = loss(d[direct], alloy(wavelength))
    weight = (area[valid][direct] * d[direct]) * metal * transmission
    return np.column_stack(
        [
            x0[direct],
            x1[direct],
            az[direct],
            weight,
            x[direct],
            y[direct],
            z[direct],
            Z(h.lip)[direct],
        ]
    )


def collect(rays, pos=0.0, step=6.0, hood=Hood()):
    u, v = (rays[:, :2] + pos).T
    # Emitters meet at the middle of each absorber, with no septa when
    # step is zero. A segment passes only if both ends lie in one channel.
    clear = (abs(v) < hood.length / 2) & (abs(u) < hood.length / 2)
    if step:
        left = (
            step * np.floor((np.minimum(u, v) + hood.length / 2) / step)
            - hood.length / 2
        )
        # End walls start exactly at ±45. Only the internal partitions
        # remove half their thickness from each neighbouring channel.
        lo = left + np.where(left > -hood.length / 2 + 1e-8, hood.thick / 2, 0.0)
        hi = (
            left
            + step
            - np.where(left + step < hood.length / 2 - 1e-8, hood.thick / 2, 0.0)
        )
        clear &= (np.minimum(u, v) > lo) & (np.maximum(u, v) < hi)
    x, w = v[clear], rays[clear, 3]
    if not len(x):
        return np.zeros(3), 0.0, 0.0, 0.0
    mean = np.average(x, weights=w)
    sd = np.sqrt(np.average((x - pos) ** 2, weights=w))
    fractions = np.histogram(x, bins=[-45, -15, 15, 45], weights=w)[0]
    return fractions, mean, sd, len(w)


def series(rays, step, elev=20.0, yaw=0.0, delta=0.5):
    out = []
    for pos in np.arange(-30.0, 30.0 + delta / 2, delta):
        a, mean, sd, count = collect(rays, pos, step)
        zone = int((pos + 45.0) // 30.0)
        out.append(
            dict(
                step=step,
                elevation=elev,
                yaw=yaw,
                x=pos,
                blue=a[0],
                warm=a[1],
                green=a[2],
                area=a.sum(),
                match=a[zone] / a.sum() if a.sum() > 0 else 0.0,
                centroid=mean,
                rms=sd,
                count=count,
            )
        )
    return out


def evaluate(rows):
    r = rows[0]
    a = np.array([i["area"] for i in rows])
    return dict(
        step=r["step"],
        elevation=r["elevation"],
        yaw=r["yaw"],
        minimum=a.min(),
        peak=a.max(),
        mean=a.mean(),
        ratio=a.max() / a.min(),
        match=np.mean([i["match"] for i in rows]),
        core=min(i["match"] for i in rows if abs(abs(i["x"]) - 15.0) >= 6),
        rms=np.mean([i["rms"] for i in rows]),
    )


def make():
    from .rail_cases import table, save
    from .rail_law import slide

    g = Tracks(n=32, m=88)
    z = g.solve(cycles=8)
    grids = []
    for n in [96, 192, 384, 576]:
        rays = paths(patch(g, z, n, n * 4))
        for step in (0.0, 6.0):
            grids.append(dict(n=n, m=n * 4, **evaluate(series(rays, step, delta=1.0))))
    table("rays", grids)
    sample = patch(g, z, 256, 1024)
    ranks = []
    scans = []
    for elev in [12.0, 20.0, 28.0]:
        for yaw in [-16.0, 0.0, 16.0]:
            rays = paths(sample, elev, yaw)
            for step in (0.0, 2.5, 3.0, 3.75, 5.0, 6.0, 7.5, 10.0, 15.0, 30.0):
                rows = series(rays, step, elev, yaw, delta=0.5)
                ranks.append(evaluate(rows))
                if yaw == 0.0 and elev == 20.0 or step == 6.0:
                    scans.extend(rows)
    table("optics", ranks)
    table("positions", scans)
    # Repeat on the steady wall-law surface. Front (+X) is downhill.
    z, tilt = slide(g, "af", 0.3)
    changed = patch(g, z, 256, 1024)
    checks = []
    for tag, S in [("level", sample), ("moving", changed)]:
        for w in (460.0, 550.0, 630.0):
            for step in (0.0, 6.0):
                checks.append(
                    dict(
                        state=tag,
                        wavelength=w,
                        **evaluate(series(paths(S, wavelength=w), step, delta=1.0)),
                    )
                )
    table("spectrum", checks)
    save(
        "strip",
        dict(
            grid=grids,
            metrics=ranks,
            tilt=tilt,
            checks=checks,
            rows=[
                [
                    row[k]
                    for k in ("step", "x", "blue", "warm", "green", "centroid", "rms")
                ]
                for row in scans
                if row["elevation"] == 20 and row["yaw"] == 0
            ],
        ),
    )
    print("optics", len(ranks), len(scans))


if __name__ == "__main__":
    make()
