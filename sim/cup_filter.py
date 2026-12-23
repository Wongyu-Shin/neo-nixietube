"""Estimate net head charge in the presence of spots on a translating shaft.

Measurements and bounds in fC. No non-negativity assumption on contamination.
The finite response library models time-invariant charges in one stroke.
An LP adversary checks the filter against the very same error budget.
"""

from dataclasses import dataclass
import numpy as np
from scipy.optimize import linprog
from scipy.interpolate import interp1d
from .cup_runs import STEM, FACE, SCANS, load

STOPS = np.r_[
    4.0,
    8.0,
    12.0,
    14.0,
    np.arange(16.0, 35.001, 0.5),
    36.0,
    38.0,
    40.0,
    44.0,
    48.0,
    49.0,
]
PROBES = ("base", "large", "slim", "post", "small", "wide_slot", "narrow_slot")
HOLDOUT = ("early", "late", "sleeve_small", "sleeve_large", "thin_disc", "thick_disc")


@dataclass
class Bank:
    head: np.ndarray
    rod: np.ndarray
    rows: list
    sites: list
    cross: np.ndarray
    bias: np.ndarray
    drivers: list


def shifted(data, key, at):
    z = data[key]
    return interp1d(data["x"], z - z[:1], axis=0, assume_sorted=True)(
        np.clip(at, 0, 49)
    )


def library(
    datasets,
    channel,
    names=("base",),
    shifts=(0.0,),
    distance=0.0,
    at=STOPS,
    far=60.0,
    whole=False,
):
    if channel not in (0, 1) or not 0 <= distance <= STEM[-1]:
        raise ValueError("Check pickup and first possible charged site")
    h, r, x, lead, drivers = [], [], [], [], []
    a, b = [], []
    sites = (STEM >= distance) & (STEM <= far)
    if not np.any(sites):
        raise ValueError("No exposed shaft")
    for name in names:
        d = datasets[name]
        for delay in shifts:
            pose = at + delay
            c = channel
            if c == 0:
                head = shifted(d, "face", pose)[:, 0, :]
                positions = FACE
                cross = shifted(d, "metal", pose)[:, 0, None]
            else:
                head = shifted(d, "metal", pose)[:, 1, None]
                positions = [0.0]
                cross = shifted(d, "face", pose)[:, 1, :]
            if whole:
                rest = shifted(d, ("back", "crown")[c], pose)[:, c, :]
                head = np.column_stack((head, rest))
                # Negative indices enumerate edge samples from the front rim.
                positions = [*positions, *range(-1, -1 - rest.shape[1], -1)]
                cross = np.column_stack(
                    (cross, shifted(d, ("crown", "back")[c], pose)[:, c, :])
                )
            x.append(
                np.column_stack(
                    (cross, shifted(d, ("upper", "lower")[c], pose)[:, c, :])
                )
            )
            if "drive" in d and d["drive"].shape[2]:
                # pF times mV is fC.
                k = shifted(d, "drive", pose)
                lead.append(k[:, channel, channel])
                drivers.append((name, delay, channel))
                x.append(k[:, channel, 1 - channel, None])
            h.append(head)
            r.append(shifted(d, ("lower", "upper")[c], pose)[:, c, sites])
            a.extend((name, delay, f) for f in positions)
            b.extend((name, delay, u) for u in STEM[sites])
    return Bank(
        np.column_stack(h),
        np.column_stack(r),
        a,
        b,
        np.column_stack(x),
        np.column_stack(lead) if lead else np.zeros((len(at), 1)),
        drivers or [("none", 0.0, 0)],
    )


def audit(w, bank, H=400.0, B=200.0, noise=2.0, mv=100.0):
    hi = np.max(np.abs(w @ bank.head - 1))
    stub = np.max(np.abs(w @ bank.rod))
    coupling = np.max(np.abs(w @ bank.bias))
    other = np.max(np.abs(w @ bank.cross))
    gain = np.linalg.norm(w, ord=1)
    # The remote electrode's effect is listed separately. Include it
    # in the per-record error bound before claiming a joint guarantee.
    total = hi * H + stub * B + gain * noise + coupling * mv
    return dict(head=hi, shaft=stub, cross=other, bias=coupling, gain=gain, total=total)


def fit(bank, H=400.0, B=200.0, noise=2.0, mv=100.0):
    """min_w H||A'w-1||inf+B||D'w||inf+mv||P'w||inf+noise||w||1.
    Recover an indistinguishable pair from the dual multipliers.
    """
    if min(H, B, noise, mv) <= 0:
        raise ValueError("All budgets must be positive")
    sets = (bank.head, bank.rod, bank.bias)
    n = bank.head.shape[0]
    blocks = []
    rhs = []
    caps = (H, B, mv)
    for j, g in enumerate(sets):
        size = g.shape[1]
        m = np.vstack([g.T, -g.T])
        bound = np.zeros((2 * size, 3))
        bound[:, j] = -1
        blocks.append(np.c_[m, -m, bound])
        rhs.append(np.repeat([int(j == 0), -int(j == 0)], size))
    cost = np.r_[np.full(2 * n, noise), caps]
    for method in ("highs", "highs-ipm"):
        opt = linprog(
            cost,
            np.vstack(blocks),
            np.concatenate(rhs),
            method=method,
            options=dict(
                presolve=method == "highs",
                primal_feasibility_tolerance=1.0e-9,
                dual_feasibility_tolerance=1.0e-9,
            ),
        )
        if opt.success:
            break
    if not opt.success:
        raise ArithmeticError(opt.message)
    w = opt.x[:n] - opt.x[n : 2 * n]
    dual = opt.ineqlin.marginals
    result = []
    start = 0
    for a in sets:
        m = a.shape[1]
        result.append(dual[start : start + m] - dual[start + m : start + 2 * m])
        start += 2 * m
    y = sum(a @ q for a, q in zip(sets, result))
    # Return a feasible low-side certificate even with rounded LP multipliers.
    scale = max(
        [np.linalg.norm(q, ord=1) / cap for q, cap in zip(result, caps)]
        + [np.max(np.abs(y)) / noise, 1.0]
    )
    q, s, u = [z / scale for z in result]
    y = y / scale
    score = audit(w, bank, H, B, noise, mv)
    atol = 1.0e-5 * max(1.0, score["total"])
    if (
        np.linalg.norm(q, ord=1) > H + atol
        or np.linalg.norm(s, ord=1) > B + atol
        or np.linalg.norm(u, ord=1) > mv + atol
        or np.max(np.abs(y)) > noise + atol
        or abs(score["total"] - q.sum()) > atol
    ):
        raise ArithmeticError(("Witness check failed", score, q.sum(), np.max(abs(y))))

    def sites(arr, names):
        return [[*loc, float(v)] for v, loc in zip(arr, names) if abs(v) > 1.0e-8]

    return dict(
        w=w,
        score=score,
        glass_or_metal=sites(q, bank.rows),
        rod=sites(s, bank.sites),
        voltage=sites(u, bank.drivers),
        hidden=q.sum(),
        uncompensated=y,
    )


def detect(bank, inside, noise=5.0, B=200.0, mv=100.0, H=230.0):
    # near sites: nonnegative gain <=1. Maximise guaranteed lower bound
    # for e.g. target t of a given sign on an arbitrary part of the face.
    # Outside this radius allow arbitrary signed shaft charge with bounded TV.
    if not 0 <= inside <= 12 or min(H, B, noise, mv) <= 0:
        raise ValueError("Check the support length and charge budget")
    n = len(bank.head)
    a = bank.head.T
    j = np.array([r[2] < inside for r in bank.sites])
    v = bank.rod[:, j].T
    z = np.vstack((a, v))
    b = bank.rod[:, ~j].T
    u = bank.bias.T

    def matrix(p, c):
        return np.c_[p, -p, np.tile(c, (len(p), 1))]

    mat = np.vstack(
        [
            matrix(-a, [0, 0, 1]),
            matrix(z, [0, 0, 0]),
            matrix(-z, [0, 0, 0]),
            matrix(b, [-1, 0, 0]),
            matrix(-b, [-1, 0, 0]),
            matrix(u, [0, -1, 0]),
            matrix(-u, [0, -1, 0]),
        ]
    )
    target = np.r_[
        np.zeros(len(a)), np.ones(len(z)), np.zeros(len(z) + 2 * (len(b) + len(u)))
    ]
    # Minimize H times worst-case loss on the face plus the background.
    c = np.r_[np.full(n * 2, noise), B, mv, -H]
    opt = linprog(
        c,
        mat,
        target,
        method="highs",
        options=dict(
            primal_feasibility_tolerance=1.0e-9, dual_feasibility_tolerance=1.0e-9
        ),
    )
    if not opt.success:
        raise ArithmeticError(opt.message)
    w = opt.x[:n] - opt.x[n : 2 * n]
    # Correct finite-tolerance LP via endpoint with positive gains on the near region.
    gap = max(0, -np.min(z @ w))
    if gap > 1.0e-7 or np.min(z[:, -1]) < 0.8:
        raise ArithmeticError((gap, np.min(z[:, -1])))
    w[-1] += 2 * gap + 1.0e-12
    w /= max(1.0, np.max(z @ w) + 1.0e-12)
    a_min, a_max = np.min(a @ w), np.max(a @ w)
    g = z @ w
    args = dict(
        w=w,
        min=a_min,
        max=a_max,
        lower=g.min(),
        upper=g.max(),
        gain=np.linalg.norm(w, ord=1),
    )
    if g.min() < -1.0e-12 or g.max() > 1 + 1e-12:
        raise ArithmeticError(g.min())
    args["shaft"] = np.max(abs(b @ w))
    args["bias"] = np.max(abs(u @ w))
    args["other"] = np.max(abs(w @ bank.cross))
    args["cost"] = noise * args["gain"] + B * args["shaft"] + mv * args["bias"]
    return args


def read_all(root):
    return {key: load(root, key) for key in SCANS}
