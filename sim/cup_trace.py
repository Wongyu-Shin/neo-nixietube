"""Electrical readout of the opposed cylinders.

y is the *negative* of induced free electrode charge, in fC. The amplifier
input sees dy/dt, plus input bias. z=-output relative to the common 2.5 V
reference. The CSV contains output, not z. C in pF and R in GOhm throughout.
"""

from dataclasses import dataclass, replace
from functools import lru_cache
import numpy as np
from scipy.interpolate import PchipInterpolator
from .core_amp import Probe, discrete, integral, integral_at, netlist, check
from .cup_filter import STOPS
from .cup_motion import motion, when
from .cup_runs import STEM
from .cup_shape import LAB

DEFAULT = Probe(c=100.0, r=1.0e4)
FULL = 0.256
CLOCK = 600.0
RELEASE = 0.4


@dataclass(frozen=True)
class Event:
    glass: float = 230.0
    metal: float = -230.0
    life: float = np.inf  # s, from release
    upper_life: float | None = None
    shaft: tuple = ((11.0, 80.0), (10.0, -100.0))
    voltage: tuple = (100.0, -100.0)  # effective fixed mV against each pickup
    patch: float = 0.0  # change of potential in mV during movement
    bias: tuple = (2.0, -2.0)  # fA
    step: float = 0.0


def path(row, positions, age, event=Event()):
    """Already detached at age 0. A decaying carrier loses charge to a reference.
    This is one hypothesised loss path, not measured carrier dynamics.
    """
    if not (
        np.all(np.isfinite(positions))
        and np.min(positions) >= -1e-8
        and np.max(positions) <= 49.0000001
    ):
        raise ValueError("Unexpected travel")
    if event.life <= 0 or (event.upper_life is not None and event.upper_life <= 0):
        raise ValueError("Positive charge lifetime required")

    def warp(a):
        return PchipInterpolator(row["x"], a, axis=0)(np.clip(positions, 0, 49))

    age = np.maximum(age, 0.0)
    terms = np.stack(
        (
            event.glass * np.exp(-age / event.life),
            event.metal * np.exp(-age / (event.upper_life or event.life)),
        ),
        axis=1,
    )
    y = np.einsum(
        "tij,tj->ti", warp(np.stack([row["pad"], row["metal"]], axis=-1)), terms
    )
    for name, (d, q) in zip(("lower", "upper"), event.shaft, strict=True):
        if d < 0 or d > STEM[-1] or (row.get("drive", np.empty(0)).size and d > 26):
            raise ValueError("Spot outside the exposed shaft")
        if abs(d * 4 - round(d * 4)) > 1e-8:
            raise ValueError("Spot spacing is 0.25 mm")
        y += q * warp(row[name][:, :, round(d * 4)])
    if "drive" in row and row["drive"].size:
        p = event.patch * np.sin(np.pi * positions / 49.0)
        drive = np.asarray(event.voltage)[None, :] + np.column_stack((p, -p))
        y += np.einsum("tij,tj->ti", warp(row["drive"]), drive)
    return y - y[0], warp(row["K"])


def simulate(
    row, events=(Event(),), p=DEFAULT, duration=RELEASE, dt=0.00025, inward=False
):
    ticks = np.arange(-round(0.2 / dt), round((duration + 0.075) / dt) + 1)
    t = ticks * dt
    x = motion(t, duration)
    if inward:
        x = 49.0 - x
    y = []
    currents = []
    for event in events:
        q, k = path(row, x, t, event)
        y.append(q)
        extra = (t[1:] > 0)[:, None] * np.array([event.step, -event.step])[None, :]
        currents.append(
            (np.diff(q, axis=0) / dt + np.asarray(event.bias)[None, :] + extra) * 0.001
        )
    s = np.zeros((6, len(events)))
    out = np.empty((len(t), 2, len(events)))
    out[0] = 0.0
    last = None
    currents = np.stack(currents, axis=-1)
    vi = np.zeros(len(events))
    for j in range(len(t) - 1):
        mid = (k[j] + k[j + 1]) * 0.5
        key = mid.tobytes()
        if key != last:
            F, D = discrete(p, mid, dt)
            last = key
        s[4:] = currents[j]
        s = F @ s
        out[j + 1] = -s[2:4]
        vi = np.maximum(vi, np.max(abs(D @ (s[:2] - p.c * s[2:4])), axis=0))
    return t, out.transpose((2, 0, 1)), np.array(y), vi


def times(c, phase=0.0, rate=CLOCK, duration=RELEASE):
    if not (50 <= rate <= 860 and 0 <= phase < 1 and c in (0, 1)):
        raise ValueError("Check sampling rate or phase")
    i = np.arange(-int(rate * 0.19 / 2), int((duration + 0.062) * rate / 2))
    return (2 * i + c + phase * 2) / rate


def convert(t, v, instant, delay=0.0, full=FULL):
    # A 1/860 s rectangular aperture centred on the ADC time. This does
    # not assume that a delta-sigma digital filter has this impulse response.
    read = instant[:, None] + delay + np.arange(-15.5, 16.0, 1.0) / (32 * 860.0)
    if read[0, 0] < t[0] or read[-1, -1] > t[-1]:
        raise ValueError("Record too short")
    level = np.interp(read, t, v).mean(axis=1)
    codes = np.rint(level * 32768 / full)
    return np.clip(codes, -32768, 32767) * full / 32768, bool(
        np.any(abs(codes) >= 32767) or np.max(abs(v)) > 1.25
    )


@lru_cache(maxsize=128)
def queries(duration=RELEASE):
    return np.array([when(x, duration) for x in STOPS])


def recover(t, output, p=DEFAULT, duration=RELEASE, at=None):
    """Calibrate stationary offset and constant bias with the pre-travel samples."""
    if (
        t.shape != output.shape
        or t.ndim != 1
        or len(t) < 32
        or not np.isfinite([t, output]).all()
        or np.any(np.diff(t) <= 0)
    ):
        raise ValueError("Finite, increasing timestamps required")
    base = (t >= -0.18) & (t <= -0.01)
    if base.sum() < 8 or t[-1] < duration or t[0] > -0.16:
        raise ValueError("Missing rest or endpoint")
    z = -output
    raw = 1.0e3 * (p.c * z + p.conductance * integral(t, z))
    a = t[base]
    b = raw[base]
    slope = (a - a.mean()) @ b / np.sum((a - a.mean()) ** 2)
    q = queries(duration) if at is None else np.asarray(at)
    y = 1.0e3 * (p.c * np.interp(q, t, z) + p.conductance * integral_at(t, z, q))
    return y - b.mean() - slope * (q - a.mean()), slope


def run(t, v, phase=0.0, p=DEFAULT, delay=0.0, full=FULL, rate=CLOCK, duration=RELEASE):
    result = []
    for c in (0, 1):
        ticks = times(c, phase, rate, duration)
        y, clip = convert(t, v[:, c], ticks, delay, full)
        if clip:
            return None
        result.append(recover(ticks, y, p, duration)[0])
    return np.column_stack(result)


def check_spice(row, exe=None):
    # The 61-position cross-check uses a separate, uniformly timed waveform,
    # one frozen capacitance matrix and zero applied bias current.
    t = np.linspace(0, RELEASE, 61)
    y, K = path(row, motion(t), t, Event(bias=(0.0, 0.0)))
    p = replace(DEFAULT, speed=60 / RELEASE)
    # The two shields have negligible mutual capacitance. A 1 aF stray
    # coupling is intentionally included for the independent check.
    k = np.diag(K[25].diagonal()) + 1.0e-6 * np.array([[1.0, -1.0], [-1.0, 1.0]])
    y = y * 0.001
    body = netlist(p, k, y).replace("Glass rail pickup", "Glass and liquid carriers")
    file = LAB / "metal-cups-reference.cir"
    file.write_text(body)
    if exe:
        return check(p, k, y, body, exe)
