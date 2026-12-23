"""Suspended gravity-driven highlight in a fully filled horizontal drum.

A reduced dynamics test of a camera controller. Lengths in mm, time in s.
An independent calculation of transient spin-up is in orbit_flow.py.
Only the post-release interval is modelled.
"""

from __future__ import annotations
from dataclasses import dataclass, asdict
from itertools import product
from math import pi, exp, sin, cos
import numpy as np
from .pulse_report import write
from .feedback_report import csvfile

G = 9806.65
R = 24.0
L = 26.0
GUARD = 3.0
SAMPLE = 0.1
HORIZON = 60.0
RHO = {"metal": 6280.0, "air": 1.2, "steel": 7900.0}
WEIGHT = {"metal": 0.00199, "air": 0.000018, "steel": None}


def material(kind="metal", diameter=2.0, temperature=20.0, clean=0.0, mobility=1.0):
    """Cheng (2008), eqs. 22 and 24 for pure glycerol, not the measured 95% solutions."""
    if not (
        kind in RHO
        and 1 <= diameter <= 5
        and 15 <= temperature <= 35
        and 0 <= clean <= 1
        and 0 < mobility <= 1.5
    ):
        raise ValueError("liquid properties")
    t = temperature
    mu = 12.1 * exp((-1233 + t) * t / (9900 + 70 * t))
    rho = 1277.0 - 0.654 * t
    a = diameter * 0.5
    factor = 1.0 if kind == "steel" else 1.0 + clean / (2.0 + 3.0 * WEIGHT[kind] / mu)
    settle = 2.0 / 9.0 * a * a * 1.0e-6 * (RHO[kind] - rho) * G * factor * mobility / mu
    return dict(
        mu=mu,
        rho=rho,
        u=settle,
        factor=factor,
        nu=1.0e6 * mu / rho,
        re=rho * abs(settle) * diameter * 1.0e-6 / mu,
        mg=4 / 3 * pi * a**3 * abs(RHO[kind] - rho) * G * 1.0e-6,  # micro-newton
        mass=4 / 3 * pi * a**3 * RHO[kind] * 0.001,  # mg
        thermal=pi * R**2 * L * (rho / (1277.0 - 0.654 * (t + 5)) - 1),
    )  # microlitre


@dataclass(frozen=True)
class Policy:
    x: float = 10.0
    radius: float = 5.0
    gain: float = 0.2
    rpm: float = 12.0
    lag: float = 0.12
    slew: float = 18.0  # wall rpm per second


def target(t: Policy, x, y, speed):
    err = ((x - t.x) ** 2 + y**2 - t.radius**2) / t.radius**2
    cap = t.rpm * pi / 30
    return np.minimum(
        cap, np.maximum(0.0, speed / t.x * (1 - t.gain * y / t.radius * err))
    )


def exact(t, u, omega, x=0.0, y=0.0, gravity=G):
    """Analytic solution in steady rotation, in laboratory coordinates, signed u and omega."""
    a = u * omega**2 / gravity + 1j * omega
    return (x + 1j * y) * np.exp(a * t) - 1j * u * (
        np.expm1(a * t) / a if a != 0 else t
    )


def scenario(
    t=Policy(),
    *,
    speed=7.75,
    scale=1.0,
    tilt=0.0,
    x0=0.0,
    y0=0.0,
    z0=0.0,
    diameter=2.0,
    delay=1,
    dt=0.02,
    horizon=HORIZON,
    lag=None,
    ripple=0.0,
    shrink=0.0,
    save=False,
    release=HORIZON * 10,
):
    """Vectorized post-release stress test. A signed settling speed is required.

    scale is the speed used for control divided by actual center settling speed.
    shrink attenuates the slip in proportion to squared distance from the axis.
    All error distributions are explicit design tests, not statistical priors.
    """
    if not (
        0 <= delay <= 8
        and int(delay) == delay
        and 0 < dt <= SAMPLE
        and 0 < horizon <= 600
        and abs(round(SAMPLE / dt) * dt - SAMPLE) < 1e-10
        and np.all(np.asarray(t.x) > 0)
        and np.all(np.asarray(t.radius) > 0)
        and np.all(np.asarray(t.gain) >= 0)
    ):
        raise ValueError("sample grid or control")
    inputs = np.broadcast_arrays(
        *map(
            lambda a: np.asarray(a, float),
            (
                speed,
                scale,
                tilt,
                x0,
                y0,
                z0,
                diameter,
                t.lag if lag is None else lag,
                ripple,
                shrink,
            ),
        )
    )
    speed, scale, theta, x, y, z, d, tau, ripple, shrink = inputs
    if np.ndim(t.x):
        speed, scale, theta, x, y, z, d, tau, ripple, shrink = np.broadcast_arrays(
            *inputs, t.x
        )[:-1]
    if not all(np.isfinite(v).all() for v in inputs) or not (
        np.all(tau > 0) & np.all(d > 0)
    ):
        raise ValueError("parameters")
    sign = np.sign(speed)
    if np.any(sign == 0):
        raise ValueError("speed")
    y = sign * y
    tick = round(SAMPLE / dt)
    n = round(horizon / dt)
    v = abs(speed)
    u = v * np.cos(theta * pi / 180)
    axial = -speed * np.sin(theta * pi / 180)
    zmax = L * 0.5 - d * 0.5 - GUARD
    limit = R - d * 0.5 - GUARD
    decay = np.exp(-dt / tau)
    half = np.sqrt(decay)
    zeros = np.zeros_like(x)
    omega = zeros
    peak = zeros
    rmax = np.hypot(x, y)
    first = np.where((rmax >= limit) | (np.abs(z) >= zmax), 0.0, horizon + 1.0)
    state = [(x, y)] * (delay + 1)
    total = zeros
    good = zeros
    weight = zeros
    archive = []
    cmd = zeros
    travel = zeros
    turning = zeros
    for i in range(n + 1):
        time = i * dt
        if i % tick == 0:
            state.append((x, y))
            state.pop(0)
            X, Y = state[0]
            # Deterministic position error in mm. Its phase is unrelated to the rotor.
            wanted = (
                target(
                    t,
                    X + ripple * sin(1.37 * time),
                    Y + ripple * cos(0.89 * time),
                    v * scale,
                )
                if time < release
                else np.minimum(t.rpm * pi / 30, v * scale / t.x)
            )
            ramp = t.slew * pi / 30 * SAMPLE
            cmd = cmd + np.clip(wanted - cmd, -ramp, ramp)
            peak = np.maximum(peak, cmd)
            if save:
                archive.append(
                    np.stack(
                        (time + zeros, x, y * sign, z, omega * sign, cmd * sign), -1
                    )
                )
        if i == n:
            break
        mid = cmd + (omega - cmd) * half
        # Low-inertia approximation v = fluid speed + slip(g - D u / Dt).
        alpha = mid * mid * speed / G
        flow = mid - (cmd - mid) / tau * speed / G
        a = alpha * x - flow * y
        b = alpha * y + flow * x - u * (1 - shrink * (x * x + y * y) / R**2)
        xx = x + 0.5 * dt * a
        yy = y + 0.5 * dt * b
        xprev, yprev = x, y
        x = x + dt * (alpha * xx - flow * yy)
        y = y + dt * (
            alpha * yy + flow * xx - u * (1 - shrink * (xx * xx + yy * yy) / R**2)
        )
        omega = cmd + (omega - cmd) * decay
        z = z + dt * axial
        rmax = np.maximum(rmax, np.hypot(x, y))
        first = np.where(
            ((rmax >= limit) | (np.abs(z) >= zmax)) & (first > horizon),
            (i + 1) * dt,
            first,
        )
        if (i + 1) * dt > horizon * 0.5:
            angle = np.arctan2(
                (xprev - t.x) * y - yprev * (x - t.x),
                (xprev - t.x) * (x - t.x) + yprev * y,
            )
            turning = turning + angle / (2.0 * pi)
            travel = travel + np.hypot(x - xprev, y - yprev)
            err = np.hypot(x - t.x, y) - t.radius
            total = total + err * err
            good = good + (np.abs(err) <= 2.0)
            weight = weight + 1.0
    rms = np.sqrt(total / weight)
    passed = (first > horizon) & (good / weight >= 0.9) & (turning >= 2.0)
    result = dict(
        x=x,
        y=y * sign,
        z=z,
        wall=R - d * 0.5 - rmax,
        end=L * 0.5 - d * 0.5 - np.abs(z),
        rms=rms,
        inBand=good / weight,
        turns=turning,
        travel=travel,
        peak=peak * 30 / pi,
        limit=first,
        ok=passed,
    )
    return (result, np.asarray(archive)) if save else result


def stress(test):
    if test:
        axes = [
            (6.9, 8.4, 9.8),
            (0.88, 0.97, 1.07, 1.12),
            (-0.7, 0.7),
            (-2.5, 0.5, 2.5),
            (-1.0, 1.0),
            (0.075, 0.23),
            (0.12, 0.18),
            (0.0, 0.20),
        ]
    else:
        axes = [
            (6.0, 7.73, 10.3),
            (0.9, 1.0, 1.1),
            (0.0,),
            (-2.0, 0.0, 2.0),
            (-2.0, 0.0, 2.0),
            (0.06, 0.18, 0.28),
            (0.10,),
            (0.0, 0.15),
        ]
    speed, scale, tilt, x0, y0, lag, ripple, shrink = np.array(list(product(*axes))).T
    return dict(
        speed=speed,
        scale=scale,
        tilt=tilt,
        x0=x0,
        y0=y0,
        lag=lag,
        ripple=ripple,
        shrink=shrink,
    )


def characterize(score, repeats):
    safe = score["limit"] > HORIZON
    valid = score["ok"]
    return dict(
        n=valid.size,
        passed=int(valid.sum()),
        safe=int(safe.sum()),
        lost=int((~safe).sum()),
        rate=float(valid.mean()),
        lagFrames=repeats,
        p90=float(np.quantile(score["rms"][safe], 0.90)) if safe.any() else 1000.0,
        gap=float(np.min(score["wall"][safe])) if safe.any() else 0.0,
    )


def select():
    grid = list(
        product(
            (8.0, 9.0, 10.0, 11.0, 12.0),
            (4.0, 5.0, 6.0),
            (0.06, 0.12, 0.2, 0.3, 0.42, 0.60, 0.85, 1.05, 1.4, 1.8),
        )
    )
    pool = [k for k in grid if sum(k[:2]) <= 18.0]
    axes = stress(False)
    policy = Policy()
    # Test all candidate gains on identical disturbances and shaft limits.
    out = []
    for i in range(0, len(pool), 7):
        block = pool[i : i + 7]
        t = Policy(*[np.array(t)[:, None] for t in zip(*block)])
        score = scenario(t, **axes, dt=0.05)
        for j, g in enumerate(block):
            a = characterize({k: v[j] for k, v in score.items()}, 1)
            out.append({**asdict(Policy(*g)), **a})

    def key(r):
        return (-r["passed"], r["p90"], -r["radius"], r["gain"], r["x"])

    winner = min(out, key=key)
    print("winner", winner, flush=True)
    csvfile("orbit-candidates", out)
    return Policy(**{k: winner[k] for k in asdict(policy)}), out


def capture_tests():
    """A third prescribed set, with continuous nuisance parameters."""
    from scipy.stats import qmc

    z = qmc.Sobol(8, scramble=True, seed=423012).random_base2(12)
    bounds = {
        "speed": (5.0, 11.0),
        "scale": (0.84, 1.16),
        "tilt": (-1.0, 1.0),
        "x0": (-3.0, 3.0),
        "y0": (-1.5, 1.5),
        "lag": (0.05, 0.32),
        "ripple": (0.0, 0.25),
        "shrink": (0.0, 0.25),
    }
    return {k: a + (b - a) * v for v, (k, (a, b)) in zip(z.T, bounds.items())}


def run():
    best, options = select()
    check = stress(True)
    audits = []
    for delay, release, dy in (
        (1, 0, 0),
        (1, 4, 0),
        (1, 9, 0),
        (1, 30, 0),
        (1, 60, 0),
        (0, 60, 0),
        (2, 60, 0),
        (3, 60, 0),
        (5, 60, 0),
        (1, 60, 1),
        (1, 60, 2),
    ):
        args = {**check, "y0": check["y0"] + dy}
        s = scenario(best, **args, delay=delay, release=release)
        row = dict(set="grid", stop=release, dy=dy, **characterize(s, delay))
        print(row, flush=True)
        audits.append(row)
        if delay == 1 and release == 60 and dy == 0:
            samples = [
                dict(
                    id=i,
                    **{k: v[i] for k, v in check.items()},
                    safe=int(s["limit"][i] > HORIZON),
                    limit=None if s["limit"][i] > HORIZON else s["limit"][i],
                    passes=int(s["ok"][i]),
                    rms=s["rms"][i] if s["limit"][i] > HORIZON else None,
                    turns=s["turns"][i] if s["limit"][i] > HORIZON else None,
                    wall=s["wall"][i] if s["limit"][i] > HORIZON else None,
                    end=s["end"][i] if s["limit"][i] > HORIZON else None,
                )
                for i in range(len(s["ok"]))
            ]
            csvfile("orbit-grid", samples)
    trial = capture_tests()
    for delay, release, dy in (
        (1, 0, 0),
        (1, 60, 0),
        (1, 0, 2),
        (1, 60, 2),
        (3, 60, 2),
        (5, 60, 2),
    ):
        s = scenario(
            best, **{**trial, "y0": trial["y0"] + dy}, delay=delay, release=release
        )
        row = dict(set="sobol", stop=release, dy=dy, **characterize(s, delay))
        audits.append(row)
        print(row, flush=True)
    csvfile("orbit-audit", audits)
    curves = []
    traces = []
    for name, k, d, t, clean, angle, x, y, delay, scale, tau, shrink, stop in [
        ("guided", "metal", 2.0, 20.0, 0.0, 0.0, 0.0, 2.0, 1, 1.0, 0.12, 0.0, 60.0),
        ("passive", "metal", 2.0, 20.0, 0.0, 0.0, 0.0, 2.0, 1, 1.0, 0.12, 0.0, 0.0),
        ("air", "air", 4.0, 20.0, 0.0, 0.0, 0.0, -2.0, 1, 1.0, 0.12, 0.0, 60.0),
        ("mobile", "air", 4.0, 20.0, 1.0, 0.0, 0.0, -2.0, 1, 1.0, 0.12, 0.0, 60.0),
        ("steel", "steel", 2.0, 20.0, 0.0, 0.0, 0.0, 2.0, 1, 1.0, 0.12, 0.0, 60.0),
        ("warm", "metal", 2.0, 30.0, 0.0, 0.0, 0.0, 2.0, 1, 1.0, 0.12, 0.0, 60.0),
        ("incline", "metal", 2.0, 20.0, 0.0, 1.5, 0.0, 2.0, 1, 1.0, 0.12, 0.0, 60.0),
        ("noise", "metal", 2.0, 22.0, 0.0, -0.3, -2.0, 3.0, 3, 1.1, 0.24, 0.2, 60.0),
    ]:
        m = material(k, d, t, clean)
        s, log = scenario(
            best,
            speed=m["u"],
            diameter=d,
            x0=x,
            y0=y,
            tilt=angle,
            delay=delay,
            scale=scale,
            lag=tau,
            ripple=0.18 if name == "noise" else 0.0,
            shrink=shrink,
            release=stop,
            save=True,
        )
        cur = dict(
            name=name,
            kind=k,
            diameter=d,
            temperature=t,
            clean=clean,
            angle=angle,
            x0=x,
            y0=y,
            delay=delay,
            scale=scale,
            lag=tau,
            shrink=shrink,
            release=stop,
            **m,
            limit=float(s["limit"]),
            ok=bool(s["ok"]),
        )
        valid = log[log[:, 0] < s["limit"] - 1.0e-9]
        cur["trace"] = valid[::10, 1:].copy()
        curves.append(cur)
        traces.extend(
            dict(name=name, t=a, x_mm=b, y_mm=c, z_mm=e, omega_rad_s=f, cmd_rad_s=g)
            for a, b, c, e, f, g in valid
        )
    csvfile("orbit-traces", traces)
    write(
        "orbit", dict(best=asdict(best), audits=audits, curves=curves, options=options)
    )


if __name__ == "__main__":
    run()
