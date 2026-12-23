"""Charge recovery with spatial gradients and componentwise error bounds.

Command-line use: python -m sim.peel_inverse DATA.csv --error-fc 5
DATA has exactly the times and columns in metal-peel-example.csv. Input
charges are pC after amplifier calibration and timing correction.
"""

import argparse
import csv
import json
from pathlib import Path

import numpy as np
from scipy.optimize import linprog

from .peel_hold import Schedule, signature
from .peel_read import reject, matrix
from .peel_digest import APP, ordinary

GRID = np.unique(
    np.r_[np.geomspace(1, 320, 49), [1, 2, 5, 10, 20, 40, 80, 160, 320, np.inf]]
)


def masks(radius, n):
    """Split each released annulus by area between n equal-area bins."""
    if n < 1 or np.any(np.diff(radius) > 1.0e-8):
        raise ValueError("Need a monotone release and a positive zone count")
    a = radius**2
    edges = np.linspace(0, a[0], n + 1)
    fractions = np.clip(
        (edges[:, None] - a[1:]) / np.where(np.diff(a) != 0, -np.diff(a), 1.0), 0.0, 1.0
    )
    return np.diff(fractions, axis=0)


def patterns(p, r, tau, n):
    return signature(p, np.full(n, tau), masks(r, n)[:, None, :])


def kernel(p, r, tau, n):
    x = patterns(p, r, tau, n)
    trac = reject(x, p.c, p.time).reshape(n, -1)
    s = np.linalg.svd(trac, compute_uv=False)
    if s[-1] < 1.0e-10:
        raise ArithmeticError("Cannot distinguish identically weighted zones")
    # One row per density, input charge samples flattened in time-major order.
    return np.linalg.pinv(trac.T, rcond=1.0e-10), s


def zoning(p, h, tau=20):
    shapes = np.array(
        [
            np.ones(len(h.radius) - 1),
            2 * masks(h.radius, 2)[0],
            2 * masks(h.radius, 2)[1],
            masks(h.radius, 2)[0] - masks(h.radius, 2)[1],
            (h.radius[1:] ** 2 + h.radius[:-1] ** 2) / (h.radius[0] ** 2),
        ]
    )
    raw = signature(p, np.full(len(shapes), tau), shapes[:, None, :])
    out = []
    for n in (1, 2, 3, 4, 5, 6, 10):
        w, s = kernel(p, h.radius, tau, n)
        estimates = raw.reshape(len(raw), -1) @ w.T
        u = w.mean(axis=0)
        out.append(
            dict(
                n=n,
                sv=s,
                estimate=estimates,
                mean=estimates.mean(axis=1),
                rms=np.linalg.norm(u),
                worst=np.sum(abs(u)),
            )
        )
    return out


def bounds(p, r, measured, tau, delta, n=1):
    """Exact joint test (up to LP tolerance), no prior on sign or potential."""
    if (
        not np.isfinite(delta)
        or delta < 0
        or measured.shape != p.c.shape
        or not np.isfinite(measured).all()
    ):
        raise ValueError("Check shape, readings and error")
    a = matrix(p.c, p.time)
    y = measured.ravel()
    result = []
    for t in np.atleast_1d(tau):
        x = patterns(p, r, t, n)
        b = np.column_stack((x.reshape(n, -1).T, a))
        extrema = []
        for sign in (1.0, -1.0):
            cost = np.zeros(b.shape[1])
            cost[:n] = sign / n
            res = linprog(
                cost,
                np.vstack([b, -b]),
                np.r_[y + delta, -y + delta],
                bounds=(None, None),
                method="highs",
                options={
                    "primal_feasibility_tolerance": 1.0e-9,
                    "dual_feasibility_tolerance": 1.0e-9,
                },
            )
            if not res.success and res.status != 2:
                # Retry an indeterminate simplex result with distinct pivots
                # and no presolve. Never count solver failure as rejection.
                res = linprog(
                    cost,
                    np.vstack([b, -b]),
                    np.r_[y + delta, -y + delta],
                    bounds=(None, None),
                    method="highs-ipm",
                    options={
                        "presolve": False,
                        "primal_feasibility_tolerance": 1.0e-9,
                        "dual_feasibility_tolerance": 1.0e-9,
                    },
                )
            if res.status == 2:
                break
            if not res.success or np.max(abs(b @ res.x - y)) > delta + 2.0e-8:
                raise ArithmeticError(f"tau={t} {res.message}")
            extrema.append(res.x[:n].mean())
        if len(extrema) == 2:
            result.append(dict(tau=float(t), low=extrema[0], high=extrema[1]))
    return result


def demo(p, density=0.2, tau=20.0, r=None, reverse=False):
    metal = np.sin(0.03 * p.time) + 0.12 * np.cos(0.61 * p.time)
    epsilon = 0.002 * np.sin((p.time[:, None] + 1) * np.arange(1, 4)[None, :])
    if reverse:
        a, b = patterns(p, r, tau, 2)
        unit = a - b
    else:
        unit = signature(p, tau)[0]
    return density * unit + p.c * metal[:, None] + epsilon


def measurements(p, data):
    return [
        dict(frame=int(idx), s=t, a_pc=q[0], b_pc=q[1], c_pc=q[2])
        for idx, t, q in zip(p.frame, p.time, data)
    ]


def encode(p, r):
    keep = []
    seen = {}
    # Equal pose implies equal response, not equal surviving charge.
    for i, frame in enumerate(p.frame):
        if frame not in seen:
            seen[frame] = len(keep)
            keep.append(i)
    return dict(
        t=p.time,
        i=p.frame,
        c=p.c,
        epoch=p.epoch,
        dt=p.dtime,
        basis=p.deposited[keep],
        pose=[seen[i] for i in p.frame],
        radius=r,
    )


def decode(d):
    t, i, c, epoch, dt, D, pose, r = map(
        lambda k: np.array(d[k]),
        ("t", "i", "c", "epoch", "dt", "basis", "pose", "radius"),
    )
    return Schedule(t, i, c, epoch, dt, D[pose], None, None), r


def ingest(file, p):
    with file.open(encoding="utf-8-sig") as f:
        read = csv.DictReader(f)
        if read.fieldnames != ["frame", "s", "a_pc", "b_pc", "c_pc"]:
            raise ValueError("Expected frame,s,a_pc,b_pc,c_pc")
        rows = list(read)
    if len(rows) != len(p.frame):
        raise ValueError("Expected one entry per readout")
    values = []
    for i, row in enumerate(rows):
        if None in row or any(x is None or not x.strip() for x in row.values()):
            raise ValueError("Empty or extra field")
        if int(row["frame"]) != p.frame[i] or not np.isclose(
            float(row["s"]), p.time[i], rtol=0, atol=0.0001
        ):
            raise ValueError(f"Timing mismatch at CSV row {i + 2}")
        values.append([float(row[k]) for k in ("a_pc", "b_pc", "c_pc")])
    if not np.all(np.isfinite(values)):
        raise ValueError("Missing or infinite reading")
    return np.array(values)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("input", type=Path)
    ap.add_argument(
        "--scenario",
        choices=["hold", "moving", "thick", "offset", "void", "split", "compact"],
        default="hold",
    )
    ap.add_argument("--error-fc", required=True, type=float)
    ap.add_argument("--zones", choices=(1, 2), type=int, default=1)
    args = ap.parse_args()
    p, r = decode(json.loads((APP / "samples.json").read_text())[args.scenario])
    rows = bounds(p, r, ingest(args.input, p), GRID, args.error_fc / 1000, args.zones)
    print(
        json.dumps(ordinary({"tested": len(GRID), "feasible": rows}), allow_nan=False)
    )
