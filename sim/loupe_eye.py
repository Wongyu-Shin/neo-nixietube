"""Finite-pupil image tests for an observer looking at a sealed metal cell.

All angles are incident directions before the first optical surface. Comparing
these does not rely on a camera seeing a prewarped picture on the lens.
"""

from __future__ import annotations
from dataclasses import dataclass
import numpy as np
from .loupe_rays import bare, Lens, WAVE, solve, dot, angle

AM = 60 * 180 / np.pi
FIELD = np.array(
    [
        [0.0, 0.0],
        [2.0, 0.0],
        [-2.0, 0.0],
        [0.0, 2.0],
        [0.0, -2.0],
        [2.25, 3.2],
        [2.25, -3.2],
        [-2.25, 3.2],
        [-2.25, -3.2],
    ]
)


def iris(diameter=4.0, count=8):
    # Centre, rim, no flux weights. This is a geometrical spread test.
    theta = 2 * np.pi * np.arange(count) / count
    return np.r_[
        [[0.0, 0.0]], np.stack([np.cos(theta), np.sin(theta)], axis=1) * diameter / 2
    ]


@dataclass(frozen=True)
class Observer:
    distance: float = 350.0
    ipd: float = 64.0
    x: float = 0.0
    y: float = 0.0
    pupil: float = 4.0

    def pair(self):
        return np.array(
            [[self.x - self.ipd * 0.5, self.y], [self.x + self.ipd * 0.5, self.y]]
        )

    def stops(self, num=8):
        return self.pair()[:, None, :] + iris(self.pupil, num)


def spots(s, ipd, offset):
    """s has dimensions scene, eye, target, pupil, (x,y).

    At zero pupil radius, chief ray intersection is used for the
    vergence reference. Hold that one accommodation for the entire field.
    """
    chief = s[:, :, :, 0, :]
    delta = chief[:, 0] - chief[:, 1]
    inv = delta[..., 0] / ipd
    focus = inv[:, 0]
    walk = s - chief[..., None, :]
    k = -np.sum(dot(walk, offset), axis=-1) / np.sum(dot(offset, offset))
    miss = walk + offset * focus[:, None, None, None, None]
    base = chief[..., None, :] - offset * focus[:, None, None, None, None]
    errors = angle(s, base) * AM
    return dict(
        focus=focus,
        local=k,
        error=errors,
        miss=miss,
        offset=np.abs(delta[..., 1]) * AM,
        axial=inv,
    )


def centre_at(r, lift):
    if lift != 0:
        p = r["inner"]
        r["window"] = np.minimum(
            10.0 - np.abs(p[..., 0]), 4.5 - np.abs(p[..., 1] - lift)
        )
        r["passed"] = r["resolved"] & (r["margin"] >= 0.0) & (r["window"] >= 0.0)


def optics(gaps, lens=Lens(), obs=Observer(), obj=FIELD, n=None, num=8, lift=0.0):
    # one independent pair of pupils per scene, evaluated in parallel.
    D = obs.distance
    g = np.atleast_1d(gaps).astype(float)
    rim = iris(obs.pupil, num)
    point = obs.pair()[:, None, None, :] + rim
    r = solve(
        obj[:, None, :] + [0.0, lift], point, D, g[:, None, None, None], lens, n=n
    )
    centre_at(r, lift)
    s = r["slope"]
    a = spots(s, obs.ipd, rim)

    def worst(x):
        return np.max(x.reshape(len(g), -1), axis=1)

    def low(x):
        return np.min(x.reshape(len(g), -1), axis=1)

    def means(x):
        return x.mean(axis=1)

    sx = s[:, :, :, 0, :]
    h = angle(sx[:, :, 1], sx[:, :, 2])
    v = angle(sx[:, :, 3], sx[:, :, 4])
    # Pupil centre position separation projected onto the front vertex plane.
    diameter = 2 * D * np.tan(h / 2)
    vertical = 2 * D * np.tan(v / 2)
    raw = bare(
        obj[1:3] + [0.0, lift], obs.pair()[:, None, :], D, g[:, None, None], lens
    )
    direct = means(angle(raw[:, :, 0], raw[:, :, 1]))
    margin = low(r["margin"])
    window = low(r["window"])
    secure = np.all(r["passed"].reshape(len(g), -1), axis=1)
    core = np.all(r["passed"][:, :, :5].reshape(len(g), -1), axis=1)
    blur = worst(a["error"])
    centre = worst(a["error"][:, :, :1])
    width = means(diameter)
    height = means(vertical)
    eq = np.divide(1, a["focus"], out=np.full(len(g), np.nan), where=a["focus"] > 0.0)
    out = dict(
        gap=g,
        seen=secure,
        centreSeen=core,
        margin=margin,
        window=window,
        h=width,
        v=height,
        minimum=np.minimum(low(diameter), low(vertical)),
        aspect=worst(np.abs(diameter / np.maximum(1.0e-6, vertical) - 1.0)),
        arc=AM * means(h),
        mag=means(h) / direct,
        virtual=eq - D,
        blur=blur,
        centreBlur=centre,
        radial=worst(np.abs(a["local"] - a["focus"][:, None, None])) * 1000,
        pairError=worst(a["offset"]),
        J=low(r["J"]),
        residual=worst(r["miss"]),
        transmit=low(r["trans"]),
        focal=a["focus"] * 1000,
    )
    return out, r


def shifts(gaps, lens=Lens(), obs=Observer(), obj=FIELD, lift=0.0):
    """C/d/F lens-only chromatic separation, same unknown window and oil indices."""
    g = np.atleast_1d(gaps)
    eye = obs.pair()[:, None, :]
    a, b = [
        solve(obj + [0.0, lift], eye, obs.distance, g[:, None, None], lens, n=WAVE[k])
        for k in ("C", "F")
    ]
    centre_at(a, lift)
    centre_at(b, lift)
    d = AM * angle(a["slope"], b["slope"])
    return d.max(axis=(1, 2)), (a["passed"] & b["passed"]).all(axis=(1, 2))


def mask(
    gaps,
    lens=Lens(),
    distance=350.0,
    max_ipd=68.0,
    dx=8.0,
    dy=6.0,
    pupil=4.0,
    obj=FIELD,
    num=8,
    lift=0.0,
):
    # By symmetry the four corners of a +/-dx, +/-dy offset give the
    # same extrema with this field and pair of pupils.
    obs = Observer(distance, max_ipd, dx, dy, pupil)
    a, r = optics(gaps, lens, obs, obj, num=num, lift=lift)
    color, both = shifts(gaps, lens, obs, obj, lift=lift)
    return {
        **a,
        "chromatic": color,
        "rgb": both,
    }
