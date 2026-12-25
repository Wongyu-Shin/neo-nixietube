"""Trace a bundle back from a camera through both surfaces of a vertical glass tube.

Millimetres, degrees, and nm for the optical film stack. Axis z, camera at
(0,-D,0). Azimuth increases from -y toward +x. This is a measurement model,
not lighting for the product. Optical constants in sim.interface are for EGaIn.
"""

from dataclasses import dataclass, replace
from functools import cached_property
import numpy as np
from scipy.stats import qmc
from scipy.special import ndtri
from sim.interface import Experiment, dielectric


@dataclass(frozen=True)
class Scope:
    outer: float = 11.0
    inner: float = 9.0
    n: float = 1.471
    water: float = 1.332
    pupil: float = 2.8
    camera: float = 190.0
    lamp: float = 55.0
    width: float = 12.0
    height: float = 32.0
    focus: float = -4.0
    leak: float = 0.01
    source: float = 45.0
    analyzer: float = -45.0

    @property
    def wall(self):
        return self.outer - self.inner

    @property
    def aim(self):
        return self.inner + 0.35 * self.wall

    def polar(self, b):
        d, h, a, g, i, t = np.arcsin(
            b
            / np.array(
                [
                    self.camera,
                    self.lamp,
                    self.outer,
                    self.n * self.outer,
                    self.n * self.inner,
                    self.water * self.inner,
                ]
            )
        )
        alpha = a - d
        gap = i - g
        front = 2 * a - d - h
        light = front + 2 * gap
        return np.rad2deg(
            [
                alpha,
                alpha + gap,
                alpha + 2 * gap,
                front,
                light,
                front + 4 * gap,
                light + np.pi - 2 * t,
                i,
            ]
        )

    @cached_property
    def beta(self):
        return float(self.polar(self.aim)[4])


def xy(angle):
    """Unit radial vector pointing to a lamp with azimuth angle."""
    a = np.radians(angle)
    return np.array([np.sin(a), -np.cos(a), 0.0])


UP = np.array([0.0, 0.0, 1.0])
RIGHT = np.array([1.0, 0.0, 0.0])


def dot(a, b):
    return np.sum(a * b, axis=-1)


def unit(v):
    return v / np.sqrt(dot(v, v))[..., None]


def prism(p, v, r, going_out=False):
    """Forward intersection and normal pointing against the incident direction."""
    a = dot(v[:, :2], v[:, :2])
    u = dot(p[:, :2], v[:, :2])
    c = dot(p[:, :2], p[:, :2]) - r * r
    disc = u * u - a * c
    ok = disc > 0
    t = (-u + (1 if going_out else -1) * np.sqrt(np.maximum(disc, 0))) / a
    hit = p + v * t[:, None]
    normal = unit(hit * np.array([1.0, 1.0, 0.0])) * (-1 if going_out else 1)
    return hit, normal, ok & (t > 0)


def fresnel(a, b, cosine):
    u = a * cosine
    z = np.sqrt(b * b - a * a * (1 - cosine * cosine) + 0j)
    return (u - z) / (u + z), (b * b * u - a * a * z) / (b * b * u + a * a * z)


def film(gap, angle, pol, wavelength, exp):
    """Reflect the tangential E field off glass / gap / oxide / metal.

    Propagate admittances towards the camera. Evaluating sin(kd*z)/z
    with sinc keeps the critical ray (z=0 in the gap) regular for s and p.
    """
    q2 = exp.glass**2 * np.sin(np.deg2rad(angle)) ** 2

    def admittance(e):
        z = np.sqrt(e - q2 + 0j)
        return z if pol == "s" else e / z

    Y = admittance(dielectric(wavelength, exp))
    for e, d in ((exp.oxide**2, exp.thickness), (exp.medium**2, gap)):
        z2 = e - q2
        phase = 2 * np.pi * d / wavelength
        a = phase * np.sqrt(z2 + 0j)
        c = np.cos(a)
        factor = -1j * phase * np.sinc(a / np.pi)
        # Off-diagonal elements multiplied by this common factor.
        u, v = (1.0, z2) if pol == "s" else (z2 / e, e)
        Y = (v * factor + c * Y) / (c + u * factor * Y)
    y0 = admittance(exp.glass**2)
    return (y0 - Y) / (y0 + Y)


def axis(v, deg, side):
    t = np.deg2rad(deg)
    raw = UP * np.cos(t) + np.sin(t) * side
    return unit(raw - dot(v, raw)[:, None] * v)


@dataclass
class Beam:
    p: np.ndarray
    v: np.ndarray
    field: np.ndarray
    valid: np.ndarray

    def bounce(self, r, a, b, reflection=False, out=False, metal=None):
        hit, n, ok = prism(self.p, self.v, r, out)
        ci = np.clip(-dot(self.v, n), 0.0, 1.0)
        if reflection:
            v = self.v + 2 * ci[:, None] * n
        else:
            k = 1 - (a / b) ** 2 * (1 - ci**2)
            ok &= k > 0
            v = self.v * (a / b) + (a / b * ci - np.sqrt(np.maximum(k, 0)))[:, None] * n
        v = unit(v)
        if metal is not None:
            gap, w, x = metal
            angle = np.rad2deg(np.arccos(ci))
            # The film solver returns tangential fields. p reverses its
            # tangential component on reflection in the travelling basis.
            rs = film(gap, angle, "s", w, x)
            rp = -film(gap, angle, "p", w, x)
        else:
            rs, rp = fresnel(a, b, ci)
            if not reflection:
                rs = np.sqrt(np.maximum(0.0, 1 - abs(rs) ** 2))
                rp = np.sqrt(np.maximum(0.0, 1 - abs(rp) ** 2))
        direction = np.cross(n, self.v)
        # At normal incidence both tangential components are equivalent.
        along = dot(direction, direction) < 1.0e-24
        if np.any(along):
            direction[along] = np.cross(RIGHT, self.v[along])
        s = unit(direction)
        p_in = np.cross(self.v, s)
        p_out = np.cross(v, s)
        f = dot(self.field, s[:, None, :]) * rs[:, None]
        g = dot(self.field, p_in[:, None, :]) * rp[:, None]
        E = f[:, :, None] * s[:, None, :] + g[:, :, None] * p_out[:, None, :]
        return Beam(hit, v, E, ok & self.valid)

    def lamp(self, rig, beta):
        u = xy(beta)
        side = np.cross(u, UP)
        numerator = rig.lamp - dot(self.p, u)
        forward = dot(self.v, u)
        p = self.p + self.v * (numerator / np.where(forward > 1e-6, forward, 1))[:, None]
        ok = (
            self.valid
            & (forward > 1e-6)
            & (abs(p[:, 2]) < rig.height / 2)
            & (abs(dot(p, side)) < rig.width / 2)
        )
        return p, ok

    def brightness(self, rig, beta):
        """Incoherent, unpolarized light incident before the first film.
        Return unfiltered, two polarizers, and source sheet rotated 90°.
        Each filter has unit peak transmission and finite power extinction.
        """
        _, ok = self.lamp(rig, beta)
        a = axis(self.v, rig.source, np.cross(-xy(beta), UP))
        rotated = axis(self.v, rig.source - 90.0, np.cross(-xy(beta), UP))
        x = abs(dot(self.field, a[:, None, :])) ** 2
        rot = abs(dot(self.field, rotated[:, None, :])) ** 2
        both = (abs(self.field) ** 2).sum(axis=2)
        y = both - x
        yrot = both - rot
        e = rig.leak
        raw = (x + y).sum(1)
        bright = x[:, 0] + e * (y[:, 0] + x[:, 1]) + e * e * y[:, 1]
        swap = rot[:, 0] + e * (yrot[:, 0] + rot[:, 1]) + e * e * yrot[:, 1]
        return np.column_stack((raw, bright, swap)) * (0.5 * ok[:, None])


def camera(rig, b, z, px, pz):
    b, z, px, pz = np.broadcast_arrays(b, z, px, pz)
    p = np.column_stack((px, np.full_like(px, -rig.camera, dtype=float), pz))
    d = np.arcsin(b / rig.camera)
    target = np.column_stack(((rig.camera + rig.focus) * np.tan(d), np.full_like(d, rig.focus), z))
    v = unit(target - p)
    f0 = axis(v, rig.analyzer, RIGHT)
    return Beam(p, v, np.stack([f0, np.cross(v, f0)], axis=1), np.ones(len(p), bool))


def rand(k, seed=193):
    u = qmc.Sobol(5, scramble=True, seed=seed).random_base2(k)
    r = 0.5 * np.sqrt(u[:, 0])
    t = 2 * np.pi * u[:, 1]
    return np.column_stack(
        (r * np.cos(t), r * np.sin(t), 633 + 10 * ndtri(u[:, 2]), u[:, 3] - 0.5, u[:, 4] - 0.5)
    )


def sample(rig, q, b=None, z=0.0, width=0.0, pixel=0.0):
    b = rig.aim if b is None else b
    return camera(
        rig, b + width * q[:, 3], z + pixel * q[:, 4], rig.pupil * q[:, 0], rig.pupil * q[:, 1]
    )


def scene(rig, beam, wave, medium="air", gap=0.0, skin=3.0, maxbounce=2):
    """Outer mirror, first-wall reflection(s), transmitted water or air ray.
    Sequential paths are summed in power. No reflection from a meniscus.
    """
    n = rig.n
    yield "front", beam.bounce(rig.outer, 1.0, n, reflection=True)
    shell = beam.bounce(rig.outer, 1.0, n)
    metal = None
    inner = rig.water if medium == "water" else 1.0
    if medium == "alloy":
        metal = gap, wave, Experiment(glass=n, thickness=skin)
    if metal is None:
        liquid = shell.bounce(rig.inner, n, inner)
        back = liquid.bounce(rig.inner, inner, n, out=True)
        yield "through", back.bounce(rig.outer, n, 1.0, out=True)
    for j in range(maxbounce):
        path = shell.bounce(rig.inner, n, inner, reflection=True, metal=metal)
        yield "inside" + str(j + 1), path.bounce(rig.outer, n, 1.0, out=True)
        if j + 1 < maxbounce:
            shell = path.bounce(rig.outer, n, 1.0, reflection=True, out=True)


def passes(rig, beam, wave, medium, beta=None, **opts):
    if beta is None:
        beta = rig.beta
    return {k: v.brightness(rig, beta) for k, v in scene(rig, beam, wave, medium, **opts)}


def evaluate(rig=Scope(), k=10, band=0.18, **options):
    q = rand(k)
    a = sample(rig, q, width=band)
    for medium in ("air", "water", "alloy"):
        info = passes(rig, a, q[:, 2], medium, **options)
        print(medium, {key: np.round(val.mean(axis=0), 6) for key, val in info.items()})


if __name__ == "__main__":
    for rig in [Scope(), replace(Scope(), inner=10), replace(Scope(), outer=12, inner=11)]:
        print("aim", rig.aim, rig.polar(rig.aim))
        evaluate(rig, maxbounce=5)
