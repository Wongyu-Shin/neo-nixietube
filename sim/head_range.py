"""Choose a pair of heights before conducting the retained-charge test.

A two-height observation interval includes acquisition of both readings.
Suppose an ideal sensor returns the average signal over each 124 ms
window. Under identical mechanics and pointwise one-sign loss, average
far and near obey the same inequality. The stricter calculation below
uses the weakest and strongest signals over the respective windows.
"""

from functools import lru_cache
from itertools import product
from multiprocessing import get_context
import argparse
import math

import numpy as np
from .force_report import sheet, store
from .force_plate import best_interval
from .head_plate import Device, MG
from .head_ports import VENTED, resistance
from .head_motion import model, sweep, settle, electric

NEAR = (50, 65, 75, 85, 100)
FAR = (150, 200, 250, 300, 350, 400)
POWER = (0, 1, 2, 3, -120, -200)
SECONDS = (0.15, 0.25, 0.35, 0.50)
REFERENCE = Device()
PAUSE = 0.124
FLAT_ERROR = 0.03
PRELOAD = 0.0001


@lru_cache(maxsize=5000)
def envelope(gap, dh=2, dt=3, de=0.15, dd=0.05, t0=100, er0=6, d0=6):
    """Match the browser's conservative transfer and tail bounds."""
    low_h, h = (gap - dh) * 0.001, (gap + dh) * 0.001
    lo, t = (t0 - dt) * 0.001, (t0 + dt) * 0.001
    e, er = er0 - de, er0 + de
    low, d = d0 - dd, d0 + dd
    inv = 1 / (1 + e * min(1, low / t))
    ratio = er / e
    jl = best_interval(h, t, er, low)[0] / (1 + inv * (ratio - 1)) ** 2 * (1 - 1.0e-9)
    ju = (
        best_interval(low_h, lo, e, d)[1]
        / (1 - inv * (1 - 1 / ratio)) ** 2
        * (1 + 1.0e-9)
    )
    den = 1 + (low_h + lo / er) / d
    a = (
        (t * t + h * h) / 2
        + er * t * h
        + ((t**3 / 6 + t * h * h / 2) / e + h**3 / 6 + t * t * h / 2) / low
        + d * (h + t / e) / 3
    ) / den
    b = d**3 * (h + t / e) / (45 * den)
    u, v = 4 * a / 16, 32 * (a * a + b) / 256
    eta = min(u / math.e, 4 * v / math.e**2)
    peak = min(1 / math.e, 4 * u / math.e**2, 27 * v / math.e**3)
    return float(jl), float(ju), float(1 + eta * peak * (2 / (1 - eta)) ** 2)


def threshold(n, f, remote, err=FLAT_ERROR, bg=PRELOAD, **kwargs):
    nearLimit = envelope(n, **kwargs)
    farLimit = envelope(f, **kwargs)
    ratio = nearLimit[1] * farLimit[2] / farLimit[0]
    upper = ratio * (np.sqrt(remote + err + bg) + np.sqrt(bg)) ** 2
    return ratio, float(upper + 2 * np.sqrt(bg * upper) + err)


@lru_cache(maxsize=500)
def force(gap, mode="wide"):
    return float(electric(mode)(gap * 1e-6) / MG)


def criterion(n, f, dt, mode="wide", err=FLAT_ERROR, bg=PRELOAD, **kwargs):
    start, end = force(f, mode), force(n, mode)
    ratio, minimum = threshold(n, f, start, err, bg, **kwargs)
    # Measurement errors can hurt twice: they perturb the observed centre
    # and must be included in the decision interval even when they do.
    _, measured = threshold(
        n, f, start + 2 * np.sqrt(bg * start) + err, err, bg, **kwargs
    )
    adverse = float((np.sqrt(bg) + np.sqrt(bg + err + measured)) ** 2)
    guard = np.log(end / adverse) / 2
    available = np.log(end / minimum) / 2
    return dict(
        N=end,
        F=start,
        ratio=ratio,
        required=minimum,
        margin=end - minimum,
        adverse=adverse,
        worst=dt / float(guard) if guard > 0 else None,
        lifetime=dt / float(available) if available > 0 else None,
    )


def record(par):
    vent, near, far, power, duration = par
    m = model(VENTED if vent else REFERENCE, modes=3)
    run = sweep(
        m,
        power=power,
        duration=duration,
        far=far * 1e-6,
        near=near * 1e-6,
        end=1.3,
        step=0.001,
        tol=4.0e-6,
        rear=resistance(nr=360).factor if vent else 1,
    )
    settled = settle(run) or 1.30
    # Begin after in-range transient and end of command. Do not
    # exploit a passage through zero before the command has completed.
    wait = max(duration, settled)
    delay = wait + 2 * PAUSE
    motion = dict(
        vent=vent,
        near=near,
        far=far,
        power=power,
        ms=int(duration * 1000),
        vmax=-float(run["speed"].min()),
        peak_um=float(run["peak"].max()),
        stop_mg=float(run["mg"][round(duration * 1000)]),
        t_settle=wait,
        delay=delay,
        rear_min=float(run["rear"].min()),
        amax=float(abs(np.gradient(run["speed"], run["time"]) * 0.001).max()),
    )
    return dict(**motion, **criterion(near, far, delay))


def gates(row):
    return (
        row["vmax"] <= 3
        and row["amax"] <= 0.12
        and row["peak_um"] <= 6.0
        and row["lifetime"] is not None
        and row["t_settle"] < 1.30
    )


def main(jobs):
    todo = list(product([0, 1], NEAR, FAR, POWER, SECONDS))
    if jobs > 1:
        with get_context("spawn").Pool(jobs) as pool:
            rows = pool.map(record, todo, chunksize=6)
    else:
        rows = list(map(record, todo))
    results = []
    for vent in [0, 1]:
        results.append(summarize([r for r in rows if r["vent"] == vent]))
    sheet("head-grid", rows)
    store("head-grid", results)


def summarize(rows):
    feasible = [r for r in rows if gates(r)]
    best = []
    for n, f in product(NEAR, FAR):
        accepted = [r for r in feasible if (n, f) == (r["near"], r["far"])]
        if accepted:
            best.append(min(accepted, key=lambda r: r["lifetime"]))
    best.sort(key=lambda r: r["lifetime"])
    for r in rows:
        r["ok"] = int(gates(r))
    worst = min((r for r in best if r["worst"] is not None), key=lambda r: r["worst"])
    print(rows[0]["vent"], len(rows), len(feasible), worst, flush=True)
    return dict(best=best, count=len(rows), accepted=len(feasible), worst=worst)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--jobs", type=int, default=2)
    args = ap.parse_args()
    main(args.jobs)
