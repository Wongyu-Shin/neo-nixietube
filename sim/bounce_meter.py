"""Time-domain challenge to the 10 fC differential error budget.

The flight portions use interpolated FEM image charges. The unknown collision
waveform is bracketed with explicit terminal stimuli, not a fluid solver.
ms, mm, V, pC, pF, Gohm. One common sleeve, all other surfaces grounded.
"""

from __future__ import annotations
import argparse
from dataclasses import dataclass
from pathlib import Path
from itertools import product
from functools import lru_cache
import json
import numpy as np
from .distribution import PUBLIC, WEB
from .pulse_report import write
from .feedback_report import csvfile
from .split_meter import Probe, netlist, spice
from .split_cycle import transient, integrate
from .gallium import G

GR = G / 1000.0
START = 36.0
NEAR = 1.10
EVENT = 5.25
SPEED = 0.22
RATE = 256  # solver samples per ms
FINE = 2048  # <= 0.49 us per step for a 5 us disturbance
WINDOW = (32.0, 14.0, 2.0, 2.0)
DROP_END = np.sqrt(2 * (START - NEAR) / GR)
EXIT = DROP_END + EVENT
TOTAL = 100.0
ERROR = 0.01


@dataclass(frozen=True)
class Test:
    name: str
    incoming: float = 0.1
    step: float = 0.25
    pulse: float = 0.8  # zero-net terminal-charge excursion during collision
    width: float = 1.0  # ms, Gaussian standard deviation
    tau: float | None = None  # ms after the end of the transition
    speed: float = SPEED


CASES = (
    Test("neutral", 0.0, 0.0, 0.0),
    Test("noStep", step=0.0),
    Test("clean", pulse=0.0),
    Test("pulse"),
    Test("negative", step=-0.25),
    Test("one", step=1.0),
    Test("prior", incoming=10.0, step=0.0),
    Test("fast", step=1.0, tau=0.10),
    Test("slow", step=1.0, tau=5.0),
    Test("sharp", step=0.0, width=0.005),
    Test("strong", step=0.0, width=0.005, pulse=5.0),
)


def ascent(d, v=SPEED):
    if d < NEAR or v <= 0:
        raise ValueError("invalid target")
    root = v * v - 2 * GR * (d - NEAR)
    if root < 0:
        return None
    return 2 * (d - NEAR) / (v + np.sqrt(root))


def gates(speed=SPEED):
    # Camera samples on the descending and ascending limbs
    lift = ascent(2.0, speed)
    if lift is None:
        raise ValueError("no return")
    return np.r_[np.sqrt(2 * (START - np.array(WINDOW[:3])) / GR), EXIT + lift]


@lru_cache(maxsize=1)
def table():
    path = json.loads((WEB / "bounce.json").read_text())["path"]
    return tuple(np.array([r[k] for r in path]) for k in ("d", "sleeve", "gain"))


def stimulus(case=CASES[3], rate=RATE, path=None):
    if not (rate >= 16 and case.width > 0 and (case.tau is None or case.tau > 0)):
        raise ValueError("check rate and times")
    t = np.arange(round(TOTAL * rate) + 1) / rate
    after = np.maximum(0.0, t - EXIT)
    y = (
        np.maximum(NEAR, START - 0.5 * GR * t * t)
        + case.speed * after
        - 0.5 * GR * after**2
    )
    grid, share, gain = table() if path is None else path
    if y.min() < grid.min() or y.max() > grid.max():
        raise ValueError("outside lookup table")
    fraction = np.clip((t - DROP_END) / EVENT, 0.0, 1.0)
    smooth = fraction**2 * (3.0 - 2.0 * fraction)
    q = case.step * smooth
    if case.tau is not None:
        q = q * np.exp(-after / case.tau)
    # Gaussian excursion pinned to zero at each end, peak=case.pulse.
    a = np.exp(-0.5 * (EVENT / (2 * case.width)) ** 2)
    bump = (np.exp(-0.5 * ((fraction - 0.5) * EVENT / case.width) ** 2) - a) / (1.0 - a)
    sleeve = (
        -case.incoming * np.interp(y, grid, share)
        - q * np.interp(y, grid, gain)
        + case.pulse * bump
    )
    return dict(t=t, y=y, ref=np.zeros_like(t), pad=sleeve - sleeve[0], q=q)


def deltas(trace, t, times):
    return -np.diff(np.interp(times, t, trace))[::2]


def estimate(case, p, wave, sps=16, phase=0, adc=16, drift=0.00001, cal=0.005):
    """Read two integrals with linearly interpolated endpoints. The ADC
    term bounds arbitrary sample rounding plus drift after baseline removal.
    cal is per-part residual uncertainty in C and R, relative to true values.
    """
    t = wave["t"]
    ratio = 1.0 / (sps * t[1])
    if sps <= 0 or abs(ratio - round(ratio)) > 1.0e-7 or not 0 <= phase < round(ratio):
        raise ValueError("sample rate")
    ss = slice(phase, None, round(ratio))
    x = t[ss]
    y = wave["out"][ss]
    windows = gates(case.speed)
    span = np.diff(windows)[::2]
    truth = deltas(wave["pad"], t, windows)
    # Integrate the piecewise linear voltage, including partial intervals.
    j = np.searchsorted(x, windows, side="right") - 1
    z = np.interp(windows, x, y)
    f = integrate(y, x, p.rf, p.cf)[j] + p.cf * (z - y[j])
    f += (z + y[j]) * 0.5 * (windows - x[j]) / p.rf
    obs = -np.diff(f)[::2]
    endpoint = p.cf * deltas(y, x, windows)
    resistor = obs - endpoint
    adcV = 0.5 * 3.3 / (2**adc) + drift
    er = (2 * p.cf * (1 + cal) + span / (p.rf * (1 - cal))) * adcV
    part = abs(endpoint) * cal + abs(resistor) * cal / (1 - cal)
    total = abs(obs - truth) + er + part
    return dict(
        truth=truth,
        obs=obs,
        endpoint=endpoint,
        resistor=resistor,
        quant=er,
        part=part,
        total=total,
    )


def simulate(case, p, rate=RATE):
    return transient(p, stimulus(case, rate))


def summarize(case, p, r, sps, adc=16):
    ratio = int(round(1 / (sps * r["t"][1])))
    rows = [estimate(case, p, r, sps, i, adc) for i in range(ratio)]
    err = np.max([a["total"] for a in rows], axis=0)
    residual = np.max([abs(a["obs"] - a["truth"]) for a in rows], axis=0)
    return dict(
        name=case.name,
        rf=p.rf,
        cp=p.cp,
        gbw=p.gbw,
        sps=sps,
        bits=adc,
        peak=float(np.max(abs(r["out"]))),
        node=float(np.max(abs(r["neg"]))),
        pre=err[0],
        local=err[1],
        phases=ratio,
        preResidual=residual[0],
        localResidual=residual[1],
        fits=int(max(err) <= ERROR and np.max(abs(r["out"])) <= 1.45),
    )


def deck(case, simulator):
    p = Probe(drive=0.0, rf=1.0)
    # Same staircase as analytic transient for this independent comparison.
    r = simulate(case, p, 32)
    s = dict(
        t=r["t"],
        pa=np.r_[0.0, np.diff(r["pad"]) / r["t"][1]] * 1000.0,
        mv=r["out"] * 1000.0,
        plus=r["neg"] * 1.0e6,
    )
    circuit = netlist(p, s)
    (PUBLIC / f"metal-bounce-{case.name}.cir").write_text(circuit)
    if simulator is not None:
        return dict(name=case.name, **spice(simulator, circuit, s))


def run(simulator=None):
    examples = []
    trials = []
    path = []
    checks = []
    for case in CASES:
        rate = FINE if case.width < 0.01 else RATE
        for rf, cp, gbw in product((0.1, 1.0), (30.0, 60.0, 120.0), (1000.0, 1400.0)):
            p = Probe(drive=0.0, rf=rf, cp=cp, gbw=gbw)
            wave = simulate(case, p, rate)
            for sps in (16, 64, 256):
                for adc in (12, 16):
                    trials.append(summarize(case, p, wave, sps, adc))
            if (rf, cp, gbw) == (1.0, 60.0, 1400.0):
                z = estimate(case, p, wave)
                samples = wave["t"]
                ids = np.unique(
                    np.r_[
                        np.arange(0, len(samples), rate // 4),
                        np.flatnonzero(abs(samples - (DROP_END + 0.5 * EVENT)) < 0.12),
                        len(samples) - 1,
                    ]
                )
                blocks = {k: wave[k][ids] for k in ("t", "y", "pad", "out", "q")}
                examples.append(dict(**vars(case), **z, **blocks))
                csvfile(
                    "bounce-input-" + case.name,
                    [
                        dict(
                            t_ms=samples[i],
                            out_mV=wave["out"][i] * 1000.0,
                            blank_mV=0.0,
                        )
                        for i in range(0, len(samples), rate // 16)
                    ],
                )
                if case.name in ("pulse", "noStep", "prior", "fast", "strong"):
                    for i in range(0, len(samples), rate // 16):
                        path.append(
                            dict(
                                name=case.name,
                                t_ms=samples[i],
                                d_mm=wave["y"][i],
                                induced_pC=wave["pad"][i],
                                transfer_pC=wave["q"][i],
                                out_V=wave["out"][i],
                            )
                        )
        if case.name in ("pulse", "noStep", "prior"):
            result = deck(case, simulator)
            if result is not None:
                checks.append(result)
    csvfile("bounce-meter", trials)
    csvfile("bounce-wave", path)
    write(
        "bounce-meter",
        dict(
            examples=examples,
            gates=gates(),
            impact=DROP_END,
            exit=EXIT,
            tests=len(trials),
            assessment=[a for a in trials if a["cp"] == 60.0 and a["gbw"] == 1400.0],
        ),
    )
    if simulator is not None:
        if max(x["error_mV"] for x in checks) > 0.05:
            raise ArithmeticError("circuit mismatch")
        csvfile("bounce-spice", checks)
        write("bounce-spice", checks)
    print("profiles", len(path), "trials", len(trials), "voltage", checks)


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--spice", type=Path)
    run(p.parse_args().spice)
