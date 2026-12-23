"""A 4 mm moving metal surface, viewed through two refracting walls and a singlet.

Integrate projected area of front-facing mesh triangles on the unit sphere.
For a locally non-convex surface these are angular areas counted with multiplicity.
Clipped area denotes loss of the direct path through the oil window, not opacity.
"""

from functools import lru_cache
import json
import numpy as np
from scipy.spatial import ConvexHull
from .loupe_rays import layers, Lens, solve, flat, unit, norm, dot
from .loupe_eye import Observer, AM
from .transit_run import WEB, BIN


@lru_cache(maxsize=1)
def data():
    a = json.loads((WEB / "transit-poses.json").read_text())
    r = np.fromfile(BIN / "transit.bin", "<f4").astype(float).reshape(-1, 241, 2)
    i = len(a["held"]["series"])
    return {k: (np.asarray(a[k]["series"]), r[:i] if k == "held" else r[i:]) for k in a}


def profile(t, tag="held"):
    h, r = data()[tag]
    if t < 0 or t > h[-1, 0] + 1.0e-6:
        raise ValueError("motion time")
    j = np.clip(np.searchsorted(h[:, 0], t), 1, len(h) - 1)
    w = (t - h[j - 1, 0]) / (h[j, 0] - h[j - 1, 0])
    return r[j - 1] * (1 - w) + r[j] * w


def surface(rz, az=80):
    r, z = rz.T
    a = 2 * np.pi * np.arange(az) / az
    x = r[:, None] * np.cos(a)
    v = np.broadcast_to(4.5 - z[:, None], x.shape)
    t = 7 + r[:, None] * np.sin(a)
    return np.stack([x, v], axis=-1).reshape(-1, 2), t.ravel()


@lru_cache(maxsize=8)
def triangles(n, az):
    a = np.arange((n - 1) * az)
    b = a + (1 - az * (a % az == az - 1))
    return np.stack([np.r_[a, b], np.r_[a + az, a + az], np.r_[b, b + az]], axis=-1)


def clipped(margins):
    a, b, c = np.sort(margins, axis=-1).T
    low_high = c - a
    ok = (c >= 0).astype(float)
    mix = (a < 0) & (c >= 0)
    plus = mix & (b < 0)
    minus = mix & ~plus
    ok[plus] = c[plus] ** 2 / (low_high[plus] * (c - b)[plus])
    ok[minus] = 1 - a[minus] ** 2 / (low_high[minus] * (b - a)[minus])
    return ok


def stops(result, lens, gap, lift):
    """Conservative clearance at the nominal lamp and baffle dimensions."""
    x = result["x"]
    u = result["slope"]
    xy = result["outer"]
    v = result["channel"]
    glass, _, _ = layers(unit(flat(v)))
    # Guard front and two masks on the air side of the guard.
    air = xy - lens.guard * (glass - v)
    frame = xy - 0.53 * v - [0.0, lift]
    y = lens.thick + lens.separation(gap)
    gate = air - (y - 21.55) * v - [0.0, lift]

    def r(t):
        return norm(air - (y - t) * v - [0.0, lift])

    return np.minimum.reduce(
        [
            result["margin"],
            23.0 - norm(x + 2.5 * u),
            23.0 - norm(result["first"]),
            23.0 - norm(result["second"]),
            23.0 - norm(air - (y - 5.8) * v),
            15.6 - abs(gate[..., 0]),
            14.0 - abs(gate[..., 1]),
            14.17 - r(45.44),
            14.17 - r(47.47),
            14.97 - r(y - 4.23),
            10.85 - np.abs(frame[..., 0]),
            5.60 - np.abs(frame[..., 1]),
        ]
    )


def through(rz, eye, D, gap, lens=Lens(), az=80, need_hull=False, lift=0.0):
    if az < 8:
        raise ValueError("azimuth count")
    xy, t = surface(rz, az)
    result = solve(xy + [0.0, lift], eye, D, gap, lens, oil=t)
    inner = result["inner"]
    result["window"] = np.minimum(
        10 - np.abs(inner[:, 0]), 4.5 - np.abs(inner[:, 1] - lift)
    )
    if not result["resolved"].all():
        raise ValueError("multiple or unresolved images")
    screen = result["x"]
    ids = triangles(len(rz), az)
    a, b, c = unit(flat(result["slope"]))[ids].transpose(1, 0, 2)
    num = dot(a, np.cross(b, c))
    den = 1 + dot(a, b) + dot(b, c) + dot(c, a)
    omega = 2 * np.arctan2(num, den)
    closure = abs(np.sum(omega))
    pos = np.maximum(omega, 0.0)
    solid = pos.sum()
    visible = np.minimum(result["margin"], result["window"])
    ok = clipped(visible[ids])
    centre = screen[ids].mean(axis=1)
    seen = pos * ok
    fraction = seen.sum() / solid
    mount = stops(result, lens, gap, lift)
    flat_ok = clipped(np.minimum(mount, result["window"] - 0.085)[ids])
    conservative = float(pos @ flat_ok) / solid
    observed = (centre.T @ seen) / np.maximum(1.0e-18, seen.sum())
    ax = np.arctan(result["slope"])
    x, y = np.ptp(ax, axis=0)
    obj = dict(
        area=solid * 1.0e6,
        clear=fraction,
        delta=closure / solid,
        flatClear=conservative,
        mount=mount.min(),
        lens=float(result["margin"].min()),
        wall=float(result["window"].min()),
        left=float(screen[:, 0].min()),
        right=float(screen[:, 0].max()),
        low=float(screen[:, 1].min()),
        high=float(screen[:, 1].max()),
        cx=float(observed[0]),
        cy=float(observed[1]),
        w=x * AM,
        h=y * AM,
        control=2 * D * np.tan(x / 2),
        vertical=2 * D * np.tan(y / 2),
        miss=result["miss"].max(),
    )
    if need_hull:
        top, bot = ConvexHull(screen), ConvexHull(screen[visible >= 0])
        obj["rim"] = screen[top.vertices]
        obj["seen"] = screen[visible >= 0][bot.vertices]
    return obj


def sample(
    tag, ms, gap=44.0, lens=Lens(), obs=Observer(), az=80, stride=2, need_hull=False
):
    drop = profile(ms, tag)[::stride]
    return [
        through(drop, eye, obs.distance, gap, lens, az, need_hull) for eye in obs.pair()
    ]
