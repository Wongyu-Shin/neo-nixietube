"""Circular-window feedback on a receding liquid bridge.

Axisymmetric, moderately large transverse deflection with small slopes.
The meniscus load includes average weight beyond the contact plane. No
pressure difference, bonding stress, preload from leads or glass fracture
statistics are assumed by default. This is not a pressure rating.
"""

from __future__ import annotations

from dataclasses import replace
from math import pi, sin, radians, degrees, atan
import numpy as np
from scipy.integrate import solve_bvp
from .gallium import RHO, GAMMA, G
from .bridge import bridge
from .ring_design import design, ADV, REC, summarize, MASKS, FIRST
from .rings import Readout
from .feedback_report import csvfile
from .pulse_report import write

# D 263 T proxy. The Galinstan contact angles come from *another* glass.
MODULUS = 72.9e9
NU = 0.21
DENSITY = 2510.0


def bend(
    radius,
    thickness,
    contact,
    pressure,
    line,
    background=0.0,
    support="clamp",
    membrane=True,
    tol=1.0e-7,
    E=MODULUS,
    nu=NU,
):
    """Lengths in mm, pressures in Pa, normal contact-line load in N/m.
    Solve the two radial intervals separately; the integrated shear has
    exactly the jump of the applied line load. Dimensionless radius x=r/R,
    deflection W=w/t, slope Y=W', radial membrane force N=Nr R²/D.
    """
    if not (
        0.0 < contact < radius
        and thickness > 0
        and E > 0
        and 0 <= nu < 0.5
        and support in ("clamp", "slip", "hinge")
    ):
        raise ValueError("support or plate")
    R, t = radius * 0.001, thickness * 0.001
    D = E * t**3 / (12 * (1 - nu**2))
    a = contact / radius
    left = 1.0e-6
    norm = R**2 / (2 * pi * D * t)
    pressure_force = pi * R**2 * a**2 * pressure
    step = pressure_force + 2 * pi * R * a * line
    ratio = 6 * (1 - nu**2) if membrane else 0.0

    def ode(s, v):
        def rhs(st, x, inside):
            _, y, g, n, j, _ = st
            f = background * pi * (R * x) ** 2 + (
                pressure * pi * (R * x) ** 2 if inside else step
            )
            return np.vstack(
                (
                    y,
                    g,
                    norm * f / x + n * y + (y / x - g) / x,
                    j,
                    -(3 * j + ratio * y * y / x) / x,
                    x * st[0],
                )
            )

        return np.vstack(
            (
                (a - left) * rhs(v[:6], left + (a - left) * s, True),
                (1 - a) * rhs(v[6:], a + (1 - a) * s, False),
            )
        )

    def ends(start, finish):
        _, y0, z0, _, j0, v0 = start[:6]
        w, y, z, n, j, _ = finish[6:]
        normal = y if support == "clamp" else z + nu * y
        radial = n if support == "slip" else j + (1 - nu) * n
        return np.r_[
            y0 - left * z0,
            j0 + ratio * z0 * z0 * left / 4,
            v0,
            finish[:6] - start[6:],
            w,
            normal,
            radial,
        ]

    x = np.linspace(0, 1, 51)
    sol = solve_bvp(ode, ends, x, np.zeros((12, len(x))), tol=tol, max_nodes=4000)
    if not sol.success:
        raise ArithmeticError(sol.message)

    def value(r):
        q = np.asarray(r) / radius
        args = np.where(q <= a, (q - left) / (a - left), (q - a) / (1 - a))
        w = sol.sol(np.clip(args, 0, 1))
        return np.where(q <= a, w[0], w[6]) * thickness

    def mechanics(r):
        """Interior slope, membrane stress and bending stress per mm.
        Components are radial and hoop respectively, stresses in MPa.
        """
        q = np.asarray(r) / radius
        if np.any(q < 0) or np.any(q > 1):
            raise ValueError("plate radius")
        args = np.where(q <= a, (q - left) / (a - left), (q - a) / (1 - a))
        state = sol.sol(np.clip(args, 0, 1))
        _, y, g, n, j, _ = np.where(q <= a, state[:6], state[6:])
        r1 = np.maximum(q, left)
        membrane_scale = 1e-6 * D / (R * R * t)
        gradient = -1e-9 * E * t / ((1 - nu * nu) * R**2)
        return np.array(
            [
                y * t / R,
                n * membrane_scale,
                (n + j * r1) * membrane_scale,
                (g + nu * y / r1) * gradient,
                (y / r1 + nu * g) * gradient,
            ]
        )

    center, slope, ring, vol = sol.y[0, 0], sol.y[1, -1], sol.y[0, -1], sol.y[5, -1]
    return dict(
        center_mm=center * thickness,
        edge_mm=ring * thickness,
        slope=slope * thickness / radius,
        extra=pi * radius**2 * (2 * vol - ring * a**2) * thickness,
        force=step * 1e3,
        curve=value,
        mechanics=mechanics,
        steps=int(len(sol.x)),
        D=D,
    )


def coupled(c, h, angles, support="clamp", radius=8.0, dp=0.0, tol=1.0e-7):
    """Fixed point in contact-plane spacing, angle offsets and displaced volume.
    Both contact lines are mobile at the input angles (advancing or receding).
    """
    if c.gravity != G or c.mass != 0.5 or h <= 0:
        raise ValueError("reference bridge only")
    nominal = np.array([h, *angles, 0.0, 0.0])
    y = nominal.copy()
    for i in range(40):
        mass = c.mass - RHO * 1.0e-6 * sum(y[3:])
        s = bridge(*y[:3], mass=mass, points=1001)
        ends = []
        for k in range(2):
            sign = 1 - 2 * k
            b = s["points"][-k, 0]
            p = (
                s["pressure_Pa"]
                - k * RHO * G * y[0] * 0.001
                + sign * RHO * G * y[3 + k] * 0.001 / (pi * b * b)
            )
            line = -GAMMA * sin(radians(y[1 + k]))
            u = bend(
                radius,
                c.thickness,
                b,
                p,
                line,
                dp + sign * DENSITY * G * c.thickness * 0.001,
                support=support,
                tol=tol,
            )
            ends.append(u)
        lo, hi = ends
        if abs(lo["force"] - hi["force"] - G * c.mass) > 1.0e-6:
            raise ArithmeticError("load")
        next_y = nominal + np.array(
            [
                lo["edge_mm"] + hi["edge_mm"],
                degrees(atan(lo["slope"])),
                degrees(atan(hi["slope"])),
                lo["extra"],
                hi["extra"],
            ]
        )
        err = max(abs(next_y - y))
        if err < 5.0e-7:
            break
        y = 0.28 * y + 0.72 * next_y
    else:
        raise ArithmeticError("contact iteration")
    run = {
        "physical": h,
        "support": support,
        "t": c.thickness,
        "radius": radius,
        "delta_p": dp,
        "iterations": i + 1,
        "err": err,
        "gap": y[0],
        "center_gap": h + lo["center_mm"] + hi["center_mm"],
        "center0": lo["center_mm"],
        "center1": hi["center_mm"],
        "line0": lo["edge_mm"],
        "line1": hi["edge_mm"],
        "angle0": y[1],
        "angle1": y[2],
        "radius0": s["points"][0, 0],
        "radius1": s["points"][-1, 0],
        "force0": lo["force"],
        "force1": hi["force"],
    }
    s["bend"] = ends
    return s, run


def linked(c, support="clamp", radius=8.0, dp=0.0, tol=1.0e-7, level=2.0):
    """The full-cover calibration is made flat, then used without refitting."""
    if radius > c.wall:
        raise ValueError("support outside glass")
    c = replace(c, level=level)
    ref = Readout(c)
    initial, base = coupled(c, c.start, (ADV, ADV), support, radius, dp, tol)
    state, run = coupled(c, c.height, (REC, REC), support, radius, dp, tol)
    d = Readout(c, profiles=(initial, state), calibration=ref.full)
    return d, dict(
        run,
        initial_gap=base["gap"],
        initial_r0=base["radius0"],
        initial_r1=base["radius1"],
        level=level,
        flat=summarize(ref)["separate_max"],
        **summarize(d),
    )


def report(jobs=1):
    from multiprocessing import get_context

    cases = [
        (name, k, r, mount, h, 2.5)
        for name in ("fast", "thin", "wide", "cover")
        for k in (4.6, 6.7)
        for r in (5.0, 8.0)
        for mount in ("clamp", "hinge", "slip")
        for h in (FIRST[name], max(3.0, FIRST[name] + 0.1))
    ]
    cases.extend(
        [
            (name, 4.6, 5.0, mount, FIRST[name], 4.0)
            for name in ("fast", "thin")
            for mount in ("clamp", "slip")
        ]
    )
    with get_context("spawn").Pool(jobs) as pool:
        rows = []
        for i, row in enumerate(pool.imap(bend_case, cases)):
            if i % 10 == 0:
                print(i, len(cases), flush=True)
            rows.append(row)
    csvfile("rings-flex", rows)
    write("rings-flex", rows)


def bend_case(job):
    label, k, r, mount, h, level = job
    c = replace(design(*MASKS[label], k=k), height=h)
    d, row = linked(c, mount, r, level=level)
    return dict(mask=label, **row)
