"""Static liquid-metal shape, depinning screen and capacitive pickup.
Run from the root with python sim/gallium.py. Dimensions in mm unless noted.
This file does not infer charge transfer from surface energies.
"""

from __future__ import annotations

import csv
import json
import math
from dataclasses import dataclass
from pathlib import Path

import numpy as np
from scipy.integrate import solve_ivp
from scipy.optimize import brentq
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import splu

ROOT = Path(__file__).resolve().parents[1]
G = 9.80665
RHO = 6440.0  # kg/m³, model assumption
GAMMA = 0.5346  # N/m, low-oxygen reference from Liu, Sen & Kim
EPS0 = 8.8541878188e-3  # pF/mm
ANGLES = {"soda": (146.8, 121.5), "af": (161.2, 144.4)}
WEIGHTS = [0.25, 0.5, 1.0]
TOP = 9.0


def profile(mass=0.5, angle=134.15, *, gravity=G, count=201):
    """Axisymmetric sessile Young-Laplace solution parametrised by arc length.
    r, z (down from apex), tangent angle, enclosed volume. Axis limit gives
    d(angle)/ds = 1/b where b is the apex radius of curvature.
    """
    if not (
        0 < mass <= 2
        and 0 < angle < 180
        and math.isfinite(gravity)
        and gravity >= 0
        and count >= 2
    ):
        raise ValueError("outside the droplet model")
    limit = math.radians(angle)
    target = 1e6 * mass / RHO
    radius = (3 * target / (4 * math.pi)) ** (1 / 3)
    hydro = RHO * gravity / GAMMA * 1e-6

    def solve(b, dense=False):
        def rhs(_s, state):
            r, z, a, _ = state
            return [
                math.cos(a),
                math.sin(a),
                2 / b + hydro * z - math.sin(a) / r,
                math.pi * r**2 * math.sin(a),
            ]

        def stop(_s, state):
            return state[2] - limit

        stop.terminal = True
        start = 1e-6
        sol = solve_ivp(
            rhs,
            # With zero gravity even the trial radius at the upper
            # bracket may require more than 80 mm of arc.
            (start, max(80.0, 1.05 * b * limit)),
            [start, start**2 / (2 * b), start / b, 0.0],
            events=stop,
            rtol=2e-10,
            atol=1e-12,
            dense_output=dense,
        )
        if sol.status != 1:
            raise ArithmeticError("contact angle was not reached")
        return sol

    high = radius * 30
    for _ in range(32):
        high_error = solve(high).y[3, -1] - target
        if high_error >= 0:
            break
        high *= 2
    else:
        raise ArithmeticError("could not bracket the requested volume")

    def residual(trial):
        return high_error if trial == high else solve(trial).y[3, -1] - target

    b = brentq(residual, radius * 0.6, high)
    sol = solve(b, True)
    arc = np.linspace(0.0, sol.t[-1], count)
    r, z, a, v = sol.sol(arc)
    r[0] = z[0] = a[0] = v[0] = 0.0
    return r, z[-1] - z, v[-1], b


def drop(mass, material, count=201):
    adv, rec = ANGLES[material]
    angle = (adv + rec) / 2
    r, h, vol, b = profile(mass, angle, count=count)
    width = 2 * r[-1]
    pin = GAMMA * width * (math.cos(math.radians(rec)) - math.cos(math.radians(adv)))
    ratio = pin / (G * mass)
    return dict(
        mass=mass,
        surface=material,
        adv=adv,
        rec=rec,
        theta=angle,
        volume=vol,
        apexRadius=b,
        width=width,
        area=math.pi * r[-1] ** 2,
        diameter=2 * r.max(),
        height=h[0],
        pin=pin,
        angle=math.degrees(math.asin(ratio)) if ratio <= 1 else None,
        points=np.column_stack((r, h)).round(6).tolist(),
    )


@dataclass(frozen=True)
class Stack:
    # The top/bottom and side edges of this numerical window are grounded.
    half: float = 32
    above: float = 12
    below: float = 8
    glass: float = 1.0
    eps: float = 4.6
    film: float = 0
    film_eps: float = 2.1
    separation: float = 1.0
    extent: float = 14.0
    width: float = 12
    trail: float = -16.0


def influence(points, center, step=0.2, stack=Stack()):
    """2D section through a conducting drop above two equipotential pads.

    Two independent 1 V weighting fields, collapsed equipotential liquid
    nodes and a zero-total-charge constraint on the metal. The same graph
    yields capacitance from electrode flux. No fit to TENG output is used.
    """
    r, h = np.array(points).T

    # Stretch the vertical grid to include each thin interface exactly.
    def span(a, b):
        return (
            np.linspace(a, b, max(1, round((b - a) / step)) + 1)[:-1] if b > a else []
        )

    z = np.r_[
        span(-stack.below, -stack.glass - stack.film),
        span(-stack.glass - stack.film, -stack.film),
        span(-stack.film, 0),
        span(0, stack.above),
        stack.above,
    ]
    x = np.linspace(-stack.half, stack.half, round(2 * stack.half / step) + 1)
    dx = x[1] - x[0]
    dz = np.diff(z)
    # Piecewise constant permittivity at the middle of vertical edges.
    mid = (z[:-1] + z[1:]) / 2
    eps = np.where(
        mid < -stack.glass - stack.film,
        1.0,
        np.where(mid < -stack.film, stack.eps, np.where(mid < 0, stack.film_eps, 1.0)),
    )
    # Horizontal edges use two half heights in parallel.
    eps_x = (np.r_[0, eps * dz] + np.r_[eps * dz, 0]) / (2 * dx)
    X, Z = np.meshgrid(x, z)
    metal = (
        (Z >= 0) & (Z <= h[0]) & (np.abs(X - center) <= np.interp(Z, h[::-1], r[::-1]))
    )
    pads = (
        np.isclose(Z, -stack.glass - stack.film)
        & (abs(X) >= stack.separation / 2 - 1e-8)
        & (abs(X) <= stack.extent + 1e-8)
    )
    # Nodes 0,1 are the pads, 2 is the reference and 3 the floating drop.
    label = np.full(X.shape, -1)
    label[pads & (X < 0)] = 0
    label[pads & (X >= 0)] = 1
    label[[0, -1], :] = 2
    label[:, [0, -1]] = 2
    label[metal] = 3
    free = label < 0
    label[free] = 4 + np.arange(free.sum())
    a = np.r_[label[:-1].ravel(), label[:, :-1].ravel()]
    b = np.r_[label[1:].ravel(), label[:, 1:].ravel()]
    w = np.r_[np.repeat(eps * dx / dz, len(x)), np.repeat(eps_x, len(x) - 1)]
    graph = coo_matrix(
        (np.r_[w, w, -w, -w], (np.r_[a, b, a, b], np.r_[a, b, b, a]))
    ).tocsc()
    potential = np.zeros((graph.shape[0], 2))
    potential[0, 0] = potential[1, 1] = 1
    solver = splu(graph[3:, 3:], permc_spec="MMD_AT_PLUS_A")
    potential[3:] = solver.solve(-graph[3:, :2].toarray())
    flux = graph @ potential
    assert abs(flux[3:]).max() < 1e-8 and abs(flux[:3].sum(axis=0)).max() < 1e-7
    assert abs(flux[0, 1] - flux[1, 0]) < 1e-8
    capacitance = flux[:2] * EPS0 * stack.width
    wall = label[np.argmin(abs(z)), np.argmin(abs(x - stack.trail))]
    if wall == 3:
        raise ValueError("the fixed charge must be left behind the drop")
    return np.stack([potential[3], potential[wall]]), capacitance


def trace(points, step=0.2, stack=Stack(), pitch=0.5):
    # Delta induced charge after a stroke with a fixed, previously deposited
    # opposite charge on the wall. The two modes use exactly the same metal.
    rows = []
    for x in np.arange(-10.0, 10.0 + 1e-9, pitch):
        phi, c = influence(points, x, step, stack)
        row = [x]
        for v in (np.array([-0.5, 0.5]), np.ones(2)):
            body, wall = phi @ v
            row.extend([body, wall, v @ c @ v])
        rows.append(row)
    return np.array(rows)


def response(rows):
    diff = rows[:, 1] - rows[:, 2]
    common = rows[:, 4] - rows[:, 5]
    return dict(
        differential=float(np.ptp(diff)),
        tied=float(np.ptp(common)),
        parasitic=float(np.ptp(rows[:, 2])),
        cmin=float(rows[:, 3].min()),
        cmax=float(rows[:, 3].max()),
    )


def generate():
    folder = ROOT / "web/public/lab"
    data = ROOT / "web/app/gallium"
    data.mkdir(parents=True, exist_ok=True)
    folder.mkdir(parents=True, exist_ok=True)
    shapes = [drop(m, s) for s in ANGLES for m in WEIGHTS]
    for d in shapes:
        print(
            d["surface"],
            d["mass"],
            *(round(d[k], 4) for k in ("area", "height", "diameter", "angle")),
            flush=True,
        )
    results = {}
    for key, stack in [
        ("plain", Stack()),
        ("film", Stack(film=0.1)),
        ("far", Stack(above=24, below=16, half=48)),
    ]:
        # Freeze drop geometry to isolate dielectric and remote-boundary effects.
        rows = trace(shapes[1]["points"], stack=stack)
        reference = trace(shapes[1]["points"], step=0.1, stack=stack, pitch=2)
        err = abs(reference - rows[::4]).max(axis=0)
        print(key, response(rows), err, flush=True)
        results[key] = dict(
            settings=vars(stack),
            delta=err.round(7).tolist(),
            metrics=response(rows),
            rows=rows.round(7).tolist(),
        )
    with (folder / "metal-field.csv").open("w", newline="") as f:
        out = csv.writer(f)
        out.writerow(
            [
                "geometry",
                "x_mm",
                "body_diff",
                "wall_diff",
                "C_diff_pF",
                "body_tied",
                "wall_tied",
                "C_tied_pF",
            ]
        )
        for key, result in results.items():
            out.writerows([[key, *row] for row in result["rows"]])
    records = dict(shapes=shapes, field=results)
    (data / "profiles.json").write_text(
        json.dumps(records, separators=(",", ":")) + "\n"
    )
    return records


if __name__ == "__main__":
    generate()
