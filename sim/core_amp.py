"""Two-channel charge readout with finite amplifier bandwidth and drifting inputs.

Nodal charges in pC, capacitances in pF, feedback resistance in GΩ,
time in seconds. The electrodes see a common reference and a buried wire.
The charge state is continuous even when the capacitance matrix changes.
"""

from dataclasses import dataclass, replace, asdict
from pathlib import Path
from tempfile import TemporaryDirectory
import argparse
import json
import subprocess
import numpy as np
from scipy.linalg import expm

from .core_report import LAB, APP, save, table


@dataclass(frozen=True)
class Probe:
    speed: float = 100.0
    c: float = 47.0
    r: float = 1.0
    cable: float = 55.0
    a: float = 1.0e6
    gbw: float = 1.4e6

    @property
    def conductance(self):
        return 1000.0 / self.r

    @property
    def stroke(self):
        return 60.0 / self.speed


def inputs():
    cap = json.loads((APP / "coupling.json").read_text())
    p = json.loads((APP / "pulses.json").read_text())["soda"]
    if [r["mm"] for r in cap] != list(range(-30, 31)):
        raise ValueError("timeline")
    k = np.array(
        [[[r["C_pF"], -r["mutual_pF"]], [-r["mutual_pF"], r["R_pF"]]] for r in cap]
    )
    return k, {s: np.array(rows)[:, [0, 2]] for s, rows in p.items()}


def discrete(p, k, step):
    """State [q,z,i]. u=Vin and z=-Vout, both relative to common.
    q = (K + (cable+Cf) I) u + Cf z, q' = i - g (u+z),
    z' = omega (u-z/A), i' = 0 for one constant input interval.
    """
    eye = np.eye(2)
    inv = np.linalg.inv(k + (p.cable + p.c) * eye)
    g = p.conductance
    omega = 2 * np.pi * p.gbw
    m = np.zeros((6, 6))
    m[:2, :2] = -g * inv
    m[:2, 2:4] = -g * (eye - p.c * inv)
    m[:2, 4:] = eye
    m[2:4, :2] = omega * inv
    m[2:4, 2:4] = -omega * (p.c * inv + eye / p.a)
    return expm(step * m), inv


def response(p, k, signals, res=32):
    """Evaluate multiple charge inputs per pose. Last 5 mm are a time
    allowance with the stopped droplet, not an extra movement."""
    y = np.stack(signals)
    if y.shape[1:] != (61, 2) or k.shape != (61, 2, 2):
        raise ValueError("input size")
    dt = 1 / (p.speed * res)
    s = np.zeros((len(y), 6))
    out = [s[:, 2:4].copy()]
    vpeak = np.zeros(len(y))
    rates = np.diff(y, axis=1) * p.speed
    for i in range(65):
        mid = 0.5 * (k[i] + k[i + 1]) if i < 60 else k[-1]
        a, b = discrete(p, mid, dt)
        s[:, 4:] = rates[:, i] if i < 60 else 0.0
        for _ in range(res):
            s = s @ a.T
            u = (s[:, :2] - s[:, 2:4] * p.c) @ b.T
            vpeak = np.maximum(vpeak, abs(u).max(axis=1))
            out.append(s[:, 2:4].copy())
    return np.arange(65 * res + 1) * dt, np.stack(out, axis=1), vpeak


def integral(t, v):
    return np.r_[0.0, np.cumsum(0.5 * (v[:-1] + v[1:]) * np.diff(t))]


def integral_at(t, v, queries):
    """Integrate a piecewise linear voltage only up to each requested time."""
    if np.any(np.diff(t) <= 0) or np.any(queries < t[0]) or np.any(queries > t[-1]):
        raise ValueError("time outside samples")
    idx = np.searchsorted(t, queries, side="right") - 1
    stop = np.interp(queries, t, v)
    return integral(t, v)[idx] + (queries - t[idx]) * (v[idx] + stop) * 0.5


def digitize(
    p,
    t,
    v,
    channel,
    phase=0,
    rate=650.0,
    full=2.048,
    clock=0.0,
    mode="box",
    parts=False,
    *,
    partial=False,
):
    """Example sequential converter schedule. 'box' uses a rectangular
    aperture centred on each timestamp. This is not a delta-sigma filter.
    """
    mark = (
        np.arange(-3, int(p.stroke * rate / 2) + 5) * 2 + (phase * 2 + channel)
    ) / rate
    if mode == "point":
        a = np.interp(mark, t, v)
    else:
        half = 0.5 / 860.0
        # Integrate each aperture with 32 equal midpoints.
        a = np.interp(mark[:, None] + np.linspace(-31, 31, 32) * half / 32, t, v).mean(
            axis=1
        )
    lsb = full / 32768
    adc = lsb * np.clip(np.rint(a / lsb), -32768, 32767)
    if np.max(abs(a)) >= full or np.max(abs(v)) > 1.25:
        return None
    queries = np.arange(61) / p.speed + clock
    if queries[0] < mark[0] or queries[-1] > mark[-1]:
        raise ValueError("clock out of range")
    cap = np.interp(queries, mark, p.c * adc)
    # Legacy C/R reader interpolates accumulated charge; A/B uses the
    # area up to the query, matching the alternate browser reader.
    if partial:
        resistor = p.conductance * integral_at(mark, adc, queries)
    else:
        resistor = np.interp(queries, mark, p.conductance * integral(mark, adc))
    return (cap, resistor) if parts else cap + resistor


def ruling(y):
    c, r = y[37]
    m = min(t * c - (1.0 - t) * r for t in (0.13, 0.40))
    return float(
        min(m - 40 * (0.4 * 0.0002 + 0.6 * 0.000002) - 0.03, -y[60, 0] - 0.088)
    )


def phase_scan(p, t, v, y, rate, clock=0, mode="box"):
    errors = []
    scores = []
    for phase in np.arange(16) / 16.0:
        q = [
            digitize(p, t, v[:, i], i, phase, rate, clock=clock, mode=mode)
            for i in (0, 1)
        ]
        if any(a is None for a in q):
            return None
        est = np.column_stack(q)
        err = est - y
        errors.append(
            [abs(err[37, 0]), abs(err[37, 1]), abs(err[60, 0]), np.max(abs(err))]
        )
        scores.append(ruling(est))
    a, b, c, peak = np.max(errors, axis=0)
    return dict(C7=a, R7=b, C30=c, peak=peak, margin=min(scores))


def netlist(p, cap, y):
    """Frozen capacitance matrix for the separate ngspice check."""
    mutual = -cap[0, 1]
    lines = [
        "Glass rail pickup, two finite single-pole charge amplifiers",
        "* Relative to a common reference. All DAQ inputs disconnected.",
        "* Source injects dY/dt. Recorded voltages equal minus displayed z.",
        f"Ccross n0 n1 {mutual:.13g}p",
    ]
    for i in (0, 1):
        lines.append(f"I{i} 0 n{i} PWL(0 0")
        for j, cur in enumerate(np.diff(y[:, i]) * p.speed):
            lines.append(
                f"+ {j / p.speed + 1.0e-8:.13g} {cur:.13g}p {(j + 1) / p.speed:.13g} {cur:.13g}p"
            )
        lines += [
            "+ )",
            f"Cin{i} n{i} 0 {p.cable + cap[i, i] - mutual:.13g}p",
            f"Cf{i} n{i} z{i} {p.c:.13g}p",
            f"Rf{i} n{i} z{i} {p.r * 1.0e9:.13g}",
            f"G{i} 0 a{i} 0 n{i} 1",
            f"R{i} a{i} 0 {p.a:.13g}",
            f"Cp{i} a{i} 0 {1 / (2 * np.pi * p.gbw):.14g}",
            f"E{i} z{i} 0 a{i} 0 1",
        ]
    lines += [
        ".options method=gear maxord=2 reltol=1e-8 abstol=1e-19 vntol=1e-13 chgtol=1e-19",
        f".tran {1 / (p.speed * 32):.14g} {p.stroke} 0 {1 / (p.speed * 32):.14g}",
        ".control",
        "set wr_singlescale",
        "set numdgt=15",
        "run",
        "wrdata trace.dat v(z0) v(z1)",
        "quit",
        ".endc",
        ".end",
    ]
    return "\n".join(lines) + "\n"


def check(p, k, y, body, exe):
    with TemporaryDirectory(prefix="core-spice-") as folder:
        dest = Path(folder) / "core.cir"
        dest.write_text(body)
        a = subprocess.run(
            [str(exe), "-n", "-b", dest.name],
            cwd=folder,
            text=True,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            timeout=90,
        )
        if a.returncode or not (dest.parent / "trace.dat").exists():
            raise ValueError(a.stdout[-460:])
        tr = np.loadtxt(dest.parent / "trace.dat")
    x = tr[:, 0]
    if x[-1] < p.stroke - 1.0e-7:
        raise ArithmeticError("SPICE failed to finish")
    t, v, _ = response(p, np.broadcast_to(k, (61, 2, 2)), [y])
    probe = np.arange(61) / p.speed
    delta = []
    for i in range(2):
        voltage = np.interp(probe, x, -tr[:, i + 1])
        exact = np.interp(probe, t, v[0, :, i])
        acc = np.interp(probe, x, integral(x, -tr[:, i + 1])) * p.conductance
        delta.append(
            [max(abs(voltage - exact)), max(abs(p.c * voltage + acc - y[:, i]))]
        )
    return dict(
        points=len(x),
        volts=float(max(d[0] for d in delta)),
        pC=float(max(d[1] for d in delta)),
    )


def stability(p, k, traces, rate=650):
    """All four sign pairs of a constant residual current, starting at
    the first position. The digitizer reconstructs a nominal C and G.
    The bounds at the two read times include independent relative errors
    in the two effective coefficients, after analogue calibration.
    """
    from itertools import product

    signs = list(product((-1, 1), repeat=2))
    inputs = []
    labs = []
    for name, y in traces.items():
        for ib in (0.0, 0.002, 0.02, 2.0):
            for sg in signs if ib else [(0, 0)]:
                inputs.append(y + np.arange(61)[:, None] * ib / p.speed * np.array(sg))
                labs.append((name, ib))
    t, v, _ = response(p, k, inputs)
    for name, ib in dict.fromkeys(labs):
        y = traces[name]
        ids = [i for i, lab in enumerate(labs) if lab == (name, ib)]
        vmax = float(abs(v[ids]).max())
        for shift in (-0.003, -0.001, 0.0, 0.001, 0.003):
            errors = []
            for i, phase in product(ids, np.arange(16) / 16.0):
                events = [
                    digitize(
                        p, t, v[i, :, ch], ch, phase, rate, clock=shift, parts=True
                    )
                    for ch in (0, 1)
                ]
                if any(z is None for z in events):
                    break
                a, b = np.transpose(np.asarray(events), (1, 2, 0))
                err = abs(a + b - y)
                cost = abs(a) + abs(b)
                errors.append(
                    [
                        [err[37, 0], err[37, 1], err[60, 0]],
                        [cost[37, 0], cost[37, 1], cost[60, 0]],
                    ]
                )
            for tol in (0.0, 0.001, 0.01):
                fail = len(errors) != 16 * len(ids)
                vals = (
                    [None] * 3
                    if fail
                    else np.max(
                        np.array(errors)[:, 0] + tol * np.array(errors)[:, 1], axis=0
                    )
                )
                yield dict(
                    pattern=name,
                    speed=p.speed,
                    rate=rate,
                    clock_ms=shift * 1000,
                    pA=ib,
                    tol=tol,
                    clipped=fail,
                    C7=vals[0],
                    R7=vals[1],
                    C30=vals[2],
                    vpeak=vmax,
                )


def raw_samples(p, k, traces, rate=650):
    """CSV for an offline browser replay. Output minus common in volts,
    with calibration signs kept physical. 50 ms of zero baseline."""
    t, v, _ = response(p, k, list(traces.values()))
    by_label = {}
    for i, (name, _) in enumerate(traces.items()):
        points = []
        for j in (0, 1):
            mark = (np.arange(-16, int(p.stroke * rate / 2) + 5) * 2 + j) / rate
            half = 0.5 / 860.0
            a = np.interp(
                mark[:, None] + np.linspace(-31, 31, 32) * half / 32, t, -v[i, :, j]
            ).mean(axis=1)
            lsb = 2.048 / 32768
            for sec, value in zip(mark, lsb * np.rint(a / lsb)):
                points.append(
                    dict(
                        t_s=round(float(sec), 10),
                        channel=("C", "R")[j],
                        out_V=round(float(value), 9),
                    )
                )
        by_label[name] = sorted(points, key=lambda row: row["t_s"])
    return by_label


def main(exe=None):
    k, traces = inputs()
    p = Probe()
    seq = []
    tests = []
    review = []
    checks = []
    for key, points in raw_samples(p, k, traces).items():
        table(f"raw-{key}", points)
    for key, y in traces.items():
        body = netlist(p, k[37], y)
        (LAB / f"metal-core-{key}.cir").write_text(body)
        if exe:
            review.append(dict(pattern=key, **check(p, k[37], y, body, exe)))
    if exe:
        table("spice", review)
        save("spice", review)
        print(review, flush=True)
    for speed in (20.0, 60.0, 100.0, 150.0, 300.0):
        checks.extend(stability(replace(p, speed=speed), k, traces))
        for r in (0.1, 1.0, 10.0):
            for cf in (10.0, 22.0, 47.0, 100.0):
                spec = replace(p, r=r, c=cf, speed=speed)
                t, v, peak = response(spec, k, list(traces.values()))
                for h, (key, y) in enumerate(traces.items()):
                    vals = v[h]
                    raw = vals[::32][:61] * cf
                    corrected = raw + spec.conductance * np.column_stack(
                        [integral(t, a)[::32][:61] for a in vals.T]
                    )
                    for rate in (400, 650, 860):
                        for clock in (
                            (0.0, -0.001, 0.001, -0.003, 0.003)
                            if rate == 650 and r == 1 and cf == 47
                            else [0.0]
                        ):
                            o = phase_scan(spec, t, vals, y, rate, clock)
                            tests.append(
                                dict(
                                    pattern=key,
                                    speed=speed,
                                    cf=cf,
                                    r=r,
                                    rate=rate,
                                    clock_ms=clock * 1000,
                                    vpeak=np.max(abs(vals)),
                                    vin_uV=peak[h] * 1.0e6,
                                    rawError=np.max(abs(raw - y)),
                                    integratedError=np.max(abs(corrected - y)),
                                    clipped=o is None,
                                    **(
                                        o
                                        or dict(
                                            C7=None,
                                            R7=None,
                                            C30=None,
                                            peak=None,
                                            margin=None,
                                        )
                                    ),
                                )
                            )
                    if spec == p:
                        q = np.column_stack(
                            [digitize(p, t, vals[:, i], i) for i in (0, 1)]
                        )
                        for i in range(61):
                            seq.append(
                                dict(
                                    pattern=key,
                                    x=i - 30,
                                    time_s=i / p.speed,
                                    C_pC=y[i, 0],
                                    R_pC=y[i, 1],
                                    C_out_V=-vals[i * 32, 0],
                                    R_out_V=-vals[i * 32, 1],
                                    C_raw=raw[i, 0],
                                    R_raw=raw[i, 1],
                                    C_read=q[i, 0],
                                    R_read=q[i, 1],
                                )
                            )
    save("stability", checks)
    table("stability", checks)
    table("response", seq)
    table("amplifier", tests)
    save("response", seq)
    save("amplifier", tests)
    save("amplifierSpec", asdict(p))
    for row in tests:
        if (
            row["speed"] == 100
            and row["cf"] == 47
            and row["r"] == 1
            and row["rate"] == 650
            and row["clock_ms"] == 0
        ):
            print(row)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--spice", type=Path)
    main(parser.parse_args().spice)
