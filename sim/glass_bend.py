"""Independent 3-D ray check on a flexing cover.

The reference axes follow each ray. The Kirchhoff plate supplies both its
shape and a first-order stress-optic perturbation to the transverse field.
Transfer through each step is unitary apart from the surface interactions.
No attempt is made to track the two polarization components as separated
rays. A supported annulus outside the circular window is treated as flat.
"""

from __future__ import annotations

from dataclasses import dataclass
from functools import lru_cache

import numpy as np

from .glass_edge import WAVELENGTH, STAND, amplitude, illumination, tuned
from .glass_phase import skin, normalized

# n_s parallel to a positive principal stress is assumed greater than n_p.
# D 263 M data sheet in nm/cm/MPa. Divide by ten for a path in mm.
PHOTO = 34.7 / 10
EY = np.array([[0.0], [1.0], [0.0]])
EZ = np.array([[0.0], [0.0], [1.0]])


def dot(a, b):
    return np.sum(a * b, axis=0)


def cross(a, b):
    return np.cross(a, b, axis=0)


def unit(v):
    return v / np.sqrt(dot(v, v))


def basis(k, n=EZ):
    a = unit(cross(k, n))
    return a, cross(k, a)


def transmit(k, kt, field, inside, index):
    s, p = basis(k, EY)
    u, v = (index * k[1], kt[1]) if inside else (k[1], index * kt[1])
    a, b = (k[1], index * kt[1]) if inside else (index * k[1], kt[1])
    return s * (dot(field, s) * 2 * np.sqrt(u * v) / (u + v)) + cross(kt, s) * (
        dot(field, p) * 2 * np.sqrt(a * b) / (a + b)
    )


@dataclass
class Cover:
    r: np.ndarray
    table: np.ndarray
    t: float
    contact: float

    def height(self, r):
        return np.interp(r, self.r, self.table[0], right=0.0)

    def slope(self, r):
        return np.interp(r, self.r, self.table[1], right=0.0)

    def outward(self, r):
        rho = np.hypot(*r[:2])
        gradient = -self.slope(rho) / np.maximum(rho, 1e-15)
        return unit(np.array([r[0] * gradient, r[1] * gradient, np.ones_like(r[0])]))

    def stress(self, r):
        """Stress tensor in the in-plane polar frame (MPa), thin-plate approximation."""
        rho = np.hypot(*r[:2])
        a, b, c, d = [np.interp(rho, self.r, z, right=0.0) for z in self.table[2:]]
        shift = r[2] - (self.height(rho) + self.t * 0.5)
        return a + shift * c, b + shift * d

    def position(self, r, k, side):
        """Intersect the upper or lower displaced face by fixed point iteration."""
        q = r
        for _ in range(6):
            level = self.height(np.hypot(*q[:2])) + side
            d = (level - r[2]) / k[2]
            if np.max(abs(level - q[2])) < 1e-12:
                break
            q = r + k * d
        if (
            np.any(d <= 0)
            or np.max(abs(self.height(np.hypot(*q[:2])) + side - q[2])) > 1.0e-9
        ):
            raise ArithmeticError("slab intersection")
        return q, d


@lru_cache(maxsize=6)
def cover(height=1.08, mount="clamp", side=0):
    from .rim_board import REC, ADV, coupled, pattern

    c = pattern()
    a = ADV if height == 1.0 else REC
    state, run = coupled(c, height, (a, a), mount, STAND[0])
    plate = state["bend"][side]
    r = np.linspace(0, STAND[0], 4097)
    m = np.vstack((plate["curve"](r), plate["mechanics"](r)))
    return Cover(r, m, c.thickness, run["radius" + str(side)])


def advance(plate, r, k, L, field, photo=PHOTO, pieces=6, wave=WAVELENGTH):
    """Integrate the deviator of the local stress projected onto the ray plane."""
    s, p = basis(k)
    a, b = dot(field, s), dot(field, p)
    for j in range(pieces):
        pos = r + k * ((j + 0.5) / pieces * L)
        sr, sh = plate.stress(pos)
        u, v = pos[:2] / np.hypot(*pos[:2])

        def apply(X, Y):
            return sr * (u * X[0] + v * X[1]) * (u * Y[0] + v * Y[1]) + sh * (
                v * X[0] - u * X[1]
            ) * (v * Y[0] - u * Y[1])

        h = (apply(s, s) - apply(p, p)) / 2
        g = apply(s, p)
        step = 2 * np.pi / wave * photo * L / pieces
        t = np.hypot(h, g) * step
        co = np.cos(t)
        sn = 1j * step * np.sinc(t / np.pi)
        a, b = co * a + sn * (h * a + g * b), co * b + sn * (g * a - h * b)
    return s * a + p * b


def stokes(field, k):
    s, p = basis(k)
    a, b = dot(field, s), dot(field, p)
    x, y = abs(a) ** 2, abs(b) ** 2
    z = 2 * a.conj() * b
    return np.array([x + y, x - y, z.real, z.imag])


def trace(
    plate=None,
    radius=None,
    photo=PHOTO,
    gap=0.0,
    oxide=3.0,
    power=14,
    seed=491,
    pieces=6,
    angle=45.0,
    o=None,
):
    if o is None:
        o = tuned()
    if plate is None:
        plate = Cover(np.arange(0.0, 9.0), np.zeros((6, 9)), o.t, 0.0)
    if o.side != "in" or o.slit != 0 or plate.t != o.t or pieces < 1:
        raise ValueError("edge input")
    if radius is None:
        radius = plate.contact
    x, beta, delta, z, _, wave, index = illumination(o, power, seed)
    k = np.array(
        [np.cos(beta) * np.sin(delta), np.cos(beta) * np.cos(delta), np.sin(beta)]
    )
    end = o.length * 0.5
    r = np.array([x, np.full_like(x, -end), z])
    other = max(15.0 - end, 0.0)

    def air(k, index):
        a, b = index * k[0], index * k[2]
        return np.array([a, np.sqrt(1 - a * a - b * b), b])

    ka = air(k, index)

    def visible(z):
        return (z >= -o.wet_gap - o.t - 0.010) & (z <= o.t + 0.010)

    use = visible(z - ka[2] * other / ka[1]) & (abs(x) < 11.0)
    r, k, ka = [u[:, use] for u in (r, k, ka)]
    wave, index = wave[use], index[use]
    a, b = basis(ka)
    field = transmit(
        ka,
        k,
        a * np.cos(np.deg2rad(angle)) + b * np.sin(np.deg2rad(angle)),
        False,
        index,
    ).astype(complex)
    out = np.zeros(4)
    count = 0
    bounces = {}
    for j in range(22):
        q, d = plate.position(r, k, 0.0 if j % 2 else o.t)
        leaves = q[1] >= end
        if leaves.any():
            v = k[:, leaves]
            ra = r[:, leaves] + v * ((end - r[1, leaves]) / v[1])
            va = air(v, index[leaves])
            ok = visible(ra[2] + va[2] * other / va[1]) & (abs(ra[0]) < 11)
            # The final ray segment starts outside the stress integral.
            if np.min(r[1, leaves]) < STAND[0]:
                raise ArithmeticError("stress outside the supporting ring")
            if ok.any():
                e = transmit(v, va, field[:, leaves], True, index[leaves])
                out += stokes(e, va)[:, ok].sum(axis=1)
                count += ok.sum()
                bounces[j] = int(ok.sum())
        keep = ~leaves
        rho = np.hypot(*q[:2])
        if j % 2 == 0:
            keep &= (rho < STAND[0]) | (rho > STAND[1])
        if not keep.any():
            break
        r, q, k, field = [u[:, keep] for u in (r, q, k, field)]
        wave, index = wave[keep], index[keep]
        if photo:
            field = advance(plate, r, k, d[keep], field, photo, pieces, wave)
        n = plate.outward(q)
        w = dot(k, n)
        s, p = basis(k, n)
        kt = k - 2 * w * n
        theta = np.rad2deg(np.arccos(abs(w)))
        contact = (rho[keep] <= radius) & bool(j % 2)

        def factor(pol):
            f = amplitude(theta, pol, wave, index, surface=1.0)
            if contact.any():
                f[contact] = amplitude(
                    theta[contact],
                    pol,
                    wave[contact],
                    index[contact],
                    films=skin(gap, oxide),
                )
            return f

        field = s * (dot(field, s) * factor("s")) + cross(kt, s) * (
            dot(field, p) * factor("p")
        )
        r, k = q, kt
    else:
        raise ArithmeticError("untraced rays")
    if count == 0:
        raise ArithmeticError("no light")
    return dict(count=int(count), hops=bounces, S=out / 2**power, q=normalized(out))
