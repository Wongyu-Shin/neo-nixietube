"""Oil films under a stationary drop. Build profiles, audit and test windows."""

from __future__ import annotations
from dataclasses import asdict, replace
import math
import numpy as np
from .orbit_rest import Seat, solve
from .orbit_cap import outer, limit
from .feedback_report import csvfile
from .pulse_report import write

TARGETS = (
    0.0,
    0.1,
    1.0,
    5.0,
    10.0,
    30.0,
    60.0,
    180.0,
    600.0,
    1800.0,
    3600.0,
    10800.0,
    28800.0,
    86400.0,
)
DETAILS = np.unique(np.r_[TARGETS, np.geomspace(0.01, 86400.0, 116)])
LEVELS = (10.0, 5.0, 2.0, 1.0, 0.5, 0.2, 0.1, 0.05)
REF = Seat()
CASES = [
    REF,
    replace(REF, mobile=True),
    replace(REF, t=18),
    replace(REF, t=30),
    replace(REF, gamma=0.3),
    replace(REF, gamma=0.68),
    replace(REF, oil=1),
    Seat(2.0, 10, 25.0, 0.52),
    Seat(2.0, 0, 20.0, 0.52),
    Seat(2.0, 0, 20.0, 0.52, True),
]


def crossing(path, value):
    """First sampled downward crossing interpolated in log time and gap."""
    for i, q in enumerate(path):
        if q["gap"] > value:
            continue
        if not i:
            return 0.0
        p = path[i - 1]
        if not p["time"]:
            return q["time"]
        return p["time"] * (q["time"] / p["time"]) ** (
            math.log(value / p["gap"]) / math.log(q["gap"] / p["gap"])
        )


def bands(r, h, level):
    """Intervals below a threshold for the piecewise-linear trace."""
    mask = h <= level
    ids = np.flatnonzero(mask[1:] != mask[:-1])
    crossings = r[ids] + (level - h[ids]) * (r[ids + 1] - r[ids]) / (
        h[ids + 1] - h[ids]
    )
    edges = [0.0] if mask[0] else []
    edges.extend(crossings)
    if mask[-1]:
        edges.append(r[-1])
    return np.array(edges).reshape(-1, 2)


def rigid(seat, h0, h1):
    # Small-gap Taylor drag for a constant sphere load with no slip.
    # If one wall is shear-free, its pressure mobility is four times as large.
    p = seat.scales()
    return p["a"] / p["speed"] * math.log(h0 / h1) / (4 if seat.mobile else 1)


def test():
    rows = []
    for label, kwargs in (
        ("240", dict(n=240, fraction=0.04)),
        ("480", dict(n=480, fraction=0.04)),
        ("720", dict(n=720, fraction=0.04)),
        ("1080", dict(n=1080, fraction=0.04)),
        ("1440", dict(n=1440, fraction=0.04)),
        ("f02", dict(n=720, fraction=0.02)),
        ("f01", dict(n=720, fraction=0.01)),
        ("repeat", dict(n=1080, fraction=0.015, catalog_size=49)),
        ("cap", dict(n=720, fraction=0.02, catalog_size=49)),
        ("small", dict(n=720, fraction=0.02, b=0.66)),
        ("large", dict(n=720, fraction=0.02, b=0.81)),
        ("round", dict(n=720, fraction=0.02, kappa=2.0)),
        ("shallow", dict(n=720, fraction=0.02, height=0.02)),
        ("deep", dict(n=720, fraction=0.02, height=0.09)),
        ("already", dict(n=720, fraction=0.02, core=0.79)),
    ):
        f, path = solve(REF, **kwargs, times=TARGETS)
        for q, h, p in path:
            rows.append(
                dict(
                    label=label,
                    n=f.n,
                    b=f.b,
                    fraction=kwargs["fraction"],
                    time=q["time"],
                    gap=q["gap"],
                    center=q["center"],
                    r=q["r"],
                    load=q["force"],
                    height=q.get("height"),
                    peak=q["peak"],
                    volumeError=q.get("volumeError"),
                )
            )
        print(label, rows[-2]["gap"], rows[-1]["gap"], flush=True)
    csvfile("orbit-rest-audit", rows)
    return rows


def run():
    data = []
    poses = []
    samples = []
    shapes = []
    goals = []
    for i, seat in enumerate(CASES):
        sc = seat.scales()
        length = sc["a"] * 1e3
        bo = 1.5 * sc["load"]
        stat = limit(bo)
        f, path = solve(seat, n=720, times=DETAILS, fraction=0.02)
        track = [q for q, h, p in path]
        print(
            i,
            seat,
            "1h/8h",
            [(q["gap"], q["center"]) for q in track if q["time"] in (3600.0, 28800.0)],
            flush=True,
        )
        sections = []
        for q, h, p in path:
            poses.append(dict(id=i, **asdict(seat), **q))
            if q["time"] not in TARGETS:
                continue
            K, u, _, _, v, top, z, H = f.cap.boundary(h, f.v)
            cap = outer(bo, top, f.b, samples=151)
            err = cap[-1, 3] - v
            press = abs(cap[-1, 0] * np.sin(cap[-1, 2]) - u)
            for j in range(f.n):
                if i < 2:
                    samples.append(
                        dict(
                            id=i,
                            t=q["time"],
                            r=f.r[j] * length,
                            h=h[j] * length * 1000,
                            p=p[j] * sc["scale"],
                        )
                    )
            for r, d, a, w in cap:
                if i == 0:
                    shapes.append(
                        dict(
                            t=q["time"],
                            r=r * length,
                            y=(z - d) * length,
                            theta=a,
                            volumeNorm=w,
                        )
                    )
            r0 = q["r"] / length
            # Preserve both edges of the neck even in the late-time display.
            near = np.where(abs(f.r - r0) < 0.035)[0]
            selected = np.unique(
                np.r_[np.arange(0, f.n, 14), near[::2], int(h.argmin()), f.n - 1]
            )
            entry = dict(
                bands=[bands(f.r * length, h * length * 1000, lvl) for lvl in LEVELS],
                t=q["time"],
                min=q["gap"],
                center=q["center"],
                r=q["r"],
                edge=H * length,
                height=q["height"],
                peak=q["peak"],
                capCheck=err,
                forceCheck=press,
                lower=np.round(
                    np.stack(
                        (
                            f.r[selected] * length,
                            h[selected] * 1000 * length,
                            p[selected] * sc["scale"],
                        ),
                        axis=1,
                    ),
                    5,
                ),
                upper=np.round(
                    np.stack(
                        (cap[::3, 0] * length, (z - cap[::3, 1]) * length), axis=1
                    ),
                    5,
                ),
            )
            sections.append(entry)
        times = []
        for value in LEVELS:
            when = crossing(track, value)
            fixed = rigid(seat, 0.05 * length * 1000, value)
            goals.append(
                dict(id=i, **asdict(seat), threshold=value, seconds=when, rigid=fixed)
            )
            times.append(dict(level=value, time=when, fixed=fixed))
        data.append(
            dict(
                id=i,
                **asdict(seat),
                **sc,
                b=f.b,
                bo=bo,
                limit=stat,
                profiles=sections,
                threshold=times,
                curve=[[q["time"], q["gap"], q["center"], q["r"]] for q in track],
            )
        )
    csvfile("orbit-rest", poses)
    csvfile("orbit-rest-film", samples)
    csvfile("orbit-rest-shape", shapes)
    csvfile("orbit-rest-levels", goals)
    audits = test()
    write("orbit-rest", dict(cases=data, audit=audits, levels=LEVELS, times=TARGETS))


if __name__ == "__main__":
    run()
