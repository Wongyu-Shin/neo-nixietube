"""Transport an explicitly testable, rate-independent friction hypothesis.

The Dahl law is a candidate for storage at a resisting interface. Neither
its fitted force limit nor its static response is a measured material
property. Compare it with the relaxing model using a smooth turn of the
off-centre trough. Angles in the turning model are clockwise from vertical.
"""

import json
from dataclasses import replace
import numpy as np
from scipy.optimize import least_squares
from scipy.integrate import solve_ivp
from .bowl_energy import advance, rms, G
from .bowl_report import APP, table, save
from .bowl_forecast import prepare, history, split
from .bowl_sources import time_ms
from .bowl_turn import accel_range


def fixed(arc, reader, down, end):
    s, t, x, prev, ds = prepare(arc, end)

    def terms(val):
        par = np.r_[0.0, val[0], 0.0, val[1]]
        initial, retain = history(prev, ds, par)
        spec = replace(s, ref=down, initial=initial)
        return spec, par, retain

    def objective(val):
        spec, par, _ = terms(val)
        return np.degrees(advance(spec, par, t)[0]) + down - x

    fits = [
        least_squares(
            objective,
            v,
            bounds=([0, 0.01], [40, 80]),
            diff_step=2e-5,
            xtol=1e-6,
            ftol=1e-7,
            max_nfev=90,
        )
        for v in [[3.0, 6.0], [6.0, 21.0]]
    ]
    best = min(fits, key=lambda q: q.cost)
    if not best.success:
        raise ArithmeticError("Dahl fit did not converge")
    setup, par, retain = terms(best.x)
    ta = time_ms(93, np.arange(42, 124)) - s.begin
    z = advance(setup, par, ta)
    full = np.degrees(z[0]) + down
    error = full - np.array([v["deg"] for v in arc["points"][15:]])
    active = par[1] / par[3]
    n = len(t)
    return dict(
        end=end,
        down=down,
        train=rms(error[:n]),
        test=rms(error[n : n + 12]),
        tail=rms(error[n:]),
        late=np.mean(full[54:]),
        pars=par,
        atBound=bool(best.active_mask.any()),
        initial=setup.initial,
        retain=retain,
        limit=active,
        deg=np.degrees(np.arcsin(min(active, 1))),
        mm=setup.len_mm / par[3],
        micro=setup.mass * G * active * 1e6,
        pred=full,
        switch=split(setup, par, arc["ppm"], reader),
    )


def ramp(u, height):
    # Zero angle velocity and acceleration at both ends of each move.
    return height * np.array(
        [
            u**3 * (10 + u * (-15 + 6 * u)),
            30 * u**2 * (1 - u) ** 2,
            60 * u * (1 - u) * (1 - 2 * u),
        ]
    )


def drive(
    par, mode="out", speed=1.0, pivot=2.36, radius=2.36, amplitude=30.0, tol=1e-9
):
    if mode not in ("out", "back", "reverse") or speed <= 0 or radius <= 0:
        raise ValueError("Bad turn")
    b, k, lam, mu = par
    scale = np.sqrt(0.001 * radius / G)
    travel = 1 / speed
    hold = 0.5
    angle = np.radians(amplitude)
    ratio = pivot / radius
    z = [0.0, 0.0, 0.0, 0.0, 0.0]
    t0 = 0.0
    rows = []
    for phase in range(2 if mode == "out" else 4):
        stop = phase % 2 != 0
        left = angle if phase in (1, 2) else 0.0
        arc = 0.0 if stop else (angle if phase == 0 else -angle)
        duration = hold if stop else travel
        if mode == "reverse" and phase >= 2:
            left = angle if phase == 2 else -angle
            arc = -2 * angle if phase == 2 else 0.0
            if phase == 2:
                duration = 2 * travel
        T = duration / scale

        def motor(t):
            theta, w, a = ramp(t / T, arc)
            return left + theta, w / T, a / T**2

        def rhs(t, state):
            beta, w, u = state[:3]
            theta, m, dd = motor(t)
            slip = w - m
            rate = lam + mu * abs(slip)
            # Centre at pivot*(sin(theta),cos(theta)) in x-right, z-up basis.
            centre = ratio * (dd * np.cos(theta - beta) - m * m * np.sin(theta - beta))
            resistance = b * slip + k * u
            return (
                w,
                -np.sin(beta) - resistance + centre,
                slip - rate * u,
                centre * w - resistance * m,
                b * slip * slip + k * rate * u * u,
            )

        ts = np.linspace(0, T, 101 if not stop else 51)
        sol = solve_ivp(
            rhs, (0, T), z, method="DOP853", rtol=tol, atol=tol * 0.01, t_eval=ts
        )
        if not sol.success:
            raise ArithmeticError(sol.message)
        z = sol.y[:, -1]
        theta, m, dd = motor(ts)
        beta, omega, u, work, loss = sol.y
        balance = 1 - np.cos(beta) + 0.5 * (omega**2 + k * u * u) + loss - work
        if np.max(abs(balance)) > 3e-7:
            raise ArithmeticError("Rotating frame energy balance")
        x = pivot * np.sin(theta) - radius * np.sin(beta)
        y = 4.3 + pivot * np.cos(theta) - radius * np.cos(beta)
        batch = np.column_stack(
            [
                t0 + ts * scale,
                np.degrees(theta),
                np.degrees(beta),
                x,
                y,
                y - np.sqrt(3) * abs(x),
                omega / scale,
                u,
                balance,
                work,
                loss,
            ]
        )
        rows.extend(batch[1 if phase else 0 :])
        t0 += duration
    return np.array(rows)


def slow(k, mu, deg):
    # Solve sin(beta)=k/mu (1-exp[-mu*(theta-beta)]) by bisection.
    hi = np.radians(np.array(deg, dtype=float))
    theta = hi.copy()
    lo = np.zeros_like(theta)
    for _ in range(56):
        a = 0.5 * (lo + hi)
        greater = np.sin(a) > -(k / mu) * np.expm1(-mu * (theta - a))
        hi = np.where(greater, a, hi)
        lo = np.where(greater, lo, a)
    return np.degrees((lo + hi) * 0.5)


def main():
    def read(key):
        return json.loads((APP / (key + ".json")).read_text())

    arc = read("arc")
    reader = read("camera")
    fall = read("descent")
    model = read("model")
    p = fall["tracks"][2]
    gamma = np.degrees(np.arcsin(p["acc"][0] / fall["gp"]))
    lo, hi = accel_range(fall["t"], np.array(p["xy"])[:, 0], 0.5, fall["gp"])
    fits = []
    flat = []
    for angle in [gamma, lo, hi, 0.0]:
        for end in range(59, 84, 2):
            row = fixed(arc, reader, angle, end)
            fits.append(row)
            flat.append(
                {k: v for k, v in row.items() if k not in ("pars", "pred", "switch")}
                | dict(
                    k=row["pars"][1],
                    mu=row["pars"][3],
                    mix36=row["switch"][1]["values"][-1],
                )
            )
    table("dahl", flat)
    example = fits[5]
    base = next(
        r
        for r in model["variants"]
        if r["case"] == "main" and r["law"] == "both" and r["until"] == 69
    )
    visc = next(
        r
        for r in model["variants"]
        if r["case"] == "main" and r["law"] == "speed" and r["until"] == 69
    )
    names = [
        "seconds",
        "handle_deg",
        "center_deg",
        "x_mm",
        "up_mm",
        "space_mm",
        "rad_s",
        "state",
        "energy_difference",
        "input",
        "loss",
    ]
    output = []
    tests = []
    scenarios = []
    for mode, par in [
        ("past", example["pars"]),
        ("combined", base["pars"]),
        ("speed", visc["pars"]),
    ]:
        for speed in [0.5, 1.0, 2.0, 4.0]:
            q = drive(par, "back", speed)
            check = drive(par, "back", speed, tol=1e-11)
            error = np.max(abs(q[:, 2] - check[:, 2]))
            assert error < 0.0002
            output.extend(
                dict(model=mode, rate=speed, **dict(zip(names, a, strict=True)))
                for a in q
            )
            tests.append(
                dict(
                    mode=mode,
                    speed=speed,
                    stop=q[100, 2],
                    hold=q[150, 2],
                    home=q[-1, 2],
                    space=q[150, 5],
                    err=error,
                    energy=np.max(abs(q[:, 8])),
                )
            )
            scenarios.append(dict(mode=mode, speed=speed, values=q[:, :6]))
    angles = np.arange(31)
    bands = np.array([slow(r["pars"][1], r["pars"][3], angles) for r in fits])
    slow_ref = slow(example["pars"][1], example["pars"][3], angles)
    long = drive(example["pars"], speed=0.2)
    verify = np.max(
        abs(long[:101, 2] - slow(example["pars"][1], example["pars"][3], long[:101, 1]))
    )
    assert verify < 0.05
    table("drive", output)
    save(
        "drive",
        dict(
            gamma=gamma,
            low=lo,
            high=hi,
            limits=list(zip(bands.min(0), bands.max(0), strict=True)),
            slow=slow_ref,
            verify=verify,
            tests=tests,
            scenarios=scenarios,
            fits=fits,
        ),
    )
    print(gamma, lo, hi, flat[5], np.median([r["test"] for r in fits[:13]]), flush=True)
    print(verify, bands[:, -1].min(), bands[:, -1].max(), tests)


if __name__ == "__main__":
    main()
