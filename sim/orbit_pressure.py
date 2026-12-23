"""Static first-order capillary compliance to computed surface stress.

Evaluate the actual normal stress in a spherical collocation calculation
using independent sampling points. Constant and dipole parts are excluded
by volume conservation and force balance. Test the small-change assumption
at several tensions. An oxide with yield stress or memory is not a fluid
interface. These are prescribed trial tensions, not a fit to oxide data.
"""

from __future__ import annotations

from math import pi, sin, cos
import numpy as np
from scipy.special import sph_harm_y
from .orbit import G
from .orbit_wall import Chamber, sphere
from .orbit_season import fluid
from .orbit_oil import setup
from .orbit_focus import displacement
from .feedback_report import csvfile
from .pulse_report import write


def quadrature(n=12):
    t, w = np.polynomial.legendre.leggauss(n)
    phi = 2 * pi * np.arange(2 * n) / (2 * n)
    unit = np.stack(
        np.broadcast_arrays(
            np.sqrt(1 - t[:, None] ** 2) * np.cos(phi),
            np.sqrt(1 - t[:, None] ** 2) * np.sin(phi),
            t[:, None],
        ),
        axis=-1,
    ).reshape(-1, 3)
    return unit, np.repeat(w, 2 * n) * pi / n


def modes(nmax, unit):
    t = np.arccos(unit[:, 2])
    p = np.arctan2(unit[:, 1], unit[:, 0])
    degree, m = np.array([(j, k) for j in range(nmax + 1) for k in range(-j, j + 1)]).T
    return degree, sph_harm_y(degree[:, None], m[:, None], t, p)


def normal_stress(sources, f, unit, center, a, mu):
    # n . stress . n / mu = -6 sum [(n.r)^2 (f.r) / |r|^5].
    strength = f.reshape(-1, 3)
    samples = []
    for i in range(0, len(unit), 80):
        n = unit[i : i + 80]
        dr = center + a * n[:, None, :] - sources[None, :, :]
        w = np.einsum("ijk,ijk->ij", dr, dr) ** (-2.5)
        rad = np.einsum("ijk,ik->ij", dr, n)
        force = np.einsum("ijk,jk->ij", dr, strength)
        samples.append(-6 * mu * np.sum(w * rad**2 * force, axis=1))
    return np.concatenate(samples)


def spectrum(stress, quad, a, gamma, limit=8):
    ll, q = quad
    freq = np.arange(limit + 1)
    safe = (freq - 1) * (freq + 2)
    coeff = ll @ stress
    fac = np.zeros(limit + 1)
    fac[2:] = (a * 1e-3) ** 2 * 1e6 / (gamma * safe[2:])
    degree = np.floor(np.sqrt(np.arange(len(coeff)))).astype(int)
    shape = np.real((fac[degree] * coeff) @ q)
    pct = float(np.max(abs(shape)) / (10 * a))
    return dict(
        peak=float(abs(shape).max()),
        percent=pct,
        rms=float(np.mean(shape**2) ** 0.5),
        quadrupole=float(np.linalg.norm(coeff[degree == 2])),
        high=float(np.linalg.norm(coeff[degree >= 6])),
    )


def basis(samples, limit=8):
    unit, weight = quadrature(samples)
    _, Y = modes(limit, unit)
    _, U = modes(limit, sphere(1152))
    return unit, (Y.conj() * weight, U)


def motion(p):
    v = displacement(np.column_stack((p[:, :2], -abs(p[:, 2])))).reshape(len(p), 3, 2)
    return (-np.sign(p[:, 2, None]) * v[:, :, 0]).reshape(-1, 1)


def run():
    summary = []
    a = 2.0
    grid = ((7, 112, 12), (9, 144, 14))
    for n, nodes, samples in grid:
        domain = Chamber(n, 1.7, 3).driving(motion)
        unit, quad = basis(samples)
        for free in (False, True):
            mobility = domain.mobility(
                a, nodes=nodes, gap=0.33, free=free, audit=False
            )[0, 0]
            for z in (0.0, 4.0, 6.9):
                for angle in range(0, 360, 45):
                    # A fixed wide orbit centred 8 mm to the right.
                    x = 8 + 6 * cos(angle * pi / 180)
                    y = 6 * sin(angle * pi / 180)
                    probe = domain.mobility(
                        a, x, z, nodes=nodes, gap=0.33, free=free, full=True, y=y
                    )
                    for t in (18.0, 30.0):
                        rho, mu = fluid(10, t)
                        u, b = setup(t)
                        w = u * mobility / 8.0
                        acc = (
                            np.array([x * w * w / G, y * w * w / G - 1.0, 0.0, 0.0]) * u
                        )
                        acc[-1] = w * b
                        f = probe["forces"] @ acc
                        field = normal_stress(
                            probe["sources"], f, unit, np.array([x, y, z]), a, mu
                        )
                        # Difference between the centrifugal potential over
                        # the sphere and that of the displaced carrier.
                        field += (
                            0.5
                            * (6280 - rho)
                            * w
                            * w
                            * (a * 0.001) ** 2
                            * (1.0 - unit[:, 2] ** 2)
                        )
                        for gamma in (0.1, 0.3, 0.52):
                            result = spectrum(field, quad, a, gamma)
                            summary.append(
                                dict(
                                    grid=n,
                                    nodes=nodes,
                                    d=4.0,
                                    mobile=free,
                                    t=t,
                                    z=z,
                                    angle=angle,
                                    gamma=gamma,
                                    omega=w,
                                    **result,
                                )
                            )
        print(
            n,
            len(summary),
            max(s["percent"] for s in summary if s["grid"] == n),
            flush=True,
        )
        csvfile("orbit-oil-shape", summary)
        del domain
    comparison = []
    for n, _, _ in grid:
        for free in (False, True):
            for gamma in (0.1, 0.3, 0.52):
                s = [
                    r
                    for r in summary
                    if r["grid"] == n and r["mobile"] == free and r["gamma"] == gamma
                ]
                worst = max(s, key=lambda v: v["peak"])
                central = max(v["peak"] for v in s if v["z"] == 0.0)
                comparison.append(dict(central=central, **worst))
    write("orbit-oil-shape", comparison)


if __name__ == "__main__":
    run()
