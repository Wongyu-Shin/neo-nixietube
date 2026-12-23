"""Temperature and visibility screen for the metal ornament.

Use 18..30 C to avoid relying on a supercooled alloy. Both viscosity
models are idealised. The oil estimate interpolates Shin-Etsu KF-96-1000cs and KF-96H-10000cs
(Tables 1 and 7) logarithmically in kinematic viscosity and linearly in
volume; not a specification for an RC shock oil.
"""

from __future__ import annotations
import numpy as np
from itertools import product
from scipy.stats import qmc
from scipy.optimize import brentq
from .orbit import G, Policy, material, scenario
from .orbit_wall import Chamber
from .pulse_report import write
from .feedback_report import csvfile

T = np.array([18.0, 20.0, 22.0, 24.0, 26.0, 28.0, 30.0])


def fluid(oil, t):
    if oil:
        vol = 1.0 + (0.00094 if oil == 10 else 0.022 / 25.0) * (t - 25.0)
        rho = (975.0 if oil == 10 else 970.0) / vol
        v = [17500.0, 10000.0, 6370.0] if oil == 10 else [1720.0, 1000.0, 633.0]
        nu = np.exp(np.interp(t, [0, 25, 50], np.log(v)))
        return rho, nu * rho * 1.0e-6
    return 1277.0 - 0.654 * t, 12.1 * np.exp((-1233.0 + t) * t / (9900 + 70 * t))


def relax(oil, t, d, move):
    rho, mu = fluid(oil, t)
    return d * d * (6280.0 - rho) * G * 1.0e-6 / (18.0 * mu) * move


def property_grid():
    sample = []
    drum = Chamber(6, 2.25)
    for diameter in np.r_[np.arange(1.1, 2.51, 0.1), np.arange(3.5, 5.11, 0.1)]:
        for free in (False, True):
            mat = drum.mobility(
                diameter / 2, nodes=112, gap=0.33, free=free, audit=False
            )
            sample.append(
                dict(
                    d=round(float(diameter), 2),
                    free=free,
                    factor=0.5 * (mat[0, 0] + mat[1, 1]),
                )
            )
    csvfile("orbit-season-wall", sample)
    return sample


def movement(table, d, moving):
    base = np.interp(
        d,
        [v["d"] for v in table if not v["free"]],
        [v["factor"] for v in table if not v["free"]],
    )
    mobile = np.interp(
        d,
        [v["d"] for v in table if v["free"]],
        [v["factor"] for v in table if v["free"]],
    )
    return np.where(moving, mobile, base)


def design(table):
    rows = []
    # The centre follows the estimated speed, never the exact temperature.
    error, wet, x0, lag, t = np.array(
        list(product((0.93, 1.07), (0, 1), (-1.0, 1.0), (0.07, 0.22), T))
    ).T
    for oil, adaptive in product((0, 1, 10), (False, True)):
        choices = (
            np.arange(360, 501, 5) if oil == 10 else np.arange(120, 241, 5)
        ) / 100.0
        diameter = choices[:, None]
        u = relax(oil, t, diameter, movement(table, diameter, wet))
        c = np.clip(u * error / 0.90, 6.0, 12.0) if adaptive else np.full_like(u, 8.0)
        radius = np.minimum(6.0, np.minimum(c - 1, 17.0 - c))
        # Conditioning grid, upper speed unchanged across designs.
        policy = Policy(c, radius, 1.05)
        score = scenario(
            policy,
            speed=u,
            scale=error,
            x0=x0,
            y0=2.0,
            lag=lag,
            diameter=diameter,
            dt=0.025,
        )
        for i, d in enumerate(choices):
            vals = [int(score["ok"][i, t == test].sum()) for test in T]
            rows.append(
                dict(
                    oil=oil,
                    d=float(d),
                    adaptive=adaptive,
                    count=len(t),
                    passes=sum(vals),
                    worst=min(vals),
                    safe=int((score["limit"][i] > 60).sum()),
                    slow=float(u[i].min()),
                    fast=float(u[i].max()),
                    **{"T%d" % q: n for q, n in zip(T, vals)},
                )
            )
    csvfile("orbit-season", rows)
    return rows


def perturb(table, chosen):
    table2 = []
    u = qmc.Sobol(10, scramble=True, seed=706224).random_base2(11).T
    t = 18 + 12 * u[0]
    wet = u[1] > 0.5
    for row in chosen:
        d = row["d"] + 0.06 * (u[2] - 0.5)
        v = relax(row["oil"], t, d, movement(table, d, wet)) / (0.94 + 0.12 * u[3])
        scale = 0.92 + 0.16 * u[4]
        c = np.clip(v * scale / 0.9, 6, 12) if row["adaptive"] else np.full_like(v, 8.0)
        radius = np.minimum(6.0, np.minimum(c - 1, 17.0 - c))
        p = Policy(c, radius, 1.05)
        score = scenario(
            p,
            speed=v,
            scale=scale,
            tilt=(u[5] - 0.5),
            x0=3.0 * u[6] - 1.5,
            y0=1.0 + 2.0 * u[7],
            lag=0.06 + 0.18 * u[8],
            ripple=0.12,
            shrink=0.12 * u[9],
            diameter=d,
            dt=0.02,
        )
        for m in (False, True):
            ind = wet == m
            table2.append(
                dict(
                    oil=row["oil"],
                    d=row["d"],
                    adaptive=row["adaptive"],
                    mobile=m,
                    n=int(ind.sum()),
                    ok=int(score["ok"][ind].sum()),
                    left=int((score["limit"][ind] <= 60).sum()),
                    lo=float(v[ind].min()),
                    hi=float(v[ind].max()),
                )
            )
    csvfile("orbit-season-audit", table2)
    return table2


def run():
    table = property_grid()
    sweep = design(table)
    chosen = []
    for oil, adaptive in product((0, 1, 10), (False, True)):
        a = [s for s in sweep if s["oil"] == oil and s["adaptive"] == adaptive]
        k = max(a, key=lambda s: (s["worst"], s["passes"], s["d"]))
        print(k, flush=True)
        chosen.append(k)
        compare = 4.0 if oil == 10 else 2.0
        if k["d"] != compare:
            chosen.append(next(s for s in a if s["d"] == compare))
    audit = perturb(table, chosen)
    steel = brentq(
        lambda t: material("steel", 2.0, t)["u"] - material()["u"], 15.0, 20.0
    )
    write(
        "orbit-season",
        dict(steel=steel, temperatures=T, grid=table, summary=sweep, check=audit),
    )


if __name__ == "__main__":
    run()
