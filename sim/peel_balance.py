"""Test stationarity of a clean constant-tension bridge using the silhouettes.

No differentiation of a noisy radius twice. Four smooth variations vanish
at both boundaries and can be combined to conserve the measured volume.
Units: mm, mN, uJ. The oxidised interface need not have a single tension.
"""

import numpy as np
from scipy.integrate import solve_bvp

from .peel_frames import Shape, frusta

RHO = 6250.0
GAMMA = 0.624
G = 9.80665


def energy(p, gamma=GAMMA, rho=RHO):
    v, s, _ = frusta(p)
    dz = np.diff(p.z)
    a, b = p.r[:-1], p.r[1:]
    first = np.pi * np.sum(
        dz
        * (
            p.z[:-1] * (a * a + a * b + b * b) / 3
            + dz * (a * a + 2 * a * b + 3 * b * b) / 12
        )
    )
    potential = rho * G * 1.0e-6 * first
    return dict(
        zbar=first / v,
        gravity=potential,
        side=gamma * s,
        volume=v,
        free=gamma * s + potential,
    )


def modes(p, n=4):
    if p.z[0] != 0 or not np.all(p.r > 0):
        raise ValueError("A positive attached bridge is required")
    return np.sin(np.arange(1, n + 1)[:, None] * np.pi * p.z / p.z[-1])


def gradients(p, n=4):
    """Frustum gradients of volume, side area and potential with respect to mm."""
    t = modes(p, n)
    dr = np.diff(p.r)
    dz = np.diff(p.z)
    sl = np.hypot(dz, dr)
    a, b = p.r[:-1], p.r[1:]
    x, y = t[:, :-1], t[:, 1:]
    ds = np.pi * np.sum((x + y) * sl + (a + b) * dr * np.diff(t, axis=1) / sl, axis=1)
    v = dz * ((2 * a + b) * x + (2 * b + a) * y) * np.pi / 3
    m = p.z[:-1] * v + np.pi * dz * dz * ((a + b) * x + (a + 3 * b) * y) / 6
    return v.sum(axis=1), ds, m.sum(axis=1)


def check(p, gamma=GAMMA, rho=RHO):
    v, s, m = gradients(p)
    surface = s - v * (v @ s) / (v @ v)
    weight = rho * G * 1.0e-6 * (m - v * (v @ m) / (v @ v))
    f = gamma * surface + weight
    limit = -weight @ surface / max(surface @ surface, 1.0e-24)
    return dict(
        surface=surface,
        weight=weight,
        norm=np.linalg.norm(f),
        best=limit,
        bounded=np.linalg.norm(weight + np.clip(limit, 0.3, 0.8) * surface),
        direction=f / max(np.linalg.norm(f), 1.0e-14),
        pressure=1000 * (v @ (gamma * s + rho * G * 1.0e-6 * m)) / (v @ v),
    )


def shape(p, gamma=GAMMA, rho=RHO):
    """Young-Laplace BVP with height, both pinned edge radii and volume supplied.

    Parametrise by arc length. Overhangs are allowed but flagged when a
    horizontal contour comparison would be ambiguous. No stability claim.
    """
    target = frusta(p)[0]
    H = p.z[-1]
    rb, rt = p.r[0], p.r[-1]
    hydro = rho * G * 1.0e-6 / gamma

    def fun(t, y, k):
        r, z, a, _ = y
        return k[1] * np.array(
            [
                np.cos(a),
                np.sin(a),
                k[0] - hydro * z - np.sin(a) / np.maximum(r, 1.0e-6),
                np.pi * r**2 * np.sin(a),
            ]
        )

    def bc(left, right, k):
        return np.array(
            [
                left[0] - rb,
                left[1],
                left[3],
                right[0] - rt,
                right[1] - H,
                right[3] - target,
            ]
        )

    arc = np.r_[0.0, np.cumsum(np.hypot(np.diff(p.z), np.diff(p.r)))]
    t = np.linspace(0.0, 1.0, 101)
    for seed in ("observed", "barrel", "waist"):
        s = t * arc[-1]
        if seed == "observed":
            z = np.interp(s, arc, p.z)
            r = np.interp(s, arc, p.r)
        else:
            z = t * H
            r = rb + t * (rt - rb)
            r += (1 if seed == "barrel" else -1) * 0.15 * np.sin(np.pi * t)
        angle = np.unwrap(np.arctan2(np.gradient(z), np.gradient(r)))
        vol = np.r_[0, np.cumsum(np.pi * 0.5 * (r[1:] ** 2 + r[:-1] ** 2) * np.diff(z))]
        k = (angle[-1] - angle[0]) / arc[-1] + np.mean(
            np.sin(angle) / np.maximum(r, 0.02) + hydro * z
        )
        result = solve_bvp(
            fun,
            bc,
            t,
            np.stack((r, z, angle, vol)),
            [k, arc[-1]],
            tol=2.0e-6,
            max_nodes=2400,
        )
        if not result.success or result.p[1] <= 0:
            continue
        rp, zp, ang, V = result.sol(np.linspace(0.0, 1.0, 1601))
        if np.min(rp) <= 0 or np.min(np.diff(zp)) <= 0:
            continue
        force = (
            gamma * np.pi * (rp**2 * (result.p[0] - hydro * zp) - 2 * rp * np.sin(ang))
        )
        balance = max(abs(force[0] - force - rho * G * 1.0e-6 * V))
        slope = 180 - np.degrees(ang[0])
        err = np.interp(p.z, zp, rp) - p.r
        return dict(
            baseAngle=slope,
            load=force[-1],
            balance=balance,
            pressure=result.p[0] * gamma * 1000,
            rms=np.sqrt(np.trapezoid(err**2, p.z) / H) * 1000,
            peak=np.max(abs(err)) * 1000,
            z=zp[::16],
            r=rp[::16],
        )
    return None


def report():
    from .peel_digest import LAB, save, table
    import csv

    with open(LAB / "metal-peel-radius.csv") as f:
        all_rows = {}
        for row in csv.DictReader(f):
            all_rows.setdefault((int(row["movie"]), int(row["i"])), []).append(
                [float(row[k]) for k in ("z_mm", "r_mm", "shift_mm")]
            )
    out = []
    for movie, indices in (
        (1, [130, 135, 140, 145, 155, 165]),
        (2, [80, 125, 170, 215, 240, 260, 274]),
        (3, [250, 475, 700, 925, 1150]),
    ):
        for i in indices:
            p = Shape(*np.array(all_rows[movie, i]).T)
            solution = shape(p)
            out.append(dict(movie=movie, i=i, model=solution, **energy(p), **check(p)))
    save("mechanics", out, 9)
    rows = []
    for item in out:
        m = item["model"]
        rows.append(
            dict(
                movie=item["movie"],
                i=item["i"],
                norm_mN=item["norm"],
                best_N_m=item["best"],
                bounded_mN=item["bounded"],
                rms_um=m["rms"] if m else None,
                peak_um=m["peak"] if m else None,
                force_mN=m["load"] if m else None,
                balance_mN=m["balance"] if m else None,
            )
        )
    table("balance", rows)


if __name__ == "__main__":
    report()
