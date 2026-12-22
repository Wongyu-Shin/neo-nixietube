"""Two parallel windows squeeze a 0.5 g liquid-metal drop.

Contact angles and liquid parameters are clean low-oxygen reference values.
No prediction of a solid skin or of contact electrification. Lengths in mm,
radius measured from the symmetry axis and height from the lower substrate.
"""

from __future__ import annotations
import math
import numpy as np
from scipy.integrate import solve_bvp, simpson

from .gallium import G, RHO, GAMMA, ANGLES, profile
from .feedback_report import csvfile
from .distribution import PUBLIC
from .pulse_report import write


def bridge(
    gap=3.0,
    theta=134.15,
    top=None,
    mass=0.5,
    gravity=G,
    surface_tension=GAMMA,
    rho=RHO,
    points=501,
    fixed=(None, None),
):
    """Single-barrel solution, monotone in height. Pressure is divided by
    surface tension, with the constant fixed jointly by the two slopes
    and prescribed volume. Optional pinned radii replace the corresponding
    angle constraints. For pinned ends free_uJ is only an apparent-angle
    diagnostic, not the interfacial work along a path with hysteresis."""
    top = theta if top is None else top
    if not (
        0.0 < gap < 10
        and 90.0 <= theta < 180
        and 90.0 <= top < 180
        and mass > 0.0
        and gravity >= 0.0
        and rho > 0.0
        and surface_tension > 0.0
        and points >= 3
        and points % 2
    ):
        raise ValueError("parameters")
    start, end = np.radians([180.0 - theta, top])
    vol = mass * 1e6 / rho
    hydro = rho * gravity / surface_tension * 1.0e-6

    def ode(z, state, k):
        r, a, _ = state
        return np.vstack(
            (1.0 / np.tan(a), (k[0] - hydro * z) / np.sin(a) - 1.0 / r, math.pi * r**2)
        )

    def ends(a, b, k):
        bottom_bc = a[1] - start if fixed[0] is None else a[0] - fixed[0]
        top_bc = b[1] - end if fixed[1] is None else b[0] - fixed[1]
        return np.array([bottom_bc, top_bc, a[2], b[2] - vol])

    t = np.linspace(0.0, 1.0, 81)
    w = math.sqrt(vol / (math.pi * gap))
    r = w + min(gap, w) * (0.09 - 0.95 * (t - 0.5) ** 2) + 0.1 * (0.5 - t)
    a = start + (end - start) * t
    curvature = 1.0 / w + (math.cos(start) - math.cos(end)) / gap + gap * hydro / 2
    sol = solve_bvp(
        ode,
        ends,
        gap * t,
        np.vstack((r, a, vol * t)),
        [curvature],
        tol=1.0e-7,
        max_nodes=5000,
    )
    if not sol.success:
        raise ArithmeticError(sol.message)
    z = np.linspace(0.0, gap, points)
    r, a, v = sol.sol(z)
    pressure = sol.p[0] - hydro * z
    if r.min() <= 0.0 or np.sin(a).min() <= 0.0 or np.diff(a).min() < -1.0e-7:
        raise ArithmeticError("outside the convex-bridge branch")
    if fixed[0] is not None:
        theta = 180.0 - math.degrees(a[0])
    if fixed[1] is not None:
        top = math.degrees(a[-1])
    area = math.pi * r**2
    side = simpson(2 * math.pi * r / np.sin(a), x=z)
    centre = simpson(z * area, x=z) / vol
    force = surface_tension * (pressure * area - 2 * math.pi * r * np.sin(a))
    error = float(abs(force[0] - force - mass * gravity * v / vol).max())
    capillary = surface_tension * (
        side
        - math.cos(math.radians(theta)) * area[0]
        - math.cos(math.radians(top)) * area[-1]
    )
    potential = mass * gravity * centre
    return dict(
        gap=gap,
        theta=theta,
        top=top,
        mass=mass,
        g=gravity,
        volume=vol,
        measured=simpson(area, x=z),
        bottom=area[0],
        upper=area[-1],
        lateral=side,
        diameter=r.max() * 2,
        base_width=r[0] * 2,
        upper_width=r[-1] * 2,
        centre=centre,
        low_mN=force[0],
        high_mN=force[-1],
        error_mN=error,
        pressure_Pa=1000.0 * surface_tension * pressure[0],
        curvature=sol.p[0],
        free_uJ=capillary + potential,
        points=np.column_stack([r, z]),
    )


def rate(**kw):
    """Independent virtual work check; plate load is -dU/dH."""
    step = 0.001
    low = bridge(**(kw | dict(gap=kw["gap"] - step)))
    high = bridge(**(kw | dict(gap=kw["gap"] + step)))
    return (low["free_uJ"] - high["free_uJ"]) / (2 * step)


def cases():
    a, r = ANGLES["soda"]
    u, low = ANGLES["af"]
    mid = (a + r) * 0.5
    high = (u + low) * 0.5
    return dict(
        clean=(mid, mid),
        recede=(r, r),
        advance=(a, a),
        af=(high, high),
        upper=(mid, high),
        lower=(high, mid),
        split=(r, a),
        back=(a, r),
    )


def report():
    table = []
    shapes = []
    for label, (theta, top) in cases().items():
        r, z, v, _ = profile(angle=theta, count=501)
        floor = dict(
            base=float(np.pi * r[-1] ** 2),
            height=z[0],
            diameter=2 * r.max(),
            points=np.c_[r, z][::-5],
        )
        rows = []
        for i in range(20, 37):
            kw = dict(theta=theta, top=top, gap=i / 10.0)
            curve = bridge(**kw)
            p = curve.pop("points")
            work = rate(**kw)
            assert abs(work - curve["high_mN"]) < 1.0e-5
            assert abs(curve["measured"] - v) < 1.0e-5 and curve["error_mN"] < 1.0e-6
            assert abs(curve["low_mN"] - curve["high_mN"] - 0.5 * G) < 1.0e-6
            row = dict(
                label=label,
                **curve,
                virtual_mN=work,
                force_mismatch=abs(work - curve["high_mN"]),
                volume_mismatch=abs(curve["measured"] - v),
                free_area=floor["base"],
                free_height=floor["height"],
            )
            table.append(row)
            rows.append(dict(**row, points=p[::5]))
        shapes.append(dict(label=label, theta=theta, top=top, floor=floor, rows=rows))
        print(
            label,
            "H=3",
            *(
                round(rows[10][k], 4)
                for k in ("base_width", "upper_width", "high_mN", "free_height")
            ),
            flush=True,
        )
    csvfile("bridge", table)
    clean = shapes[0]
    profiles = np.array(
        [s["points"] for s in clean["rows"]] + [clean["floor"]["points"]], dtype="<f4"
    )
    assert profiles.shape == (18, 101, 2)
    profiles.tofile(PUBLIC.parent / "optics/bridge.bin")
    write(
        "bridge",
        dict(
            shapes=shapes,
            force_error=max(r["force_mismatch"] for r in table),
            load_error=max(r["error_mN"] for r in table),
            volume_error=max(r["volume_mismatch"] for r in table),
        ),
    )


if __name__ == "__main__":
    report()
