"""Small-signal readout while the two bias rails stay fixed.

Units ms, pF, Gohm, nA, V. Input is the pad-charge derivative for ideal
bias. A separate one-pole current-to-voltage calculation bounds the effect
of lumped terminal capacitance. No amplifier vendor model is implied.
"""

import argparse
from dataclasses import dataclass, replace
from functools import lru_cache
from pathlib import Path
from tempfile import TemporaryDirectory
from itertools import product
import json
import subprocess

import numpy as np
from scipy.linalg import expm
from scipy.signal import lfilter

from .distribution import WEB, PUBLIC
from .pulse_report import write
from .feedback_report import csvfile

STEPS = 32
MILLI = 1000.0
WINDOWS = ((5.5, 7.0), (10.0, 11.5))
CONTROLS = ("through", "open", "carry")


@dataclass(frozen=True)
class Probe:
    drive: float = 0.05
    speed: float = 100.0
    rf: float = 0.1
    cf: float = 10.0
    cp: float = 60.0
    gain: float = 100000.0
    gbw: float = 1400.0  # kHz
    tag: str = "large"


@lru_cache(maxsize=16)
def sample(tag, resolution):
    data = json.loads((WEB / "split.json").read_text())["plates"][tag]["path"]
    coarse = np.array([r["y"] for r in data])
    assert np.all(np.diff(coarse) == 0.5)
    y = np.linspace(0.0, 14.0, resolution * 28 + 1)
    return (
        y,
        *(np.interp(y, coarse, [r[k] for r in data]) for k in ("cm", "tm", "cp")),
    )


def stimulus(p, kind, fill=1.0, resistance=None, disconnect=0.0, resolution=STEPS):
    if not (
        kind in CONTROLS
        and 0.0 <= fill <= 1.0
        and 0.0 <= disconnect <= 14.0
        and p.speed > 0
        and abs(p.drive) <= 0.05000001
        and (resistance is None or resistance > 0)
    ):
        raise ValueError("signal")
    y, cm, tm, cp = sample(p.tag, resolution)
    t = MILLI * y / p.speed
    v = p.drive / 2
    target = v * tm
    if kind == "through":
        q = target
    elif kind == "open":
        q = np.zeros_like(target)
    else:
        j = int(round(disconnect * resolution * 2))
        if abs(y[j] - disconnect) > 1e-8 or (j and fill != 1.0):
            raise ValueError("disconnect")
        q = target.copy()
        q[j:] = target[j] * fill
        if resistance is not None:
            inv = 1 / cm
            z = np.diff(t) * (inv[1:] + inv[:-1]) / resistance
            a = -np.expm1(-z)
            w = np.where(z < 1e-5, z / 2 - z * z / 6, 1 - a / z)
            for i in range(j, len(z)):
                q[i + 1] = (
                    q[i]
                    + a[i] * (target[i] - q[i])
                    + w[i] * (target[i + 1] - target[i])
                )
    out = (cp - tm**2 / cm) * v + tm / cm * q
    return dict(y=y, t=t, pad=out, q=q, u=2 * (target - q) / cm, contrast=out - cp * v)


@lru_cache(maxsize=512)
def stepper(dt, rf, cf, cp, gain, gbw):
    if min(dt, rf, cf, cp, gain, gbw) <= 0:
        raise ValueError("amplifier")
    a = 2.0 * np.pi * gbw
    b = a / gain
    # state: inverting node relative to bias, output relative to bias, held dQp/dt
    matrix = np.array(
        [
            [
                (-a * cf - 1 / rf) / (cf + cp),
                (1 / rf - b * cf) / (cf + cp),
                -1 / (cf + cp),
            ],
            [-a, -b, 0.0],
            [0.0, 0.0, 0.0],
        ]
    )
    return expm(dt * matrix)


def curve(p, s):
    dt = s["t"][1]
    source = np.diff(s["pad"]) / dt
    a = stepper(dt, p.rf, p.cf, p.cp, p.gain, p.gbw)
    # Exact zero order hold in two states, reduced to a two-pole filter.
    den = [1.0, -a[0, 0] - a[1, 1], a[0, 0] * a[1, 1] - a[1, 0] * a[0, 1]]

    def read(j):
        return np.r_[
            0.0,
            lfilter(
                [a[j, 2], a[j, 1 - j] * a[1 - j, 2] - a[1 - j, 1 - j] * a[j, 2]],
                den,
                source,
            ),
        ]

    return dict(plus=read(0) * 1e6, mv=read(1) * MILLI, pa=np.r_[0.0, source] * MILLI)


def readings(p, kind, **kw):
    sig = stimulus(p, kind, **kw)
    return {**sig, **curve(p, sig)}


def mean_windows(s, shift=0.0):
    # Exact integral of the piecewise-linear sample trace at both endpoints.
    u = s["y"]
    v = s["mv"]
    d = u[1]
    cumulative = np.r_[0.0, np.cumsum((v[:-1] + v[1:]) * 0.5 * d)]

    def primitive(pos):
        x = np.asarray(pos) + shift
        j = np.floor(x / d).astype(int)
        dx = x - j * d
        return cumulative[j] + dx * (v[j] + 0.5 * dx * (v[j + 1] - v[j]) / d)

    return np.array(
        [
            (primitive(right) - primitive(left)) / (right - left)
            for left, right in WINDOWS
        ]
    )


def netlist(p, s):
    duration = s["t"][-1] + 2.0
    dt = s["t"][1]
    edge = 1e-6
    times = s["t"] + 1.0
    current = s["pa"][1:]
    chunks = []
    for i, amps in enumerate(current):
        chunks.append(
            f"+ {times[i]:.10f}m {current[i - 1] if i else 0.0:.13g}p {times[i] + edge:.10f}m {amps:.13g}p"
        )
    signal = "\n".join(chunks)
    return f"""Constant bias readout, one channel relative to its settled bias
* Units on time points: ms. Input is an equivalent terminal current.
* This is a one-pole educational model rather than an IC macromodel.
Ipad neg 0 PWL(0 0
{signal}
+ {times[-1]:.10f}m {current[-1]:.13g}p {times[-1] + edge:.10f}m 0)
Cin neg 0 {p.cp:.12g}p
Cf neg out {p.cf:.12g}p
Rf neg out {p.rf * 1e9:.12g}
Gamp 0 internal 0 neg 1
Rp internal 0 {p.gain:.12g}
Cp internal 0 {1 / (2 * np.pi * 1e3 * p.gbw):.13g}
Ebuf out 0 internal 0 1
.options method=gear maxord=2 reltol=1e-7 abstol=1e-17 vntol=1e-12
.tran {dt / 16:.12g}m {duration:.12g}m 0 {dt / 16:.12g}m
.control
set wr_singlescale
set numdgt=15
run
wrdata trace.dat v(out) v(neg)
quit
.endc
.end
"""


def spice(path, body, s):
    with TemporaryDirectory(prefix="split-spice-") as folder:
        (Path(folder) / "probe.cir").write_text(body)
        run = subprocess.run(
            [str(path), "-n", "-b", "probe.cir"],
            cwd=folder,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            timeout=90,
        )
        if run.returncode or not (Path(folder) / "trace.dat").exists():
            raise ArithmeticError(run.stdout[-800:])
        t, mv, node = np.loadtxt(Path(folder) / "trace.dat", unpack=True)
    if min(t) > 0.0 or max(t) * 1e3 <= s["t"][-1] + 1.0:
        raise ArithmeticError("incomplete transient")
    out = np.interp(s["t"] + 1.0, t * 1e3, mv * 1e3)
    at = np.interp(s["t"] + 1.0, t * 1e3, node * 1e6)
    err = float(np.max(abs(s["mv"] - out)))
    return dict(
        points=len(t),
        error_mV=err,
        error_node_uV=float(np.max(abs(s["plus"] - at))),
        spice_min_mV=float(np.min(out)),
    )


SPEEDS = (25, 50, 100, 150, 200)
FB = (0.1, 1.0)
EARLY = np.arange(2.0, 7.01, 0.25)
LATE = np.arange(8.5, 12.01, 0.25)
SPAN = 1.5


def bands(p, centres, slip=0.5):
    """Envelope of simultaneous component and registration changes."""
    span = SPAN
    shift = np.linspace(-slip, slip, 9)
    off = centres[None, :, None] + shift[:, None, None] + np.array([-0.5, 0.5]) * span
    width = 2 * STEPS
    j = (off * width).astype(int)
    assert np.max(abs(off * width - j)) < 1.0e-6
    tol = 0.05 if p.rf == 0.1 else 0.30
    sets = []
    for name in CONTROLS:
        source = stimulus(p, name)
        values = []
        for u, v, wire, bw in product(
            [1.0 - tol, 1.0 + tol], [0.95, 1.05], [20.0, 220.0], [700.0, 2100.0]
        ):
            a = curve(replace(p, rf=p.rf * u, cf=p.cf * v, cp=wire, gbw=bw), source)[
                "mv"
            ]
            integral = np.r_[0.0, np.cumsum(a[:-1] + a[1:]) / (2 * width)]
            values.append(np.diff(integral[j], axis=-1)[..., 0] / span)
        sets.append([np.min(values, (0, 1)), np.max(values, (0, 1))])
    # Three reference states x two limits x centres.
    return np.array(sets)


def margin(b):
    # In the two-dimensional observation plane, a rectangle grows by e
    # on either side. Stop when any two of the rectangles first touch.
    gaps = []
    for i, j in [(0, 1), (1, 2), (2, 0)]:
        g = np.maximum(b[i, 0] - b[j, 1], b[j, 0] - b[i, 1])
        gaps.append(np.maximum(g[: len(EARLY), None], g[None, len(EARLY) :]))
    return np.min(gaps, axis=0) * 0.5


def choose():
    centres = np.r_[EARLY, LATE]
    settings = [Probe(speed=v, rf=r) for r, v in product(FB, SPEEDS)]
    boxes = [bands(p, centres) for p in settings]
    limits = np.array([margin(b) for b in boxes])
    best = limits.max((1, 2))
    assert min(best) > 0.0
    rel = (limits / best[:, None, None]).min(0)
    i, j = np.unravel_index(rel.argmax(), rel.shape)
    print("centres", EARLY[i], LATE[j], "relative", rel[i, j], flush=True)
    windows = (
        np.array([EARLY[i], LATE[j]])[:, None] + np.array([-0.5, 0.5])[None, :] * SPAN
    )
    summary = []
    raw = []
    for p, b, m, top in zip(settings, boxes, limits, best):
        bounds = b[:, :, [i, j + len(EARLY)]]
        summary.append(
            dict(speed=p.speed, rf=p.rf, limit=m[i, j], top=top, bounds=bounds)
        )
        for k, kind in enumerate(CONTROLS):
            raw.append(
                dict(
                    speed=p.speed,
                    rf=p.rf,
                    kind=kind,
                    limit=m[i, j],
                    top=top,
                    a0=bounds[k, 0, 0],
                    a1=bounds[k, 1, 0],
                    b0=bounds[k, 0, 1],
                    b1=bounds[k, 1, 1],
                )
            )
        print(p.speed, p.rf, round(m[i, j], 3), flush=True)
    current = np.min(limits, axis=0)
    csvfile(
        "split-select",
        [
            dict(a=x, b=y, relative=rel[a, c], least=current[a, c])
            for a, x in enumerate(EARLY)
            for c, y in enumerate(LATE)
        ],
    )
    csvfile("split-bands", raw)
    return windows, summary, rel[i, j]


def matches(point, bounds, error):
    bounds = np.array(bounds)
    return np.all(
        (point >= bounds[:, 0] - error) & (point <= bounds[:, 1] + error), axis=1
    )


def challenge(summary):
    checks = []
    for row in summary:
        p = Probe(rf=row["rf"], speed=row["speed"])
        for disc in (0.0, 2.0, 4.0, 6.0, 8.0, 9.0, 10.0, 11.0, 12.0):
            for fill in [1.0] if disc else [0.05, 0.1, 0.25, 0.5, 0.75, 0.9, 1.0]:
                for res in (
                    None,
                    10000.0,
                    1000.0,
                    300.0,
                    100.0,
                    30.0,
                    10.0,
                    1.0,
                    0.1,
                    0.01,
                ):
                    if not disc and fill == 1.0 and res is None:
                        continue
                    s = readings(p, "carry", disconnect=disc, fill=fill, resistance=res)
                    a = mean_windows(s)
                    tags = np.array(CONTROLS)[matches(a, row["bounds"], 1.0)]
                    target = p.drive * 0.5 * sample(p.tag, STEPS)[2][0]
                    checks.append(
                        dict(
                            speed=p.speed,
                            rf=p.rf,
                            release=disc,
                            fill=fill,
                            resistance=res,
                            remaining=s["q"][-1] / target,
                            A=a[0],
                            B=a[1],
                            status=tags[0]
                            if len(tags) == 1
                            else "many"
                            if len(tags) > 1
                            else "none",
                        )
                    )
    csvfile("split-mixed", checks)
    return checks


def run(simulator=None):
    windows, summary, ratio = choose()
    assert np.array_equal(windows, np.asarray(WINDOWS))
    key = challenge(summary)
    samples = []
    results = []
    audit = []
    for rf in FB:
        for k, (name, options) in enumerate(
            [
                ("open", {}),
                ("through", {}),
                ("carry", {}),
                ("carry", dict(disconnect=6.0)),
                ("carry", dict(resistance=300.0)),
                ("carry", dict(resistance=0.1, fill=0.7)),
            ]
        ):
            p = Probe(rf=rf)
            z = readings(p, name, **options)
            a, b = mean_windows(z)
            index = len(results)
            results.append(
                dict(
                    index=index,
                    rf=rf,
                    kind=name,
                    disconnect=options.get("disconnect", 0.0),
                    fill=options.get("fill", 1.0),
                    resistance=options.get("resistance"),
                    A=a,
                    B=b,
                    peak=min(z["mv"]),
                    pad=z["pad"][-1],
                    charge=z["q"][-1],
                    volts=z["u"][-1],
                    node=max(abs(z["plus"])),
                )
            )
            for j in range(len(z["y"])):
                samples.append(dict(index=index, **{f: a[j] for f, a in z.items()}))
            if k < 3:
                label = "100m" if rf == 0.1 else "1g"
                filename = f"metal-split-{name}-{label}.cir"
                body = netlist(p, z)
                (PUBLIC / filename).write_text(body)
                if simulator is not None:
                    x = spice(simulator, body, z)
                    if x["error_mV"] > 0.001 or x["error_node_uV"] > 0.001:
                        raise ArithmeticError(x)
                    audit.append(dict(index=index, file=filename, **x))
    csvfile("split-probe", results)
    csvfile("split-waves", samples)
    if simulator is not None:
        csvfile("split-spice", audit)
        write("split-spice", audit)
    stats = []
    for r in summary:
        rows = [z for z in key if z["rf"] == r["rf"] and z["speed"] == r["speed"]]
        counts = {
            t: sum(z["status"] == t for z in rows) for t in (*CONTROLS, "many", "none")
        }
        overlap = [z["remaining"] for z in rows if z["status"] == "carry"]
        worst = min(overlap) if overlap else None
        stats.append(
            dict(rf=r["rf"], speed=r["speed"], n=len(rows), **counts, worst=worst)
        )
    write(
        "split-meter",
        dict(
            windows=windows,
            steps=STEPS,
            summary=summary,
            examples=results,
            stats=stats,
            ratio=ratio,
        ),
    )
    print(
        "mixed",
        len(key),
        [r for r in stats if r["speed"] == 100],
        "audit",
        audit,
        flush=True,
    )


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--spice", type=Path)
    run(p.parse_args().spice)
