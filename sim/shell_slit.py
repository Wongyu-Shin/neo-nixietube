"""Scalar wave sensitivity of the backlight, in micrometres.

One meridional slice, with complex TE or TM boundary admittance at grazing
incidence. The physical propagator is a moving-wall paraxial equation.
It does not use or postprocess any RGB render.
"""

from dataclasses import dataclass
from functools import lru_cache
import json
import numpy as np
from scipy.interpolate import CubicSpline
from scipy.linalg import solve_banded
from scipy.special import roots_legendre
from scipy.fft import fft, fftfreq, ifft
from .shell_files import APP
from .shell_stress import basis


@dataclass(frozen=True)
class Light:
    wavelength: float = 0.59
    glass: float = 1.497
    size: float = 3000.0
    half: float = 305.0
    cone: float = 0.009
    count: int = 7
    pol: str = "TE"
    n: int = 214
    dy: float = 0.46
    dz: float = 0.26
    far_step: float = 1.50
    high: float = 580.0

    def __post_init__(self):
        if (
            self.pol not in ("TE", "TM")
            or min(self.half, self.wavelength, self.dy, self.dz, self.far_step) <= 0
            or self.size < self.half
        ):
            raise ValueError("Invalid illumination")

    @property
    def k(self):
        return 2 * np.pi / self.wavelength


def admittance(n, index, pol="TE"):
    # Normal wavevector in medium n for tangential momentum k*index in air.
    g = np.sqrt((n * n - index**2) + 0j)
    return g if pol == "TE" else g / (n * n)


def metal(wavelength):
    e = 1.239841984332 / wavelength
    return np.sqrt(1.08 - 13.5**2 / (e * (e + 1j * 1.05)))


def line(shape):
    # Cut in the sagittal direction of the backlight (the two caps lie
    # on the transverse axis). theta is measured from the closest pole.
    t = np.linspace(-0.65, 0.65, 1901)
    spec = shape["coeff"]
    y = basis(np.cos(t), max(ell for _, ell, _ in spec), max(m for m, _, _ in spec))
    r = (
        sum(y[m, ell] * (v * np.cos(m * np.pi / 2)) for m, ell, v in spec)
        * shape["a"]
        * 1e3
    )
    h = 1000 * (shape["a"] + shape["gap"]) - r * np.cos(t)
    return CubicSpline(r * np.sin(t), h, extrapolate=False)


def norm(a, step):
    v = np.abs(a) ** 2
    return (v[1:-1].sum(axis=0) + 0.5 * (v[0] + v[-1])) * step


def advance(a, diag, off):
    """Solve (I+i dt H/2) b=(I-i dt H/2) a. End cells are half width."""
    ab = np.empty((3, len(a)), dtype=complex)
    ab[0] = off
    ab[2] = off
    ab[0, 1] = 2 * off
    ab[2, -2] = 2 * off
    ab[1] = diag
    return 2 * solve_banded((1, 1), ab, a, overwrite_ab=True, check_finite=False) - a


def source(p, z):
    # Uniform angular radiance, tapered far from the clear throat.
    angle, ww = roots_legendre(p.count)
    a = p.k * p.cone * angle
    field = np.exp(1j * z[:, None] * a[None, :]) * np.sqrt(0.5 * ww)
    return field * np.exp(-((z[:, None] / (p.high * 0.60)) ** 8))


def bevel(p, x):
    # Passive sponge for outward waves above the observation window.
    return 0.13 * np.clip((x / p.high - 0.72) / 0.28, 0, 1) ** 3


def glass_leg(p, a, x, g, length):
    steps = max(1, int(np.ceil(length / p.far_step)))
    step = length / steps
    dz = x[1]
    off = -0.25j * step / (p.k * dz**2)
    absorb = bevel(p, x) * step * 0.5
    di = 1 - 2 * off + absorb
    di[0] += g * step / (2 * dz)
    loss = np.zeros(a.shape[1])
    for i in range(steps):
        b = advance(a, di, off)
        mid = 0.5 * (a[0] + b[0])
        loss += step * g.real * abs(mid) ** 2
        a = b
    return a, loss


def interp(u, x, a):
    return CubicSpline(x, a, axis=0)(u)


def entrance(p):
    # Work on a positive half line, terminated with loss above the object.
    z = np.arange(0, p.high + p.dz * 0.5, p.dz)
    start = source(p, z)
    g = admittance(p.glass, 1, p.pol)
    before, loss = glass_leg(p, start, z, g, p.size - p.half)
    return z, before, g


def narrow(p, clear, z, before, g):
    dist = max(2, int(np.ceil(2 * p.half / p.dy)))
    dy = 2 * p.half / dist
    y = np.linspace(-p.half, p.half, dist + 1)
    mid = 0.5 * (y[1:] + y[:-1])
    H, T, curv = [clear(mid, i) for i in (0, 1, 2)]
    if min(H) <= 0 or not np.isfinite(H).all():
        raise ValueError("No optical opening")
    h = clear(-p.half)
    a0 = clear(-p.half, 1)
    x = np.linspace(0, 1, p.n + 1)
    length = x[1]
    # psi(y,z) = exp(i k h' z²/2h) w(y,z/h)/sqrt(h)
    w = (
        interp(h * x, z, before)
        * np.sqrt(h)
        * np.exp(-0.5j * p.k * h * a0 * x * x)[:, None]
    )
    start = norm(w, length)
    top = admittance(metal(p.wavelength), 1, p.pol) * np.sqrt(1 + T * T)
    absorbed = np.zeros_like(start)
    for j, (h, t) in enumerate(zip(H, curv, strict=True)):
        off = -0.25j * dy / (p.k * (length * h) ** 2)
        diag = 1 - 2 * off + 0.25j * dy * p.k * h * t * x * x
        diag[0] += g * dy / (2 * h * length)
        diag[-1] += top[j] * dy / (2 * h * length)
        b = advance(w, diag, off)
        low = 0.5 * (w[0] + b[0])
        high = 0.5 * (w[-1] + b[-1])
        absorbed += (
            dy * (g.real * np.abs(low) ** 2 + top[j].real * np.abs(high) ** 2) / h
        )
        w = b
    final = norm(w, length)
    err = max(abs(start - final - absorbed)) / max(start)
    if err > 2.0e-9 or np.any(final > start + 1.0e-6):
        raise ArithmeticError("Throat energy balance")
    h = clear(p.half)
    a1 = clear(p.half, 1)
    end = w * np.exp(0.5j * p.k * h * a1 * x * x)[:, None] / np.sqrt(h)
    beam = np.zeros_like(before)
    mask = z < h
    beam[mask] = interp(z[mask], h * x, end)
    return beam, dict(
        maxSlope=float(np.max(abs(T))),
        inlet=sum(start),
        exit=sum(final),
        loss=sum(absorbed),
        err=err,
    )


def field(p, curve, start=None):
    z, before, g = start if start is not None else entrance(p)
    beam, log = narrow(p, curve, z, before, g)
    out, _ = glass_leg(p, beam, z, g, p.size - p.half)
    log.update(after=sum(norm(out, p.dz)))
    return out, log


def image(p, a, aperture=0.06, focus=0.0, y=None, phase=0.0, pad=8192):
    """Coherent relay for each source point, then sum independent intensities.
    A hard pupil of object-space NA=aperture, focus error in micrometres."""
    f = fftfreq(pad, p.dz) * p.wavelength
    k = p.k * f
    z = p.dz * np.arange(-pad // 2, pad // 2)
    transfer = (np.abs(f) <= aperture) * np.exp(
        0.5j * p.k * (p.size - focus) * f * f + 1j * k * phase
    )
    gate = fft(a, n=pad, axis=0) * transfer[:, None]
    raw = np.fft.fftshift(np.sum(np.abs(ifft(gate, axis=0)) ** 2, axis=1))
    if y is None:
        return z, raw
    return np.interp(y, z, raw)


@lru_cache(maxsize=8)
def load(name):
    return line(json.loads((APP / "shapes.json").read_text())[name])
