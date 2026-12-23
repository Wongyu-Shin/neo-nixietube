"""Repeated alternation: retain the entire temperature of both columns."""

from .wire_clock import Case, run, reference, memory
from .wire_trials import serial
from .electron import WEB, LAB
from concurrent.futures import ProcessPoolExecutor
from dataclasses import replace
import argparse, json, csv
import numpy as np


def interpolate(ms, last):
    warm = memory()
    early = memory(True)
    position = np.clip((last - warm[0, 1]) / (early[0, 1] - warm[0, 1]), 0.0, 1.0)
    offsets = warm[:, 3] + (early[:, 3] - warm[:, 3]) * position
    return float(np.interp(ms, warm[:, 0], offsets))


def alternate(spec):
    ms, mode, pieces, *perturb = spec
    n = int(ms * 25)
    case = Case(
        mode, reuse=n, history=(mode != "plain"), pieces=pieces, cells=220 * pieces
    )
    key, opt = perturb[0] if perturb else ("base", {})
    case = replace(case, **opt)
    drive = reference(case.cells, case.end, case.scale)[0]
    new = drive.hot * 0 + case.end
    previous = drive.hot
    rows = []
    last = memory()[0, 1]
    penultimate = last
    scale = (
        reference(case.cells, case.end, case.scale)[3] / last
        if case.calibration
        else 1.0
    )
    for k in range(12):
        offset = interpolate(ms, last) if mode == "stored" else None
        result, curve, previous, new = run(
            case,
            n,
            initial=new,
            previous_state=previous,
            states=True,
            offset_override=0.033 if k == 0 else offset,
        )
        last, penultimate = penultimate, (curve[-1][4] + case.sensor) / scale
        opened = np.array(curve)[200:]  # first 8 ms kept dark
        ratio = opened[:, 2] / opened[:, 1]
        row = dict(
            ms=ms,
            mode=mode,
            pieces=pieces,
            test=key,
            step=k + 1,
            start=result["initial"],
            hold=result["offset"],
            off=result["switch"],
            stable=result["ready"],
            lo=opened[:, 1].min(),
            hi=opened[:, 1].max(),
            ghost=ratio.max(),
            peak=result["peak"],
            power=result["mean"],
        )
        rows.append(row)
    return rows


def specs():
    for ms in [10, 16, 20, 40]:
        for key in ["plain", "time", "stored"]:
            yield ms, key, 1
    yield 10, "time", 2
    yield 10, "stored", 2
    for name, opts in [
        ("rlo", dict(sensor=-0.10)),
        ("rhi", dict(sensor=0.10)),
        ("rlo5", dict(sensor=-0.05)),
        ("rhi5", dict(sensor=0.05)),
        ("vlo", dict(rail=10.89)),
        ("vhi", dict(rail=11.11)),
        ("senseLo", dict(rail=10.89, measured=10.89)),
        ("senseHi", dict(rail=11.11, measured=11.11)),
        ("senseError", dict(rail=10.89, measured=10.901)),
        ("warm", dict(end=320.0)),
        ("warmer", dict(end=320.0, calibration=False)),
        ("loss", dict(scale=1.1)),
    ]:
        yield 10, "stored", 1, (name, opts)


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--jobs", type=int, default=2)
    args = p.parse_args()
    all_rows = []
    with ProcessPoolExecutor(args.jobs) as pool:
        for rows in pool.map(alternate, specs()):
            x = rows[-1]
            all_rows += rows
            print(
                x["ms"],
                x["mode"],
                x["pieces"],
                x["test"],
                x["stable"],
                x["lo"],
                x["hi"],
                x["ghost"],
                x["power"],
                flush=True,
            )
    report = dict(rows=all_rows, early=memory(True))
    (WEB / "comb-repeat.json").write_text(
        json.dumps(report, default=serial, separators=(",", ":"), allow_nan=False)
        + "\n"
    )
    with (LAB / "p10-comb-repeat.csv").open("w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(all_rows[0].keys()))
        w.writeheader()
        w.writerows(all_rows)


if __name__ == "__main__":
    main()
