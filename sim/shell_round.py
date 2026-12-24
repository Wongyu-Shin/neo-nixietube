"""Free translation as an alternative to deformation. Tabulate curved
optical guides for a range of minimum apertures and apparent scales.
Quantities are in object-space micrometres throughout."""

from concurrent.futures import ProcessPoolExecutor
from dataclasses import replace
from itertools import product
import json
import argparse
import numpy as np
from scipy.interpolate import CubicSpline
from .shell_files import APP, table, save
from .shell_sight import MAIN, BAND, POLS
from .shell_slit import field, image, entrance
from .shell_sections import SITES, FOCI, SETS

SCALES = (0.95, 1.0, 1.05)
X = sorted({s * i for s in SCALES for i in SITES})


def gaps():
    d = json.loads((APP / "shapes.json").read_text())
    return [
        16.0,
        18.0,
        20.0,
        21.0,
        42.0 - d["sheet100"]["depth"],
        24.0,
        26.0,
        28.0,
        30.0,
        32.0,
        34.0,
        35.0,
        42.0 - d["sheet60"]["depth"],
        38.0,
        40.0,
        42.0,
        44.0,
    ]


def sample(args):
    p, x = args
    start = entrance(p)
    a = json.loads((APP / "shapes.json").read_text())["sheet0"]["a"] * 1e3
    y = np.linspace(-465.0, 465.0, 481)
    base = a - np.sqrt(a * a - y * y - x * x)
    rows = []
    for h in gaps():
        curve = CubicSpline(y, base + h, extrapolate=False)
        A, info = field(p, curve, start)
        for stop in SETS:
            for focus in FOCI:
                z, u = image(p, A, stop, focus)
                loc = (z >= -85) & (z < 167)
                rows.append(
                    dict(
                        wave=p.wavelength,
                        pol=p.pol,
                        x=x,
                        h=h,
                        local=base[len(base) // 2] + h,
                        stop=stop,
                        focus=focus,
                        window=p.dz * u[loc].sum(),
                        total=p.dz * u.sum(),
                    )
                )
    return rows


def build(jobs):
    tasks = [
        (replace(MAIN, wavelength=w, pol=pol), x)
        for x, w, pol in product(X, BAND, POLS)
    ]
    rows = []
    with ProcessPoolExecutor(max_workers=jobs) as pool:
        for i, ret in enumerate(pool.map(sample, tasks)):
            rows.extend(ret)
            print(i + 1, len(tasks), len(rows), flush=True)
    table("round", rows)
    data = np.array([r["window"] for r in rows]).reshape(
        len(X), len(BAND), len(POLS), len(gaps()), len(SETS), len(FOCI)
    )
    combined = data.mean(axis=(1, 2)).transpose(2, 3, 1, 0)
    save(
        "round",
        dict(
            sites=SITES,
            x=X,
            h=gaps(),
            scales=SCALES,
            stops=SETS,
            focus=FOCI,
            cube=combined,
        ),
        9,
    )


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--jobs", type=int, default=2)
    build(p.parse_args().jobs)
