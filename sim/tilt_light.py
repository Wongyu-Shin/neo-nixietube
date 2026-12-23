"""Oblique transmission at crossed polarizers, weighted by detected photons."""

from dataclasses import dataclass
import numpy as np
from .tilt_static import optics


@dataclass(frozen=True)
class Camera:
    angle: float = 45.0
    nm: float = 589.0
    fwhm: float = 14.0
    spread: float = 1.0
    blur: float = 4.0e-6
    # For each finger gap keep only its middle half.
    fraction: float = 0.5


def quadrature(width, n):
    if n == 1 or width == 0.0:
        return np.zeros(1), np.ones(1)
    a, b = np.polynomial.hermite_e.hermegauss(n)
    return width * a, b / (2 * np.pi) ** 0.5


def spectrum(cam, orders=(5, 3)):
    da, wa = quadrature(cam.spread, orders[1])
    dl, wl = quadrature(cam.fwhm / (8 * np.log(2)) ** 0.5, orders[0])
    a, w = np.meshgrid(cam.angle + da, cam.nm + dl)
    return a.ravel(), w.ravel(), np.outer(wl, wa).ravel()


def image(g, theta, cam=Camera(), orders=(5, 3)):
    """Transport along the undisturbed extraordinary characteristic.

    Resolve z with the same trapezoid as the dynamic solver. Evaluate
    phase at the ray midpoint coordinate. No internal reflection here.
    """
    a, nm, weights = spectrum(cam, orders)
    a = a[:, None, None]
    nm = nm[:, None, None]
    offset = optics(a, nm, g.c.pretilt)[1] * (g.z[None, :, None] - g.c.d / 2) / g.dx
    j = np.arange(g.n) + offset
    k = np.floor(j).astype(int)
    f = j - k
    rows = np.arange(g.m + 1)[:, None]
    orient = (1 - f) * theta[rows, k % g.n] + f * theta[rows, (k + 1) % g.n]
    phase = optics(a, nm, orient)[0] * g.w
    light = np.sin(np.pi * 1e9 * phase.sum(axis=1) / nm[:, 0, :]) ** 2
    return blur(g, weights @ light, cam.blur)


def blur(g, line, rms):
    return np.fft.irfft(np.fft.rfft(line) * np.exp(-0.5 * (g.k * rms) ** 2), n=g.n)


def buckets(g, line, cam=Camera()):
    centre = 0.25 * g.c.pitch
    width = centre * (1 - g.c.fill) * cam.fraction
    band = np.clip((width + 0.5 * g.dx - np.abs(g.x - centre)) / g.dx, 0.0, 1.0)
    band = band[: g.per]
    band = band / band.sum()
    view = line.reshape(g.periods, g.per)
    pair = np.stack((view @ band, view @ np.roll(band, g.per // 2)), axis=-1)
    return pair[0] if g.periods == 1 else pair


def signal(pair):
    return 0.5 * (pair[..., 0] - pair[..., 1])


def sequence(
    g,
    times,
    charge=0.0,
    plate=0.0,
    speed=None,
    start=0.0,
    stop=np.inf,
    bias=None,
    dt=1.0e-4,
    cam=Camera(),
    orders=(5, 3),
):
    """Time from separation or from removal of a shorting contact.

    speed in m/s. If specified a flat grounded counterpart retreats from the
    charged face. Charge is prescribed, fixed throughout the observation.
    start can be negative to precondition the reader with the metal present.
    """
    t = min(start, 0.0)
    state = g.state()
    if bias is None:
        bias = g.c.bias
    for end in times:
        if end < t - 1e-12:
            raise ValueError("Time must increase.")
        grid = sorted(set([x for x in [0.0, start, stop] if t < x < end] + [end]))
        for target in grid:
            count = int(np.ceil((target - t) / dt - 1e-9))
            if count <= 0:
                continue
            h = round((target - t) / count, 14)
            for _ in range(count):
                mid = t + 0.5 * h
                active = start <= mid < stop
                gap = (
                    (g.c.gap if speed is None else min(g.c.gap, mid * speed))
                    if mid >= 0
                    else 0.0
                )
                state = g.step(
                    state,
                    h,
                    charge if mid >= 0 else 0.0,
                    bias if active else 0.0,
                    plate if mid >= 0 else 0.0,
                    gap,
                )
                t += h
            t = target
        theta, ions = state
        line = image(g, theta, cam, orders)
        yield dict(
            time=end, theta=theta, ions=ions, line=line, pair=buckets(g, line, cam)
        )
