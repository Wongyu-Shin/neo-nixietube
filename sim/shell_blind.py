"""Out-of-grid rigid objects and a repeat of deformed cuts on a finer wave grid."""

from concurrent.futures import ProcessPoolExecutor
from dataclasses import replace
from itertools import product
import argparse
import numpy as np
from scipy.interpolate import CubicSpline
from .shell_sections import SITES, FOCI, SETS, contour
from .shell_sight import MAIN, BAND, POLS
from .shell_contrast import fit, samples, rigid
from .shell_files import save, table
from .shell_slit import entrance, field, image

TRIALS = [
    (h, m)
    for h, m in product([17.125, 21.875, 26.8, 33.0, 37.17, 43.5], [1.0, 0.976, 1.024])
]
FINE = replace(MAIN, n=532, dy=0.090, dz=0.13, far_step=0.43)


def run(task):
    config, indices = task
    start = entrance(config)
    y = np.linspace(-465.0, 465.0, 481)
    a = samples("shapes")["sheet0"]["a"] * 1000
    rows = []
    for name, h, m in indices:
        for x in SITES:
            if name == "sphere":
                c = CubicSpline(
                    y, a - np.sqrt(a * a - y * y - (m * x) ** 2) + h, extrapolate=False
                )
            else:
                c = contour(name, x)
            beam, log = field(config, c, start)
            for stop, f in product(SETS, FOCI):
                z, u = image(config, beam, stop, f)
                value = config.dz * sum(u[(z >= -85.0) & (z < 167.0)])
                rows.append(
                    dict(
                        name=name,
                        h=h,
                        m=m,
                        x=x,
                        stop=stop,
                        focus=f,
                        wave=config.wavelength,
                        pol=config.pol,
                        window=value,
                        error=log["err"],
                    )
                )
    return rows


def build(jobs):
    tests = [("sphere", h, m) for h, m in TRIALS]
    fine = [
        ("sheet0", 42.0, 1.0),
        ("sheet60", 36.41245, 1.0),
        ("sheet100", 22.58044, 1.0),
    ]
    tasks = []
    for opts, rows in [(MAIN, tests), (FINE, fine)]:
        for i in range(0, len(rows), 2):
            for band, pol in product(BAND, POLS):
                tasks.append((replace(opts, wavelength=band, pol=pol), rows[i : i + 2]))
    records = []
    with ProcessPoolExecutor(max_workers=jobs) as pool:
        for i, r in enumerate(pool.map(run, tasks)):
            print(i + 1, len(tasks), len(records), flush=True)
            records.extend(r)
    table("holdout", records)
    lookup = {}
    for row in records:
        k = tuple(row[x] for x in ("name", "h", "m", "stop", "focus", "x"))
        lookup.setdefault(k, []).append(row["window"])
    a = samples("round")
    cuts = samples("cuts")["rows"]
    report = []
    for row, stop, f in product(tests + fine, SETS, FOCI):
        name, h, m = row
        y = np.array([np.mean(lookup[name, h, m, stop, f, x]) for x in SITES])
        exact = next(
            (
                np.array(v["profile"])[:, 2]
                for v in cuts
                if v["case"] == name and v["stop"] == stop and v["focus"] == f
            ),
            None,
        )
        drift = None if exact is None else max(abs(y - exact))
        for mode in ["set", "loose", "all"]:
            lib, _ = rigid(
                a,
                None if mode == "all" else stop,
                f if mode == "set" else None,
                mode != "set",
            )
            res = fit(lib, y, 0.02, 0.5)
            report.append(
                dict(
                    name=name,
                    h=h,
                    scale=m,
                    stop=stop,
                    focus=f,
                    mode=mode,
                    d=res["error"],
                    change=drift,
                    **{f"I{i}": v for i, v in enumerate(y)},
                )
            )
    table("blind", report)
    save("blind", report)


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--jobs", type=int, default=2)
    build(p.parse_args().jobs)
