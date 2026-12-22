"""Side injection through an uncoated cover. Dimensions in mm except wavelength, films (nm).

A geometric intensity model. The plate is flooded through either vertical edge
direction and sampled uniformly through its thickness. End-face coupling is
from air. Specular bundles see a sequence of dry or metal-covered bounces.
The fast scan keeps polarization in the plane of a meridional ray. The
vector solver propagates both polarizations at each ray direction and uses
all reflection phases. Edge defects require a separate dry measurement.
"""

from __future__ import annotations
from dataclasses import dataclass, replace
from functools import lru_cache
from math import pi
import numpy as np
from scipy.special import ndtri
from scipy.stats import qmc

# D 263 M, linearly interpolated from nd (587.56 nm) and nC' (643.85 nm).
N = 1.5213
WAVELENGTH = 633.0
STAND = (8.0, 10.35)
R0 = 4.700
DR = 0.011


def alloy(wavelength):
    E = 1239.841984332 / wavelength
    return np.sqrt(1.08 - 13.5**2 / (E * (E + 1.05j)))


def amplitude(theta, pol="p", wavelength=WAVELENGTH, n=N, surface=None, films=()):
    """Complex reflection coefficient in glass, deg from normal. Films ordered from glass outward.
    For each layer use optical admittance kz for s, kz/n² for p. The sign
    of a reflected vector is immaterial only after summing complex fields.
    """
    if pol not in ("s", "p") or np.any(np.asarray(wavelength) <= 0):
        raise ValueError("polarization or wavelength")
    sub = alloy(wavelength) if surface is None else surface
    media = [n] + [s for s, d in films] + [sub]
    lateral = n * np.sin(np.deg2rad(theta))
    kz = [np.sqrt(np.asarray(z, dtype=complex) ** 2 - lateral**2) for z in media]
    adm = [k if pol == "s" else k / z**2 for k, z in zip(kz, media)]
    r = 0.0
    for i in range(len(media) - 2, -1, -1):
        f = (adm[i] - adm[i + 1]) / (adm[i] + adm[i + 1])
        if i < len(films):
            r *= np.exp(4j * pi * kz[i + 1] * films[i][1] / wavelength)
        r = (f + r) / (1 + f * r)
    return r


def fresnel(theta, pol="p", wavelength=WAVELENGTH, n=N, surface=None, films=()):
    return abs(amplitude(theta, pol, wavelength, n, surface, films)) ** 2


def phase_mean(radius, theta=60.0, t=0.17, width=0.05, offset=R0, pol="p"):
    """Reference solution for unoccluded rays, zero divergence, Gaussian position."""
    x = np.linspace(-7.0, 7.0, 60001)
    w = np.exp(-(x**2) / 2)
    chord = 2 * np.sqrt(np.maximum(0.0, radius**2 - (offset + width * x) ** 2))
    count = chord / (2 * t * np.tan(np.deg2rad(theta)))
    R = fresnel(theta, pol)
    k = np.floor(count)
    return np.dot(w, R**k * (1 - (count - k) * (1 - R))) / sum(w)


@dataclass(frozen=True)
class Light:
    length: float = 22.0
    t: float = 0.17
    wet_gap: float = 1.08
    theta: float = 60.0
    sigma: float = 1.5
    fan: float = 0.15
    focus: float = 0.0  # focal distance in air from the input facet
    red: bool = False
    x: float = R0
    width: float = 0.05
    side: str = "both"
    slit: float = 0.50
    shift: float = 0.0
    pol: str = "p"


@lru_cache(maxsize=6)
def sequence(power, seed):
    a = qmc.Sobol(d=5, scramble=True, seed=seed).random_base2(power)
    return np.vstack((ndtri(a[:, :3].clip(1e-12, 1 - 1e-12)).T, a[:, 3:].T))


def illumination(o, power, seed):
    q, b, g, v, s = sequence(power, seed)
    x = o.x + q * o.width
    beta = np.deg2rad(90 - o.theta + b * o.sigma)
    delta = np.deg2rad(o.fan * g)
    if o.red:
        # The fifth Sobol component is independent of position and
        # direction. It is available only for a fixed vertical sign.
        if o.side == "both":
            raise ValueError("one-sided spectral source")
        w = 625.0 + 17.0 / np.sqrt(8 * np.log(2.0)) * ndtri(s.clip(1e-12, 1 - 1e-12))
        n = np.interp(
            w, [546.074, 587.5618, 643.8469, 656.2725], [1.5255, 1.5231, 1.5209, 1.5204]
        )
        # Set the incident field in air. Snell map varies with wavelength.
        ax = N * np.cos(beta) * np.sin(delta)
        az = N * np.sin(beta)
        ay = np.sqrt(1 - ax**2 - az**2)
        x = x - o.focus * ax / ay
        beta = np.arcsin(az / n)
        delta = np.arcsin(ax / (n * np.cos(beta)))
    else:
        w = np.full_like(q, WAVELENGTH)
        n = np.full_like(q, N)
        if o.focus:
            ax = N * np.cos(beta) * np.sin(delta)
            az = N * np.sin(beta)
            x = x - o.focus * ax / np.sqrt(1 - ax**2 - az**2)
    return x, beta, delta, o.t * v, s, w, n


def led(fan=3.0, focus=7.15, **kwargs):
    return tuned(fan=fan, focus=focus, red=True, **kwargs)


def shot(o: Light, power=15, seed=491, vector=False):
    """Setup all crossings. z=0 is the wet face, z=t the airgap side.
    Lateral coordinate x is defined at the input edge, no upstream clipping.
    Return weights normalised to optical power already aimed at the glass edge.
    """
    if not (
        o.length >= 22.0
        and 0.1 <= o.t <= 0.25
        and 50 <= o.theta < 90
        and o.sigma >= 0
        and o.width > 0
        and o.fan >= 0
        and 0.0 <= o.focus <= o.length
        and 0 <= o.slit <= 5
        and o.side in ("both", "in", "out")
        and o.pol in ("s", "p", "mixed")
    ):
        raise ValueError("light")
    x, beta, delta, z, s, w, n = illumination(o, power, seed)
    syst = np.cos(delta)
    drift = np.sin(delta)
    sign = (
        np.where(s < 0.5, -1.0, 1.0)
        if o.side == "both"
        else (1.0 if o.side == "in" else -1.0)
    )
    sine = n * np.sqrt(np.sin(beta) ** 2 + (np.cos(beta) * drift) ** 2)
    valid = (sine < 1) & (beta > 0) & (syst > 0) & (abs(x) < 11)
    if not np.any(valid):
        raise ValueError("no end-face acceptance")
    slope = np.tan(np.clip(beta, 0.00001, 0.75))
    step = 2 * o.t / slope
    first = np.where(sign > 0, 2 * o.t - z, z) / slope
    length = o.length / syst
    mid = 0.5 * o.length * syst - x * drift
    offset = x * syst + 0.5 * o.length * drift
    # At the two short ends the bare glass sits recessed in a 30 mm PCB.
    # Ignore the extra 15 um recess at the masked edge, leave 10 um free.
    outside = max(15 - o.length / 2, 0)
    cy = np.sqrt(np.maximum(1 - sine**2, 1e-12))
    ve = n * np.sin(beta) / cy
    far = (z + sign * slope * length) % (2 * o.t)
    right = o.t - abs(o.t - far)
    start = z - sign * ve * outside
    end = right + np.where(far > o.t, -sign, sign) * ve * outside
    valid &= abs(x + length * drift) < 11
    # For two long plates, the other cover is in the way only within their
    # common footprint. At the edge a straight line exits directly into air.
    for a in [start, end]:
        valid &= (a >= -o.wet_gap - o.t - 0.010) & (a <= o.t + 0.010)
    # A support intercepts a particular dry-side bounce. Take that ray as
    # lost, with a clear band of width 2*slit about the nominal tangent.
    dry = np.mod(first + 0.5 * step, step)
    inner, outer = STAND
    blocked = np.zeros_like(x, dtype=bool)
    for sgn in [-1.0, 1.0]:
        m = np.sqrt(np.maximum(0.0, inner**2 - offset**2))
        M = np.sqrt(np.maximum(0.0, outer**2 - offset**2))
        lo = mid + (m if sgn > 0 else -M)
        hi = mid + (M if sgn > 0 else -m)
        a = np.maximum(0.0, np.ceil((lo - dry) / step))
        b = np.floor((hi - dry) / step)
        # x is affine, so any occluded point implies one end is occluded.
        for i in (a, b):
            mark = dry + i * step
            blocked |= (
                (a <= b)
                & (mark >= 0.0)
                & (mark <= length)
                & (abs(x + mark * drift - R0 - o.shift) >= o.slit)
            )
    accepted = valid & ~blocked
    theta = 90 - np.rad2deg(beta[accepted])
    # End-face transmission in each direction. With zero fan the same
    # meridional polarization applies at both kinds of surface.
    yg = np.cos(beta[accepted]) * syst[accepted]
    air = cy[accepted]
    index = n[accepted]
    ts = 1 - ((index * yg - air) / (index * yg + air)) ** 2
    tp = 1 - ((yg - index * air) / (yg + index * air)) ** 2
    bundle = Bundle(
        o,
        2**power,
        np.mean(valid),
        np.mean(accepted),
        theta,
        (first[accepted] - mid[accepted]) % step[accepted],
        step[accepted],
        offset[accepted],
        ts**2,
        tp**2,
        w[accepted],
        index,
    )
    if not vector:
        return bundle
    D = length[accepted]
    total = (
        np.maximum(0, 1 + np.floor((D - first[accepted]) / bundle.step))
        + np.maximum(0, 1 + np.floor((D - dry[accepted]) / bundle.step))
    ).astype(int)
    return pair_weights(
        bundle,
        (np.cos(beta) * drift)[accepted],
        yg,
        (np.sin(beta) * sign)[accepted],
        air,
        total,
    )


@dataclass
class Bundle:
    o: Light
    count: int
    access: float
    clear: float
    angle: np.ndarray
    phase: np.ndarray
    step: np.ndarray
    offset: np.ndarray
    s: np.ndarray
    p: np.ndarray
    wave: np.ndarray
    index: np.ndarray

    def hits(self, r):
        if not 0 <= r <= 7:
            raise ValueError("radius")
        chord = np.sqrt(np.maximum(0.0, r * r - self.offset**2))
        return (
            np.floor((chord - self.phase) / self.step)
            + np.floor((chord + self.phase) / self.step)
            + 1.0
        )

    def through(self, r, films=(), outer=None, trail=(), wavelength=WAVELENGTH):
        wavelength = self.wave if self.o.red else wavelength
        n = self.hits(r)
        m = self.hits(outer) - n if outer is not None else None
        val = 0.0
        for pol in ("s", "p"):
            if self.o.pol not in (pol, "mixed"):
                continue
            R = fresnel(self.angle, pol, wavelength, self.index, films=films)
            P = (self.s if pol == "s" else self.p) * R**n
            if m is not None:
                P *= (
                    fresnel(
                        self.angle,
                        pol,
                        wavelength,
                        self.index,
                        surface=1.0,
                        films=trail,
                    )
                    ** m
                )
            val += np.sum(P) / self.count
        return val * 0.5 if self.o.pol == "mixed" else val


def measure(o, r=R0, width=DR, power=15, seed=491):
    b = shot(o, power, seed)
    T = b.through(0.0)
    u = b.through(r)
    v = b.through(r - width)
    return dict(
        access=b.access,
        clear=b.clear,
        dry=T,
        high=u,
        low=v,
        delta=v - u,
        fraction=(v - u) / T if T > 1e-12 else 0.0,
    )


def turn(x, y, z):
    """Rotate (s,p) at an end face into the bases of the broad faces."""
    d = np.hypot(x, z) * np.hypot(x, y)
    return z * y / d, -x / d


def pair_weights(bundle, x, y, z, air, total):
    """Optical coherency matrix. Input is unpolarized. The two ideal analyzer
    axes follow the local ray. Divide all reported intensities by half the
    power aimed at the edge, so the sum of s and p cannot exceed two.
    """
    ts, tp = np.sqrt(bundle.s), np.sqrt(bundle.p)
    a, b = turn(x, y, z)
    incident = np.array(
        [ts * a * a + tp * b * b, ts * b * b + tp * a * a, (tp - ts) * a * b]
    )
    out = np.where(total % 2, -z, z)
    c, d = turn(x, y, out)
    e, f = turn(bundle.index * x, air, bundle.index * out)
    u, v = np.sqrt(ts), np.sqrt(tp)
    matrix = np.array(
        [
            [c * e * u + d * f * v, -d * e * u + c * f * v],
            [-c * f * u + d * e * v, d * f * u + c * e * v],
        ]
    )
    # Matrix from input ray axes (horizontal s, then p) to first broad face.
    g, h = turn(bundle.index * x, air, bundle.index * z)
    entry = np.array(
        [
            [a * g * u + b * h * v, -a * h * u + b * g * v],
            [-b * g * u + a * h * v, b * h * u + a * g * v],
        ]
    )
    return Pair(bundle, total, incident, matrix, x / np.hypot(x, y), entry)


@dataclass
class Pair:
    ray: Bundle
    total: np.ndarray
    incident: np.ndarray
    detector: np.ndarray
    drift: np.ndarray
    entry: np.ndarray

    def stokes(self, s, p, polarizer=45.0, phase=0.0):
        """Launch a polarized ray. Return S0..S3; S3 here is 2 Im(Es* Ep)."""
        theta = np.deg2rad(polarizer)
        a = self.entry[:, 0, :] * np.cos(theta) + self.entry[:, 1, :] * (
            np.sin(theta) * np.exp(1j * np.deg2rad(phase))
        )
        A, B = self.detector[:, 0, :] * (a[0] * s) + self.detector[:, 1, :] * (a[1] * p)
        ip, iq = abs(A) ** 2, abs(B) ** 2
        z = 2 * A.conj() * B
        return np.array([ip + iq, ip - iq, z.real, z.imag])

    def resolve(self, s, p):
        """Intensities for each input ray after coherent multiple reflection."""
        a, b, c = self.incident
        return np.array(
            [
                i * i * a * abs(s) ** 2
                + j * j * b * abs(p) ** 2
                + 2 * i * j * c * (s * p.conj()).real
                for i, j in self.detector
            ]
        )

    def scan(self, radii, films=(), wavelength=WAVELENGTH, center=0.0):
        """Prefix sums at each change of hit count; exact for a circular spot.
        An offset of the true center changes both the chord and midpoint.
        """
        radii = np.asarray(radii)
        if (
            radii.ndim != 1
            or len(radii) == 0
            or radii[0] < 0
            or radii[-1] > 6.0
            or np.any(np.diff(radii) <= 0)
            or abs(center) > 1.0
        ):
            raise ValueError("scan radii")
        ratio = []
        path = []
        for pol in ("s", "p"):
            args = (
                self.ray.angle,
                pol,
                self.ray.wave if self.ray.o.red else wavelength,
                self.ray.index,
            )
            R = amplitude(*args, surface=1.0)
            path.append(R**self.total)
            ratio.append(amplitude(*args, films=films) / R)
        phase = (self.ray.phase - center * self.drift) % self.ray.step
        offset = self.ray.offset - center * np.sqrt(1 - self.drift**2)
        start = np.minimum(phase, self.ray.step - phase)
        out = np.zeros((2, len(radii) + 1))
        before = self.resolve(*path)
        out[:, 0] = before.sum(1)
        # The ordered wet-face hits are a, step-a, step+a, 2*step-a, ...
        for i in range(64):
            d = (i + 1) // 2 * self.ray.step + (-start if i % 2 else start)
            index = np.searchsorted(radii**2, d * d + offset**2)
            active = index < len(radii)
            if not active.any():
                break
            if np.any(self.total[active] <= i):
                raise ArithmeticError("more wet hits than reflections")
            for j in (0, 1):
                path[j][active] *= ratio[j][active]
            after = self.resolve(*path)
            for j in (0, 1):
                out[j] += np.bincount(
                    index, weights=after[j] - before[j], minlength=len(radii) + 1
                )
            before = after
        else:
            raise ArithmeticError("too many bounces")
        return np.cumsum(out[:, :-1], axis=1) / self.ray.count

    def powers(
        self, r, films=(), outer=None, trail=(), wavelength=WAVELENGTH, mantle=1.0
    ):
        wet = self.ray.hits(r).astype(int)
        ring = self.ray.hits(outer).astype(int) - wet if outer is not None else 0
        dry = self.total - wet - ring
        if np.any(dry < 0) or np.any(ring < 0):
            raise ValueError("annulus")
        path = []
        for pol in ("s", "p"):
            k = (
                self.ray.angle,
                pol,
                self.ray.wave if self.ray.o.red else wavelength,
                self.ray.index,
            )
            F = amplitude(*k, surface=1.0) ** dry * amplitude(*k, films=films) ** wet
            if outer is not None:
                F *= amplitude(*k, surface=mantle, films=trail) ** ring
            path.append(F)
        return self.resolve(*path).sum(axis=1) / self.ray.count


def tuned(t=0.17, step=2.0, **kwargs):
    o = Light(
        t=t,
        theta=90.0 - np.rad2deg(np.arctan(t / step)),
        sigma=0.12,
        side="in",
        slit=0.0,
    )
    return replace(o, **kwargs)
