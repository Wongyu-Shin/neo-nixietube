"""What the ADC, jitter and the readout baseline cost on an actual trajectory.

This is a conditional budget. Use measured, individually time-stamped
blanks to test it. The 1 kHz amplifier numbers are extrapolated as one-sided
white densities. Calibration error, mains pickup and cable motion are
separate from that model and cannot be averaged away by this calculation.
"""

from dataclasses import dataclass, replace
from functools import lru_cache
from statistics import NormalDist
import numpy as np
from .cup_trace import (
    DEFAULT,
    RELEASE,
    times,
    recover,
    simulate,
    run,
    path,
    queries,
    Event,
)
from .cup_filter import STOPS


@dataclass(frozen=True)
class Noise:
    amps: float = 4.0  # fA / sqrt(Hz)
    volts: float = 22.0  # nV / sqrt(Hz)
    adc: float = 7.81  # uV rms incl. quantisation
    temperature: float = 300.0
    electrode: float = 9.0  # pF, use upper design value


def gain(p, n=Noise()):
    if min(p.c, p.r, n.temperature) <= 0 or min(n.adc, n.volts, n.amps) < 0:
        raise ValueError("Require positive RC and nonnegative densities")
    g = 1.0 + (p.cable + n.electrode) / p.c
    # White voltage noise through a unit-area rectangular aperture. Use
    # the upper (high frequency) capacitive noise gain over the whole band.
    sigma_v = n.volts * 0.001 * g * np.sqrt(860.0 / 2)
    sigma = np.hypot(n.adc, sigma_v)
    thermal = 1.0e15 * np.sqrt(4.0 * 1.380649e-23 * n.temperature / (p.r * 1.0e9))
    return dict(
        voltage_uV=sigma_v,
        sample_uV=sigma,
        johnson=thermal,
        parallel=np.hypot(n.amps, thermal),
        tau=p.c * p.r * 0.001,
    )


@lru_cache(maxsize=64)
def transform(channel, p=DEFAULT, phase=0.0, duration=RELEASE):
    # Run the actual signal processing against a set of unit impulses.
    t = times(channel, phase, duration=duration)
    matrix = np.column_stack([recover(t, v, p, duration)[0] for v in np.eye(len(t))])
    return t, matrix


def inputs(t, p, n=Noise()):
    d = gain(p, n)
    tau = d["tau"]
    # Integrated parallel noise. Starting the state without a random
    # initial voltage is immaterial for ideal RC inversion and offset removal.
    time = np.asarray(t) - t[0]
    diff = np.abs(time[:, None] - time)
    age = np.minimum(time[:, None], time)
    q2 = (
        -(d["parallel"] ** 2)
        * tau
        * 0.25
        * np.exp(-diff / tau)
        * np.expm1(-2 * age / tau)
    )
    return q2 / (1000.0 * p.c) ** 2, np.eye(len(t)) * (1.0e-6 * d["sample_uV"]) ** 2


def covariance(channel, p=DEFAULT, n=Noise(), phase=0.0, duration=RELEASE):
    t, j = transform(channel, p, phase, duration)
    a, b = inputs(t, p, n)
    return j @ a @ j.T, j @ b @ j.T


def scan(
    row,
    p=DEFAULT,
    duration=RELEASE,
    event=Event(),
    decode=None,
    delay=0.0,
    assumed=None,
    phases=16,
):
    t, v, q, vi = simulate(row, (event,), p, duration)
    # For deliberate speed mismatch the target is the trace on the
    # ideal displacement grid, at the true travel clock.
    clock = duration if assumed is None else assumed
    target = path(row, np.r_[0.0, STOPS], np.r_[0.0, queries(duration)], event)[0][1:]
    errors = []
    for phase in np.arange(phases) / phases:
        y = run(
            t, v[0], phase, p if decode is None else decode, duration=clock, delay=delay
        )
        if y is None:
            return dict(clip=True)
        errors.append(y - target)
    errors = np.stack(errors)
    return dict(
        clip=False,
        peak=np.max(abs(errors)),
        endpoint=np.max(abs(errors[:, -1, :])),
        output_mV=1000.0 * np.max(abs(v)),
        amplifier_uV=1.0e6 * vi[0],
        zero=errors[0],
        target=target,
    )


def uncertainty(row, p=DEFAULT, n=Noise(), duration=RELEASE, runs=16384, seed=3641):
    # No simulated between-channel common mode noise. The union bound
    # does not need independence. Monte Carlo assumes independent inputs.
    rng = np.random.default_rng(seed)
    channels = []
    worst = np.zeros(runs)
    both = np.zeros(runs)
    det = scan(row, p, duration)
    if det["clip"]:
        raise ValueError("ADC clipped")
    for c in (0, 1):
        a, b = covariance(c, p, n, duration=duration)
        total = a + b
        diag = np.sqrt(total.diagonal())
        e, V = np.linalg.eigh(total)
        if min(e) < -1.0e-8:
            raise ArithmeticError("Invalid covariance")
        samples = (
            rng.standard_normal((runs, len(e))) @ (V * np.sqrt(np.maximum(e, 0.0))).T
        )
        worst = np.maximum(worst, np.max(abs(samples), axis=1))
        both = np.maximum(both, np.max(abs(samples + det["zero"][:, c]), axis=1))
        channels.append(
            dict(
                current=np.sqrt(a[-1, -1]),
                readout=np.sqrt(b[-1, -1]),
                end=diag[-1],
                maximum=diag.max(),
                rms=diag,
                corr=total[-1, -2] / (diag[-1] * diag[-2]),
            )
        )
    m = max(r["maximum"] for r in channels)
    # Upper limit under the Gaussian model for all 2*49 values at once.
    z = NormalDist().inv_cdf(1.0 - 0.05 / (2 * 2 * len(STOPS)))
    q = np.quantile(worst, [0.5, 0.95, 0.99])
    return dict(
        **gain(p, n),
        channels=channels,
        union=z * m,
        quantiles=q,
        example=np.quantile(both, [0.5, 0.95, 0.99]),
        fraction=np.mean(both <= 5.0),
        runs=runs,
        deterministic=det["peak"],
        peak_mV=det["output_mV"],
    )


def disturbances(row):
    def changed(**kw):
        return replace(DEFAULT, **kw)

    cases = dict(
        usual={},
        delay=dict(delay=0.0005),
        late=dict(delay=0.0015),
        slow=dict(duration=0.404, assumed=0.4),
        fast=dict(duration=0.396, assumed=0.4),
        drift=dict(event=Event(step=50.0)),
        bias=dict(event=Event(bias=(2000.0, -2000.0))),
        large=dict(p=changed(c=105.0), decode=DEFAULT),
        leakage=dict(p=changed(r=10.0), decode=DEFAULT),
        cable=dict(p=changed(cable=220.0)),
        badCal=dict(p=changed(r=1.05), decode=changed(r=1.0)),
        lowR=dict(p=changed(r=1.0)),
        smallC=dict(p=changed(c=22.0)),
        high=dict(event=Event(glass=30000.0, metal=-30000.0)),
    )
    return {
        k: {
            key: v
            for key, v in scan(row, **args).items()
            if key not in ("target", "zero")
        }
        for k, args in cases.items()
    }


def budgets(row):
    def changed(**kw):
        return replace(DEFAULT, **kw)

    cases = dict(
        usual={},
        small=dict(p=changed(c=22.0)),
        lowR=dict(p=changed(r=1.0)),
        leakage=dict(p=changed(r=100.0)),
        fast=dict(duration=0.24),
        slow=dict(duration=0.8),
        quiet=dict(n=Noise(amps=1.0)),
        loud=dict(n=Noise(amps=12.0)),
    )
    return {k: uncertainty(row, **args) for k, args in cases.items()}
