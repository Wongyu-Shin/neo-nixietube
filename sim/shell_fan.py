"""Check angular quadrature of the two symmetric edge samples and centre.
An 8-node launch can bias wide-cone ratios when the entrance is tall.
Use held-out heights and native unit magnification for this second grid.
"""

from concurrent.futures import ProcessPoolExecutor
from dataclasses import replace
from itertools import product
import argparse
import numpy as np
from .shell_files import save, table
from .shell_three import shape, MAIN, NAMES, SETS, FOCI, BAND, POLS, field, image
from .shell_slit import entrance

DENSITY = [(0.009, 16), (0.018, 24)]
EXTRA = ["sphere18", "sphere24", "sphere43.5"]
SIDES = [0.0, 370.0]


def scan(job):
    (cone, count), w, pol, x = job
    p = replace(MAIN, cone=cone, count=count, wavelength=w, pol=pol)
    start = entrance(p)
    rows = []
    for name in NAMES + EXTRA:
        wave, log = field(p, shape(name, x), start)
        for stop, focus in product(SETS, FOCI):
            z, img = image(p, wave, stop, focus)
            value = p.dz * img[(z >= -85.0) & (z < 167.0)].sum()
            rows.append(
                dict(
                    cone=cone,
                    count=count,
                    stop=stop,
                    focus=focus,
                    wave=w,
                    pol=pol,
                    x=x,
                    name=name,
                    value=value,
                    err=log["err"],
                )
            )
    return rows


def summary(rows):
    w = {}
    for row in rows:
        k = tuple(row[t] for t in ["cone", "stop", "focus", "name", "x"])
        w.setdefault(k, []).append(row["value"])
    if not all(len(t) == 6 for t in w.values()):
        raise ValueError("Missing spectral data")
    out = []
    for (cone, count), stop, focus in product(DENSITY, SETS, FOCI):

        def pick(name, x):
            return np.mean(w[cone, stop, focus, name, x])

        base = pick("sphere42", 370.0) - pick("sphere42", 0.0)
        if not base > 0:
            raise ValueError("Dark reference")
        for n in NAMES + EXTRA:
            a, b = [pick(n, x) for x in SIDES]
            out.append(
                dict(
                    cone=cone,
                    count=count,
                    stop=stop,
                    focus=focus,
                    name=n,
                    mid=a,
                    left=b,
                    right=b,
                    base=base,
                    difference=b - a,
                    ratio=(b - a) / base,
                )
            )
    return out


def build(jobs):
    tasks = list(product(DENSITY, BAND, POLS, SIDES))
    channels = []
    with ProcessPoolExecutor(max_workers=jobs) as pool:
        for i, s in enumerate(pool.map(scan, tasks)):
            channels += s
            print(i + 1, len(tasks), len(channels), flush=True)
    table("angular", channels)
    out = summary(channels)
    table("fan", out)
    save("fan", dict(cases=out), digits=10)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--jobs", type=int, default=2)
    build(parser.parse_args().jobs)
