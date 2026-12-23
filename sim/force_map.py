"""Resolve test sheets by 2-D FFT, with an isolated-aperture detector.

Periodic numerical box. Neither the sign conclusion nor the guard bound
uses the periodic approximation. The matched low-resolution cases exercise
the browser's independently implemented FFT. Convergence is checked at
higher resolution, larger lateral period and with a finite side wall.
"""

from pathlib import Path
from dataclasses import asdict
from math import pi
from scipy import fft
import numpy as np
from .force_plate import kernel, observe, RADIUS

WEB = Path(__file__).resolve().parents[1] / "web"
APP = WEB / "app/gallium/force"
LAB = WEB / "public/lab"

CONFIG = [(0.50, 6, 0), (0.10, 6, 4), (0.10, 6, 6), (0.50, 6, 6)]
GAPS = (0.05, 0.10, 0.15, 0.20, 0.25)
PRESETS = [
    "wide",
    "fine",
    "halves",
    "single",
    "speck",
    "offset",
    "ring",
    "rims",
    "trail",
]


def pattern(x, y, mode, reference=10.0):
    """x,y in mm. Matches the browser at the centres of its pixels."""
    r = np.hypot(x, y)
    mask = np.clip((3.6 - r) / 0.8, 0, 1)
    mask = (1 - np.cos(pi * mask)) / 2
    if mode == "wide":
        return mask * np.sqrt(2) * reference * np.sin(2 * pi * x)
    if mode == "fine":
        return mask * np.sqrt(2) * reference * np.sin(2 * pi * x / 0.375)
    if mode == "halves":
        return mask * reference * np.tanh(x / 0.16)
    if mode == "single":
        return mask * reference
    if mode == "speck":
        return (
            reference
            * np.exp(-((x - 3.42) ** 2 + (y + 0.21) ** 2) / (2 * 0.12**2))
            * (r <= 3.95)
        )
    if mode == "offset":
        return mask * reference * (0.2 + np.sqrt(2) * np.sin(2 * pi * x))
    if mode == "ring":
        return reference * np.exp(-0.5 * ((r - 0.925) / 0.12) ** 2)
    if mode == "rims":
        return reference * np.exp(-0.5 * ((r - 0.925) / 0.12) ** 2) * np.tanh(x / 0.08)
    if mode == "trail":
        d = np.hypot(np.maximum(abs(x) - 1.8, 0), y)
        return reference * np.exp(-0.5 * ((d - 0.925) / 0.12) ** 2) * np.tanh(y / 0.08)
    raise ValueError(mode)


def source(mode, step):
    a = np.arange(round(8 / step)) * step + step / 2 - 4
    x = a[None, :]
    y = a[:, None]
    return pattern(x, y, mode) * (np.hypot(x, y) <= 3.95)


class Plane:
    def __init__(self, period, step, walls=False):
        n = round(period / step)
        self.walls = walls
        self.step = step
        self.n = n
        self.side = period
        s = (np.arange(n) - (n - 1) / 2) * step
        self.select = s[None, :] ** 2 + s[:, None] ** 2 <= RADIUS**2
        if walls:
            # Zero potential on vertical sidewalls at the cell faces
            # (sine modes sampled at cell centres).
            f = pi * (np.arange(n) + 1) / period
            self.k = np.hypot(f[:, None], f[None, :])
        else:
            a, b = fft.fftfreq(n, step), fft.rfftfreq(n, step)
            self.k = 2 * pi * np.hypot(a[:, None], b[None, :])

    def spectrum(self, patch):
        pad = (self.n - len(patch)) // 2
        field = np.pad(patch, pad)
        if self.walls:
            return fft.dstn(field, type=2, norm="ortho")
        return fft.rfft2(field)

    def evaluate(self, spec, weight):
        u = spec * weight
        y = fft.idstn(u, type=2, norm="ortho") if self.walls else fft.irfft2(u)
        return observe(y, self.step, self.select)


def batch(period, step, cases, layers=CONFIG, gaps=GAPS, walls=False):
    plane = Plane(period, step, walls)
    for mode in cases:
        patch = source(mode, step)
        spec = plane.spectrum(patch)
        for i, layer in enumerate(layers):
            for h in gaps:
                zone = plane.evaluate(spec, kernel(plane.k, h, *layer))
                yield {
                    "mode": mode,
                    "cell": i,
                    "gap": round(h * 1000),
                    "period": period,
                    "step": step,
                    "walls": int(walls),
                    "signed": float(patch.sum() * step**2),
                    "total": float(abs(patch).sum() * step**2),
                    **asdict(zone),
                }


def analytic_ring(centre, width, h, layer, density=10):
    """An annulus at fixed surface density, integrated over all space.

    The finite inner and outer radii enter independently. No FFT grid or
    spatial binning. Use a circular Hankel transform and Parseval.
    """
    from scipy.special import j1
    from scipy.integrate import quad
    from .force_plate import CF

    a, b = centre - width / 2, centre + width / 2

    def q(k):
        if k == 0:
            return density * pi * (b * b - a * a)
        return 2 * pi * density * (b * j1(k * b) - a * j1(k * a)) / k

    def f(k):
        return k * float(kernel(k, h, *layer) * q(k)) ** 2 / (2 * pi * CF)

    integral, error = quad(
        f,
        0,
        28 / (h + (layer[0] if layer[2] else 0)),
        epsabs=2e-14,
        epsrel=5e-11,
        limit=1000,
    )
    return {
        "width": width * 1000,
        "gap": round(1000 * h),
        "mg": integral,
        "signed": q(0),
        "q": q(0) * float(kernel(0, h, *layer)),
        "error": error,
    }
