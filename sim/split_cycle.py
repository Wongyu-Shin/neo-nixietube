"""Charge balance with both ends of the drive cycle at zero differential bias.

The two pads on each side share one channel at the same reference potential.
All voltages below are channel deviations from a common settled offset.
"""

from __future__ import annotations
import argparse
from pathlib import Path
from functools import lru_cache
import subprocess
from tempfile import TemporaryDirectory

import numpy as np
from scipy.linalg import expm

from .split_meter import Probe, sample, netlist
from .distribution import PUBLIC
from .feedback_report import csvfile
from .pulse_report import write

RATE = 16  # samples/ms
HOLD = 10.0
RAMP = 1.0
END = 1.0
CASES = (
    ("carry", "carry", None, 0.0, 1.0, None),
    ("through", "through", 0.0, 0.0, 1.0, None),
    ("open", "open", None, 0.0, 0.0, None),
    ("fool", "carry", 10.0, 0.0, 0.50, None),
    ("on", "carry", None, 0.0, 1.0, 1.0),
    ("late", "carry", None, 6.0, 1.0, None),
    ("short", "carry", 300.0, 0.0, 1.0, None),
    ("good", "carry", 1000.0, 0.0, 1.0, None),
)


def cycle(p=Probe(rf=1.0), settings=CASES[0], rate=RATE, ramp=RAMP, hold=HOLD, end=END):
    """Pre-equilibrate a connected droplet or a deliberately impaired example.
    R=0 forces equilibrium, None stores the net charge, R>0 gives a leaky link.
    """
    if not (
        1 <= rate <= 1024
        and min(ramp, hold, end, p.speed) > 0
        and 0 < abs(p.drive) <= 0.05
    ):
        raise ValueError("bias or time")
    _, kind, r, release, fill, ron = settings
    span = 14000 / p.speed
    pivot = ramp + hold
    stop = pivot + span
    duration = stop + ramp + end
    if any(
        abs(v * rate - round(v * rate)) > 1e-6
        for v in [ramp, hold, span, end, release * 1000 / p.speed]
    ):
        raise ValueError("align sample grid")
    t = np.arange(round(duration * rate) + 1) / rate
    v = (
        np.interp(t, [0, ramp, stop, stop + ramp, duration], [0.0, 1.0, 1.0, 0.0, 0.0])
        * p.drive
        / 2
    )
    y = np.clip((t - pivot) * p.speed / 1000, 0.0, 14.0)
    x, *a = sample(p.tag, 1)
    cm, tm, cp = [np.interp(y, x, u) for u in a]
    target = v * tm
    q = np.zeros_like(t)
    for k in range(1, len(t)):
        if kind == "open":
            continue
        prior = t[k] <= pivot + release * 1000 / p.speed + 1e-9
        d = (ron or 0.0) if prior else r
        if d == 0:
            q[k] = target[k] * fill if prior else target[k]
        elif d is None:
            q[k] = q[k - 1]
        else:
            if d <= 0:
                raise ValueError("link resistance")
            z = (1.0 / cm[k] + 1.0 / cm[k - 1]) / rate / d
            beta = -np.expm1(-z)
            slope = (z / 2 - z**2 / 6) if z < 1.0e-5 else 1.0 - beta / z
            q[k] = (
                q[k - 1]
                + beta * (target[k - 1] - q[k - 1])
                + slope * (target[k] - target[k - 1])
            )
    pad = v * (cp - tm**2 / cm) + tm / cm * q
    assert pad[0] == 0 and v[-1] == 0.0
    return dict(t=t, ref=v, y=y, pad=pad, q=q, cm=cm, tm=tm)


@lru_cache(maxsize=256)
def state_matrix(p, dt):
    # x, y, v, dv/dt, dQp/dt, integral(y-x), integral(y-v)
    # x and y are physical input and output relative to the initial DC bias.
    a = 2 * np.pi * p.gbw
    b = a / p.gain
    m = np.zeros((7, 7))
    m[1, :3] = [-a, -b, a]
    m[0] = m[1] * p.cf
    m[0, :2] += [-1 / p.rf, 1 / p.rf]
    m[0, 4] = -1
    m[0] /= p.cp + p.cf
    m[2, 3] = 1.0
    m[5, :2] = [-1.0, 1.0]
    m[6, 1:3] = [1.0, -1.0]
    return expm(m * dt)


def transient(p, signal):
    t, v, s = [signal[k] for k in ("t", "ref", "pad")]
    dt = t[1]
    transition = state_matrix(p, dt)
    state = np.zeros((len(t), 7))
    for i in range(len(t) - 1):
        state[i, 2:5] = [v[i], (v[i + 1] - v[i]) / dt, (s[i + 1] - s[i]) / dt]
        state[i + 1] = transition @ state[i]
    neg, out = state[:, :2].T
    exact = (out - neg) * p.cf + state[:, 5] / p.rf - p.cp * neg
    if abs(exact - s).max() > 1e-7:
        raise ArithmeticError("KCL audit")
    z = out - v
    naive = p.cf * z + state[:, 6] / p.rf
    return dict(**signal, out=out, neg=neg, diff=z, analytic=naive, kcl=exact)


def integrate(z, t, rf, cf):
    """Single-channel baseline-subtracted terminal voltage in V; pC out."""
    if not (
        min(rf, cf) > 0
        and len(t) > 1
        and len(t) == len(z)
        and np.isfinite(z).all()
        and np.all(np.diff(t) > 0)
    ):
        raise ValueError("samples")
    return (
        cf * (z - z[0])
        + np.r_[0.0, np.cumsum((z[1:] + z[:-1]) * 0.5 * np.diff(t))] / rf
    )


def closed(p, case, rate=RATE):
    run = transient(p, cycle(p, case, rate))
    observed = integrate(run["diff"], run["t"], p.rf, p.cf)
    factor = run["tm"][-1] / run["cm"][-1]
    initial = p.drive * run["tm"][0] / 2.0
    truth = run["q"][-1] / initial
    cap = p.cf * (run["out"][-1] - run["ref"][-1])
    row = dict(
        tag=case[0],
        rf=p.rf,
        rate=rate,
        Q=run["q"][-1],
        q0=initial,
        ratio=truth,
        pad=run["pad"][-1],
        capture=factor,
        endpoint=cap,
        sum=observed[-1] - cap,
        observed=observed[-1],
        raw=observed[-1] / (factor * initial),
        peak=max(abs(run["out"])) * 1e3,
        node=max(abs(run["neg"] - run["ref"])) * 1e6,
        eq=max(abs(run["kcl"] - run["pad"])),
        finite=(run["analytic"][-1] - run["pad"][-1]) * 1000.0,
        sampled=(observed[-1] - run["analytic"][-1]) * 1000.0,
    )
    return row, {**run, "estimated": observed}


def deck(p, s):
    # An independent circuit with the same piecewise-linear ramp at V+.
    current = np.r_[0.0, np.diff(s["pad"]) / s["t"][1]] * 1000.0
    base = netlist(p, dict(t=s["t"], pa=current))
    ramp = np.array(
        [
            1.0,
            1.0 + RAMP,
            1.0 + RAMP + HOLD + 14000 / p.speed,
            1.0 + 2 * RAMP + HOLD + 14000 / p.speed,
        ]
    )
    vals = [0.0, p.drive / 2, p.drive / 2, 0.0]
    source = (
        "Vbias pos 0 PWL(0 0 "
        + " ".join(f"{t:.9f}m {v:.10f}" for t, v in zip(ramp, vals))
        + ")"
    )
    return base.replace("Constant bias", "Return-to-zero").replace(
        "Gamp 0 internal 0 neg 1", source + "\nGamp 0 internal pos neg 1"
    )


def cross(sim, p, s, body):
    with TemporaryDirectory(prefix="split-cycle-") as tmp:
        (Path(tmp) / "loop.cir").write_text(body)
        result = subprocess.run(
            [str(sim), "-n", "-b", "loop.cir"],
            cwd=tmp,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            timeout=120,
        )
        if result.returncode != 0:
            raise ArithmeticError(result.stdout[-480:])
        time, out, node = np.loadtxt(Path(tmp) / "trace.dat", unpack=True)
    t = 1000.0 * time - 1.0
    view = np.interp(s["t"], t, out)
    scale = 1000.0
    err = max(abs(view - s["out"])) * scale
    y = np.interp(s["t"], t, node)
    obs = integrate(view - s["ref"], s["t"], p.rf, p.cf)
    if t[-1] < s["t"][-1] or err > 0.002:
        raise ArithmeticError((t[-1], err))
    return dict(points=len(t), mv=err, node=max(abs(y - s["neg"])) * 1.0e6, pad=obs[-1])


def run(simulator=None):
    rows = []
    traces = []
    evidence = []
    for rf in (0.1, 1.0):
        p = Probe(rf=rf)
        for case in CASES:
            for rate in [4, 8, 16, 32, 64]:
                row, s = closed(p, case, rate)
                rows.append(row)
                if rate != RATE:
                    continue
                print(
                    case[0],
                    rf,
                    round(row["ratio"], 6),
                    round(row["raw"], 6),
                    round(row["peak"], 3),
                    flush=True,
                )
                traces.extend(
                    dict(
                        tag=case[0],
                        rf=rf,
                        **{
                            k: float(f"{s[k][i]:.10g}")
                            for k in (
                                "t",
                                "ref",
                                "y",
                                "pad",
                                "q",
                                "out",
                                "diff",
                                "estimated",
                            )
                        },
                    )
                    for i in range(len(s["t"]))
                )
                if case[0] in ("carry", "fool") and rf == 1.0:
                    name = "metal-split-cycle-" + case[0] + ".cir"
                    text = deck(p, s)
                    (PUBLIC / name).write_text(text)
                    if simulator:
                        evidence.append(
                            dict(tag=case[0], file=name, **cross(simulator, p, s, text))
                        )
    csvfile("split-cycle", rows)
    csvfile("split-loop", traces)
    write("split-cycle", dict(rows=rows, rate=RATE, ramp=RAMP, hold=HOLD, end=END))
    if evidence:
        csvfile("split-control", evidence)
        write("split-control", evidence)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--spice", type=Path)
    run(parser.parse_args().spice)
