"""Current-drift-aware linear minimax readout for the arrival experiment.

An arbitrary residual current bounded almost everywhere by D adds the
support function D sum(dt * abs(tail(k))) to the charge estimator.
Vary observation window, charge error and residual current independently.
"""

from __future__ import annotations
import numpy as np
from scipy.optimize import linprog

from .vane_amp import SEC, tail, clock, LSB
from .vane_early import factory
from .vane_time import EXAMPLES
from .vane_relax import cost
from .feedback_report import csvfile
from .pulse_report import write


def solve(states, t, sample=0.002, drift=0.02, degree=1):
    """drift in fA, sample in pC. Variables k+, k-, absolute tails, error."""
    t = np.asarray(t)
    if sample < 0 or drift < 0 or np.any(np.diff(t) <= 0):
        raise ValueError("bounds")
    n = len(t) * 2
    z = np.tile(np.eye(2), (len(t), 1))
    X = np.column_stack(
        [z * np.repeat((t / t[-1]) ** i, 2)[:, None] for i in range(degree + 1)]
        + [states[0][:n, :2]]
    )
    eq = np.column_stack([X.T, -X.T, np.zeros((X.shape[1], n - 1))])
    target = np.r_[np.zeros(X.shape[1] - 1), 1.0]
    U = np.kron(np.triu(np.ones((len(t) - 1, len(t))), k=1), np.eye(2))
    H = np.c_[U, -U]
    base = np.c_[np.r_[H, -H], -np.tile(np.eye(n - 2), (2, 1)), np.zeros(2 * n - 4)]
    rhs = np.zeros(2 * n - 4)
    fee = np.r_[np.full(2 * n, sample), np.repeat(np.diff(t), 2) * drift * 0.001, 1.0]
    cols = [s[:n] for s in states]

    def vertex(A, k):
        y = k @ A
        v = np.argmax(abs(y[2:])) + 2
        a = 1.0 if y[0] >= 0 else -1.0
        b = 1.0 if y[1] >= 1 else -1.0
        c = 1.0 if y[v] >= 0 else -1.0
        F = 40 * a * A[:, 0] + b * A[:, 1] + c * A[:, v]
        return float(F @ k - b), np.r_[F, -F, np.zeros(n - 2), -1.0], b

    pieces = [vertex(cols[0], np.zeros(n))[1:]]
    for i in range(150):
        rows, b = zip(*pieces)
        res = linprog(
            fee,
            A_ub=np.r_[base, np.asarray(rows)],
            b_ub=np.r_[rhs, np.asarray(b)],
            A_eq=eq,
            b_eq=target,
            method="highs",
            options={
                "primal_feasibility_tolerance": 1.0e-9,
                "dual_feasibility_tolerance": 1.0e-9,
            },
        )
        if not res.success:
            raise ArithmeticError(res.message)
        k = res.x[:n] - res.x[n : 2 * n]
        top = sorted((vertex(A, k) for A in cols), key=lambda x: -x[0])
        missing = [p[1:] for p in top[:10] if p[0] > res.x[-1] + 1.0e-7]
        if not missing:
            g = abs(k).sum() * sample
            d = (abs(U @ k) * np.repeat(np.diff(t), 2)).sum() * 0.001 * drift
            return k, dict(geometry=top[0][0], read=g, extra=d, bound=top[0][0] + g + d)
        pieces.extend(missing)
    raise ArithmeticError("max cuts")


def audit(k, t, states, sample, drift):
    h = tail(k.reshape(-1, 2))
    return max(
        cost(k, s[: len(k)], read=sample) for s in states
    ) + drift * 0.001 * np.sum(np.diff(t)[:, None] * abs(h))


def highest(states):
    """Conservative range for the held current experiment.
    With a leaky integrator compute exact affine coefficients, including
    worst absolute bias. A parallel conductance is set to 1/1000 TΩ.
    """
    from .vane_amp import transfer, BIAS

    values = []
    for c in CAPS:
        V, _ = transfer(SEC, c, 1000.0)
        p = np.zeros(len(V))
        for A in states:
            z = (V @ A.reshape(len(SEC), -1)).reshape(len(SEC), 2, -1)
            reach = (
                40 * abs(z[:, :, 0])
                + abs(z[:, :, 1])
                + np.max(abs(z[:, :, 2:]), axis=2)
            )
            p = np.maximum(p, reach.max(axis=1))
        values.append(np.maximum.accumulate(p + (BIAS + 0.0001) * abs(V @ SEC)))
    return values


CAPS = (10.0, 22.0)
DRIFT = (0.0, 0.01, 0.02, 0.05, 0.10, 0.2)
SIZES = range(18, 25)


def generate(key, base, other):
    peaks = highest(base + other)
    K = []
    tests = []
    rows = []
    for i, c in enumerate(CAPS):
        for drift in DRIFT:
            for n in SIZES:
                t = SEC[:n]
                k, info = solve(base, t, LSB * c, drift, 1)
                check = audit(k, t, base, LSB * c, drift)
                if abs(check - info["bound"]) > 2.0e-7:
                    raise ArithmeticError("verification")
                worst = [
                    cost(k, a[: 2 * n], read=LSB * c) + info["extra"] for a in other
                ]
                stats = clock(k.reshape(-1, 2), t)
                row = dict(
                    key=key,
                    n=n,
                    duration=t[-1],
                    c=c,
                    current=drift,
                    **info,
                    maximum=max(worst),
                    fail=sum(v >= 0.5 for v in worst),
                    index=np.argmax(worst),
                    peak=peaks[i][n - 1],
                    area=stats["area"],
                    white=stats["white"],
                    sine=stats["sine"],
                    norm=stats["norm"],
                )
                rows.append(row)
                tests.extend(
                    dict(key=key, n=n, c=c, current=drift, trial=j, bound=r)
                    for j, r in enumerate(worst)
                )
                K.extend(
                    dict(
                        key=key,
                        n=n,
                        c=c,
                        current=drift,
                        i=j,
                        seconds=t[j],
                        R=k[j * 2],
                        Q=k[j * 2 + 1],
                    )
                    for j in range(n)
                )
                row["k"] = k.tolist()
            print(key, c, drift, flush=True)
    return rows, tests, K


def report():
    import json
    from .distribution import WEB
    from .vane_early import validate

    obj = json.loads((WEB / "vane-early.json").read_text())["choices"]
    rows = []
    tests = []
    coef = []
    for idx in (0, 2):
        key, gap, ratio, _ = EXAMPLES[idx]
        base, _ = factory(key, gap, ratio)
        other = []
        validate(obj[idx], n=7, seed=61029, observer=other.append)
        a, b, c = generate(key, base, other)
        rows += a
        tests += b
        coef += c
    csvfile(
        "vane-current", [dict((k, v) for k, v in r.items() if k != "k") for r in rows]
    )
    csvfile("vane-current-hold", tests)
    csvfile("vane-current-fit", coef)
    write(
        "vane-current",
        dict(grid=rows, drift=DRIFT, caps=CAPS, sizes=list(SIZES), hold=len(other)),
    )


if __name__ == "__main__":
    report()
