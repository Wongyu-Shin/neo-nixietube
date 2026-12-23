"""Report normal release time, skin shapes and convergence diagnostics."""

from __future__ import annotations
import argparse
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from .turn_rise import Release, Seat
from .turn_cap import cap_path, brenner, part
from .pulse_report import write
from .feedback_report import csvfile
from .distribution import PUBLIC


def last_cross(t, y, target):
    """First time after the final subthreshold sample, linearly interpolated."""
    i = np.where(y < target)[0]
    if not i.size:
        return float(t[0])
    k = i[-1]
    if k + 1 == len(t):
        return None
    return float(t[k] + (target - y[k]) * (t[k + 1] - t[k]) / (y[k + 1] - y[k]))


def summarize(series):
    t = np.array([v["t"] for v in series])

    def col(name):
        return np.array([v[name] for v in series])

    g = col("gap")
    change = 1000 * (col("cm") - series[0]["cm"])
    low = int(np.argmin(g))
    times = {"h" + str(i): last_cross(t, g, i) for i in (1, 5, 10, 50, 100)}
    return dict(
        count=len(t),
        start=g[0],
        core=series[0]["core"],
        r=series[0]["r"],
        minimum=g[low],
        when=t[low],
        lowR=series[low]["r"],
        lowMove=change[low],
        maxPull=max(col("suction")),
        peakT=t[col("suction").argmax()],
        maxU=max(col("speed")),
        error=max(abs(col("balance"))),
        closure=max(abs(col("closure"))),
        volume=max(abs(col("volume"))),
        cm10=last_cross(t, change, 10),
        cm100=last_cross(t, change, 100),
        cmAtEnd=change[-1],
        **times,
    )


def batch(job):
    name, config = job
    seat = Seat(t=config.get("t", 25), oil=config.get("oil", 10))
    n = config.get("n", 720)
    step = config.get("step", 0.015)
    setup = config.get("setup", 0.024)
    case = Release(
        seat,
        config.get("time", 28800.0),
        n=n,
        b=config.get("b"),
        setup=setup,
        L=19,
        N=37,
    )
    kwargs = {k: config[k] for k in ("model", "ramp", "factor") if k in config}
    rows = case.run(fraction=step, last=60.0, **kwargs)
    stats = summarize(rows)
    out = dict(
        name=name,
        n=n,
        b=case.f.b,
        dwell=case.dwell,
        oil=seat.oil,
        t=seat.t,
        mu=case.sc["mu"],
        step=step,
        setup=setup,
        resistance=kwargs.get("model", "sphere"),
        factor=kwargs.get("factor", 1),
        ramp=kwargs.get("ramp", 0),
        **stats,
    )
    print(
        name,
        len(rows),
        np.round([out["start"], out["minimum"], out["h100"] or -1, out["maxPull"]], 6),
        flush=True,
    )
    return out


def cases():
    return [
        *(
            ("radial" + str(n), dict(n=n, step=0.011))
            for n in (360, 720, 1080, 1440, 1800)
        ),
        ("short", dict(n=1440, step=0.0055, setup=0.012)),
        ("slow", dict(n=1440, step=0.022)),
        ("inner", dict(n=1080, b=0.66)),
        ("outer", dict(n=1080, b=0.805)),
        *(("rest" + str(t), dict(time=t)) for t in (1, 60, 600, 3600, 28800, 86400)),
        ("cool", dict(t=18)),
        ("warm", dict(t=30)),
        ("thin", dict(oil=1, n=1080, step=0.011)),
        *(("normal" + str(int(x * 100)), dict(factor=x)) for x in (0.5, 0.2)),
        ("ramp05", dict(ramp=0.5)),
        ("ramp2", dict(ramp=2.0)),
        *(
            ("drag" + str(i), dict(model=x))
            for i, x in enumerate((1.0, 8.75, 13.735, 25.0))
        ),
    ]


def sequence():
    case = Release(n=1440, L=19, N=37, setup=0.012)
    sc = case.sc
    mm = sc["a"] * 1000
    fs = []

    def snap(row, f, h, p):
        K, out, _, _, v, k, top, hb = f.cap.boundary(h, f.v)
        fs.append((h.copy(), p.copy(), f.cap.bo, v, k, top, hb))

    rows = case.run(fraction=0.007, monitor=snap)
    stats = summarize(rows)
    csvfile("turn-trace", rows)
    ts = np.array([a["t"] for a in rows])
    # Preserve fast opening near the end and the actual pressure and gap extrema.
    hi = ts[-1]
    samples = np.r_[
        np.arange(0.0, hi, 1 / 30),
        np.arange(hi - 0.12, hi, 0.002),
        hi,
        stats["when"],
        stats["cm100"],
        stats["peakT"],
    ]
    ids = np.unique([np.argmin(abs(ts - u)) for u in samples])
    error = []
    pictures = []
    moments = []
    full = []
    f = case.f
    for num, i in enumerate(ids):
        row = rows[i]
        h, p, bo, v, k, top, hb = fs[i]
        head = cap_path(bo, k, f.b, 257)
        r, z, _, vv, mom = head[-1]
        c = 0.75 * (top * vv - mom + 0.5 * f.b**2 * hb**2 - f.v @ (h * h)) * mm
        error.append([abs(v - vv), abs(c - row["cm"]), abs(z + hb - top) * mm])
        po = np.column_stack((head[::-1, 0], top - head[::-1, 1])) * mm
        po[-1, 0] = 0.0
        picture = np.vstack(
            ([0, h[0] * mm], np.column_stack((f.r[1::3], h[1::3])) * mm, po)
        )
        pictures.append(picture)
        moments.append(
            [
                row[k]
                for k in (
                    "t",
                    "gap",
                    "r",
                    "core",
                    "cm",
                    "apex",
                    "speed",
                    "suction",
                    "peak",
                    "lambdaOut",
                    "load",
                )
            ]
        )
        if num in (0, len(ids) - 1) or i in [
            np.argmin(abs(ts - u))
            for u in [
                stats["when"],
                stats["cm100"],
                stats["peakT"],
                3.0,
                4.0,
                5.0,
                5.5,
                5.59,
            ]
        ]:
            full.extend(
                dict(
                    id=num, t=row["t"], r=r * mm, gap=hh * mm * 1000, p=pp * sc["scale"]
                )
                for r, hh, pp in zip(f.r, h, p)
            )
    csvfile("turn-profile", full)
    history = np.array(pictures, dtype="<f4")
    history.tofile(PUBLIC.parent / "optics" / "turn.bin")
    # Volume of adjacent truncated cones gives a check on sampled meridians.
    a = history.astype(float)
    r1 = a[:, :-1, 0]
    r2 = a[:, 1:, 0]
    V = (
        (np.diff(a[:, :, 1], axis=1) * (r1 * r1 + r1 * r2 + r2 * r2)).sum(axis=1)
        / 4
        / mm**3
    )
    counts = dict(
        n=f.n,
        b=f.b,
        dr=mm * f.dr,
        width=history.shape[1],
        outlineError=max(abs(V - 1)),
        scale=sc,
    )
    return dict(**counts, reference=stats, series=moments, checks=np.max(error, axis=0))


def export(results):
    table = []
    for u in (0.5, 1, 2, 5, 10, 20, 50, 100, 200):
        h = u / 2000.0
        b = 0.7388216135387601
        total, inside = brenner(h), part(h, b)
        table.append(dict(gap=u, whole=total, local=inside, extra=total - inside))
    csvfile("turn-sphere", table)
    data = sequence()
    write("orbit-turn", dict(**data, drag=table, cases=results))
    print(
        "frames",
        len(data["series"]),
        data["reference"],
        data["checks"],
        data["outlineError"],
        flush=True,
    )


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--jobs", type=int, default=1)
    args = p.parse_args()
    with ProcessPoolExecutor(max_workers=args.jobs) as executor:
        results = list(executor.map(batch, cases()))
    csvfile("turn-cases", results)
    export(results)
