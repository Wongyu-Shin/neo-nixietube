"""Scan hot column and hot row layouts, then re-evaluate all ten glyphs."""

import argparse
from concurrent.futures import ThreadPoolExecutor
from dataclasses import asdict
from functools import partial
import hashlib
import json
from pathlib import Path
import numpy as np

from .wire_grid import Layout, Solver
from .wire_trace import measure, sample
from .filament import Wire, emission


def screening():
    for count, pitch in [
        (1, 0.0),
        (2, 3.8),
        (2, 5.8),
        (3, 2.4),
        (3, 3.2),
        (3, 4.0),
        (4, 2.4),
        (5, 2.0),
    ]:
        yield Layout(count=count, pitch=pitch), [8], [4, 8, 12], 190000
    yield Layout(count=4, pitch=3.6, vertical=False), [8], [4, 8, 12], 300000


def digits():
    # Start a separate solve per row to bound peak resident memory.
    for count, pitch, pressures in [(3, 2.4, [8, 12]), (4, 2.4, [8, 12])]:
        for row in (0, 1):
            yield (
                Layout(count=count, pitch=pitch),
                list(range(5 * row, 5 * row + 5)),
                pressures,
                425000,
            )


def rail():
    for p in (8, 12):
        for row in range(2):
            yield (
                Layout(count=3, pitch=2.4, feet="rail"),
                list(range(5 * row, 5 * row + 5)),
                [p],
                475000,
            )


def retainer():
    for lip in [14.9, 15.3, 15.7]:
        yield Layout(count=3, pitch=2.4, feet="rail", lip=lip), [4, 8], [12], 220000


def guarded():
    for p in [8, 12]:
        for row in range(2):
            yield (
                Layout(count=3, pitch=2.4, feet="rail", lip=15.3),
                list(range(row * 5, 5 + row * 5)),
                [p],
                580000,
            )


def checks():
    for opts in [
        dict(h=0.125),
        dict(h=0.1),
        dict(factor=1.45),
        dict(feet=True),
        dict(width=0.010),
        dict(width=0.016),
        dict(volt=22.0),
        dict(volt=20.0),
        dict(bias=0.0),
        dict(bias=14.0),
        dict(after=3.0),
        dict(after=0.6),
    ]:
        yield Layout(count=3, pitch=2.4, **opts), [4, 8], [8], 230000


def serial(v):
    if isinstance(v, np.ndarray):
        return v.tolist()
    return v.item()


def group(item, folder):
    name, i, (a, digits, pressures, n) = item
    s = None
    fields = {}
    for d in digits:
        g, b = a.select(d)
        for p in pressures:
            key = f"wire-{name}-{i:02d}-{d}-{p}"
            path = folder / (key + ".json")
            seed = int(hashlib.sha256(key.encode()).hexdigest()[:12], 16)
            config = dict(layout=asdict(a), digit=d, torr=p, n=n, seed=seed)
            if path.is_file():
                old = json.loads(path.read_text())["config"]
                old["layout"] = asdict(Layout(**old["layout"]))
                if old != config or not path.with_suffix(".npz").is_file():
                    raise ValueError(f"stale cache {path}")
                continue
            if s is None:
                s = Solver(a)
            if b not in fields:
                fields[b] = s.field(b)
            phi, check = fields[b]
            wire = Wire(
                length_mm=a.span[1] * 2,
                core_um=round(a.width * 1e3 - 2, 5),
                cells=a.span[1] * 20,
                torr=p,
            )
            t, amps = wire.steady()
            out, length = sample(folder, s, phi, g, p, n, seed, wire=wire, temp=t)
            r, m = measure(folder, s, out, d, length)
            if r["error"] > 1e-6:
                raise ArithmeticError(key)
            keep = (out[:, 6] >= 6) & (out[:, 6] <= 15)
            events = out[keep][:, [0, 1, 2, 6, 7, 8]].astype(np.float32)
            np.savez(path.with_suffix(".npz"), events=events, front=m)
            power = wire.power(t, amps)
            power.update(
                amps=amps,
                rms=amps * wire.resistance(t),
                active=a.count * power["input"],
                edge=emission(np.interp(15.8 if a.vertical else 30, wire.x * 1000, t)),
            )
            path.write_text(
                json.dumps(
                    dict(config=config, measure=r, field=check, power=power),
                    separators=(",", ":"),
                    default=serial,
                )
                + "\n"
            )
            print(
                key,
                *(
                    round(x, 4)
                    for x in (
                        r["core"],
                        r["match"],
                        r["covered"],
                        r["visible"],
                        power["active"],
                    )
                ),
                flush=True,
            )


def main():
    cli = argparse.ArgumentParser()
    cli.add_argument("folder", type=Path)
    cli.add_argument(
        "studies",
        nargs="+",
        choices=["screening", "digits", "checks", "rail", "retainer", "guarded"],
    )
    cli.add_argument("--jobs", type=int, default=2)
    opt = cli.parse_args()
    with ThreadPoolExecutor(opt.jobs) as pool:
        args = [
            (name, i, x)
            for name in opt.studies
            for i, x in enumerate(globals()[name]())
        ]
        list(pool.map(partial(group, folder=opt.folder), args))


if __name__ == "__main__":
    main()
