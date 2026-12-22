"""Bundle the paired motion and zero-signal exclusion experiments."""

from __future__ import annotations

from functools import lru_cache

import numpy as np

from .distribution import PUBLIC
from .feedback_report import csvfile
from .pulse_report import write
from .ratio_fit import common, design, read, run, Read, BIAS, WEIGHTS
from .ratio_records import panels
from .ratio import standard, matrix
from .rim_bounds import loading


def apply(d, v=0.2, weights=(1.0, 1.0, 1.0)):
    drive = np.asarray(weights)
    if drive.shape != (3,) or np.max(abs(drive)) > 1.00000001:
        raise ValueError("upper drive")
    x = [loading(d, 0, v * w, 3 + i, (0.1, 1, 5, 20, 100)) for i, w in enumerate(drive)]
    # Superpose three terminal potentials at zero net charge on the bridge.
    return dict(
        v=v,
        **{key: sum(u[key] for u in x) for key in x[0] if key not in ("volts", "bias")},
    )


def load_check():
    rows = []
    for level, depth in [(1.25, 8), (2.0, 9), (2.75, 10), (3.25, 11)]:
        d = matrix(standard(level), depth=depth)
        # Null the liquid potential at this equilibrium. Direct capacitive
        # paths through the gas and glass can remain.
        a = d.coupling[3:]
        bal = [-(a[1] + a[2]) / a[0], 1.0, 1.0]
        bal = bal / max(abs(np.array(bal)))
        for key, drive in [
            ("all", [1.0, 1.0, 1.0]),
            ("centre", [1.0, 0.0, 0.0]),
            ("neutral", bal),
        ]:
            pilot = apply(d, weights=drive)
            rows.append(
                dict(
                    level=level,
                    depth=depth,
                    cells=d.elements,
                    key=key,
                    R=drive[0],
                    Q=drive[1],
                    G=drive[2],
                    **pilot,
                )
            )
    csvfile("ratio-induced", rows)
    return rows


@lru_cache(maxsize=1)
def time_series():
    return read("frames")


def times(name="free", level=2.0, flip=0):
    line = time_series()
    data = line[
        (line["level"] == level) & (line["flip"] == flip) & (line["name"] == name)
    ]
    cap = common(data, "p")
    return [
        dict(
            age=int(z["age"]),
            x=z["x"],
            y=z["y"],
            dz=z["dz"],
            r=v[0],
            q=v[1],
            g=v[2],
            theta=z["theta"],
        )
        for z, v in zip(data, cap)
    ]


def export_table(t):
    r, q = common(t, "c")[:, :2].T
    a = np.column_stack(
        [
            t["idx"],
            r,
            q,
            t["alpha"],
            t["prior"],
            t["other"],
            t["pattern"],
            1000 * (t["old"] - t["r"]),
            *(t[f"i{k}"] for k in range(61)),
        ]
    )
    if (
        not np.isfinite(a).all()
        or len(np.unique(t["idx"])) != len(t)
        or np.min(np.diff(a[:, 8:])) < 0
    ):
        raise ValueError("pilot data")
    a.astype("<f8").tofile(PUBLIC.parent / "optics" / "ratio-load.bin")
    return dict(count=len(t), cols=a.shape[1])


def check(t, records):
    rows = []
    designs = [
        Read(),
        Read(window=0.10),
        Read(window=0.0),
        Read(err=0.5, gain=12.5),
        Read(sync=5.0),
        Read(tau=50.0),
        Read(tau=200.0),
        Read(bias=8.0),
        Read(qerr=0.1),
        Read(mv=1, gate=0.15),
    ]
    for name, signals in records.items():
        for j, v in enumerate(designs if name == "free" else designs[:1]):
            step_list = (
                (5, 10, 15, 20, 25, 50, 100) if not j or (v.window and j <= 2) else [10]
            )
            for step in step_list:
                parts = [p for p in signals if p["age"] % step == 0]
                u = np.array([p["age"] for p in parts])
                c = np.array([[p["r"], p["q"]] for p in parts])
                result = run(t, u, c, v)
                rows.append(dict(name=name, step=step, **vars(v), **result))
    csvfile("ratio-decision", rows)
    return rows


def report():
    coeff, audit = design()
    if max(row["high"] for row in audit) > BIAS:
        raise ArithmeticError("outside sampled pilot envelope")
    csvfile("ratio-fit", coeff)
    csvfile("ratio-audit", audit)
    records = {
        k: times(k) for k in ("free", "shift", "pin", "stop", "slow", "bow", "excess")
    }
    t = np.r_[read("load"), read("extrema")]
    meta = export_table(t)
    tests = check(t, records)
    rows = []
    s = time_series()
    for name in ["pin", "free"]:
        for a, flip in sorted(set(zip(s["level"], s["flip"]))):
            z = times(name, a, flip)
            p = z[0]
            for r in z:
                if r["age"] not in (10, 25, 100, 300):
                    continue
                change = (r["q"] - p["q"]) * 9 - (r["r"] - p["r"])
                rows.append(
                    dict(
                        name=name,
                        level=a,
                        flip=flip,
                        r=p["r"],
                        q=p["q"],
                        age=r["age"],
                        change=change,
                        proxy=208 * change / p["r"],
                    )
                )
    csvfile("ratio-mesh", rows)
    write("ratio-shapes", panels())
    write(
        "ratio",
        dict(
            meta=meta,
            weights=WEIGHTS,
            bias=BIAS,
            coeff=coeff,
            audit=audit,
            tests=tests,
            history=records,
            refine=rows,
            charge=load_check(),
        ),
    )


if __name__ == "__main__":
    report()
