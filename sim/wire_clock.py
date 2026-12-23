"""Fixed-bus alternative to the analog two-stage hold envelope.

Times in ns except where noted. Each pair is symmetric here. The heater
pulses straddle the counter zero, the read interval straddles TOP. A row
can remain blank for all cycles until both emission conditions hold.
"""

import argparse, csv, json
from concurrent.futures import ProcessPoolExecutor
from functools import lru_cache
from pathlib import Path
from dataclasses import replace, dataclass, asdict

import numpy as np

from .electron import WEB, LAB
from .wire_circuit import Driver, simulate, extract, network
from .filament_time import Drive, advance, stable
from .wire_runs import instrument, source
from .wire_trials import serial


PERIOD = 40000
READ = 18000
STEP = 16
RAMP = 150
LIMIT = 21488
BLANK = (PERIOD - READ - LIMIT) // 2
RF = 0.08
RETURN = 0.16
BRANCH = 0.4
BUS = 11.0


@dataclass(frozen=True)
class Case:
    name: str
    rail: float = BUS
    measured: float = BUS
    gate: float = 0.033
    history: bool = False
    end: float = 300.0
    scale: float = 1.0
    calibration: bool = True
    sensor: float = 0.0
    reuse: int = 0  # number of off cycles, zero means an ambient start
    pieces: int = 1
    cells: int = 220


@lru_cache(maxsize=8)
def reference(cells, end, scale):
    w = source(instrument()).wire
    w = replace(w, cells=cells, cold=end, alpha=w.alpha * scale)
    drive = Drive(w, count=2)
    cold = (w.resistance(drive.hot * 0 + w.cold) + BRANCH) / 2.0
    hot = (w.resistance(drive.hot) + BRANCH) / 2.0
    common = 1.0 / (1.0 / RETURN + 4.0 / (cold + RF)) + RF
    # Parallel pair fed through the driver and the bypassed return.
    series = BRANCH + 2.0 * common
    vrms = drive.amp * (2.0 * hot + 2.0 * common)
    return drive, series, vrms, hot + common


def width(target, measured):
    # A linear rising and falling ramp, measured between their centres,
    # loses 1/3 ramp from its squared pulse integral.
    ideal = PERIOD * (target / measured) ** 2 + RAMP / 3
    return min(LIMIT, STEP * round(ideal / STEP)), ideal > LIMIT + STEP * 0.5


@lru_cache(maxsize=2)
def memory(early=False):
    """Resistance offset for reaching nominal emission after partial cooling.

    Factory model starts at equilibrium before the off interval. Linearly
    interpolate the threshold crossing, not the control tick that follows.
    """
    drive, series, _, rhot = reference(220, 300.0, 1.0)
    w = drive.wire
    goal = drive.light(drive.hot)
    T = drive.hot
    if early:
        T = T * 0 + w.cold
        for _ in range(300):
            if (w.resistance(T) + series) / 2.0 >= rhot * 1.033:
                break
            T = advance(w, T, BUS, 40.0e-6, series)
        else:
            raise ArithmeticError("cannot warm")
    out = []
    j = 0
    for duration in [0, 5, 10, 15, 25, 35, 50, 70, 100, 200]:
        while j < 25 * duration:
            T = advance(w, T, 0.0, 40.0e-6)
            j += 1
        r0 = R = (w.resistance(T) + series) / 2.0
        signal = drive.light(T) / goal
        trial = T
        for _ in range(300):
            if signal >= 1.0:
                break
            trial = advance(w, trial, BUS, 40.0e-6, series)
            next_r = (w.resistance(trial) + series) / 2.0
            next_f = drive.light(trial) / goal
            if next_f >= 1.0:
                R += (next_r - R) * (1.0 - signal) / (next_f - signal)
                break
            signal = next_f
            R = next_r
        else:
            raise ArithmeticError("threshold")
        out.append([duration, r0, R, R / rhot - 1])
    return np.array(out)


def run(
    case,
    cycles=2700,
    *,
    previous_state=None,
    initial=None,
    states=False,
    offset_override=None,
):
    p = case
    drive, series, _, _ = reference(p.cells, p.end, p.scale)
    _, _, rms, rhot = (
        reference(p.cells, p.end, p.scale)
        if p.calibration
        else reference(p.cells, 300.0, 1.0)
    )
    w = drive.wire
    goal = drive.light(drive.hot)
    previous = drive.hot.copy()
    cold = previous * 0 + w.cold
    start = cold
    if p.reuse and initial is None:
        start = previous
        for _ in range(p.reuse):
            start = advance(w, start, 0.0, PERIOD * 1.0e-9)
    if initial is not None:
        start = initial
    if previous_state is not None:
        previous = previous_state
    T = start

    def cook(temp, v, duration):
        for _ in range(p.pieces):
            temp = advance(w, temp, v, duration * 1.0e-9 / p.pieces, series)
        return temp

    offset = p.gate
    if p.history:
        m = memory()
        offset = float(np.interp(p.reuse * 0.04, m[:, 0], m[:, 3]))
    if offset_override is not None:
        offset = offset_override
    zero = None
    data = []
    clipped = 0
    watts = 0.0
    at = []
    peak = 0.0
    for j in range(cycles):
        r = (w.resistance(T) + series) / 2.0
        if zero is None and r + p.sensor >= rhot * (1 + offset):
            zero = j
        if zero is None:
            if j > 400:
                raise ArithmeticError("preheat did not end")
            watts += p.rail**2 / r
            T = cook(T, p.rail, PERIOD)
            span = PERIOD
            signal = drive.light(T)
        else:
            span, clip = width(
                rms * (1 + offset * np.exp(-(j - zero) / 750)), p.measured
            )
            clipped += int(clip)
            length = span - RAMP / 3.0
            gap = (PERIOD - length - READ) * 0.5
            watts += p.rail**2 / r * length / PERIOD
            # Start and finish half way through the heater pulse. Evaluate
            # old and new columns at the same centre of the read pulse.
            T = cook(T, p.rail, length / 2)
            peak = max(peak, float(T.max()))
            T = cook(T, 0.0, gap)
            f1 = drive.light(T)
            T = cook(T, 0.0, READ / 2.0)
            f2 = drive.light(T)
            T = cook(T, 0.0, READ / 2.0)
            f3 = drive.light(T)
            signal = (f1 + 4 * f2 + f3) / 6.0
            T = cook(T, 0.0, gap)
            T = cook(T, p.rail, length / 2)
            at.append(span)
        peak = max(peak, float(T.max()))
        if peak > 1150:
            raise ArithmeticError("outside study")
        if previous.max() > w.cold + 0.001:
            previous = advance(w, previous, 0.0, PERIOD * 0.5e-9)
            past = drive.light(previous)
            previous = advance(w, previous, 0.0, PERIOD * 0.5e-9)
        else:
            past = 0.0
        data.append(
            dict(
                ms=(j + 0.5) * 0.04,
                on=signal / goal if zero is not None else 0.0,
                off=past / goal,
                width=span,
                r=r,
                heater=T.max(),
            )
        )
    safe = stable(data)
    total = cycles * 0.04
    answer = dict(
        **asdict(p),
        offset=offset,
        threshold=rhot * (1 + offset),
        switch=zero * 0.04,
        ready=None if safe is None else safe["ms"],
        total=total,
        mean=watts / cycles,
        peak=peak,
        first=at[0],
        last=at[-1],
        minGap=(PERIOD - READ - max(at)) * 0.5,
        clipped=clipped,
        final=data[-1]["on"],
        low=min(v["on"] for v in data[200:]),
        high=max(v["on"] for v in data[200:]),
        initial=(w.resistance(start) + series) / 2.0,
    )
    curve = [[v[k] for k in ("ms", "on", "off", "width", "r", "heater")] for v in data]
    if states:
        return answer, curve, T, previous
    return answer, curve


def cases():
    for ms in [8, 20, 40, 100, 12, 30, 60]:
        yield Case("memory" + str(ms), reuse=ms * 25, history=True)
    yield Case("memoryFine", reuse=200, history=True, pieces=2, cells=440)
    for k, o in [
        ("fixed", {}),
        ("fine", dict(pieces=2, cells=440)),
        ("reuse8", dict(reuse=200)),
        ("reuse20", dict(reuse=500)),
        ("reuse40", dict(reuse=1000)),
        ("reuse100", dict(reuse=2500)),
        ("minus", dict(rail=10.89)),
        ("plus", dict(rail=11.11)),
        ("minusRead", dict(rail=10.89, measured=10.89)),
        ("plusRead", dict(rail=11.11, measured=11.11)),
        ("offset", dict(sensor=0.1)),
        ("uncalibrated", dict(end=320.0, calibration=False)),
        ("case", dict(end=320.0)),
        ("cool", dict(scale=1.1)),
    ]:
        yield Case(k, **o)


def table(folder, exe, widths):
    c = extract(folder)
    values = []
    for w in widths:
        d = Driver(dead=(PERIOD - w - READ) * 0.5)
        result = simulate(exe, c, d, width=w, bus=BUS)
        values.append(dict(span=w, dead=d.dead, **result))
    (LAB / "p10-comb-clock.cir").write_text(
        network(c, Driver(dead=BLANK), width=LIMIT, bus=BUS)
    )
    return values


def main():
    arg = argparse.ArgumentParser()
    arg.add_argument("folder", type=Path)
    arg.add_argument("exe", type=Path)
    arg.add_argument("--jobs", type=int, default=2)
    p = arg.parse_args()
    trials = []
    with (
        ProcessPoolExecutor(p.jobs) as pool,
        (LAB / "p10-comb-clock.csv").open("w", newline="") as f,
    ):
        writer = csv.writer(f)
        writer.writerow(
            [
                "case",
                "read_mid_ms",
                "allowed_source",
                "previous_source",
                "pulse_ns",
                "driver_ohm",
                "endstep_K",
            ]
        )
        for res, curve in pool.map(run, cases()):
            writer.writerows([res["name"], *v] for v in curve)
            print(
                res["name"],
                res["switch"],
                res["ready"],
                res["first"],
                res["last"],
                res["final"],
                flush=True,
            )
            res["curve"] = [
                v
                for i, v in enumerate(curve)
                if i == len(curve) - 1 or i % (2 if i < 320 else 25) == 0
            ]
            trials.append(res)
    fixed = next(t for t in trials if t["name"] == "fixed")
    inst = table(p.folder, p.exe, [fixed["last"], fixed["first"], LIMIT])
    report = dict(
        trials=trials,
        lookup=memory(),
        check=inst,
        period=PERIOD,
        read=READ,
        step=STEP,
        limit=LIMIT,
    )
    (WEB / "comb-clock.json").write_text(
        json.dumps(report, default=serial, separators=(",", ":"), allow_nan=False)
        + "\n"
    )


if __name__ == "__main__":
    main()
