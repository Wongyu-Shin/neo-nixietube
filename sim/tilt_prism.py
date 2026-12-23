"""Two-pass charge readout. Reference x is at the first LC mid-plane.

The coordinate fixed at the camera is the reflected ray's exit at z=0.
The reference offset is calculated once for the central wavelength and angle.
"""

from dataclasses import dataclass
import numpy as np
from .tilt_static import axial
from .tilt_light import Camera, spectrum, blur


@dataclass(frozen=True)
class Prism(Camera):
    # Internal angle in the entrance prism, not the viewing angle in air.
    angle: float = 44.0
    ng: float = 1.52
    base: float = 1.49
    spread: float = 0.25
    film: float = 50e-9
    nm: float = 611.0
    fwhm: float = 17.0
    blur: float = 5e-6


def reflect(u, ng):
    """Tangential electric-field convention for both directions."""
    w = np.sqrt(ng**2 - u * u)
    v = np.sqrt(1.0 - u * u + 0j)
    rs = (w - v) / (w + v)
    rp = (ng * ng * v - w) / (ng * ng * v + w)
    return rp, rs


def route(c, cam, a, nm):
    u = cam.base * np.sin(np.deg2rad(a))
    if np.any(np.abs(u) <= 1.0) or np.any(abs(u) >= cam.ng):
        raise ValueError("Out of the total internal reflection domain.")
    rp, rs = reflect(u, cam.ng)
    sf = axial(u, nm, c.pretilt)[1]
    sb = axial(-u, nm, c.pretilt)[1]
    hop = 2 * (
        c.front * u / np.sqrt(cam.ng**2 - u * u)
        + cam.film * u / np.sqrt(1.65**2 - u * u)
    )
    # from input mid-plane to output mid-plane
    shear = 0.5 * c.d * (sf - sb) + hop
    return u, sf, sb, hop, shear, np.angle(rp / rs)


def exit_shift(c, cam):
    _, _, sb, _, shear, _ = route(c, cam, cam.angle, cam.nm)
    return shear - 0.5 * c.d * sb


def pair_image(g, theta, cam=Prism(), orders=(5, 3), details=False, coating=None):
    a, nm, weights = spectrum(cam, orders)
    a = a[:, None, None]
    nm = nm[:, None, None]
    u, sf, sb, hop, shear, r = route(g.c, cam, a, nm)
    z = g.z[None, :, None]
    x0 = np.arange(g.n) + exit_shift(g.c, cam) / g.dx

    def phase(offset, direction):
        j = x0[None, None, :] + offset / g.dx
        k = np.floor(j).astype(int)
        rows = np.arange(g.m + 1)[:, None]
        f = j - k
        orient = (1 - f) * theta[rows, k % g.n] + f * theta[rows, (k + 1) % g.n]
        return (
            (axial(direction * u, nm, orient)[0] * g.w).sum(axis=1)
            * 2
            * np.pi
            * 1e9
            / nm[:, 0, :]
        )

    p = phase(g.c.d * sb - hop - (g.c.d - z) * sf, 1)
    q = phase(z * sb, -1)
    if coating is None:
        y = np.sin(0.5 * (p + q + r[:, 0, :])) ** 2
    else:
        # Evaluate any residue at the actual reflection point, not at
        # the two different footprints in the active liquid-crystal layer.
        xr = (x0[None, None, :] * g.dx + g.c.d * sb - hop / 2)[:, 0, :]
        rp, rs = coating(xr, u[:, 0, :], nm[:, 0, :], cam.ng)
        y = 0.25 * abs(rp * np.exp(1j * (p + q)) - rs) ** 2
    out = blur(g, weights @ y, cam.blur)
    if details:
        return out, p, q
    return out


# Spectral peaks and widths from Vishay VLMO1300 and VLMY1300. The Gaussian
# approximates detected photons, not the shape of a particular unit or sensor.
A = Prism()
B = Prism(angle=52.65, nm=588, fwhm=15)
