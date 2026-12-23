"""Fold a horizontal viewing path towards a seated viewer.

The rear-silvered glass is unfolded along the front reflecting plane.
The reflected chief line is the +z axis of the lens solver. All slopes,
mirror and sheet footprints are computed in that frame. Distances mm.
"""

from dataclasses import dataclass
import numpy as np

from .loupe_rays import Lens, solve, unit, flat, dot, norm
from .loupe_eye import FIELD, iris


@dataclass(frozen=True)
class Reflector:
    lift: float = 67.0  # deflection, mirror pitch is half this angle
    distance: float = 65.0
    index: float = 1.515
    thick: float = 2.0
    reflectivity: float = 0.88
    gap: float = 44.0

    @property
    def normal(self):
        a = np.deg2rad(self.lift * 0.5)
        return np.array([0.0, np.cos(a), np.sin(a)])

    @property
    def tangent(self):
        a = np.deg2rad(self.lift * 0.5)
        return np.array([0.0, -np.sin(a), np.cos(a)])

    def seat(self, D):
        a = np.deg2rad(self.lift)
        return np.array(
            [
                self.distance + (D - self.distance) * np.cos(a),
                40.0 + (D - self.distance) * np.sin(a),
            ]
        )

    def walk(self, direction, order=1):
        # A round trip in the substrate translates the emergent line
        # parallel to the mirror, but leaves its unfolded slope unchanged.
        c = direction @ self.normal
        tang = direction - c[..., None] * self.normal
        return (
            2 * order * self.thick * tang / np.sqrt(self.index**2 - 1 + c**2)[..., None]
        )


def reflect(obj, eyes, D, mirror, order=1, lens=Lens()):
    raw = solve(obj, eyes, D, mirror.gap, lens)
    if order:
        s = raw["slope"]
        for _ in range(6):
            move = mirror.walk(unit(flat(s)), order)
            offset = move[..., :2] - move[..., 2:] * s
            raw = solve(obj, eyes + offset, D, mirror.gap, lens, guess=raw["x"])
            error = np.max(norm(raw["slope"] - s))
            s = raw["slope"]
            if error < 1.0e-11:
                break
        if error > 1.0e-8:
            raise ArithmeticError("mirror walk")
    v = unit(flat(raw["slope"]))
    c = v @ mirror.normal
    if np.min(c) <= 0 or np.max(c) > 1.0:
        raise ValueError("back of mirror")
    d = np.broadcast_to(np.asarray(D), v.shape[:-1])
    eye = np.concatenate(
        (np.broadcast_to(eyes, v[..., :2].shape), -d[..., None]), axis=-1
    )
    m = np.array([0.0, 0.0, -mirror.distance])
    t = ((m - eye) @ mirror.normal) / c
    front = eye + t[..., None] * v
    back = front + mirror.walk(v, order)
    plate = np.stack((front, back), axis=-2) - m
    footprint = np.stack((plate[..., 0], plate @ mirror.tangent), axis=-1)
    # The sheet is centred 80 mm above the mirror along the reflected
    # optical axis, normal to the chief ray. Unfold to z=-distance-80.
    pol = eyes + (d - mirror.distance - 80.0)[..., None] * raw["slope"]
    if (t <= 0).any() or (back[..., 2] >= -lens.rim).any():
        raise ValueError("mirror collision")
    g = raw["inner"] - [0.0, 2.0]
    delta = raw["x"] - (
        eyes
        + d[..., None] * raw["slope"]
        + (back - front)[..., :2]
        - (back - front)[..., 2:] * raw["slope"]
    )
    return dict(
        **raw,
        order=order,
        axis=v,
        footprint=footprint,
        sheet=pol,
        cos=c,
        port=np.minimum(10.0 - abs(g[..., 0]), 4.5 - abs(g[..., 1])),
        closure=norm(delta),
    )


def energy(ray, m, rotation=0.0, extinction=100.0, pass_p=0.80):
    """Incoherent, initially unpolarized light. The sheet axis lies in
    the central plane of incidence when rotation is zero. R of rear metal
    is a grey scalar. Include the s,p splitting at every glass crossing.
    """
    c = ray["cos"]
    g = np.sqrt(m.index * m.index - 1 + c * c)
    rs = ((c - g) / (c + g)) ** 2
    rp = ((m.index**2 * c - g) / (m.index**2 * c + g)) ** 2
    order = ray["order"]

    def reflection(r):
        if not order:
            return r
        return (1 - r) ** 2 * m.reflectivity * (r * m.reflectivity) ** (order - 1)

    p, s = reflection(rp), reflection(rs)
    v = ray["axis"]
    e = np.deg2rad(rotation)
    axis = np.array([np.sin(e), np.cos(e), 0.0])
    tilt = unit(axis - (v @ axis)[..., None] * v)
    perp = unit(np.cross(v, m.normal))
    a = np.minimum(1.0, dot(tilt, perp) ** 2)
    weight_s = pass_p * (a + (1 - a) / extinction)
    weight_p = pass_p * ((1 - a) + a / extinction)
    return {
        "power": 0.5 * (weight_s * s + weight_p * p),
        "raw": 0.5 * (s + p),
        "s": a,
        "R_s": rs,
        "R_p": rp,
    }


def rays(mirror, D=450.0, ipd=64.0, head=(0.0, 0.0), rim=8, orders=3):
    if rim:
        pupil = iris(4.0, rim)
    else:
        pupil = np.zeros((1, 2))
    # Shape (..., eye, target, pupil, axis)
    pair = np.array([[-0.5, 0.0], [0.5, 0.0]])
    h = np.asarray(head)[..., None, :] + np.asarray(ipd)[..., None, None] * pair
    eye = h[..., None, None, :] + pupil
    obj = (FIELD + [0.0, 2.0])[:, None, :]
    return [
        reflect(obj, eye, np.asarray(D)[..., None, None, None], mirror, k)
        for k in range(orders)
    ]
