"""Reproducible conductor-window and volume-charge experiments.

Create each set from the repository root with python -m sim.wire_runs
<gas folder> <name> --jobs N. The seed follows the named experiment,
independent of CPU count. Each run owns its own field and charges.
"""

import argparse
import hashlib
import json
from concurrent.futures import ThreadPoolExecutor
from dataclasses import asdict, replace
from pathlib import Path
import numpy as np
from .wire_grid import Solver, Layout
from .wire_charge import Beam
from .wire_trials import serial
from .wire_view import Cloud
from .electron import data


def panel(count=2, pitch=3.6, **params):
    a = Layout(
        count=count,
        pitch=pitch,
        feet="rail",
        lip=15.3,
        wall=0.0,
        bias=0.0,
        spacing=9.2,
        rib=0.8,
        gap=0.8,
        after=0.5,
        rear=0.6,
    )
    return replace(a, **params)


def source(a, **params):
    b = Beam(layout=a, age=10000.0, stop=850.0, current=170.0)
    return replace(b, **params)


QUICK = (24000, 24000, 24000, 32000, 112000)


def small():
    for count, pitch in [(2, 3.6), (3, 2.2)]:
        for d in [1, 4, 8, 7, 2, 0, 3, 5, 6, 9]:
            yield f"{count}-{d}", source(panel(count, pitch), digit=d), QUICK


def selected():
    return panel(2, 4.0, spacing=9.6)


def adapt():
    for key, a in [
        ("base", selected()),
        ("half", replace(selected(), h=0.125)),
        ("wide", panel(2, 4.0, spacing=9.8)),
        ("narrow", panel(2, 3.8, spacing=9.6, rib=0.6)),
    ]:
        for d in (1, 4, 6, 9):
            yield f"{key}-{d}", source(a, digit=d), QUICK


def progression():
    # One change at a time from the fully conducting single glass.
    for key, params in [
        ("open", dict(rib=0.0, gap=1.5, after=1.5, rear=2.4)),
        ("flat", dict(rib=0.6, gap=1.5, after=1.5, rear=2.4)),
        ("close", dict(rib=0.6)),
        ("clear", dict(rib=0.0)),
    ]:
        for d in [1, 4]:
            a = panel(3, 2.4, **params)
            yield f"{key}-{d}", source(a, digit=d), QUICK
    for key in [None, 0.0, 5.0, 10.0]:
        a = panel(
            3,
            2.4,
            wall=key,
            gap=1.5,
            after=1.5,
            rear=2.4,
            spacing=12.0,
            rib=0.0,
            bias=10.0,
        )
        yield f"wall{key if key is None else int(key)}", source(a, digit=4), QUICK


def finale():
    for d in (6, 4, 1, 7, 9, 0, 2, 3, 5, 8):
        yield (
            str(d),
            source(selected(), digit=d, current=200.0),
            (35000, 40000, 50000, 60000, 90000, 270000),
        )


def offsets():
    for key, opt in [
        ("left", dict(shift=-0.1)),
        ("right", dict(shift=0.1)),
        ("closer", dict(gap=0.7, after=0.6)),
        ("farther", dict(gap=0.9, after=0.4)),
        ("in", dict(bar_shift=0.1)),
        ("out", dict(bar_shift=-0.1)),
        ("thin", dict(rib=0.7)),
        ("thick", dict(rib=0.9)),
        ("dense", dict(h=0.1)),
        ("roof", dict(floor=0.4)),
        ("seed", dict()),
    ]:
        for d in (1, 4, 6):
            yield (
                f"{key}-{d}",
                source(replace(selected(), **opt), digit=d, current=200.0),
                QUICK,
            )


def variables():
    tests = [
        ("v18", dict(volt=18.0), {}),
        ("v20", dict(volt=20.0), {}),
        ("v21", dict(volt=21.0), {}),
        ("v22", dict(volt=22.0), {}),
        ("v23", dict(volt=23.0), {}),
        *[(f"p{p}", {}, dict(torr=float(p))) for p in (6, 8, 10, 14, 16, 20, 24)],
        *[
            (f"i{n}", {}, dict(current=float(n)))
            for n in (0, 50, 100, 150, 250, 350, 500)
        ],
        ("begin", {}, dict(age=250.0)),
        ("end", {}, dict(age=20000.0)),
        ("slow", {}, dict(mobility=0.7)),
        ("rapid", {}, dict(mobility=1.3)),
        ("fine", {}, dict(size=0.55)),
        ("isotropic", {}, dict(mode=1)),
        ("coldrow", dict(bias=10.0), {}),
    ]
    for name, opt, s in tests:
        for d in (1, 6) if name[0] in ("p", "v") else (6,):
            b = replace(source(replace(selected(), **opt), digit=d, current=200.0), **s)
            yield f"{name}-{d}", b, QUICK


def lowest():
    for v, amps in [
        (21, 700),
        (20, 1800),
        (22, 420),
        (23, 280),
        (21, 1000),
        (20, 2600),
        (19, 2600),
        (21, 1500),
        (22, 630),
        (23, 370),
    ]:
        b = source(replace(selected(), volt=float(v)), current=float(amps), digit=6)
        yield f"{v}-{amps}", b, (30000,) * 6 + (52000, 162000)


def contact():
    for loss in (2.5, 3.0, 3.5, 4.0):
        for amperes in (200, 750, 1500, 2200):
            for d in (1, 6):
                a = replace(selected(), loss=loss, glass=0.3)
                b = source(a, current=float(amperes), digit=d)
                yield (
                    f"{round(loss * 10)}-{amperes}-{d}",
                    b,
                    (28000,) * 5 + (56000, 130000),
                )


def polar(guard=3.3, loss=3.2, window=0.3, rest=3.3, volts=24.0, **kwargs):
    # Split the metal screen + back + conductive glass from the heater
    # return. This adds one feedthrough. The pins still run at 0..24 V.
    a = replace(
        selected(),
        volt=volts,
        bias=rest,
        loss=loss,
        glass=window,
        guard=guard,
        wall=guard,
    )
    return replace(a, **kwargs)


def tuning():
    for v in (0.0, 1.5, 2.5, 3.0, 3.3, 3.6, 4.0, 5.0):
        for d in (1, 6, 4):
            b = source(polar(v), current=1200.0, digit=d)
            yield f"{round(v * 10)}-{d}", b, (26000,) * 5 + (42000, 105000)


def compensated():
    for key, v in [(36, 3.6), (40, 4.0), (45, 4.5), (34, 3.4)]:
        for p, i in [(12, 1100), (18, 800)]:
            for d in (1, 4, 6):
                a = polar(v, rest=v, volts=23.92)
                b = source(a, current=float(i), torr=float(p), digit=d)
                yield f"{key}-{p}-{d}", b, (20000,) * 6 + (32000, 40000, 62000, 140000)


def widths():
    for gap in (0.8, 1.0, 1.2):
        for pitch in (3.2, 3.6, 4.0):
            for d in (1, 4, 6):
                a = polar(3.8, rest=3.8, volts=23.92, pitch=pitch, gap=gap)
                b = source(a, current=1000.0, digit=d)
                yield (
                    f"{round(gap * 10)}-{round(pitch * 10)}-{d}",
                    b,
                    (18000,) * 6 + (25000, 40000, 95000),
                )


def levels():
    for v, i in [(24.0, 1100.0), (25.0, 550.0), (26.0, 340.0), (27.0, 235.0)]:
        for d in (1, 4, 6):
            a = polar(3.6, rest=3.6, volts=v - 0.08 * i / 1100)
            b = source(a, current=i, digit=d)
            yield f"{round(v)}-{d}", b, (22000,) * 6 + (35000, 60000, 135000)


def instrument(**changes):
    return replace(polar(3.8, rest=3.8, volts=23.92, pitch=3.6, h=0.125), **changes)


def cross():
    for d in (1, 4, 6, 8, 7, 5, 9, 2, 3, 0):
        b = source(instrument(), current=1000.0, digit=d)
        yield str(d), b, (22000,) * 6 + (36000, 45000, 55000, 72000, 95000, 280000)


def stress():
    # Boundary cases with the work function, wire/screen biases and droop
    # all included. Each triple tests the same pair on 1 and 6, plus 4.
    options = [
        ("base", {}, {}),
        ("tight", dict(gap=0.7, after=0.6), {}),
        ("high", dict(gap=0.9, after=0.4), {}),
        ("left", dict(shift=-0.1), {}),
        ("right", dict(shift=0.1), {}),
        ("side", dict(bar_shift=0.1), {}),
        ("read-low", dict(volt=23.84), {}),
        ("read-high", dict(volt=23.98), {}),
        ("b11", dict(glass=0.1), {}),
        ("b15", dict(glass=0.5), {}),
        ("b19", dict(glass=0.9), {}),
        ("cpd27", dict(loss=2.7), {}),
        ("cpd30", dict(loss=3.0), {}),
        ("cpd34", dict(loss=3.4), {}),
        ("cpd37", dict(loss=3.7), {}),
        ("adj27", dict(loss=2.7, wall=3.3, guard=3.3, bias=3.3), {}),
        ("adj37", dict(loss=3.7, wall=4.3, guard=4.3, bias=4.3), {}),
        ("guard-low", dict(wall=3.6, guard=3.6, bias=3.6), {}),
        ("guard-high", dict(wall=4.0, guard=4.0, bias=4.0), {}),
        ("stop", {}, dict(stop=1700.0)),
        ("angular", {}, dict(mode=1)),
        ("nomix", dict(guard=0.0, wall=0.0, bias=0.0), {}),
        ("lower", dict(volt=22.92), {}),
        ("upper", dict(volt=24.92), dict(current=510.0)),
        *[(f"p{p}", {}, dict(torr=float(p))) for p in [8, 10, 14, 16]],
        *[(f"i{i}", {}, dict(current=float(i))) for i in (300, 600, 800, 1200, 1400)],
    ]
    for key, opt, var in options:
        for d in (1, 4, 6):
            b = source(instrument(h=0.16, **opt), current=1000.0, digit=d)
            yield (
                f"{key}-{d}",
                replace(b, **var),
                (18000,) * 6 + (26000, 38000, 65000, 122000),
            )


def verify():
    # Cross-check the same panel with fresh streams, finer meshes and
    # a change in bias that costs no added pin or tighter tolerances.
    for tag, h, bias in [
        ("new", 0.125, 3.8),
        ("fine", 0.10, 3.8),
        ("trim", 0.125, 3.6),
        ("trimfine", 0.10, 3.6),
    ]:
        for d in (4, 2, 1, 6, 7, 5, 9, 8, 0, 3):
            panel = instrument(h=h, wall=bias, bias=bias, guard=bias)
            yield (
                f"{tag}-{d}",
                source(panel, current=1000.0, digit=d),
                (22000,) * 6 + (36000, 45000, 55000, 72000, 95000, 280000),
            )


def balance():
    for mev in (0, 10, -10, 50, -50, 5, -5, 20, -20):
        for d in (4, 1, 6, 2, 9):
            b = source(instrument(), current=1000.0, digit=d)
            yield (
                f"{'p' if mev >= 0 else 'm'}{abs(mev)}-{d}",
                b,
                (22000,) * 6 + (32000, 45000, 75000, 115000, 215000),
            )


def temperature_split(b, mev):
    # Light-calibrate both wires together. At the common temperature,
    # opposed Richardson barriers change the two emission profiles.
    from scipy.integrate import cumulative_trapezoid
    from .filament import KE, emission
    from .wire_heat import pair

    delta = mev * 0.001
    g = pair(nominal=b.wire, barrier=(-delta, delta))
    y = b.layout.domain()[1]
    temp = np.stack([np.interp(y, b.wire.x * 1000, t) for t in g.hot])
    current = emission(temp) * np.exp(-np.array(g.barrier)[:, None] / (KE * temp))
    totals = cumulative_trapezoid(current, x=y, axis=1, initial=0.0)
    ratio = totals[0, -1] / totals[:, -1].sum()
    return (temp, totals / totals[:, [-1]], ratio), np.array(g.barrier)


def refine():
    for j, h in enumerate([0.16, 0.125, 0.085, 0.07]):
        for d in (1, 6):
            yield (
                f"{j}-{d}",
                source(replace(selected(), h=h), digit=d, current=200.0),
                QUICK,
            )


def location(folder, name):
    return Path(folder) / ("beam-" + name + ".json")


def fit(folder, name, b, sizes):
    mix = (
        0.30
        if name.startswith(
            (
                "compensated-",
                "widths-",
                "levels-",
                "cross-",
                "stress-",
                "balance-",
                "verify-",
            )
        )
        else 0.48
    )
    config = dict(beam=asdict(b), sizes=list(sizes))
    if mix != 0.48:
        config["mix"] = mix
    file = location(folder, name)
    if file.exists():
        cached = json.loads(file.read_text())["config"]
        cached["beam"]["layout"] = asdict(Layout(**cached["beam"]["layout"]))
        if cached != config or not file.with_suffix(".npz").exists():
            raise ArithmeticError(f"cache conflict {file}")
        return
    seed = int(hashlib.sha256(name.encode()).hexdigest()[:12], 16)
    s = Solver(b.layout)
    row = b.layout.select(b.digit)[1]
    launch = None
    force = None
    if name.startswith("balance-"):
        code = name.split("-")[1]
        mev = int(code[1:]) * (1 if code[0] == "p" else -1)
        launch, offset = temperature_split(b, mev)
        index = b.layout.select(b.digit)[0]
        right = s.x[s.ix[2]] > b.layout.groups[index]

        def force(tag, y):
            base = np.where(
                tag == row, b.layout.volt - b.layout.loss, b.layout.bias - b.layout.loss
            )
            plate = np.where(tag == 20, b.layout.guard - b.layout.loss, base)
            wires = np.where(tag == 10 + index, -offset[right.astype(int)], 0.0)
            return np.where((tag >= 10) & (tag < 20), wires, plate)

    p, check = s.field(row, force=force, full=True)
    if launch is not None:
        check.update(left=launch[2], K=launch[0].max(), meV=mev)
    v = np.zeros_like(p)
    rows = []
    for i, n in enumerate(sizes):
        q, r, c, m, analog = b.paths(folder, s, p + v, n, seed + i, launch=launch)
        change, report = s.response(q)
        delta = change - v
        report.update(
            inMin=v.min(),
            inMax=v.max(),
            rms=np.sqrt(np.mean(delta**2)),
            linf=np.abs(delta).max(),
        )
        r["field"] = report
        rows.append(r)
        if i == len(sizes) - 1:
            h = np.argmin(abs(s.y - (8.6 if b.digit < 5 else -8.6)))
            np.savez(
                file.with_suffix(".npz"),
                events=c.events.astype("f"),
                scores=c.scores.astype("f"),
                analog=analog.events.astype("f"),
                front=m,
                x=s.x,
                y=s.y[h],
                z=s.z,
                base=p[:, h, :],
                change=v[:, h, :],
            )
        else:
            v += mix * delta
    r = rows[-1]
    file.write_text(
        json.dumps(
            dict(config=config, base=check, records=rows),
            separators=(",", ":"),
            default=serial,
        )
        + "\n"
    )
    print(
        name,
        *(round(r[k], 5) for k in ("match", "covered", "spill", "cd", "sem")),
        round(r["field"]["rms"], 4),
        flush=True,
    )


def resolve(folder, name):
    path = location(folder, name)
    entry = json.loads(path.read_text())
    d = entry["config"]["beam"].copy()
    b = Beam(layout=Layout(**d.pop("layout")), **d)
    with np.load(path.with_suffix(".npz")) as maps:
        c = Cloud(
            b.layout,
            b.digit,
            b.torr,
            entry["records"][-1]["n"],
            maps["events"].astype(float),
            data(folder)[1],
            maps["scores"].astype(float),
        )
    return b, entry, c


def main():
    arg = argparse.ArgumentParser()
    arg.add_argument("folder", type=Path)
    arg.add_argument(
        "sets",
        nargs="+",
        choices=[
            "small",
            "adapt",
            "progression",
            "finale",
            "offsets",
            "variables",
            "refine",
            "lowest",
            "contact",
            "tuning",
            "compensated",
            "widths",
            "levels",
            "cross",
            "stress",
            "balance",
            "verify",
        ],
    )
    arg.add_argument("--jobs", type=int, default=2)
    args = arg.parse_args()
    items = [
        (args.folder, f"{s}-{name}", b, n)
        for s in args.sets
        for name, b, n in globals()[s]()
    ]
    with ThreadPoolExecutor(args.jobs) as pool:
        list(pool.map(lambda row: fit(*row), items))


if __name__ == "__main__":
    main()
