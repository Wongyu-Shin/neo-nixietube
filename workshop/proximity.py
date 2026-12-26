"""First-order extra heating in the copper from time-varying magnetic fields.

The field driving each wire comes from the other circular filaments, four
magnetised cores and the resting conductor. Approximate each local section
as a straight, nonmagnetic, isolated round wire in that uniform field.
Use RMS phasors. Eddy current reaction between wires and curvature of an
individual turn are not included. Do not use this to size protection.
"""

from math import pi
from types import SimpleNamespace
import numpy as np
from scipy.special import jv

from .poles import circular, cloud, direct, dot
from .polereaction import incident
from .swirl import CU, MU0


def factors(radius, hz, order=32):
    """AC/DC ratio of transport resistance, W/m per T^2 transverse.

    For e^-iwt, k^2=i omega mu / rho. At the wire surface match A_z
    and its normal derivative to B (r + const/r) cos(theta). The inside
    potential is B 2 J1(kr)/(k J0(ka)) cos(theta). For an axial field use
    A_phi = B J1(kr)/(k J0(ka)); integration gives half the transverse loss.
    """
    assert radius > 0 and hz > 0
    omega = 2 * pi * hz
    k = np.sqrt(1j * omega * MU0 / CU)
    u = k * radius
    f0 = jv(0, u)
    skin = np.real(0.5 * u * f0 / jv(1, u))
    t, w = np.polynomial.legendre.leggauss(order)
    r = radius * 0.5 * (1 + t)
    v = 2 * jv(1, k * r) / (k * f0)
    excess = pi * omega**2 / CU * 0.5 * radius * (w @ (r * np.abs(v) ** 2))
    return skin, excess


def locations(c, ntheta):
    """Turn centres and current directions on the first of four identical poles."""
    t = 2 * pi * (np.arange(ntheta) + 0.5) / ntheta
    a, z = c.wind()
    x, y = np.cos(t), np.sin(t)
    cx = np.outer(a, x).ravel() + c.offset * 0.001
    cy = np.outer(a, y).ravel()
    points = np.column_stack((cx, cy, np.repeat(z, ntheta)))
    tangent = np.tile(np.column_stack((-y, x, x * 0)), (len(a), 1))
    ds = np.repeat(a, ntheta) * 2 * pi / ntheta
    return points, tangent, ds


def neighbouring(xyz, c, phase, *, ring=True):
    """External H at a turn centre, excluding only that filament."""
    a, h = c.wind()
    x, y, z = xyz.T
    out = np.zeros_like(xyz, dtype=complex)
    for index, (i, j) in enumerate(((1, 0), (0, 1), (-1, 0), (0, -1))):
        if index and not ring:
            break
        dx = x - 0.001 * i * c.offset
        dy = y - 0.001 * j * c.offset
        r = np.hypot(dx, dy)
        dz = z[:, None] - h
        own = (abs(dz) < 1e-10) & (abs(r[:, None] - a) < 1e-10)
        assert np.all(own.sum(1) == int(index == 0))
        dr, dh = circular(r[:, None], np.where(own, 1.0, dz), a)
        s = np.where(own, 0.0, dr).sum(1) / r
        out += 1j ** (phase * index) * np.column_stack((dx * s, dy * s, np.where(own, 0.0, dh).sum(1)))
    return out


def reaction(xyz, branch, hz):
    """Field from all core poles and the induced currents in the liquid."""
    v = [mode.current_density(hz) for mode in branch.modes]
    q = branch.charge + branch.poles(v)
    src = cloud(branch.g, q)
    result = []
    for start in range(0, len(xyz), 64):
        p = xyz[start : start + 64]
        obs = SimpleNamespace(
            xyz=np.repeat(p, 3, axis=0), N=np.tile(np.eye(3), (len(p), 1)), area=np.ones(len(p) * 3)
        )
        h = sum(mat @ j for mat, j in zip(incident(branch.b, obs, branch.orders), v)).reshape(-1, 3)
        result.append(h + direct(p, src, phase=branch.phase, ring=branch.ring))
    return np.vstack(result)


def band(branch, hz, n=12):
    """One winding or a fourfold array. Reflected sideband gives the same integral."""
    c = branch.c
    points, tangent, ds = locations(c, n)
    B = MU0 * (neighbouring(points, c, branch.phase, ring=branch.ring) + reaction(points, branch, hz))
    parallel = abs(dot(B, tangent)) ** 2
    transverse = np.sum(np.abs(B) ** 2, axis=1) - parallel
    skin, p = factors(0.0005 * c.wire, hz)
    return (4 if branch.ring else 1) * np.array(
        [c.R, c.R * (skin - 1), p * (ds @ transverse), 0.5 * p * (ds @ parallel)]
    )


def losses(base, signal, ntheta=12):
    assert signal.east == 1
    frequencies, amps = signal.bands()
    return sum(
        abs(a[0]) ** 2 * band(base.circuits[abs(j - 1)], f, ntheta)
        for j, (a, f) in enumerate(zip(amps, frequencies))
    )
