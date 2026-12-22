"""Exterior virtual-ground pads: preserve changes below the rounded baseline."""

from pathlib import Path
import argparse

import numpy as np

from .feedback_report import csvfile
from .induction import CASES
from .pulse_report import write

TERMS = ("signal", "surface", "gas", "liquid")
PADS = ("A", "B", "C", "D", "A2", "B2", "C2", "D2")


def process(name, d):
    t = d["time"] / 1000.0
    n, m = d["signal"].shape
    assert n == len(t) and m in (4, 8)
    assert t[0] == 0.0 and np.all(np.diff(t) > 0.0)
    assert np.all(np.diff(d["light"]) >= 0.0)
    assert np.all(np.diff(d["born"]) >= 0.0)
    err = np.max(d["error"])
    assert err < 1e-9
    raw = {k: d[k] for k in TERMS}
    delta = {k: (a - a[0]).T for k, a in raw.items()}
    discrepancy = delta["signal"] - delta["liquid"] - delta["gas"] - delta["surface"]
    assert np.max(np.abs(discrepancy)) < 1e-9
    rows = []
    for i, p in enumerate(PADS[:m]):
        for j, x in enumerate(t):
            rows.append(
                dict(
                    case=name,
                    pad=p,
                    time_us=x,
                    **{k + "_pC": raw[k][j, i] for k in TERMS},
                    change_pC=delta["signal"][i, j],
                    droplet_pC=d["metal"][j],
                    direct_3p=d["light"][j],
                    ion_created=d["born"][j],
                )
            )
    curve = dict(
        t=t,
        initial=d["signal"][0],
        metal=d["metal"] - d["metal"][0],
        light=d["light"].astype(np.int64),
        error=err,
        **delta,
    )
    summary = dict(
        case=name,
        end_us=t[-1],
        pads=m,
        peak_error_pC=err,
        metal_pC=curve["metal"][-1],
        B_pC=delta["signal"][1, -1],
        B2_pC=delta["signal"][5, -1] if m == 8 else None,
        gas_at_B_max_fC=1000 * np.max(np.abs(delta["gas"][1])),
        excitation=curve["light"][-1],
    )
    return curve, summary, rows


def report(folder):
    data = {}
    cases = []
    records = []
    for key in CASES:
        with np.load(folder / f"induction-{key}.npz") as d:
            curve, summary, rows = process(key, dict(d))
        data[key] = curve
        cases.append(summary)
        records.extend(rows)
    csvfile("induction", records)
    csvfile("induction-cases", cases)
    write("induction", dict(data=data, table=cases))


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("folder", type=Path)
    report(p.parse_args().folder)
