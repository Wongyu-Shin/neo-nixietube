"""Freeze the published design. Recheck it against size-only, order-only,
and upright controls. No pressure, brightness or human factors in this file.
"""

from functools import lru_cache
from pathlib import Path
import csv
import sys
import numpy as np
from shapely import points, distance, LineString
from .choose import rotate, candidates, sample
from .compare import winners, engine, probe, views, summary
from .wire import D, PIN, active, geometry, inspect, standard
from .form import wind, waist, press
from . import PLANS, save


@lru_cache(maxsize=2)
def pool(tilt):
    return candidates(tilt)


def layout(key="tilt"):
    entry = winners()["tilt" if key == "flat" else key]
    order = list(map(int, entry["order"]))
    selected = [
        opts[int(entry["style" + str(j)])] for j, opts in enumerate(pool(key in ("tilt", "flat")))
    ]
    if key == "flat":
        selected = [
            (w, h, v, active(geometry(v)[0], h), active(geometry(v)[0]), 0.0) for w, h, v, *_ in selected
        ]
    return order, selected


def exact_front(selected, n=4096):
    # Orthographic, no yaw or pitch: only the subset in front matters.
    # Multiplicity of strokes doesn't count twice because blockers are ORed.
    blockers = []
    for j, (_, _, _, line, _, _) in enumerate(selected):
        p = points(sample(line, n))
        hits = np.array([distance(p, LineString(geom[4])) < D / 2 for geom in selected])
        hits[j] = False
        mask = 2 ** np.arange(10) @ hits
        counts = np.bincount(mask, minlength=1024)
        for k in range(10):
            idx = np.where((np.arange(1024) & (1 << k)) != 0)[0]
            counts[idx] += counts[idx ^ (1 << k)]
        blockers.append(counts[::-1])
    value = np.zeros(1024, int)
    order = [""] * 1024
    value[0] = n
    for mask in range(1, 1024):
        for j in range(10):
            bit = 1 << j
            if mask & bit:
                prev = mask ^ bit
                t = min(value[prev], blockers[j][prev])
                if t > value[mask] or not order[mask]:
                    value[mask] = t
                    order[mask] = order[prev] + str(j)
    return dict(order=order[-1], minimum=value[-1] / n, samples=n)


def scores(check):
    results = {}
    angles = views(0.5)
    with (PLANS / "views.csv").open("w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["family", "yaw_deg", "pitch_deg", "radius_mm", *range(10)])
        for key in ["serial", "order", "size", "flat", "tilt"]:
            order, selected = layout(key)
            data = probe(check, selected, order, angles, n=1536)
            s = summary(data)
            score = (data >= 0.2**2).mean(axis=2)
            a, d = np.unravel_index(np.argmin(score), score.shape)
            for r in [0.2, 0.32]:
                for (yaw, pitch), values in zip(angles, (data >= r**2).mean(axis=2)):
                    w.writerow([key, yaw, pitch, r, *values.round(6)])
            results[key] = dict(
                order=order,
                score=s,
                minimum=score.min(axis=0),
                center=score[len(score) // 2],
                worst=[*angles[a], int(d)],
                grid=np.rint(score.min(axis=1) * 1000).astype(int).tolist(),
                optimum=exact_front(selected) if key in ("tilt", "serial") else None,
            )
            print(key, order, s, results[key]["optimum"])
            del data
    return standard(results)


def jitter(check, runs=256):
    # Deterministic sensitivity cases, not a measured maker distribution.
    order, selected = layout()
    angles = views(3.0)
    rng = np.random.default_rng(7559)
    stats = []
    with (PLANS / "hand.csv").open("w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["translation_mm", "rotation_deg", "pitch_change_mm", "run", "front", "all", "mean"])
        for err, turn, zerr in [(0.0, 0.0, 0.0), (0.25, 0.5, 0.05), (0.5, 1, 0.1), (1, 2, 0.2)]:
            rows = []
            for k in range(runs if err else 1):
                item = []
                for a, b, v, p, q, t in selected:
                    dx, dy, angle = rng.uniform(-1, 1, 3) * [err, err, turn]
                    r = rotate(geometry(v)[0], t + angle) + [dx, dy]
                    item.append((a, b, v, rotate(p, angle) + [dx, dy], active(r), t + angle))
                depth = np.cumsum(np.r_[0.0, 2 + rng.uniform(-zerr, zerr, 9)])
                data = probe(check, item, order, angles, 384, depth)
                s = (data >= 0.2**2).mean(axis=2)
                row = [s[len(angles) // 2].min(), s.min(), s.mean()]
                w.writerow([err, turn, zerr, k, *np.round(row, 6)])
                rows.append(row)
            stats.append(
                dict(
                    mm=err,
                    degree=turn,
                    z=zerr,
                    n=len(rows),
                    ranges=np.quantile(rows, [0, 0.05, 0.5, 0.95, 1], axis=0),
                )
            )
    return standard(stats)


def write():
    order, selected = layout()
    rows = []
    with (PLANS / "wire.csv").open("w", newline="") as out:
        writer = csv.writer(out)
        writer.writerow(
            "digit,layer,lean_deg,step,peg_x_mm,peg_y_mm,bend_deg,straight_mm,from_mm,to_mm,cut_mm".split(
                ","
            )
        )
        for i, (w, h, v, p, q, t) in enumerate(selected):
            raw = waist(v, 0)["polygon"] if i == 8 else v
            initial = inspect(raw)
            assert initial["simple"] and min(initial["pegGap"], initial["clear"]) > 0.05
            moves = wind(raw, steps=720)
            assert min(z["clearance"] for z in moves) > 0
            L = initial["length"]
            for j, b in enumerate(initial["bends"], 1):
                writer.writerow(
                    [
                        i,
                        order.index(i) + 1,
                        t,
                        j,
                        *np.round([*b["pin"], b["angle"], b["run"], b["at"], b["through"], L], 5),
                    ]
                )
            r = geometry(v)[0]
            rows.append(
                dict(
                    w=w,
                    h=h,
                    tilt=t,
                    pegs=initial["bends"],
                    blank=initial["points"],
                    length=L,
                    tool=initial["pegGap"],
                    release=initial["clear"],
                    checks=moves,
                    points=rotate(r, t),
                    ink=p,
                    wire=q,
                    outline=v,
                )
            )
            print(i, "length", round(L, 2), "bends", len(initial["bends"]))
    v = selected[8][2]
    series = press(v)
    frames = []
    for t in np.linspace(0, 1, 31):
        shape = waist(v, t)
        line = geometry(shape["polygon"])[0]
        frames.append(dict(x=shape["outer"], line=line))
    save("fold", standard(dict(frames=frames)))
    press8 = dict(
        steps=series,
        posts=waist(v, 1)["inner"],
        direct=wind(v, steps=720),
        setup=waist(v, 0)["polygon"],
        collision=next(i + 1 for i, m in enumerate(wind(v)) if m["min"] < 0),
    )
    np.savetxt(
        PLANS / "press.csv",
        series,
        delimiter=",",
        header="fraction,feed_each_end_mm,driver_x_mm,waist_clear_mm,neutral_length_mm",
        comments="",
        fmt="%.8f",
    )
    save("wire", standard(dict(rows=rows, order=order, pin=PIN, diameter=D, press=press8)))
    print(sum(x["length"] for x in rows))


if __name__ == "__main__":
    write()
    check = engine(Path(sys.argv[1]))
    save("sight", dict(groups=scores(check), jitter=jitter(check)))
