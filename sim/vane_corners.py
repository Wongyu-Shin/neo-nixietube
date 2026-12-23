"""Stress the selected arrival filters at simultaneous tolerance limits.

All corner samples are deterministic. They do not bound the continuous
box. A local finite-difference prediction proposes adversarial signs;
the reported costs always use a fresh field solution at those signs.
"""

from __future__ import annotations
from concurrent.futures import ProcessPoolExecutor
from dataclasses import replace
import argparse
import json
import itertools

import numpy as np
from scipy.stats import qmc

from .vane_amp import SEC, LSB, clock
from .vane_relax import cost
from .vane_time import design, fixture, ERR, FILM, EXAMPLES, TIME
from .vane_early import factory
from .vane_motion import Drainage
from .vane_current import highest, solve
from .distribution import WEB
from .feedback_report import csvfile
from .pulse_report import write


def sample(arg):
    key, u, step, rev = arg
    u = np.asarray(u)
    ratio = EXAMPLES[0 if key == "dual" else 2][2]
    c = design(key, step)
    q = np.array(c.ends)
    c = replace(
        c,
        thick=1.0 + 0.01 * u[6],
        oil=2.76 + 0.02 * u[7],
        glass=4.6 + 0.04 * u[8],
        ends=tuple(q + 0.015 * u[9 : 9 + len(q)]),
        reverse=rev,
    )
    a = fixture(key, c, 0.30 + 0.01 * u[2], 0.0)
    d = Drainage(a, ratio)
    A, err = d.run(
        0.05 * (1.0 + u[12]),
        TIME,
        slow=1.0 + 0.2 * u[13],
        oil=1.0 + 0.05 * u[0],
        glass=1.0 + 0.05 * u[1],
        film=0.5 * FILM * (u[5] + 1.0),
    )
    if err > 1.0e-7:
        raise ArithmeticError("transfer")
    A = A * np.tile(1.0 + ERR * u[3:5], len(TIME))[:, None]
    return A, a.g.r[:-1]


def propose(group, k, count):
    # For each dry radius and sign combination, linearise the full
    # signed score at the box centre. Interpolation proposes signs only.
    def value(item):
        v, r = item
        z = k @ v[: len(k)]
        return np.r_[
            z[0] * 40, z[1] - 1, np.interp(np.arange(0.0, 12.0, 0.05), r, z[2:])
        ]

    base = value(group[0])
    hi = np.stack([value(x) for x in group[1:15]])
    lo = np.stack([value(x) for x in group[15:]])
    dx = (hi - lo) / 2
    ranks = {}
    for a, b, c in itertools.product((-1, 1), repeat=3):
        grad = (a * dx[:, 0] + b * dx[:, 1])[:, None] + c * dx[:, 2:]
        score = a * base[0] + b * base[1] + c * base[2:] + abs(grad).sum(axis=0)
        for i in np.argsort(-score)[:40]:
            x = tuple(np.where(grad[:, i] >= 0.0, 1.0, -1.0))
            ranks[x] = max(score[i], ranks.get(x, -np.inf))
    return sorted(ranks, key=ranks.get, reverse=True)[:count]


def candidates(obj, key):
    for n, c in (
        [(21, 10.0), (22, 10.0), (22, 22.0), (24, 22.0)]
        if key == "dual"
        else [(24, 22.0)]
    ):
        row = next(
            r
            for r in obj["grid"]
            if r["key"] == key and r["n"] == n and r["c"] == c and r["current"] == 0.02
        )
        yield n, c, row


def errors(k, n, c, states):
    p = clock(k.reshape(-1, 2), SEC[:n])
    return (
        np.array([cost(k, A[: len(k)], read=c * LSB) for A in states])
        + 0.00002 * p["area"]
    )


def points(pool, key, U, pitch=0.29, invert=False):
    seq = ((key, u, pitch, bool(i % 2) if invert else False) for i, u in enumerate(U))
    return list(pool.map(sample, seq))


def report(jobs=2):
    selected = json.loads((WEB / "vane-current.json").read_text())
    summary = []
    coef = []
    audit = []
    with ProcessPoolExecutor(jobs) as pool:
        for key, dx, ratio, _ in [EXAMPLES[0], EXAMPLES[2]]:
            base, _ = factory(key, dx, ratio)
            targets = list(candidates(selected, key))
            axes = np.vstack([np.zeros(14), np.eye(14), -np.eye(14)])
            axial = points(pool, key, axes)
            original = [np.asarray(r["k"]) for n, c, r in targets]
            predictions = set()
            for k in original:
                predictions.update(propose(axial, k, 12))
            cloud = qmc.Sobol(d=14, scramble=True, seed=37923).random_base2(6)
            training = sorted(
                predictions | set(map(tuple, np.where(cloud >= 0.5, 1.0, -1.0)))
            )
            print(key, "axial", len(axial), "corners", len(training), flush=True)
            train = points(pool, key, training, invert=True)
            B = base + [s[0] for s in axial + train]
            revised = []
            for n, c, r in targets:
                k, info = solve(B, SEC[:n], LSB * c, 0.02)
                revised.append(k)
                print(key, n, c, info, flush=True)
            fresh = set()
            for k in revised:
                fresh.update(propose(axial, k, 20))
            cloud = qmc.Sobol(d=14, scramble=True, seed=13951).random_base2(7)
            fresh.update(map(tuple, np.where(cloud >= 0.5, 1.0, -1.0)))
            hold = sorted(fresh - set(training))
            print(key, "unseen", len(hold), flush=True)
            ref = (
                qmc.Sobol(d=14, scramble=True, seed=61029).random_base2(7)[126] * 2.0
                - 1.0
            )
            trial = np.vstack([ref, np.tile(ref, (14, 1)) * (1.0 - np.eye(14))])
            Us = np.vstack([hold, trial])
            external = points(pool, key, hold, 0.245, True) + points(
                pool, key, trial, 0.285
            )
            C = [s[0] for s in external]
            V = highest(B + C)
            poolA = [s[0] for s in axial + train + external]
            labels = (
                ["axis"] * len(axial)
                + ["training"] * len(train)
                + ["test"] * len(hold)
                + ["probe"] * len(trial)
            )
            params = np.vstack([axes, training, Us])
            for j, (n, c, r) in enumerate(targets):
                for tag, k in [("old", original[j]), ("joint", revised[j])]:
                    bound = errors(k, n, c, B).max()
                    errs = errors(k, n, c, poolA)
                    t = errors(k, n, c, C[: len(hold)])
                    spot = errs[-len(trial) :]
                    worst = t.argmax()
                    summary.append(
                        dict(
                            key=key,
                            n=n,
                            c=c,
                            tag=tag,
                            fit=bound,
                            max=t.max(),
                            size=len(t),
                            count=len(B),
                            failed=sum(t >= 0.5),
                            peak=V[int(c == 22.0)][n - 1],
                            id=worst,
                            point=hold[worst],
                            original=spot[0],
                            minus=spot[1:],
                            k=k,
                        )
                    )
                    for h in range(n):
                        coef.append(
                            dict(
                                key=key,
                                n=n,
                                c=c,
                                tag=tag,
                                seconds=SEC[h],
                                R=k[2 * h],
                                Q=k[2 * h + 1],
                            )
                        )
                    for i, (u, err, label) in enumerate(zip(params, errs, labels)):
                        audit.append(
                            dict(
                                key=key,
                                n=n,
                                c=c,
                                tag=tag,
                                i=i,
                                group=label,
                                bound=err,
                                **{f"x{axis}": x for axis, x in enumerate(u)},
                            )
                        )
                    print(key, n, c, tag, bound, t.max(), sum(t >= 0.5), flush=True)
    write("vane-corners", dict(group=summary))
    csvfile("vane-corners", audit)
    csvfile("vane-corners-fit", coef)


if __name__ == "__main__":
    app = argparse.ArgumentParser()
    app.add_argument("--jobs", type=int, default=2)
    report(app.parse_args().jobs)
