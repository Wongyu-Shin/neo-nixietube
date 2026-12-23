"""Recover charge from a leaky integrator before applying the temporal filter.

Units pC, V, pF, seconds, TΩ, pA. The stimulus is a test signal: hold the
mean current over each interval of the generated arrival traces. Additional
bounds on voltage errors and input-current drift do not require this hold.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

import numpy as np

from .distribution import WEB, PUBLIC
from .feedback_report import csvfile
from .pulse_report import write
from .vane_time import TIME, T

SEC = TIME * T
CAPS = (5.0, 10.0, 22.0, 33.0, 47.0)
RES = (0.1, 1.0, 10.0, 100.0, 1000.0, 10000.0)
BIAS = 0.020
LSB = 2.048 / 32768
KT = 1.380649e-23 * 298.15


def transfer(t, c, r, n=None):
    """Map cumulative input charge samples to node V and recovered leak pC.

    For a piecewise-constant input current, exact endpoint voltage and
    trapezoidal integral with subdivisions shorter than or equal to n
    seconds. n=0 is one trapezoid per interval. None uses exact integrals.
    """
    if c <= 0 or r <= 0 or (n is not None and n < 0) or not np.all(np.diff(t) > 0):
        raise ValueError("positive component values and increasing times")
    t = np.asarray(t)
    grid = np.eye(len(t))
    v = np.zeros_like(grid)
    p = np.zeros_like(v)
    for j, h in enumerate(np.diff(t), 1):
        drive = r * (grid[j] - grid[j - 1]) / h
        x = h / (r * c)
        v[j] = v[j - 1] + (v[j - 1] - drive) * np.expm1(-x)
        # For exp(-t / RC), trapezoidal integral / true integral equals
        # (step/2RC) * coth(step/2RC). A constant is integrated exactly.
        a = x / (2 * np.ceil(h / n) if n else 2)
        factor = a / np.tanh(a) if n is not None else 1.0
        p[j] = p[j - 1] + (grid[j] - grid[j - 1]) + c * (v[j - 1] - v[j]) * factor
    return v, p


def inputs(obj):
    Y = np.asarray(obj["Y"])
    n = 1 if obj["key"] == "coin" else 2
    matrix = np.c_[40 * Y[:, 0], Y[:, 1], obj["dry"]].reshape(len(SEC), 2, -1)[:, :n]
    k = np.asarray(obj["fit"]).reshape(-1, 2)[:, :n].copy()
    # Undo the rounded JSON's residual polynomial response, as on the website.
    Z = np.asarray(obj["highpass"])
    k = Z.T @ k
    k[0] -= k.sum(axis=0)
    return matrix, k


def envelope(A):
    """Signs of metal and ring can differ. Exterior L1 norm is at most one."""
    return abs(A[..., 0]) + abs(A[..., 1]) + np.max(abs(A[..., 2:]), axis=-1)


def limit(F, A, k, t=SEC):
    # Maximum signed error of the final scalar after applying a charge
    # error matrix F on each independent channel, including DC bias.
    shape = np.einsum("ic,ij,jcd->d", k, F, A)
    bias = BIAS * np.sum(abs(k.T @ F @ t))
    return envelope(shape) + bias


def tail(k):
    return k[::-1].cumsum(axis=0)[::-1][1:]


def clock(k, t=SEC):
    h = tail(k)
    dt = np.diff(t)[:, None]
    periods = np.geomspace(0.2, 20000.0, 501)
    w = (2j * np.pi / periods)[:, None]
    # fA -> pA. Worst phase for each channel independently.
    sine = abs((np.expm1(w * t) / w) @ k).sum(axis=1) * 1e-3
    ramp = abs(k.T @ (t * t / (2 * t[-1]))).sum() * 1.0e-3
    return dict(
        norm=abs(k).sum(),
        area=np.sum(dt * abs(h)),
        white=np.sqrt(np.sum(dt * h * h) / 2),
        linear=ramp,
        sine=sine.max(),
        peakSeconds=periods[np.argmax(sine)],
        slow=[
            float(x)
            for x in abs(
                (
                    np.expm1(
                        (2j * np.pi / np.array([10.0, 60.0, 300.0, 1500.0]))[:, None]
                        * t
                    )
                    / (2j * np.pi / np.array([10.0, 60.0, 300.0, 1500.0]))[:, None]
                )
                @ k
            ).sum(axis=1)
            * 1e-3
        ],
    )


def row(obj, c, r):
    A, k = inputs(obj)
    stats = clock(k)
    v, p = transfer(SEC, c, r)
    _, coarse = transfer(SEC, c, r, 0)
    _, fast = transfer(SEC, c, r, 1 / 16)
    peak = envelope(np.einsum("ij,jcd->icd", v, A)) + BIAS * abs(v @ SEC)[:, None]
    # Thermal and illustrative amplifier noise use one-sided ASD.
    thermal = stats["white"] * np.sqrt(4 * KT * 1e12 / r)
    lsb = LSB * (c * stats["norm"] + stats["area"] / r)
    adj = limit(p, A, k)
    base = obj["summary"][obj["degree"]]
    estimate = base["error"] - base["read"]
    return dict(
        key=obj["key"],
        c=c,
        r=r,
        peak=peak.max(),
        thermal=thermal,
        adc=lsb,
        leak=adj,
        coarse=limit(coarse - p, A, k),
        fast=limit(fast - p, A, k),
        end=estimate + lsb + 0.005 * adj + limit(fast - p, A, k),
    )


def source(obj, sign=1):
    A, k = inputs(obj)
    # Positive terminal current is defined from the summing node to ground.
    signal = A[:, :, :2].sum(axis=2)
    q = signal - signal[:1] + BIAS * sign * SEC[:, None]
    return q, k


def netlist(q, c, r):
    out = [
        "Dry station synthetic charge integrator, relative to a common bias",
        "* linear one-pole model, not an IC macromodel. Inputs in pA. Time in s.",
        "* zero initial voltage. DC gain 1e6. Unity-gain frequency 2 MHz.",
    ]
    for i in range(q.shape[1]):
        current = np.diff(q[:, i]) / np.diff(SEC)
        out.append(f"I{i} n{i} 0 PWL(0 0")
        for j, y in enumerate(current):
            s = SEC[j]
            out.append(f"+ {s + 1.0e-6:.12f} {y:.14g}p {SEC[j + 1]:.12f} {y:.14g}p")
        out += [
            "+ )",
            f"Cin{i} n{i} 0 30p",
            f"Cf{i} n{i} out{i} {c:.12g}p",
            f"Rf{i} n{i} out{i} {r * 1.0e12:.12g}",
            f"G{i} 0 a{i} 0 n{i} 1",
            f"Rp{i} a{i} 0 1e6",
            f"Cp{i} a{i} 0 {1 / (2 * np.pi * 2.0e6):.14g}",
            f"E{i} out{i} 0 a{i} 0 1",
        ]
    out += [
        ".options method=gear maxord=2 reltol=1e-8 abstol=1e-19 vntol=1e-13 chgtol=1e-19",
        f".tran 0.02 {SEC[-1] + 0.05:.12f} 0 0.02",
        ".control",
        "set wr_singlescale",
        "set numdgt=15",
        "run",
        "wrdata trace.dat " + " ".join(f"v(out{i})" for i in range(q.shape[1])),
        "quit",
        ".endc",
        ".end",
    ]
    return "\n".join(out) + "\n"


def spice(exe, body, q, k, c, r):
    with TemporaryDirectory(prefix="leak-ng-") as tmp:
        (Path(tmp) / "cell.cir").write_text(body)
        run = subprocess.run(
            [str(exe), "-n", "-b", "cell.cir"],
            cwd=tmp,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            timeout=90,
        )
        if run.returncode or not (Path(tmp) / "trace.dat").is_file():
            raise ArithmeticError(run.stdout[-800:])
        trace = np.loadtxt(Path(tmp) / "trace.dat")
    t = trace[:, 0]
    if min(t) > 0.0 or t[-1] < SEC[-1]:
        raise ArithmeticError("short transient")
    y = trace[:, 1:]
    obs = np.column_stack([np.interp(SEC, t, z) for z in y.T])
    H = np.cumsum(0.5 * (y[1:] + y[:-1]) * np.diff(t)[:, None], axis=0) / r
    acc = np.column_stack([np.interp(SEC, t[1:], z, left=0.0) for z in H.T])
    est = obs * c + acc
    v, p = transfer(SEC, c, r)
    return dict(
        count=len(t),
        peak=abs(obs).max(),
        errorV=abs(obs - v @ q).max(),
        errorQ=abs(est - q).max(),
        estimate=(est * k).sum(),
        truth=(q * k).sum(),
        error=abs(((est - q) * k).sum()),
    )


def report(exe=None):
    studies = json.loads((WEB / "vane-early.json").read_text())["choices"]
    grid = []
    lanes = []
    audits = []
    wave = []
    for obj in studies:
        key = obj["key"]
        q, k = source(obj)
        grid.extend(row(obj, c, r) for c in CAPS for r in RES)
        lanes.append(dict(key=key, **clock(k)))
        for c, r in [(10.0, 1000.0), (22.0, 1.0), (22.0, 1000.0)]:
            v, p = transfer(SEC, c, r)
            volt = v @ q
            for i, z in enumerate(SEC):
                for j in range(q.shape[1]):
                    wave.append(
                        dict(
                            key=key,
                            c=c,
                            r=r,
                            time=z,
                            channel=j,
                            q=q[i, j],
                            v=volt[i, j],
                            sumLeak=(p @ q)[i, j],
                            k=k[i, j],
                        )
                    )
            if key == "fixed":
                continue
            name = f"metal-vane-{key}-{int(c)}-{int(r)}.cir"
            body = netlist(q, c, r)
            (PUBLIC / name).write_text(body)
            if exe:
                info = spice(exe, body, q, k, c, r)
                audits.append(dict(key=key, c=c, r=r, name=name, **info))
                print(audits[-1], flush=True)
    csvfile("vane-amp", grid)
    csvfile("vane-volts", wave)
    write(
        "vane-amp", dict(grid=grid, lanes=lanes, caps=CAPS, res=RES, lsb=LSB, sec=SEC)
    )
    if audits:
        csvfile("vane-amp-check", audits)
        write("vane-amp-check", dict(rows=audits))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--spice", type=Path)
    report(parser.parse_args().spice)
