"""Spatial integrals that can be combined with discrete motion measurements.

The contact edge moves inward, possibly in steps. A lower bound on a past
radius is enough to upper bound the age of *some* present surface charge.
No interpolation of the time history or minimum velocity is required.
"""

from __future__ import annotations
import argparse
from dataclasses import replace
from multiprocessing import get_context
import json
import numpy as np

from .rim import refined
from .rim_board import challenge, radial
from .rim_bounds import exposed
from .feedback_report import csvfile
from .pulse_report import write
from .distribution import WEB


# Tabulate a lower bound at every whole micrometre. Do not interpolate upward.
SPAN_UM = np.arange(181)


def cumulative(r, w, distance_um):
    """Exact integral of piecewise linear w(r) times 2 pi r dr.
    Distances are measured from the PRESENT edge outwards, results in mm².
    """
    if (
        len(w) != len(r)
        or np.any(np.diff(r) <= 0)
        or not np.isfinite(w).all()
        or np.min(w) < -1.0e-10
    ):
        raise ValueError("positive edge sensitivity required")
    x = np.clip(r[0] + np.asarray(distance_um) * 0.001, r[0], r[-1])
    t = np.diff(r)
    m = np.diff(w) / t

    def area(i, z):
        a = r[i]
        b = w[i]
        v = m[i]
        return 2 * np.pi * z * (a * b + z * ((b + a * v) / 2 + z * v / 3))

    partial = np.r_[0.0, np.cumsum(area(np.arange(len(m)), t))]
    index = (np.searchsorted(r, x, side="right") - 1).clip(0, len(m) - 1)
    return partial[index] + area(index, x - r[index])


def table(job):
    name, c, h, p, depth, flip = job
    d = refined(replace(c, height=h), depth, 0.014, flip, True, p)
    r, z = exposed(d, 0)
    w = z @ d.T[0]
    a = cumulative(r, w, SPAN_UM)
    full = radial(d)
    if (
        np.min(w) < 0
        or np.min(np.diff(a)) < -1e-10
        or abs(cumulative(r, w, 5000) - full["area"]) > 1e-9
    ):
        raise ArithmeticError("non-monotone integral")
    return dict(group=name, h=h, r0=r[0], old=r[-1], area=full["area"], cum=a)


def integrate_lower(prefix, times, distances, retention, lag=0.0):
    """Uniform absolute density at release is factored out. Nonnegative ages."""
    times, distances = map(np.asarray, (times, distances))
    if (
        not 0 < len(times) == len(distances)
        or not np.isfinite(times + distances).all()
        or np.any(np.diff(times) <= 0)
        or times[0] < 0
        or lag < 0
        or np.any(np.diff(prefix) < -1e-9)
        or np.min(prefix) < -1.0e-9
    ):
        raise ValueError("history")
    radii = np.maximum.accumulate(
        np.floor(distances).astype(int).clip(0, len(prefix) - 1)
    )
    c = np.asarray(prefix)[radii]
    survive = np.asarray(retention(times + lag))
    if (
        len(survive) != len(times)
        or not np.isfinite(survive).all()
        or np.any(np.diff(survive) > 0)
        or survive.min() < 0
        or survive.max() > 1
    ):
        raise ValueError("retention")
    return np.diff(np.r_[0.0, c]) @ survive


def make(jobs=2):
    src = json.loads((WEB / "rim-board-variation.json").read_text())["cases"]
    cases = list(challenge())
    assert len(src) == len(cases)
    rows = []
    with get_context("spawn").Pool(jobs) as pool:
        for i, a in enumerate(pool.imap(table, cases)):
            assert a["group"] == src[i]["group"]
            assert all(abs(src[i][k] - a[k]) < 1e-6 for k in ["r0", "area", "old", "h"])
            # Flooring to 10^-6 mm² avoids upward rounding in the download.
            row = np.floor(1.0e6 * np.maximum.accumulate(a["cum"])).astype(int)
            rows.append(row)
            if i % 75 == 0:
                print("history", i, flush=True)
    write("rim-board-integral", dict(um=SPAN_UM, square_um=rows))
    csvfile(
        "rim-board-integral",
        [
            dict(
                i=i,
                group=src[i]["group"],
                gap=src[i]["gap"],
                h=src[i]["h"],
                r0=src[i]["r0"],
                **{f"d{j}": a for j, a in enumerate(row)},
            )
            for i, row in enumerate(rows)
        ],
    )


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--jobs", type=int, default=2)
    make(cli.parse_args().jobs)
