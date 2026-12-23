"""Build the numerical supplements to the glass-peeling chapter.

Run python -m sim.peel_digest DIR after python -m sim.peel_sources DIR --download.
Inputs are verified publisher originals. No frame images are copied.
"""

import argparse
import csv
import json
from pathlib import Path

import numpy as np
from scipy.optimize import brentq

from .peel_sources import validate, dataset, source
from .peel_frames import (
    scale,
    side_series,
    marks,
    rolling,
    WINDOW,
    sweep,
    profile,
)
from .peel_depth import pair, depth_test
from .peel_read import history

BASE = Path(__file__).resolve().parents[1] / "web"
APP = BASE / "app/gallium/peel"
LAB = BASE / "public/lab"


def ordinary(x, digits=9):
    if isinstance(x, np.ndarray) and x.ndim == 0:
        return ordinary(x.item(), digits)
    if isinstance(x, (float, np.floating)):
        if np.isinf(x):
            return "infinite" if x > 0 else "-infinite"
        return round(float(x), digits)
    if isinstance(x, np.integer):
        return int(x)
    if isinstance(x, np.bool_):
        return bool(x)
    if isinstance(x, dict):
        return {k: ordinary(v, digits) for k, v in x.items()}
    if isinstance(x, (list, tuple, np.ndarray)):
        return [ordinary(v, digits) for v in x]
    return x


def save(name, obj, digits=8):
    APP.mkdir(parents=True, exist_ok=True)
    (APP / f"{name}.json").write_text(
        json.dumps(ordinary(obj, digits), separators=(",", ":"), allow_nan=False) + "\n"
    )


def table(name, rows):
    LAB.mkdir(parents=True, exist_ok=True)
    with open(LAB / f"metal-peel-{name}.csv", "w", newline="") as file:
        w = csv.DictWriter(file, fieldnames=list(rows[0]), lineterminator="\n")
        w.writeheader()
        for row in rows:
            w.writerow(ordinary(row, 11))


def limits(series):
    return np.percentile(series, [0, 5, 50, 95, 100])


def shapes(records):
    result = {}
    for r in records:
        p = r["p"]
        grid = np.linspace(p.z[0], p.z[-1], 97)
        # 1 um integer coordinates for the mesh. Analysis always uses full precision.
        radii = np.rint(np.interp(grid, p.z, p.r) * 1000).astype(int)
        shifts = np.rint(np.interp(grid, p.z, p.x) * 1000).astype(int)
        result[r["i"]] = dict(
            r=radii,
            x=shifts,
            height=p.z[-1],
            base=p.z[0],
            mid=(p.midpoint - records[0]["p"].midpoint) / scale(r["movie"]),
        )
    return result


def rates(rows, breaks):
    by_i = {r["i"]: r for r in rows}
    out = []
    for i, j in zip(breaks, breaks[1:]):
        a, b = by_i[i], by_i[j]
        dt = b["time"] - a["time"]
        out.append(
            dict(
                i=i,
                j=j,
                dt=dt,
                rod=(a["top"] - b["top"]) * 1e3 / (dt * scale(a["movie"])),
                front=(a["diameter"] - b["diameter"]) * 500 / dt,
                released=a["base"] - b["base"],
            )
        )
    return out


def depth(s):
    movie = s["movie"]
    u, v = (profile(s["shots"][i], movie) for i in WINDOW[movie])
    grid = depth_test(u, v)
    raw = sweep(movie, s["shots"])
    for r in grid:
        r["movie"] = movie
    q = brentq(lambda a: pair(u, v, 1.0, a, -a)["total"] - 1.0, -0.55, 0.55)
    report = dict(
        movie=movie,
        raw=limits([a["raw"] for a in raw]),
        normal=limits([a["constant"] for a in raw]),
        volume=limits([a["ratio_v"] for a in raw]),
        increase=sum(a["raw"] > 1 for a in raw),
        growing=sum(a["constant"] > 1 for a in raw),
        flip=q,
        depth=limits([a["total"] for a in grid]),
        top=limits([a["with_top"] for a in grid]),
        more=sum(a["total"] > 1 for a in grid),
        cap=sum(a["with_top"] > 1 for a in grid),
        base=pair(u, v),
    )
    return raw, grid, report


def micro(row):
    f = row["frames"]
    out = []
    for x in (715, 880, 900, 958, 1050):
        batch = [r for r in row["tracks"] if r["i"] == f[-1]["i"] and r["x"] == x]
        good = [r for r in batch if r["ncc"] >= 0.85]
        out.append(
            dict(
                x=x,
                dx=np.median([r["dx"] for r in good]) if good else None,
                n=len(good),
                scores=[r["ncc"] for r in batch],
            )
        )
    col = [r["column"] for r in row["tests"] if r["column"] is not None]
    return dict(
        movie=row["movie"],
        frames=f,
        tests=limits([r["dx"] for r in row["tests"]]),
        col=limits(col),
        lost=len(row["tests"]) - len(col),
        tracks=out,
    )


def strips(data):
    rows = []
    for i in range(120, 291):
        line = [r for r in data["rows"] if r["i"] == i]
        rows.append(
            dict(
                i=i, y=[r["y"] for r in line], w=[r["w"] for r in line], t=line[0]["t"]
            )
        )
    return dict(rows=rows, test=limits(data["speeds"]))


def movies(root):
    sides = [side_series(root, j) for j in (1, 2, 3)]
    for s in sides:
        print("Movie", s["movie"], len(s["rows"]), "profiles", flush=True)
    if [s["firstGap"] for s in sides] != [175, 275, 1545]:
        raise ArithmeticError("Review threshold crossings")
    held = sides[1]["rows"]
    if len(held) != 289:
        raise ArithmeticError("Check grip over Movie 2")
    bright = [
        dict(movie=3, i=r["i"], time=r["time"], p=r["bright"]) for r in sides[2]["rows"]
    ]
    from .peel_frames import measure

    table("bright", [dict(i=r["i"], **measure(r["p"])) for r in bright])
    save(
        "shapes",
        {str(s["movie"]): shapes(s["rows"]) for s in sides}
        | {"bright": shapes(bright)},
        6,
    )
    side = [
        {k: v for k, v in r.items() if k not in ("p", "bright")}
        for s in sides
        for r in s["rows"]
    ]
    table("side", side)
    table(
        "radius",
        [
            dict(movie=r["movie"], i=r["i"], z_mm=z, r_mm=y, shift_mm=x)
            for s in sides
            for r in s["rows"]
            for z, y, x in zip(r["p"].z, r["p"].r, r["p"].x)
        ],
    )
    info = [
        dict(
            movie=s["movie"],
            firstGap=s["firstGap"],
            lastSpan=s["lastSpan"],
            records=[r for r in side if r["movie"] == s["movie"]],
        )
        for s in sides
    ]
    save("motion", info, 6)
    stages = [
        rates(s["rows"], breaks)
        for s, breaks in zip(
            sides,
            (
                [130, 146, 164],
                [80, 125, 170, 215, 260, 274],
                [250, 475, 700, 925, 1150],
            ),
        )
    ]
    trials = [depth(s) for s in sides[1:]]
    table("sensitivity", trials[0][0] + trials[1][0])
    grid = trials[0][1] + trials[1][1]
    table("depth", grid)
    save("depth", grid, 7)
    detail = [marks(root, j) for j in (4, 5)]
    for key in ("tracks", "tests", "frames"):
        table("edge-" + key, detail[0][key] + detail[1][key])
    roller = rolling(root)
    table("belt", roller["rows"])
    table("belt-tests", roller["tests"])
    radius = validate(*dataset(source(root, "book")))
    table("bending", radius["rows"])
    h = history(held)
    save(
        "evidence",
        dict(
            angle=radius,
            stages=stages,
            sensitivity=[v[2] for v in trials],
            marks=[micro(z) for z in detail],
            belt=strips(roller),
            monotone=dict(
                correction=np.max(abs(np.pi * h.radius**2 - h.recorded)),
                count=np.sum(np.diff(h.recorded) > 0),
            ),
        ),
    )
    return held


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("directory", type=Path)
    movies(ap.parse_args().directory)
