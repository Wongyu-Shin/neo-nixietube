"""Continuous loss-rate envelopes for synthetic or calibrated charge records.

For rate x=1/tau in [L,R] the concentration of a parcel of age a is
exp(-ax). The chord through the endpoints errs by <= (R-L)^2 a^2
exp(-aL)/8. Integrate this bound over each release interval, use a
sign-preserving relaxation of density at the endpoints, and bisect until
the outer envelope nearly matches extrema from feasible fixed rates.
This is a numerical enclosure subject to LP and floating-point tolerance.
"""

import argparse
from dataclasses import dataclass
from itertools import product
import json
from pathlib import Path
import numpy as np
from scipy.optimize import linprog
from .peel_inverse import APP, masks, decode, bounds, ingest, demo, ordinary
from .peel_read import matrix


@dataclass
class Interval:
    schedule: object
    radius: np.ndarray
    y: np.ndarray
    delta: float
    n: int

    def __post_init__(self):
        p = self.schedule
        if self.n not in (1, 2) or self.delta < 0 or not np.isfinite(self.delta):
            raise ValueError("One or two zones and nonnegative finite error required")
        if self.y.shape != p.c.shape or not np.all(np.isfinite(self.y)):
            raise ValueError("Invalid observations")
        if np.any(np.abs(p.c) < 1e-10) or p.c.shape[1] != 3:
            raise ValueError("Expect three nonzero couplings")
        self.age = p.time[:, None] - p.epoch
        self.arrived = self.age >= -1.0e-8
        self.age = np.maximum(self.age, 0)
        self.m = masks(self.radius, self.n)
        self.design = matrix(p.c, p.time)[:, :6].reshape(*p.c.shape, 6)
        self.coeff = np.roll(p.c, -1, axis=1)
        self.count = 0
        self.tested = {}
        self.dt = p.dtime[0]
        self.power = np.rint(self.age / self.dt).astype(int)
        if (
            not np.allclose(p.dtime, self.dt, rtol=0, atol=1e-8)
            or np.max(abs(self.age - self.power * self.dt)) > 1e-8
        ):
            raise ValueError(
                "The normalized clock requires equally spaced releases and integer delays"
            )

    def diff(self, z, absolute=False):
        c = self.schedule.c[:, :, None]
        d = self.coeff[:, :, None]
        if absolute:
            return (np.abs(d) * z + np.abs(c) * np.roll(z, -1, axis=1)) / (
                np.abs(c) + np.abs(d)
            )
        return (d * z - c * np.roll(z, -1, axis=1)) / (np.abs(c) + np.abs(d))

    def kernel(self, x):
        p = self.schedule
        u = p.dtime * x
        mean = 1 if x == 0 else -np.expm1(-u) / u
        weights = np.exp(-self.age * x) * mean * self.arrived
        return np.einsum("tj,tjk,zj->tkz", weights, p.deposited, self.m)

    def error(self, lower, r):
        p = self.schedule
        # Any age in [age,age+dtime] satisfies both inequalities at once.
        bound = (
            (r - lower) ** 2
            / 8
            * (self.age + p.dtime) ** 2
            * np.exp(-self.age * lower)
            * self.arrived
        )
        return np.einsum("tj,tjk,zj->tkz", bound, np.abs(p.deposited), self.m)

    def polynomial(self, q):
        # For equal time steps d, e^(-d/tau)=q. Factor the birth
        # average (1-q)/(-log q) into the common density.
        return np.einsum(
            "tj,tjk,zj->tkz",
            (q**self.power) * self.arrived,
            self.schedule.deposited,
            self.m,
        )

    def power_error(self, lower, r):
        n = self.power
        f = n * (n - 1) * r ** np.maximum(n - 2, 0)
        return ((r - lower) ** 2 / 8) * np.einsum(
            "tj,tjk,zj->tkz", f * self.arrived, np.abs(self.schedule.deposited), self.m
        )

    def outer(self, lower, r, poly=False, slack=2.0e-9):
        y = self.diff(self.y[:, :, None]).ravel()
        a = self.diff(self.design).reshape(-1, 6)
        kernel = self.polynomial if poly else self.kernel
        x = np.concatenate([kernel(lower), kernel(r)], axis=-1)
        z = self.diff(x).reshape(y.size, -1)
        err = self.diff(
            self.power_error(lower, r) if poly else self.error(lower, r), True
        ).reshape(y.size, -1)
        e = np.tile(err, (1, 2))
        b = np.r_[y + self.delta + slack, -y + self.delta + slack]
        limit = [(None, None)] * 6 + [(0, None)] * (self.n * 2)
        low, high = np.inf, -np.inf
        for s in product([-1, 1], repeat=self.n):
            sign = np.tile(s, 2)
            M = np.vstack([np.c_[a, z * sign - e], np.c_[-a, -z * sign - e]])
            vals = []
            for direction in (1, -1):
                obj = np.r_[np.zeros(6), direction * sign / self.n]
                # Near-opposed charge patterns are ill-conditioned for the
                # presolved dual simplex. Start with the original IPM problem.
                for method in ("highs-ipm", "highs"):
                    opt = linprog(
                        obj,
                        M,
                        b,
                        bounds=limit,
                        method=method,
                        options={
                            "presolve": method == "highs",
                            "primal_feasibility_tolerance": 1.0e-9,
                            "dual_feasibility_tolerance": 1.0e-9,
                        },
                    )
                    if opt.status in (0, 2, 3):
                        break
                if opt.status == 2:
                    if vals:
                        return -np.inf, np.inf
                    break
                if opt.status == 3:
                    vals.append(-np.inf)
                elif opt.success and np.max(M @ opt.x - b) < 1e-7:
                    vals.append(opt.fun)
                else:
                    # A failed optimization must never remove an interval.
                    vals.append(-np.inf)
            if vals:
                low = min(low, vals[0])
                high = max(high, -vals[1])
        self.count += 1
        return low, high

    def fixed(self, x):
        if x not in self.tested:
            rows = bounds(
                self.schedule,
                self.radius,
                self.y,
                [np.inf if x == 0 else 1 / x],
                self.delta,
                self.n,
            )
            self.tested[x] = (
                (rows[0]["low"], rows[0]["high"]) if rows else (np.inf, -np.inf)
            )
        return self.tested[x]

    def solve(self, eps=0.001, max_depth=24, rate=1.0, max_boxes=2000, all_rates=False):
        if rate <= 0 or not np.isfinite(rate) or eps <= 0 or not np.isfinite(eps):
            raise ValueError("Positive finite rate and tolerance required")
        self.count = 0
        lo, hi = np.inf, -np.inf
        left = right = None

        def check(x):
            nonlocal lo, hi, left, right
            lower, h = self.fixed(x)
            if lower < lo:
                lo, left = lower, x
            if h > hi:
                hi, right = h, x

        knots = np.r_[0.0, np.geomspace(rate / 320, rate, 17)]
        for x in knots:
            check(x)
        jobs = [(lower, r, 0, False) for lower, r in zip(knots[:-1], knots[1:])]
        tail = None
        if all_rates:
            # Strictly interior signed amplitudes remain feasible for
            # sufficiently small q>0 by continuity, with unbounded actual
            # density as the birth average goes to zero.
            if self.delta > 1e-7:
                a, b = self.outer(0.0, 0.0, True, slack=-1.0e-7)
                if np.isfinite([a, b]).all() and a < -1.0e-6 and b > 1.0e-6:
                    return dict(
                        low=None,
                        high=None,
                        left_rate=None,
                        right_rate=None,
                        outer_low=-np.inf,
                        outer_high=np.inf,
                        closed=True,
                        width=eps,
                        boxes=self.count,
                        checked=len(self.tested),
                        tail="both",
                        pieces=[],
                    )
            jobs.append((0.0, np.exp(-rate * self.dt), 0, True))
            tail = "bounded"

        def at(x):
            return -np.log(x) / self.dt if x > 0 else np.inf

        def undo(q):
            return -np.log(q) / (1 - q) if q > 0 else np.inf

        keep = []
        while jobs:
            lower, r, depth, poly = jobs.pop()
            a, b = self.outer(lower, r, poly=poly)
            if a > b:
                continue
            mid = (lower + r) / 2
            if poly:
                a = a * undo(lower if a < 0 else r)
                b = b * undo(lower if b > 0 else r)
                check(at(mid))
            else:
                check(mid)
            if (
                (a >= lo - eps and b <= hi + eps)
                or depth >= max_depth
                or self.count >= max_boxes
            ):
                keep.append((at(r), at(lower), a, b) if poly else (lower, r, a, b))
                continue
            jobs.extend([(lower, mid, depth + 1, poly), (mid, r, depth + 1, poly)])
        out_l = min((u[2] for u in keep), default=np.inf)
        out_h = max((u[3] for u in keep), default=-np.inf)
        if out_l > lo + 2.0e-7 or out_h < hi - 2.0e-7:
            raise ArithmeticError(
                "A sampled feasible density escaped the outer interval"
            )
        proven = not keep or (
            np.isfinite(lo) and out_l >= lo - eps and out_h <= hi + eps
        )
        return dict(
            low=lo if left is not None else None,
            high=hi if right is not None else None,
            left_rate=left,
            right_rate=right,
            outer_low=out_l if keep else None,
            outer_high=out_h if keep else None,
            closed=bool(proven),
            width=eps,
            boxes=self.count,
            checked=len(self.tested),
            tail=tail,
            pieces=keep,
        )


def load(name):
    return decode(json.loads((APP / "samples.json").read_text())[name])


def examples():
    from .peel_digest import save, table

    rows = []
    blocks = []
    for name in ["hold", "moving", "split", "compact"]:
        p, r = load(name)
        for n, level, reverse in [
            (1, 0.2, False),
            (1, 0.05, False),
            (1, 1, True),
            (2, 1, True),
        ]:
            y = demo(p, level, r=r, reverse=reverse)
            v = Interval(p, r, y, 0.005, n)
            near = v.solve()
            z = v.solve(all_rates=True)
            for lower, h, x, y in z.pop("pieces"):
                blocks.append(
                    dict(
                        name=name,
                        n=n,
                        density=level,
                        reversed=reverse,
                        rate_low=lower,
                        rate_high=h,
                        lower=x,
                        upper=y,
                    )
                )
            row = dict(
                name=name,
                n=n,
                density=level,
                reversed=reverse,
                slow_low=near["outer_low"],
                slow_high=near["outer_high"],
                **z,
            )
            print(
                name,
                n,
                level,
                z["boxes"],
                z["closed"],
                z["outer_low"],
                z["outer_high"],
                flush=True,
            )
            rows.append(row)
    table("continuous", rows)
    table("pieces", blocks)
    save("continuous", rows, 10)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("input", type=Path, nargs="?")
    ap.add_argument("--scenario", default="hold")
    ap.add_argument("--zones", type=int, choices=(1, 2), default=1)
    ap.add_argument("--error-fc", type=float, default=5.0)
    ap.add_argument("--epsilon", type=float, default=0.001)
    ap.add_argument("--rate", type=float, default=1.0)
    ap.add_argument(
        "--all-rates",
        action="store_true",
        help="Include arbitrarily short positive lifetimes",
    )
    args = ap.parse_args()
    if args.input:
        p, r = load(args.scenario)
        v = Interval(p, r, ingest(args.input, p), args.error_fc / 1000, args.zones)
        print(
            json.dumps(
                ordinary(
                    v.solve(args.epsilon, rate=args.rate, all_rates=args.all_rates)
                ),
                allow_nan=False,
            )
        )
    else:
        examples()
