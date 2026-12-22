"""Estimate a one-sided travel bound from capacitance secants over time.

Common pilot on the three terminals of the upper board, synchronous R,Q
pickup on the lower board. The example is calibrated in fF, µm and µs.
The fitted inequality is a screen over a finite set, not an error guarantee.
"""

from dataclasses import dataclass
import numpy as np
from scipy.optimize import linprog

from .distribution import PUBLIC
from .ratio import ports

WEIGHTS = np.array([-0.04, 0.36, 0.0])
BIAS = 7.1


def read(name):
    return np.genfromtxt(
        PUBLIC / f"metal-ratio-{name}.csv",
        names=True,
        delimiter=",",
        dtype=None,
        encoding="utf-8",
    )


def common(table, key):
    a = np.array([table[u] for u in ports(range(9), key)]).T
    return a.reshape(-1, 3, 3).sum(axis=2)


def secants(t):
    now = common(t, "c")
    past = common(t, "p")
    age = t["age"] / 100
    return (past - now) * 5200 / (age * now[:, 0])[:, None], t["x"] / age


def bound(A, b, target, penalty=0.4):
    """Fit the largest certified travel on a reference response per 100 µs.
    w+ and w− separate the two signs. The L1 budget limits instrument gain.
    """
    n, k = A.shape
    if n == 0 or len(b) != n or k != len(target) or penalty < 0:
        raise ValueError("pilot channels")
    z = linprog(
        np.r_[penalty - target, penalty + target, 1.0],
        np.vstack([np.c_[A, -A, -np.ones(n)], np.r_[np.ones(2 * k), 0.0]]),
        np.r_[b, 1.0],
    )
    if not z.success:
        raise ArithmeticError(z.message)
    return z.x[:k] - z.x[k:-1], float(z.x[-1]), float(-z.fun)


def design():
    table = read("history")
    a, b = secants(table)
    target = a[
        (table["tag"] == "both")
        & (table["gap"] == 0.01)
        & (table["group"] == "base")
        & (table["h"] == 1.08)
    ].mean(axis=0)
    result = []
    drift = table["tag"] == "test"
    for noisy in (False, True):
        sel = ~drift if not noisy else np.ones(len(table), bool)
        for pads in ([1], [0, 1], [0, 1, 2]):
            w, r, v = bound(a[sel][:, pads], b[sel], target[pads])
            coeff = np.zeros(3)
            coeff[pads] = w
            result.append(
                dict(
                    count=int(sel.sum()),
                    ports=len(pads),
                    ref=coeff[0],
                    ring=coeff[1],
                    guard=coeff[2],
                    offset=r,
                    score=v,
                    observed=(a @ coeff - b).max(),
                )
            )
    if (
        np.max(abs(np.round([result[-2]["ref"], result[-2]["ring"]], 2) - WEIGHTS[:2]))
        > 1.0e-8
    ):
        raise ArithmeticError("rounded pilot changed")
    summary = []
    for name in ["history", "probe", "corners"]:
        t = table if name == "history" else read(name)
        x, y = secants(t)
        excess = x @ WEIGHTS - y
        subsets = (
            [("fit", ~drift), ("drift", drift)]
            if name == "history"
            else [(name, np.ones(len(t), bool))]
        )
        for key, mask in subsets:
            v = excess[mask]
            j = np.flatnonzero(mask)[np.argmax(v)]
            summary.append(
                dict(
                    group=key,
                    count=int(mask.sum()),
                    low=v.min(),
                    median=np.median(v),
                    high=v.max(),
                    over=int(np.sum(v > 6)),
                    worst=int(t["idx"][j]),
                    age=t["age"][j],
                    x=t["x"][j],
                    dz=t["dz"][j],
                    volume=t["volume"][mask].max(),
                )
            )
    return result, summary


@dataclass(frozen=True)
class Read:
    window: float = 0.05
    bias: float = BIAS
    err: float = 1.0
    gain: float = 25.0
    tau: float = 100.0
    sync: float = 0.0
    qerr: float = 0.05
    gate: float = 0.25
    mv: float = 3.0


def matches(r, q, window, gain=0.0):
    if window == 0:
        return np.ones_like(r, dtype=bool)
    return (abs(r - 5250) + gain <= 5250 * window) & (
        abs(q - 1200) + gain <= 1200 * window
    )


def travel(ages, records, v=Read()):
    """Direct readings. err limits each CHANGE, gain each absolute capacitance."""
    if not (
        records.ndim == 2
        and records.shape[1] >= 2
        and 1 < len(records) == len(ages) <= 301
        and v.window in (0.0, 0.05, 0.1)
        and np.all(np.isfinite(list(vars(v).values())))
        and ages[0] == 0
        and ages[-1] <= 300
        and np.min(np.diff(ages)) > 0
        and np.all(np.isfinite(records))
        and np.min(records[:, :2]) > 0
        and v.err >= 0
        and v.gain >= 0
        and v.bias >= BIAS
        and v.sync >= 0
        and v.tau > 0
    ):
        raise ValueError("record")
    r, q = records[0, :2]
    if not (3200 - v.gain <= r <= 9600 + v.gain and 750 - v.gain <= q <= 2200 + v.gain):
        raise ValueError("outside calibration")
    if not matches(r, q, v.window, v.gain):
        raise ValueError("not qualified")
    dr, dq = (records[:, :2] - records[0, :2]).T
    if np.any(
        (dr < -0.53 * ages - v.err)
        | (dr > 0.71 * ages + v.err)
        | (dq < -0.03 * ages - v.err)
        | (dq > 1.33 * ages + v.err)
    ):
        raise ValueError("outside slope range")
    x = 208 * (9 * dq - dr - 10 * v.err) / (r + v.gain) - v.bias * ages / 100
    lower = np.maximum.accumulate(np.maximum(x, 0.0))
    if np.any(lower > ages * 0.2 + 1e-7):
        raise ValueError("outside travel range")
    return np.floor(lower).astype(int)


def run(table, ages, records, v=Read()):
    hit = matches(*common(table, "c")[:, :2].T, v.window)
    t = table[hit]
    k = travel(ages, records, v)
    d = np.array([t["i" + str(j)] for j in k]).T
    s = 1.0e-6 * np.diff(d) @ np.exp(-(ages[1:] + v.sync) / v.tau)
    x = t["alpha"]
    b = 30 * t["prior"] + 6 * t["other"] + 0.001 * v.mv * t["pattern"]
    penalty = b[:, None] + b + v.gate * np.abs(x[:, None] - x)
    coeff = 2 + np.abs(x[:, None]) + np.abs(x)
    value = (6 * s - penalty) / coeff
    i, j = np.unravel_index(value.argmin(), value.shape)
    limit = None if np.min(s) <= 0 else np.max((penalty + v.qerr * coeff) / s)
    none = None if np.min(s) <= 0 else np.max((b + (1 + abs(x)) * v.qerr) / s)
    return dict(
        compatible=len(t),
        last=k[-1],
        first=k[1],
        min100=k[ages <= 100][-1],
        worst0=t["idx"][i],
        worst1=t["idx"][j],
        signal=6 * s.min(),
        e=float(value.min()),
        need=limit,
        nullLimit=none,
    )
