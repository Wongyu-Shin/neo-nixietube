"""Measure the cost of a readout specification, with independent re-meshing.

Each design uses the 22 pF integrator. Magnitudes are requirements on
the digitised voltage at the reconstruction times, not ADC data-sheet
guarantees. The residual drift budget also covers integrator correction.
"""

from __future__ import annotations

import argparse
from concurrent.futures import ProcessPoolExecutor
import json

import numpy as np
from scipy.stats import qmc

from .vane_amp import SEC, clock, KT
from .vane_early import factory
from .vane_current import solve, audit, highest
from .vane_corners import points, propose
from .vane_relax import cost
from .distribution import WEB
from .feedback_report import csvfile
from .pulse_report import write


def study(pool):
    older = json.loads((WEB / "vane-corners.json").read_text())["group"]
    prev = [v for v in older if v["key"] == "dual"]
    ref = max(prev, key=lambda z: z["max"])["point"]
    base, _ = factory("dual", 0.30, 5.0)
    axes = np.vstack([np.zeros(14), np.eye(14), -np.eye(14)])
    probe = points(pool, "dual", axes, 0.265)
    raw = set()
    for k in prev:
        raw.update(propose(probe, np.asarray(k["k"]), 20))
    ran = np.random.default_rng(561744)
    raw.update(map(tuple, ran.choice([-1.0, 1.0], (160, 14))))
    raw.update(tuple(d["point"]) for d in prev)
    inputs = sorted(raw)
    print("development", len(inputs), flush=True)
    # Mix grid sizes independently of the ordering of the signs.
    ran.shuffle(inputs)
    m = len(inputs) // 2
    samples = points(pool, "dual", inputs[:m], 0.27, True) + points(
        pool, "dual", inputs[m:], 0.23, True
    )
    train = base + [a[0] for a in probe + samples]
    filters = []
    for count in (21, 22, 24):
        for uv in (62.5, 10.0):
            for current in (0.02, 0.05):
                k, info = solve(train, SEC[:count], 22.0 * uv * 1.0e-6, current)
                assert (
                    abs(
                        info["bound"]
                        - audit(k, SEC[:count], train, 22.0 * uv * 1.0e-6, current)
                    )
                    < 1.0e-6
                )
                filters.append((count, uv, current, k, info))
                print("filter", count, uv, current, round(info["bound"], 5), flush=True)
    # Fresh sign patterns and interior points plus targeted signs
    # from an independent grid, all verified with full solutions.
    testing = points(pool, "dual", axes, 0.22)
    extreme = set()
    for _, _, _, k, _ in filters:
        extreme.update(propose(testing, k, 24))
    extreme.update(map(tuple, ran.choice([-1.0, 1.0], (128, 14))))
    edge = sorted(extreme - raw)
    interior = 2 * qmc.Sobol(d=14, scramble=True, seed=50779).random_base2(7) - 1.0
    print("corners", len(edge), "interior", len(interior), flush=True)
    out = points(pool, "dual", edge, 0.215, True) + points(
        pool, "dual", interior, 0.225, True
    )
    # Keep fitted choices fixed while refining both diagonals of the
    # same old failing point. Do not train the filters on these meshes.
    detail = []
    for step in (0.31, 0.27, 0.23, 0.19, 0.155, 0.125):
        detail.extend(points(pool, "dual", [ref, ref], step, True))
    bench = [a[0] for a in out + detail]
    peaks = highest(train + bench)[1]
    combo = []
    coef = []
    metrics = []
    ids = list(range(len(edge) + len(interior)))
    points_used = []
    for label, arr in (
        ("design", inputs),
        ("vertex", edge),
        ("inside", interior),
        ("mesh", [ref]),
    ):
        for i, x in enumerate(arr):
            points_used.append(
                dict(set=label, i=i, **{f"u{j}": s for j, s in enumerate(x)})
            )
    for n, uv, drift, k, entry in filters:
        row = dict(n=n, uv=uv, current=drift)
        weights = clock(k.reshape(-1, 2), SEC[:n])
        score = np.array(
            [
                cost(k, A[: len(k)], read=22.0 * uv * 1.0e-6) + entry["extra"]
                for A in bench
            ]
        )
        E = score[: len(edge)]
        H = score[len(edge) : len(out)]
        Z = score[len(out) :]
        combo.append(
            dict(
                **row,
                **entry,
                k=k,
                peak=peaks[n - 1],
                vertex=E.max(),
                vertexBad=sum(E >= 0.5),
                inside=H.max(),
                insideBad=sum(H >= 0.5),
                index=E.argmax(),
                mesh=Z,
                area=weights["area"],
                white=weights["white"],
                thermal=np.sqrt(4 * KT * 1e9) * weights["white"],
            )
        )
        for h in range(n):
            coef.append(dict(**row, seconds=SEC[h], R=k[2 * h], Q=k[2 * h + 1]))
        for h in ids:
            metrics.append(dict(**row, i=h, limit=score[h]))
        print("point", row, entry["bound"], E.max(), H.max(), Z[-2:], flush=True)
    extra = []
    for d in prev:
        k = np.asarray(d["k"])
        extra.append(
            dict(
                n=d["n"],
                tag=d["tag"],
                c=d["c"],
                mesh=[
                    cost(k, A[: len(k)], read=d["c"] * 62.5e-6)
                    + 0.00002 * clock(k.reshape(-1, 2), SEC[: d["n"]])["area"]
                    for A in bench[-len(detail) :]
                ],
            )
        )
    csvfile("vane-window-inputs", points_used)
    csvfile("vane-window-fit", coef)
    csvfile("vane-window-hold", metrics)
    write(
        "vane-window",
        dict(
            tests=combo,
            early=extra,
            train=len(train),
            outside=len(edge),
            inside=len(interior),
            ref=ref,
            grid=[0.31, 0.27, 0.23, 0.19, 0.155, 0.125],
        ),
    )


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("--jobs", type=int, default=2)
    with ProcessPoolExecutor(cli.parse_args().jobs) as pool:
        study(pool)
