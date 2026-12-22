"""Independent discrete check of the two finite-time measurement bounds.

Each LP variable is the initially present magnitude of a single decay.
The observation rows use 24-point Gauss quadrature, not the formula from
the browser.  No gallium measurements are inputs to this check.
"""

import csv
from pathlib import Path

import numpy as np
from scipy.optimize import linprog

ROOT = Path(__file__).resolve().parents[1]
NODES, WEIGHTS = np.polynomial.legendre.leggauss(24)


def averages(rates, t, w, d):
    sample = t + w * (NODES + 1) / 2
    unit = 0.5 * WEIGHTS @ np.exp(-np.outer(sample, rates))
    later = np.exp(-rates * d)
    return np.array([unit, unit * later, unit * later**2])


def envelope(rates, t, w, d, low, high):
    a, b, c = averages(rates, t, w, d)

    def extreme(v):
        opt = linprog(
            v,
            A_ub=[a, b, -a, -b],
            b_ub=[*high, *-low],
            method="highs",
            options={
                "dual_feasibility_tolerance": 1e-9,
                "primal_feasibility_tolerance": 1e-9,
            },
        )
        if not opt.success:
            raise ValueError(opt.message)
        return opt.fun

    q = np.ones_like(a)
    return dict(
        lp_min=extreme(q),
        lp_max=-extreme(-q),
        third_min=extreme(c),
        third_max=-extreme(-c),
    )


def cases(n=64):
    rng = np.random.default_rng(43601)
    yield (1, 0.25, 0.5, 0.25, np.array([12.0, 10.0]), np.array([12.0, 10.0]), None)
    yield (1, 0.25, 0.5, 0.25, np.array([11.8, 9.8]), np.array([12.2, 10.2]), None)
    yield (2, 0.25, 0.5, 0.25, np.zeros(2), np.ones(2), 0.0)
    yield (0.02, 0.05, 0.5, 0.25, np.zeros(2), np.ones(2), 0.0)
    for i in range(n):
        tau = 10 ** rng.uniform(-1.6, 1.2)
        t, d = tau * rng.uniform([0, 0.1], [5.0, 3.0])
        w = d * rng.uniform(0.1, 1)
        rates = rng.uniform(0.001, 0.999, 7) / tau
        total = rng.uniform(30, 240)
        values = averages(rates, t, w, d)[:2] @ (
            total * rng.dirichlet(np.ones(len(rates)))
        )
        offset = np.zeros(2) if i % 4 == 0 else values * rng.uniform(0.002, 0.19, 2)
        yield t, w, d, tau, values - offset, values + offset, total


def main():
    out = ROOT / "web/public/lab/metal-timing.csv"
    rows = []
    for i, (t, w, d, tau, low, high, total) in enumerate(cases()):
        for n in [129, 2049]:
            rates = np.linspace(0, 1 / tau, n)
            result = envelope(rates, t, w, d, low, high)
            rows.append(
                dict(
                    case=i,
                    rates=n,
                    start_ms=t,
                    width_ms=w,
                    period_ms=d,
                    tau_ms=tau,
                    first_low=low[0],
                    first_high=high[0],
                    second_low=low[1],
                    second_high=high[1],
                    synthetic_initial=total,
                    **result,
                )
            )
    with out.open("w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=list(rows[0]), lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)
    print(len(rows), "two-gate checks")


if __name__ == "__main__":
    main()
