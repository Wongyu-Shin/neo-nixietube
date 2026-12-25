"""Frequency offsets, sensitivity to dissipation and startup vs late motion."""

import os
import sys
from functools import lru_cache
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from .release import motion, measure
from .counter import UPPER, LOWER, Basin, pack
from .swirlcheck import sheet
from . import save
from .wire import standard

CASES = (0.0, 0.002, 0.005, 0.01)
RMS = 1.2
CYCLES = 180
PER = 200
GRID = 36
TAIL = 12
METRICS = "mid_pp_mm wall_total_range_mm max_dSlope energy_uJ limit_mN friction_uJ startup_range_mm err_nJ average_wall_pp_mm drift_uJ mean_wall_mm"


@lru_cache(3)
def model(n):
    return pack(UPPER, LOWER, Basin(n))


def solve(args):
    n, per, cycles, loss, delta, rms = args
    g = model(n)
    f = g.lower_peak(loss=loss)["hz"] + delta
    out = motion(g, f, rms, loss, count=n, per=per, cycles=cycles)
    m = measure(out, per, TAIL)
    series = []
    for i, u in enumerate(out.reshape(cycles, per, -1)):
        series.append(
            [
                i + 1,
                np.ptp(u[:, 1]),
                np.ptp(u[:, 2]),
                np.mean(u[:, 2]),
                np.max(abs(u[:, 3])),
                np.max(u[:, 4]),
            ]
        )
    return [n, per, cycles, loss, delta, rms, f, *m.values()], series


def main():
    jobs = [(GRID, PER, CYCLES, damping, j / 10.0, RMS) for damping in CASES for j in range(-14, 10)]
    jobs += [
        (n, k, CYCLES, damping, shift, RMS)
        for n, k in [(24, 120), (48, 260), (64, 360)]
        for damping, shift in [(0.0, -0.2), (0.002, -0.1), (0.002, 0.0), (0.005, 0.0)]
    ]
    jobs += [(GRID, PER, CYCLES, 0.002, 0.0, r) for r in (0.2, 0.4, 0.6, 0.8, 1.0)]
    logs = []
    demos = []
    with ProcessPoolExecutor(max_workers=min(4, os.cpu_count() or 1)) as pool:
        for i, (row, series) in enumerate(pool.map(solve, jobs)):
            n, k, cycles, loss, delta, rms, hz = row[:7]
            logs.append(row)
            if i % 12 == 0:
                print(i + 1, len(jobs), flush=True)
            if n == GRID and rms == RMS and abs(delta) < 0.01:
                demos.append(dict(loss=loss, hz=hz, samples=series))
    sheet(
        "oscillation",
        "nr samples cycles extra_damping offset_Hz current_A frequency_Hz " + METRICS,
        logs,
    )
    compact = [
        dict(
            loss=row[3],
            df=row[4],
            hz=row[6],
            center=row[7],
            startup=row[13],
            wall=row[15] * 1e3,
            drift=row[16],
        )
        for row in logs[: 24 * len(CASES)]
    ]
    save(
        "waves", standard(dict(tests=compact, demos=demos, cycles=CYCLES, per=PER, start=RMS, tail=TAIL))
    )
    for damping in CASES:
        group = [r for r in compact if r["loss"] == damping]
        print(damping, "max", max(group, key=lambda r: r["wall"]), "mid", group[14], flush=True)


def frequency(job):
    n, per, cycles, loss, hz = job
    g = model(n)
    out = motion(g, hz, RMS, loss, count=n, per=per, cycles=cycles)
    return [n, per, cycles, loss, hz, RMS, *measure(out, per, TAIL).values()]


def convergence():
    tests = [
        (0.0, 19.28),
        (0.0, 19.30),
        (0.0, 19.32),
        (0.0, 19.34),
        (0.0, 19.36),
        (0.0, 19.4),
        (0.0, 19.5),
        (0.002, 19.40),
        (0.002, 19.5),
        (0.005, 19.5),
    ]
    jobs = [
        (n, k, 300, damping, f) for damping, f in tests for n, k in [(32, 240), (48, 360), (64, 480)]
    ]
    jobs += [(64, k, 360, damping, f) for damping, f in tests[-3:] for k in (240, 560)]
    logs = []
    with ProcessPoolExecutor(max_workers=min(4, os.cpu_count() or 1)) as pool:
        for i, row in enumerate(pool.map(frequency, jobs)):
            logs.append(row)
            if i % 4 == 0:
                print(i, len(jobs), flush=True)
    sheet("oscillation-grid", "nr samples cycles extra_damping frequency_Hz current_A " + METRICS, logs)


if __name__ == "__main__":
    if "--grid" not in sys.argv:
        main()
    convergence()
