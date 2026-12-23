"""Independent aperture test using radial Fourier-Bessel eigenfunctions.

An insert of grounded metal at radius R supports the underside of the
window. The gas ends at R. The glass and exterior air have a second,
larger common radius. The modes are matched at the charged aperture.
Rigid flat rear electrode. This is one member of the comparison family.
Units: mm, pC, force in standard mg.
"""

from functools import lru_cache
from math import pi
import numpy as np
from scipy import special as bessel, linalg
from .head_plate import equilibrium, sample
from .head_ports import VENTED
from .force_plate import CF


@lru_cache(maxsize=1200)
def zeros(m, n):
    z = bessel.jn_zeros(m, n)
    return z, bessel.jv(m + 1, z)


def radial(m, radius, n, r):
    z, s = zeros(m, n)
    k = z / radius
    return np.sqrt(2) * bessel.jv(m, r[:, None] * k) / (radius * s), k


def overlap(m, a, b, n, nt):
    """Integral r dr of lower and upper normalized eigenfunctions."""
    z1, y1 = zeros(m, n)
    z2, y2 = zeros(m, nt)
    k = z1 / a
    x = z2 / b
    diff = (k[None, :] - x[:, None]) * (k[None, :] + x[:, None])
    exact = abs(diff) < 1e-10
    v = bessel.jv(m, a * x)
    values = 2 * (v / (b * y2))[:, None] * k[None, :] / np.where(exact, 1, diff)
    return np.where(exact, (a / b) * y1[None, :] / y2[:, None], values)


@lru_cache(maxsize=16)
def points(limit, n=256):
    x, w = bessel.roots_legendre(n)
    r = (1 + x) * limit / 2
    return r, w * limit / 2 * r


def source(r, m, scenario):
    """Normalized coefficient of 1, cos(mθ) or sin(mθ) at the source."""
    mask = 0.5 * (1 - np.cos(pi * np.clip((3.6 - r) / 0.8, 0, 1)))
    if scenario == "wide":
        if m % 2 == 0:
            return r * 0
        return (
            20
            * np.sqrt(2 * pi)
            * mask
            * bessel.jv(m, 2 * pi * r)
            * (-1) ** ((m - 1) // 2)
        )
    if scenario == "single":
        return 10 * np.sqrt(2 * pi) * mask if m == 0 else r * 0
    if scenario == "edge":
        return (
            10 * np.sqrt(2 * pi) * np.exp(-0.5 * ((r - 3.55) / 0.086) ** 2)
            if m == 0
            else r * 0
        )
    if scenario == "dot":
        # A Gaussian close to the edge. Radially truncated at 4 mm.
        c = 3.2
        v = 0.18**2
        norm = 2 * np.sqrt(pi) if m else np.sqrt(2 * pi)
        return norm * 10 * np.exp(-0.5 * (r - c) ** 2 / v) * bessel.ive(m, r * c / v)
    raise ValueError("Unknown test distribution.")


@lru_cache(maxsize=12)
def sensitivity(limit, n):
    r, w = points(limit, n)
    q = equilibrium(VENTED, 56)[2]
    return r, w, sample(VENTED, q, r / 1000)[0]


def verify(
    R=10,
    B=13,
    n=112,
    angular=40,
    scenarios=("wide", "single", "edge"),
    gaps=(65, 300),
    t=0.1,
    er=6.0,
    d=6.0,
    order=240,
):
    """Return three energies: entire conducting lid, central disk, diaphragm."""
    if not 4 < R <= B:
        raise ValueError("Apertures")
    nt = round(n * B / R * 1.55)
    src, ds = points(4, order)
    top, wt, g = sensitivity(B, max(order, nt + 80))
    # Independent central disk integration avoids a step under the quadrature.
    disk, wd = points(min(B, 8), max(order, nt + 40))
    store = np.zeros((len(gaps), len(scenarios), 5))
    for m in range(angular + 1):
        if m > 0 and not ("dot" in scenarios or (m % 2 and "wide" in scenarios)):
            continue
        source_basis, k = radial(m, R, n, src)
        inputs = np.column_stack([source(src, m, label) for label in scenarios])
        charge = source_basis.T @ (ds[:, None] * inputs)
        J = overlap(m, R, B, n, nt)
        faces, x = radial(m, B, nt, top)
        screen, _ = radial(m, B, nt, disk)
        yy = k / np.tanh(k * d)
        for z, h in enumerate(gaps):
            air = h * 0.001
            ct = np.tanh(x * t)
            ch = np.tanh(x * air)
            b = ch + ct / er
            admittance = x * (1 + er * ct * ch) / b
            response = x / (b * np.cosh(x * t) * np.cosh(x * air))
            # Potential times vacuum permittivity at the aperture.
            trace = linalg.solve(
                np.diag(yy) + J.T @ (admittance[:, None] * J), charge, assume_a="pos"
            )
            field = response[:, None] * (J @ trace)
            spatial = faces @ field
            centre = screen @ field
            store[z, :, 0] += np.sum(field**2, axis=0) / CF
            store[z, :, 1] += wd @ centre**2 / CF
            store[z, :, 2] += (wt * g) @ spatial**2 / CF
            store[z, :, 3] += wt @ spatial**2 / CF
            if not m:
                store[z, :, 4] = np.sqrt(2 * pi) * wd @ centre
    out = []
    for z, h in enumerate(gaps):
        for i, name in enumerate(scenarios):
            full, central, weighted, integral, q = store[z, i]
            out.append(
                dict(
                    R=R,
                    B=B,
                    n=n,
                    ang=angular,
                    case=name,
                    h=h,
                    full=full,
                    disk=central,
                    foil=weighted,
                    err=abs(integral / full - 1),
                    q=q,
                )
            )
    return out
