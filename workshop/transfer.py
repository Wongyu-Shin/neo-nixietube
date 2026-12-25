"""Which part of a rounded pool is accelerated by four hidden coils?

Stationary induction with reconstructed current. r, z are meridional coordinates;
phi is azimuth. A snapshot gives momentum input, not the fluid's response.
"""

from math import pi
import numpy as np
from scipy.ndimage import distance_transform_edt
from .swirl import Series, driven
from .column import C, F, HARMONICS


def distribution(b, series, amps, f=F, speed=0.0):
    """Cell-integrated torque, joule heat for a rigid body at any fixed speed.

    At angular slip w, curl J = i w sigma B. Therefore the azimuthal component
    of r Re(J cross B*) is [m |J|² + div_mer(r Im(J_mer Jphi*))]/(w sigma).
    Use one face flux shared by neighbors. Outer boundary J_normal is zero.
    The divergence telescopes in the net torque, but not across a single slice.
    """
    m = series.m
    w = 2 * pi * f - m * speed
    if w == 0:
        return np.zeros((2, b.n))
    J = series.current_density(f, amps, speed)
    stop = b.cut[2]
    j = J / b.sq
    mer, phi = j[:stop], j[stop:]
    share = 0.5 * b.d.astype(bool).astype(float)
    heat = (abs(J[stop:]) ** 2 + share @ abs(J[:stop]) ** 2) / b.c.sigma
    r = b.r[:stop]
    flux = b.volf[:stop] * np.imag(mer * (share.T @ (b.rc * phi.conj()))) / (b.c.sigma * r)
    torque = (m * heat + b.d @ flux) / w
    np.testing.assert_allclose([torque.sum(), heat.sum()], series.power(f, amps, speed), rtol=2e-12)
    return torque, heat


def centered(b, j, m, w):
    """Curl on the staggered grid, with one shared flux per internal face.

    r- and z-normal current components vanish on the external boundary.
    Missing *magnetic* samples for meridional acceleration use nearest
    interior extrapolation (first order at corners). The moment of the
    azimuthal force uses only interior faces, never this extrapolation.
    """
    c, e = b.cut[1:3]
    nj, ni = b.iz.max() + 1, len(b.fullr)
    shape = (nj + 1, ni + 1)
    i, z = b.ir, b.iz
    idx = np.full(shape, -1, int)
    idx[z, i] = np.arange(len(i))
    ix = idx[z, i + 1] >= 0
    iz = idx[z + 1, i] >= 0
    xface = z[ix], i[ix] + 1
    zface = z[iz] + 1, i[iz]
    rface = b.r[:e]
    jr, jz, jp = j[:c], j[c:e], j[e:]
    # transposed divergence = -r times the face derivative
    d = (b.d.T @ (b.rc * jp)) / rface
    scale = w * b.c.sigma
    B = (m * j[:e] - 1j * d) / (rface * scale)
    bz, br = -B[:c], B[c:]
    moment = b.volf[:e] * rface * (B.conj() * j[:e]).real
    torque = 0.5 * (b.d.astype(bool).astype(float) @ moment)

    def put(location, samples, fill=0j):
        a = np.full(shape, fill, complex)
        a[location] = samples
        return a

    def extend(a):
        mask = np.isnan(a)
        ids = distance_transform_edt(mask, return_distances=False, return_indices=True)
        return a[tuple(ids)]

    xr, zx = put(xface, jr), put(zface, jz)
    # Only take the curl where all four surrounding cells are liquid.
    x = put(xface, jr, np.nan)
    y = put(zface, jz, np.nan)
    corner = ((x[1:, 1:] - x[:-1, 1:]) / b.dz - (y[1:, 1:] - y[1:, :-1]) / b.dr) / (1j * scale)
    cp = np.full(shape, np.nan, complex)
    cp[1:, 1:] = corner
    cp = extend(cp)
    p = 0.25 * (cp[z, i] + cp[z + 1, i] + cp[z, i + 1] + cp[z + 1, i + 1])
    ax = extend(put(xface, bz, np.nan))
    rt = extend(put(zface, br, np.nan))
    local = 0.5 * (rt[z, i] + rt[z + 1, i]), p, 0.5 * (ax[z, i] + ax[z, i + 1])
    current = 0.5 * (xr[z, i] + xr[z, i + 1]), jp, 0.5 * (zx[z, i] + zx[z + 1, i])
    return torque, np.asarray(current), np.asarray(local)


def force(b, series, amps, f=F, speed=0.0):
    """Integrated torque [N m], heat [W] and radial/vertical acceleration [m/s²]."""
    t, h = distribution(b, series, amps, f, speed)
    w = 2 * pi * f - series.m * speed
    if w == 0:
        return np.zeros((4, b.n))
    j = series.current_density(f, amps, speed) / b.sq
    check, current, B = centered(b, j, series.m, w)
    np.testing.assert_allclose(check, t, rtol=1e-8, atol=1e-11 * abs(t).max())
    ar, _, az = np.cross(current.T, B.T.conj()).real.T / b.c.rho
    return np.array([t, h, ar, az])


def winding_field(b, coil=C, watts=15.0, f=F, q=3, quad=8, steps=8, speed=0.0, modes=HARMONICS):
    amps = np.sqrt(watts / (4 * coil.R))
    result = np.zeros((4, b.n))
    for m in modes:
        s = Series(b, m, driven(b, coil, m, q, quad), steps, keep_vectors=True)
        result += force(b, s, amps, f, speed)
    return result
