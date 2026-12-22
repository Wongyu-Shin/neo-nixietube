"""Separate the dielectric contact face from the external housing.

Interior rear spaces are treated as charge-free and electrically passive.
All models use the same external boundary. No pressure or buckling model.
"""

import argparse
from pathlib import Path
from dataclasses import asdict
from concurrent.futures import ThreadPoolExecutor
from functools import partial
import numpy as np

from .facing import Facing, Pair, output
from .feedback_report import csvfile
from .pulse_report import write


def geometry():
    common = dict(boundary=6.0)
    for d in [0.25, 1.0, 2.0]:
        yield Pair(f"glass{round(d * 1000)}", glass=d, **common)
    for tag, d, eps in (("glass", 0.25, 4.6), ("film", 0.10, 2.1), ("poly", 0.25, 2.1)):
        for v in [0, 0.25, 0.5, 1.0, 1.5, 2.0, 3.0]:
            yield Pair(
                f"{tag}-s{int(v * 100)}",
                glass=d,
                permittivity=eps,
                backing=(v, 2.0, 4.6),
                **common,
            )
    for v in (0.5, 2.0):
        for eps in [2.0, 3.1, 3.8, 4.6, 7.0]:
            yield Pair(
                f"eps{int(eps * 10)}-s{int(v * 100)}",
                glass=0.25,
                permittivity=eps,
                backing=(v, 2.0, 4.6),
                **common,
            )
        for eps in (2.1, 4.6):
            for key, h in (("fine", 0.125), ("ref", 0.1)):
                yield Pair(
                    f"{key}{int(eps * 10)}-s{int(v * 100)}",
                    glass=0.25,
                    h=h,
                    permittivity=eps,
                    backing=(v, 2.0, 4.6),
                    **common,
                )
    for shape in ("af", "clean"):
        yield Pair(
            "width-" + shape,
            glass=0.25,
            shape=shape,
            width=3.2,
            permittivity=2.1,
            backing=(2.0, 2.0, 4.6),
            **common,
        )
    for key, dy in (("early", 0.0), ("later", 4.0)):
        yield Pair(
            key + "-poly",
            x=dy,
            glass=0.25,
            permittivity=2.1,
            backing=(2.0, 2.0, 4.6),
            **common,
        )


def trials(s):
    c = s.c
    size = c.width / 4.0
    for r in (0.0, 1.0):
        _, props = s.at(r)
        # Compare charge and electric energy separately. The reduced-width
        # control has the same density for the first comparison only.
        for q, tag in [
            ((55.0 if r == 0 else 45.0) * size, "sameQ"),
            (np.sqrt(9000.0 / props["energy"]), "sameU"),
        ]:
            yield ("liner" + tag, float(q), r, 20, 9600, 3, 5, False)
        if c.name in (
            "glass-s200",
            "poly-s200",
            "glass-s0",
            "film-s200",
            "glass2000",
            "glass-s50",
            "poly-s50",
        ):
            for q in [45.0, 60.0, 65.0, 70.0] if r == 0 else [30.0, 35.0, 40.0, 50.0]:
                if q * props["peak"] < 690:
                    yield ("linercurve", q, r, 20, 12800, 3, 5, False)
            for p in [10, 14, 30, 40]:
                yield (
                    "linerpressure",
                    55.0 if not r else 45.0,
                    r,
                    p,
                    9600,
                    3,
                    5,
                    False,
                )
        if c.name in ("poly-s200", "glass-s200", "film-s200"):
            yield ("linerextended", 55.0 if not r else 45.0, r, 20, 19200, 3, 5, True)
            yield ("linerbins", 55.0 if not r else 45.0, r, 20, 25600, 5, 10, False)


def evaluate(folder, names=None, jobs=1, preview=False):
    table = []
    detail = []
    for c in geometry():
        if names and c.name not in names:
            continue
        s = Facing(c)
        sweep = list(trials(s))
        peak = max(q * s.at(r)[1]["peak"] for _, q, r, *_ in sweep)
        if preview:
            print(c.name, round(peak, 2), flush=True)
        assert peak < 695
        if preview:
            continue
        with ThreadPoolExecutor(max_workers=jobs) as pool:
            rows = list(pool.map(partial(output, folder, s), sweep))
        for row in rows:
            row.update(
                face_mm=c.glass,
                epsilon=c.permittivity,
                backspace_mm=c.backing[0] if c.backing else None,
            )
        table.extend(rows)
        detail.append(asdict(c))
        del s
    if not names and not preview:
        write("liner", dict(table=table, models=detail))
        csvfile("liner", table)
        print(len(table), sum(r["n"] for r in table), flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    parser.add_argument("names", nargs="*")
    parser.add_argument("--jobs", type=int, default=2)
    parser.add_argument("--preview", action="store_true")
    args = parser.parse_args()
    evaluate(args.folder, args.names, args.jobs, args.preview)
