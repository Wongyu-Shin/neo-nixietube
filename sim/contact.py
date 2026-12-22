"""Direct discharge screen for a receding charged liquid-metal contact line.

A 2D section has a conducting sessile drop, a flat dielectric and a signed
uniform surface strip in its wake. The system is neutral. A metal residue
connected to the drop can cover part of the strip. Negative stationary
charge is assigned only to uncovered sites. This is a deliberately separate
model from the pickup electrodes in pickup3d.py. No probes are attached here.
"""

from __future__ import annotations

import csv
import json

import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve
from scipy.ndimage import map_coordinates

if __package__:
    from .gallium import ROOT, EPS0, drop
else:
    from gallium import ROOT, EPS0, drop

TERMS = [(0.6, 45), (4, 150), (10, 560), (-36, 23000)]


def section(step=0.05, covered=0.0, film=0.0, radius=12.0, eps_glass=4.6):
    """Return potential in V per microcoulomb/m² of remaining sheet.
    The metal and connected residue are the zero of potential. No normal
    flux crosses the exterior box. No other electrode or fixed charge.
    """
    if not (0 <= covered <= 1):
        raise ValueError("covered fraction outside [0,1]")
    x = np.linspace(-radius, radius, round(2 * radius / step) + 1)
    z = np.arange(-round(6 / step), round(9 / step) + 1) * step
    X, Z = np.meshgrid(x, z)

    # A thin sheet on glass changes dielectric coupling, not the prescribed
    # surface charge or the nominal footprint in this comparison.
    def eps(a):
        return np.where(
            a < -1 - film,
            1.0,
            np.where(a < -film, eps_glass, np.where(a < 0, 2.1, 1.0)),
        )

    dz = eps(z[:-1] + step / 2)
    along = (np.r_[0, dz] + np.r_[dz, 0]) / 2
    r, h = np.array(drop(0.5, "soda")["points"]).T
    metal = (Z >= 0) & (Z <= h[0]) & (abs(X) <= np.interp(Z, h[::-1], r[::-1]))
    rim = x[metal[z == 0][0]].min()
    length = 4.0
    end = rim - step * round(covered * length / step)
    metal |= (Z == 0) & (X >= end - 1e-7) & (X < rim)
    charged = (Z == 0) & (X >= rim - length - 1e-7) & (X < end - 1e-7)
    indices = np.arange(X.size).reshape(X.shape)
    a = np.r_[indices[:-1].ravel(), indices[:, :-1].ravel()]
    b = np.r_[indices[1:].ravel(), indices[:, 1:].ravel()]
    weights = np.r_[np.repeat(dz, len(x)), np.repeat(along, len(x) - 1)]
    weights[: (len(z) - 1) * len(x)].reshape(len(z) - 1, len(x))[:, [0, -1]] *= 0.5
    matrix = coo_matrix(
        (
            np.r_[weights, weights, -weights, -weights],
            (np.r_[a, b, a, b], np.r_[a, b, b, a]),
        )
    ).tocsc()
    free = np.flatnonzero(~metal.ravel())
    # In these units epsilon0 is pF/mm; 1 µC/m² = 1 pC/mm².
    rhs = -charged.ravel().astype(float) * step / EPS0
    phi = np.zeros(X.size)
    if np.any(charged):
        phi[free] = spsolve(
            matrix[free, :][:, free], rhs[free], permc_spec="MMD_AT_PLUS_A"
        )
    flux = matrix @ phi
    residual = max(
        abs(flux[free] - rhs[free]).max(), abs(flux[metal.ravel()].sum() + rhs.sum())
    )
    assert residual < 1e-6
    return x, z, phi.reshape(X.shape), metal, charged, float(residual)


def field_lines(grid, count=15):
    x, z, p, metal, charged, _ = grid
    dx = x[1] - x[0]
    start = x[charged[z == 0][0]]
    if not len(start):
        return []
    # Follow +grad(V) from the negative stationary strip through the gas.
    # A field line ending elsewhere cannot serve as a wall-to-drop path.
    z0 = int(np.argmin(abs(z)))
    gas = p[z0:]
    gz, gx = np.gradient(gas, dx)
    starts = np.linspace(start.min() + 0.12, start.max() - 0.12, count)
    points = np.stack((starts, np.full(count, 0.01 * dx)))
    paths = [[points[:, i].tolist()] for i in range(count)]
    potentials = [[float(np.interp(xi, x, gas[0]))] for xi in starts]
    live = np.ones(count, dtype=bool)

    def sample(array, coords):
        return map_coordinates(
            array,
            [(coords[1] / dx), ((coords[0] - x[0]) / dx)],
            order=1,
            mode="nearest",
        )

    def direction(coords):
        g = np.stack((sample(gx, coords), sample(gz, coords)))
        return g / np.maximum(1e-12, np.linalg.norm(g, axis=0))

    ds = dx * 0.42
    complete = []
    for _ in range(round(22 / ds)):
        if not live.any():
            break
        mid = points + direction(points) * ds / 2
        points += direction(mid) * ds * live
        value = sample(gas, points)
        reached = sample(metal[z0:].astype(float), points) > 0.5
        for i in np.where(live)[0]:
            xx, zz = points[:, i]
            if zz < 0 or zz >= z[-1] or abs(xx) >= x[-1]:
                live[i] = False
                continue
            if reached[i]:
                live[i] = False
                complete.append((np.array(paths[i]), np.array(potentials[i])))
            elif value[i] <= potentials[i][-1]:
                live[i] = False
            else:
                paths[i].append([xx, zz])
                potentials[i].append(value[i])
    return complete


def avalanche(points, voltage, pressure, coefficient=0.03):
    # Integrate alpha/N with the same E/N fit as web/app/discharge/model.ts.
    # A path is discarded if any interval would need an extrapolation.
    dv = np.diff(voltage)
    mm = np.linalg.norm(np.diff(points, axis=0), axis=1)
    density = pressure * (101325 / 760) / (1.380649e-23 * 293.15)
    scale = dv / mm * 1e24 / density
    sigma = np.geomspace(0.05, 200.0, 900)
    td = sigma[:, None] * scale
    ok = (td.min(axis=1) >= 10) & (td.max(axis=1) <= 9000)
    if not ok.any():
        return None
    field = td[ok]
    ion = sum(a * np.exp(-b / field) for a, b in TERMS)
    # dimensionless number of e-folds along the computed gas portion
    exponent = (ion * mm).sum(axis=1) * density * 1e-24
    passed = np.flatnonzero(exponent >= np.log1p(1 / coefficient))
    if not len(passed):
        return None
    index = passed[0]
    sig = sigma[ok][index]
    return dict(
        threshold=sig,
        length=mm.sum(),
        volts=dv.sum() * sig,
        tdMin=field[index].min(),
        tdMax=field[index].max(),
        integral=exponent[index],
        missing=abs(voltage[-1] / voltage[0]),
    )


def case(step=0.05, covered=0.0, film=0.0, radius=12.0, eps_glass=4.6, grid=None):
    if grid is None:
        grid = section(step, covered, film, radius, eps_glass)
    lines = field_lines(grid)
    record = dict(
        step=step,
        covered=covered,
        film=film,
        radius=radius,
        eps=eps_glass,
        residual=grid[-1],
        n=len(lines),
        vmax=float(grid[2][grid[3]].mean() - grid[2].min()),
        rows=[],
    )
    for pressure in (5, 10, 20, 40, 80, 160, 320, 760):
        for gamma in (0.01, 0.03, 0.1):
            fields = []
            for i, (points, v) in enumerate(lines):
                a = avalanche(points, v, pressure, gamma)
                if a and a["missing"] < 0.1:
                    fields.append((a["threshold"], i, a))
            if fields:
                _, i, a = min(fields)
                record["rows"].append(dict(torr=pressure, gamma=gamma, ray=i, **a))
    record["lines"] = [
        np.round(points[np.linspace(0, len(points) - 1, 48, dtype=int)], 4).tolist()
        for points, _ in lines
    ]
    return record


def generate():
    results = {}
    for key, opts in [
        ("clear", {}),
        ("film", dict(film=0.1)),
        ("half", dict(covered=0.5)),
        ("heavy", dict(covered=0.75)),
        ("coarse", dict(step=0.1)),
        ("fine", dict(step=0.025)),
        ("wide", dict(radius=20.0)),
    ]:
        row = case(**opts)
        print(
            key,
            row["n"],
            round(row["vmax"], 2),
            [
                (r["torr"], round(r["threshold"], 3), round(r["volts"], 1))
                for r in row["rows"]
                if r["gamma"] == 0.03
            ],
            flush=True,
        )
        results[key] = row
    path = ROOT / "web/app/gallium/wake.json"
    path.write_text(json.dumps(results, separators=(",", ":")) + "\n")
    with (ROOT / "web/public/lab/metal-wake.csv").open("w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=["case", *list(results["clear"]["rows"][0])])
        w.writeheader()
        for key, record in results.items():
            for row in record["rows"]:
                w.writerow(dict(case=key, **row))


if __name__ == "__main__":
    generate()
