"""Small-signal capacitance and a timed driver for the switched thermal insert.

Geometry in mm. Each of five parallel pairs has its own top, mid-length
and return nodes. The approximation for transient currents uses two R
sections per pair. Geometry-derived capacitance is separate from external
wiring. Centre segments occupy y in [-11,11] mm. The static guard and
window can be biased independently of the return rail.
"""

import argparse
import json
import subprocess
from dataclasses import dataclass, asdict, replace
from pathlib import Path
from tempfile import TemporaryDirectory
import numpy as np
from scipy.constants import epsilon_0
from .wire_grid import Solver
from .wire_runs import instrument
from .wire_trials import serial
from .electron import WEB, LAB


def capacitance(a):
    """Maxwell matrix in pF, referenced to window, guard and back."""
    if a.wall is None or not a.lip or not a.vertical:
        raise ValueError("closed screen only")
    s = Solver(a)
    t = s.tag
    y = s.y[s.ix[1]]
    tags = np.where(
        t < 10,
        t,
        np.where(t == 20, -1, np.where(y < -11, 12, np.where(y < 11, t - 3, t - 8))),
    )
    name = [
        "r0",
        "r1",
        *[f"h{i}" for i in range(5)],
        *[f"m{i}" for i in range(5)],
        "ret",
    ]
    n = len(name)
    if set(tags) != set(range(-1, n)):
        raise ArithmeticError("topology")
    A = np.empty((n, n))
    flux = []
    for j in range(n):
        w = (tags == j).astype(float)
        q, dc = s.charges(w)
        A[:, j] = (
            np.bincount(tags + 1, weights=q, minlength=n + 1)[1:] * epsilon_0 * 1.0e9
        )
        p = s.expand(q, dc)
        flux.append(abs(q.sum() + s.wall_flux(p)))
    symmetry = abs(A - A.T).max()
    A = 0.5 * (A + A.T)
    if (
        symmetry > 1.0e-6
        or min(A.sum(axis=1)) <= 0.0
        or max(flux) > 1.0e-6
        or np.max(A - np.diag(A.diagonal())) > 1.0e-6
    ):
        raise ArithmeticError("capacitance")
    return dict(
        name=name, pF=A, error=symmetry, charge=max(flux), eigen=np.linalg.eigvalsh(A)
    )


def extract(folder, dense=False):
    key = folder / ("comb-instrument-dense.json" if dense else "comb-instrument.json")
    a = instrument(h=0.1 if dense else 0.125)
    if not key.exists():
        data = capacitance(a)
        key.write_text(
            json.dumps(
                dict(config=asdict(a), **data), default=serial, separators=(",", ":")
            )
            + "\n"
        )
    d = json.loads(key.read_text())
    if d.pop("config") != asdict(a):
        raise ArithmeticError("stale layout")
    return d


@dataclass(frozen=True)
class Driver:
    rf: float = 0.08  # effective heater source resistance, ohm
    ra: float = 150.0  # anode source resistance including ballast
    rg: float = 22.0
    inductance: float = 60.0  # nH per insulated lead and common
    stray: float = 20.0  # pF per feedthrough to board common
    mutual: float = 1.0  # pF from the pulsed row to each other lead
    transition: float = 150.0  # ns, linear ramp duration at unloaded driver input
    idle: float = 3.8
    supply: float = 24.0
    hv: float = 10.965445681  # target rectangular peak, ideal return path
    load: float = 0.48  # anode current plateau in mA
    dead: float = 1000.0  # ns to centre of next edge
    hot: float = 117.164712  # ohm per W core in selected group
    cold: float = 30.645607
    column: int = 1
    row: int = 1


def edge(a, b, center, dt):
    # Keep value a up to the ramp. Use ns to avoid SPICE suffix ambiguity.
    return f"{center - dt / 2:.9g}n {a:.10g} {center + dt / 2:.9g}n {b:.10g}"


def network(c, d=Driver(), limits=2.0, width=20000.0, bus=None):
    if not 0 < width < 40000.0 - 2 * d.dead or min(d.dead, d.transition) < 0:
        raise ValueError("pulse width")
    name = c["name"]
    cap = np.array(c["pF"])
    terms = [*name[:7], "ret", "guard"]
    h = f"h{d.column}"
    m = f"m{d.column}"
    r = f"r{d.row}"
    other = f"r{1 - d.row}"
    period = 40000.0
    start = 500.0
    up = start + width + d.dead
    down = start + period - d.dead
    ramp = d.transition
    # Compensate the source resistor, bypass through clamped idle
    # columns, and finite ramp area (integral of a squared linear edge).
    effective = 1 / (1 / 0.16 + 4 / ((d.cold + 0.4) / 2 + d.rf))
    leg = (d.hot + 0.4) / 2
    v = d.hv * (leg + d.rf + effective) / (leg + 0.16) / np.sqrt(1 - ramp / 60000.0)
    if bus is not None:
        v = bus
    high = d.supply
    lo = d.idle
    load = d.load * 0.001
    lines = [
        "P10 reduced small-signal driver, time ns, filament R held fixed",
        "* One selected heater group H and anode row R. Positive supply to return",
        "* The plasma is a bounded piecewise current sink during the read plateau.",
    ]
    for node in terms:
        if node == h:
            # Enter and leave the hold pulse around the nominal duty boundary.
            source = f"PWL(0 0 {edge(0, v, start, ramp)} {edge(v, 0, start + width, ramp)} {edge(0, v, start + period, ramp)})"
        elif node == r:
            source = (
                f"PWL(0 {lo} {edge(lo, high, up, ramp)} {edge(high, lo, down, ramp)})"
            )
        elif node in [other, "guard"]:
            source = f"{lo}"
        else:
            source = "0"
        ohms = (
            d.ra
            if node in [r, other]
            else d.rg
            if node == "guard"
            else 0.16
            if node == "ret"
            else d.rf
        )
        lines.extend(
            [
                f"V{node} v{node} 0 {source}",
                f"R{node} v{node} x{node} {ohms:.9g}",
                f"L{node} x{node} {node} {d.inductance:.9g}n",
                f"Cs{node} {node} 0 {d.stray:.9g}p",
            ]
        )
        if node != r and d.mutual:
            lines.append(f"Cm{node} {node} {r} {d.mutual:.9g}p")
    for j, n in enumerate(name):
        lines.append(f"Cg{j} {n} guard {cap[j].sum():.10g}p")
        for k in range(j):
            if cap[j, k] < -1.0e-10:
                lines.append(f"Cx{j}a{k} {n} {name[k]} {-cap[j, k]:.10g}p")
    for j in range(5):
        half = (d.hot if j == d.column else d.cold) / 4.0 + 0.1
        lines.extend(
            [f"Rtop{j} h{j} m{j} {half:.10g}", f"Rbot{j} m{j} ret {half:.10g}"]
        )
    t = max(ramp * 0.5, 20.0)
    lines.append(
        f"Ian {r} {m} PWL(0 0 {edge(0, load, up + t, t)} {edge(load, 0, down - t, t)})"
    )
    read = " ".join(
        [f"v({n})" for n in [r, other, h, m, "ret", "guard", f"m{(d.column + 1) % 5}"]]
        + [f"i(v{h})", f"i(v{r})"]
    )
    lines.extend(
        [
            ".options reltol=2e-5 abstol=2e-11 method=gear maxord=2",
            ".control",
            "set wr_singlescale",
            "set numdgt=12",
            f"tran {limits}n 41100n 0 {limits}n",
            f"wrdata wave.dat {read}",
            "quit",
            ".endc",
            ".end",
        ]
    )
    return "\n".join(lines) + "\n"


def simulate(exe, c, d=Driver(), limits=2.0, trace=False, width=20000.0, bus=None):
    body = network(c, d, limits, width, bus)
    with TemporaryDirectory(prefix="anode-ng-") as tmp:
        folder = Path(tmp)
        (folder / "insert.cir").write_text(body)
        log = subprocess.run(
            [str(exe), "-n", "-b", "insert.cir"],
            cwd=tmp,
            timeout=90,
            text=True,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
        )
        if log.returncode or not (folder / "wave.dat").exists():
            raise ArithmeticError(log.stdout[-700:])
        a = np.loadtxt(folder / "wave.dat")
    t = a[:, 0] * 1.0e9 - 500.0
    r, u, h, m, b, guard, adj, ih, ir = a[:, 1:].T
    if t[-1] < 40599 or a.shape[1] != 10 or not np.isfinite(a).all():
        raise ArithmeticError("short trace")
    read = (t > width + d.dead + 300) & (t < 40000 - d.dead - 300)
    heater = (t >= 200) & (t < width - 200)
    emit = (r - b) > 18.38 + 3.2
    hv = h - b
    # Integrate an entire interval between identical off/hold pulse states.
    period = np.r_[-250, t[(t > -250) & (t < 39750)], 39750]
    if d.dead < 500:
        period = np.r_[0, t[(t > 0) & (t < 40000)], 40000]

    def rms(z):
        return np.sqrt(np.trapezoid(np.interp(period, t, z) ** 2, period) / 40000.0)

    def peak(x):
        return float(np.max(np.abs(x)))

    result = dict(
        n=len(t),
        vHold=np.mean(hv[heater]),
        hRms=rms(hv),
        vRow=np.mean(r[read] - m[read]),
        minRow=np.min(r[read] - m[read]),
        maxRow=np.max(r[read] - m[read]),
        maxA=np.max(r - b),
        maxH=peak(hv),
        maxOff=peak(u - b - d.idle),
        maxG=peak(guard - b - d.idle),
        skew=peak(hv[emit]),
        readG=peak((guard - b - d.idle)[read]),
        adjacent=rms(2 * (adj - b)),
        iH=peak(ih),
        iA=peak(ir),
        back=peak(b),
        maxWire=peak((m - b)[read]),
    )
    if trace:
        data = np.unique(
            np.r_[
                np.arange(-250.0, 40551, 125),
                *(
                    np.arange(x - 300, x + 300, 5)
                    for x in (0, width, width + d.dead, 40000 - d.dead, 40000)
                ),
            ]
        )
        result["wave"] = np.c_[
            data,
            np.array(
                [
                    np.interp(data, t, v)
                    for v in [r - b, u - b, hv, m - b, guard - b, b, -ih, -ir]
                ]
            ).T,
        ]
    return result


def tests(d):
    for key, changes in [
        ("nominal", {}),
        ("near", dict(inductance=15.0, stray=5.0, mutual=0.3)),
        ("long", dict(inductance=200.0, stray=100.0, mutual=3.0)),
        ("low", dict(load=0.12)),
        ("high", dict(load=0.95)),
        ("edge", dict(transition=8.0, inductance=200.0, stray=100.0, mutual=3.0)),
        ("flank", dict(transition=400.0)),
        ("weak", dict(ra=1000.0)),
        ("fast", dict(ra=22.0)),
        ("wait", dict(dead=100.0)),
        ("overlap", dict(dead=0.0)),
        ("reverse", dict(row=0)),
        ("unheated", dict(hot=d.cold)),
        ("broken", dict(hot=2 * d.hot + 0.4)),
    ]:
        yield key, replace(d, **changes)


def coupled(folder, exe, c, d):
    from .wire_runs import location

    out = []
    for j in range(10):
        entry = json.loads(location(folder, f"cross-{j}").read_text())
        conf = entry["config"]["beam"]
        src = entry["records"][-1]
        upper = conf["current"] * 0.001 * src["hits"][0]
        driver = replace(d, row=j // 5, column=j % 5, load=upper)
        trace = simulate(exe, c, driver)
        # Upper bound all collected plate charge on the selected lead.
        # The collector current in turn loads the common guard supply.
        guard = conf["current"] * 0.001 * (src["rear"] + src["face"] + src["hits"][4])
        out.append(
            dict(
                d=j,
                mA=upper,
                guard=guard,
                mV=d.rg * guard,
                v=trace["vRow"],
                rms=trace["hRms"],
                h=trace["maxWire"],
            )
        )
    return out


def evaluate(folder, exe, d):
    c = extract(folder)
    fine = extract(folder, True)
    delta = np.array(fine["pF"]) - c["pF"]
    out = []
    for key, params in tests(d):
        case = simulate(exe, c, params, trace=key in ("nominal", "edge", "overlap"))
        out.append(dict(key=key, driver=asdict(params), **case))
        print(
            key,
            *(
                round(case[k], 7)
                for k in ["hRms", "vRow", "maxA", "maxOff", "skew", "readG", "iH", "iA"]
            ),
            flush=True,
        )
    report = dict(
        cap=c,
        loaded=coupled(folder, exe, c, d),
        refined=fine["pF"],
        error=np.max(abs(delta)),
        runs=out,
        half=simulate(exe, c, d, 1.0),
        discretization=simulate(exe, fine, d),
    )
    (WEB / "comb-circuit.json").write_text(
        json.dumps(report, default=serial, separators=(",", ":")) + "\n"
    )
    (LAB / "p10-comb.cir").write_text(network(c, d))
    sample = out[0]["wave"]
    np.savetxt(
        LAB / "p10-comb-wave.csv",
        sample,
        delimiter=",",
        comments="",
        fmt="%.11g",
        header="ns,row_V,idle_V,feed_V,wire_mid_V,guard_V,return_V,driver_heater_A,driver_row_A",
    )


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("folder", type=Path)
    parser.add_argument("exe")
    args = parser.parse_args()
    evaluate(args.folder, args.exe, Driver())


if __name__ == "__main__":
    main()
