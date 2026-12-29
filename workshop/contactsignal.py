"""Reference traces for a software-only round trip. No measured samples.

Analytic leaky integrator with rectangular input current. The nuisance
biphasic pulse has *zero* net delivered charge but can have a larger peak
than a sample. Units: ms, nF, MΩ, mV, pC.
"""

import json
import numpy as np
from . import DATA
from .swirlcheck import sheet


def trace(t, q, start, end, c=2.0, r=10.0):
    u = np.maximum(0, t - start)
    dur = end - start
    return (
        q * r / dur * (-np.expm1(-np.minimum(u, dur) / (c * r))) * np.exp(-np.maximum(0, t - end) / (c * r))
    )


def data():
    model = json.loads((DATA / "contactBench.json").read_text())
    rec = next(
        k["ring"] for k in model["cases"] if (k["t"], k["angle"], k["gap"], k["r"]) == (3.3, 142, 2, 2.5)
    )
    coupling = np.array([rec["top"] - rec["mt"], rec["bottom"] - rec["mb"]])
    rng = np.random.default_rng(419)
    times = np.arange(-20, 241) * 0.5
    drive = {"top+": (100, 0), "top-": (-100, 0), "bottom+": (0, 100), "bottom-": (0, -100)}
    for name, value in drive.items():
        volts = trace(times[:, None], np.array(value), 3, 4)
        yield from record(name, times, volts, rng)
    for i, delta in enumerate([0.25, -0.20, -0.4, 0.5, -0.15, 0.1]):
        v = trace(times[:, None], np.array([delta, -delta]), 40, 73)
        yield from record("blank" + str(i + 1), times, v, rng, True)
    for i, sigma in enumerate([5.7, 6.0, 6.3]):
        q = coupling * np.pi * 2.5**2 * sigma
        v = trace(times[:, None], q, 40, 73)
        yield from record("sample" + str(i + 1), times, v, rng, True)


def record(name, times, volts, rng, passing=False):
    if passing:
        stray = np.array([-45, 45]) * (1 + rng.normal(0, 0.02))
        volts += trace(times[:, None], stray, 6, 21) - trace(times[:, None], stray, 67, 92)
    volts += rng.normal(0, 0.012, volts.shape) + np.array([0.13, -0.21])
    for t, (a, b) in zip(times, volts):
        yield ["demo." + name, t, round(float(a), 5), round(float(b), 5)]


if __name__ == "__main__":
    sheet("contact-demo", "run t_ms top_mV bottom_mV", data())
