"""Sample the oil velocity, and compare back-flow to swept metal volume."""

from __future__ import annotations
import numpy as np
from .transit_forms import Drop, rule, polynomials
from .transit_stokes import stokes, line, Tank


def sample(tank, drop, result, x, z):
    """Cylindrical velocity components in signed (x,z) meridional coordinates."""
    vr, vz = result["vel"]
    nr = (vr.shape[0] - 1) // 2
    nt = (vr.shape[1] - 1) // 2
    x, z = np.broadcast_arrays(x, z)
    theta = np.arctan2(abs(x.ravel()), z.ravel() - drop.origin)
    inner, _ = drop.radial(np.cos(theta))
    outer, _ = tank.outer(drop.origin, theta)
    dist = np.hypot(x.ravel(), z.ravel() - drop.origin)
    ok = (dist >= inner - 1.0e-9) & (dist <= outer + 1.0e-9)
    u = (
        np.clip(
            np.log(np.maximum(dist, inner) / inner) / np.log(outer / inner), 0.0, 1.0
        )
        * nr
    )
    i = np.clip(np.floor(u).astype(int), 0, nr - 1)
    t = result["theta"][::2]
    j = np.clip(t.searchsorted(theta) - 1, 0, nt - 1)
    v = (theta - t[j]) / (t[j + 1] - t[j])
    M = line(2 * (u - i) - 1)[0]
    N = line(2 * v - 1)[0]

    def eval_at(nodes):
        a = nodes[
            2 * i[:, None, None] + np.arange(3)[None, :, None],
            2 * j[:, None, None] + np.arange(3),
        ]
        y = np.einsum("ij,ijk,ik->i", M, a, N)
        return np.where(ok, y, np.nan).reshape(x.shape)

    return eval_at(vr) * np.sign(x), eval_at(vz)


def balance(tank, drop, result):
    """Oil passing the equator versus velocity integrated over the lower cap.

    The equator for this comparison is a fixed plane in the lab at the
    instantaneous expansion origin. Both fluxes omit 2*pi.
    """
    nr = (result["vel"].shape[1] - 1) // 2
    r0 = drop.radial(np.array([0.0]))[0][0]
    g, w = rule(7)
    u = (np.arange(nr)[:, None] + 0.5 * (g + 1)) / nr
    k = np.log(tank.radius / r0)
    r = r0 * np.exp(k * u)
    vz = sample(tank, drop, result, r, drop.origin)[1]
    oil = np.sum(vz * r**2 * k * w / (2 * nr))
    x, w = rule(max(64, 2 * drop.order + 2))
    x = (x + 1) / 2
    r, d = drop.radial(x)
    du = result["du"]
    growth = 0.0
    if len(du) > 1:
        P = polynomials(x, drop.order)[0][:, 2:]
        growth = (P - drop.tangent_basis()) @ du[1:]
    # z-directed translation sweeps projected disk area plus deformation.
    metal = 0.5 * du[0] * r0 * r0 + 0.5 * w @ (r**2 * growth)
    return float(oil), float(metal)


def snapshot(a, seconds):
    i = np.argmin(abs(np.array(a["times"]) - seconds))
    v = a["outline"][i]
    drop = Drop(v[0], np.asarray(v[1:]))
    tau = a["tau"]
    tank = Tank(a["radius"])
    cfg = a["test"]
    s = stokes(drop, tank, cfg["nr"], cfg["nt"], a["bo"], slip=cfg["slip"], fields=True)
    oil, metal = balance(tank, drop, s)
    top, bot = drop.interval()
    # Cross-section, positive half. x and z in mm, speeds in mm/s.
    xs = np.linspace(0, tank.radius, 20)
    zs = np.linspace(0.10, tank.height - 0.10, 21)
    x, z = np.meshgrid(xs, zs)
    dx, dz = sample(tank, drop, s, x, z)
    points = np.stack([2 * x, 2 * z, dx * 2 / tau, dz * 2 / tau], axis=-1).reshape(
        -1, 4
    )
    points = points[np.isfinite(points).all(axis=1)]
    line2 = drop.outline(np.linspace(np.pi, 0.0, 121)) * 2
    scale = 2 * np.pi * 8 / tau
    profiles = []
    for f in np.linspace(0.0, 1.0, 71):
        r0 = drop.radial(np.array([0.0]))[0][0]
        r = r0 + f * (tank.radius - r0)
        profiles.append(
            [2 * r, float(sample(tank, drop, s, r, drop.origin)[1]) * 2 / tau]
        )
    return dict(
        t=a["times"][i],
        z=2 * drop.origin,
        centre=a["states"][i]["centre"] * 2,
        top=2 * top,
        bottom=9 - 2 * bot,
        peak=np.max(np.hypot(dx[np.isfinite(dx)], dz[np.isfinite(dx)])) * 2 / tau,
        outline=np.round(line2, 6),
        field=np.round(points, 5),
        profile=np.round(profiles, 7),
        err=abs(1.0 + oil / metal),
        oil=oil * scale,
        metal=metal * scale,
    )
