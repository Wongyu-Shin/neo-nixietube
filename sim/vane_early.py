"""Counterexample and correction for changing geometry during readout.

Compare the same ratios in the matched table. Validate each selected
clock with its own electrode geometry. Signals start at t=0 near the far wall.
"""

from __future__ import annotations
from dataclasses import replace
import json
from itertools import product
import numpy as np
from scipy.stats import qmc
from .vane_relax import certify, cost, READ
from .vane_motion import Drainage
from .vane_time import design, fixture, ERR, FILM, EXAMPLES, TIME, T
from .feedback_report import csvfile
from .pulse_report import write
from .distribution import WEB


def gains(A):
    yield A
    for a, b in product((-1, 1), repeat=2):
        yield A * np.tile([1 + a * ERR, 1 + b * ERR], len(TIME))[:, None]


def clock_config():
    yield 1.0, 1.0
    yield from product((0.95, 1.05), repeat=2)


def factory(key, gap, ratio):
    allstates = []
    for dx in (0.0, -0.01, 0.01):
        cell = design(key, 0.23)
        a = fixture(key, cell, gap + dx, 0.0)
        model = Drainage(a, ratio)
        if dx == 0.0:
            Y, err = model.run(0.0, TIME, extra=a.sources[:, 2:4])
            dry = Y[:, 2:-2]
            traces = Y[:, [0, 1, -2, -1, 2]]
            alias = a.sources[:, 2].sum()
            loc = a.g.r[:-1]
            ref = Y[:, :-2]
        for oil, glass in clock_config():
            for film in (0.0, FILM):
                A, err = model.run(0.0, TIME, oil=oil, glass=glass, film=film)
                if err > 1.0e-8:
                    raise ArithmeticError("metal loss")
                allstates.extend(gains(A))
        print("spacer", key, dx, flush=True)
    if not np.allclose(allstates[0], ref):
        raise ArithmeticError("reference")
    for dx in (0.0, -0.01, 0.01):
        cell = design(key, 0.23)
        a = fixture(key, cell, gap + dx, 0.0)
        model = Drainage(a, ratio)
        for start, slow in ((0.0, 0.80), (0.0, 1.2), (0.10, 0.80), (0.10, 1.2)):
            A, err = model.run(start, TIME, slow=slow)
            allstates.extend(gains(A))
    return allstates, dict(Y=traces, dry=dry, aliasTotal=alias, radius=loc)


def measure(key, gap, ratio, degree, previous):
    samples, result = factory(key, gap, ratio)
    ks = [previous]
    for j in (1, 2):
        k, limit = certify(samples, TIME, degree=j)
        assert abs(max(cost(k, s) for s in samples) - limit) < 1.0e-6
        ks.append(k)
    P = np.column_stack([(TIME / TIME[-1]) ** i for i in range(degree + 1)])
    Z = np.kron(np.eye(len(P)) - P @ np.linalg.pinv(P), np.eye(2))
    maximum = np.zeros(2 * len(TIME))
    for a in samples:
        H = Z @ a
        maximum = np.maximum(
            maximum,
            40 * abs(H[:, 0])
            + abs(H[:, 1])
            + np.max(abs(H[:, 2:]), axis=1)
            + READ * abs(Z).sum(axis=1),
        )
    summary = []
    for i, k in enumerate(ks):
        x = k @ result["Y"]
        summary.append(
            dict(
                i=i,
                k=k.tolist(),
                error=max(cost(k, v) for v in samples),
                read=READ * np.linalg.norm(k, 1),
                metal=x[0] * 40,
                ring=x[1],
                reference=cost(k, samples[0]),
                disk=x[3],
                dry=max(abs(k @ result["dry"])),
            )
        )
    print("weights", key, [q["error"] for q in summary], flush=True)
    return dict(
        **result,
        degree=degree,
        key=key,
        gap=gap,
        ratio=ratio,
        n=len(samples),
        summary=summary,
        fit=ks[degree],
        highpass=Z[::2, ::2],
        envelope=maximum,
    )


def validate(obj, n=6, *, seed=5309, observer=None):
    key, gap, ratio = [obj[k] for k in ("key", "gap", "ratio")]
    weights = [np.asarray(s["k"]) for s in obj["summary"]]
    out = []
    for i, u in enumerate(
        2 * qmc.Sobol(d=14, scramble=True, seed=seed).random_base2(n) - 1.0
    ):
        c = design(key, 0.285)
        first = np.array(c.ends)
        c = replace(
            c,
            thick=1.0 + 0.01 * u[6],
            oil=2.76 + 0.02 * u[7],
            glass=4.6 + 0.04 * u[8],
            ends=tuple(first + 0.015 * u[9 : 9 + len(first)]),
            reverse=bool(i % 2),
        )
        a = fixture(key, c, gap + 0.01 * u[2], 0.0)
        model = Drainage(a, ratio)
        start = (1.0 + u[12]) * 0.05
        slow = 1.0 + 0.2 * u[13]
        A, err = model.run(
            start,
            TIME,
            slow=slow,
            oil=1.0 + 0.05 * u[0],
            glass=1.0 + 0.05 * u[1],
            film=FILM * 0.5 * (u[5] + 1),
        )
        A = A * np.tile(1.0 + ERR * u[3:5], len(TIME))[:, None]
        if observer is not None:
            observer(A)
        corners = [cost(w, A) for w in weights]
        k = np.asarray(obj["fit"])
        row = dict(
            key=key,
            i=i,
            ratio=ratio,
            old=corners[0],
            line=corners[1],
            curve=corners[2],
            balance=err,
            metallic=40 * k @ A[:, 0],
            inside=k @ A[:, 1],
            dry=max(abs(k @ A[:, 2:])),
        )
        row.update({f"axis{j}": v for j, v in enumerate(u)})
        out.append(row)
        if i % 16 == 0:
            print("validation", key, i, flush=True)
    return out


def report():
    old = json.loads((WEB / "vane-time.json").read_text())["trained"]
    result = []
    allrows = []
    trace = []
    for i, args in enumerate(EXAMPLES):
        choice = measure(*args, np.asarray(old[i]["fit"]))
        hold = validate(choice)
        allrows += hold
        stats = []
        for method in ("old", "line", "curve"):
            v = np.array([row[method] for row in hold])
            stats.append(
                dict(
                    method=method,
                    n=len(v),
                    p95=np.quantile(v, 0.95),
                    worst=v.max(),
                    failed=(v >= 0.5).sum(),
                )
            )
        choice["check"] = stats
        result.append(choice)
        for j, t in enumerate(TIME):
            for q in (0, 1):
                h = j * 2 + q
                v = choice["Y"][h]
                trace.append(
                    dict(
                        key=args[0],
                        i=j,
                        channel=q,
                        time=t * T,
                        scaled=t,
                        k=choice["fit"][h],
                        m=v[0],
                        ring=v[1],
                        alias=v[2],
                        disk=v[3],
                        center=v[4],
                    )
                )
        print(args, stats, flush=True)
    matched = []
    for key, gap, _, _ in EXAMPLES:
        for ratio in (3.0, 5.0, 10.0, 20.0):
            cell = design(key, 0.23)
            model = Drainage(fixture(key, cell, gap, 0.0), ratio)
            B, err = model.run(0.0, TIME)
            for p in (1, 2):
                k, lim = certify([B], TIME, degree=p)
                matched.append(
                    dict(
                        key=key,
                        ratio=ratio,
                        degree=p,
                        cost=lim,
                        read=READ * np.linalg.norm(k, 1),
                    )
                )
    csvfile("vane-early-trace", trace)
    csvfile("vane-early-matched", matched)
    csvfile("vane-early-inputs", allrows)
    write("vane-early", dict(choices=result, matched=matched))


if __name__ == "__main__":
    report()
