"""A three-position optical discriminator with a same-cell baseline.
Shift the sampling origin and magnification. Resolve independent illumination
cones and a second glass index. Units are micrometres and radians.
"""

from dataclasses import replace
from concurrent.futures import ProcessPoolExecutor
from functools import lru_cache
from itertools import product
import argparse
import numpy as np
from scipy.interpolate import CubicSpline
from .shell_files import table, save
from .shell_sight import MAIN, BAND, POLS
from .shell_sections import contour, SETS, FOCI
from .shell_slit import field, image, source
from .shell_contrast import samples

D = 18.5
POSITIONS = [0.0, D] + [D * j for j in range(18, 23)]
CONES = [0.003, 0.009, 0.018]
GAPS = [16.0, 21.0, 26.0, 32.0, 36.0, 42.0, 44.0]
NAMES = ["sphere" + str(int(h)) for h in GAPS] + ["sheet60", "sheet100"]
GLASS = [1.497, 1.523]


@lru_cache(maxsize=90)
def shape(name, x):
    if name.startswith("sheet"):
        return contour(name, x)
    gap = float(name[6:])
    y = np.linspace(-465.0, 465.0, 481)
    a = samples("shapes")["sheet0"]["a"] * 1000.0
    return CubicSpline(y, gap + a - np.sqrt(a * a - x * x - y * y), extrapolate=False)


@lru_cache(maxsize=8)
def beams(p, cones):
    # The field equation is linear. Propagate all launch directions together.
    from .shell_slit import glass_leg, admittance

    z = np.arange(0, p.high + p.dz * 0.5, p.dz)
    rays = np.hstack([source(replace(p, cone=c), z) for c in cones])
    g = admittance(p.glass, 1, p.pol)
    before, _ = glass_leg(p, rays, z, g, p.size - p.half)
    return z, before, g


def scan(params):
    index, w, pol, x = params
    cones = tuple(CONES) if index == GLASS[0] else (0.009,)
    p = replace(MAIN, wavelength=w, pol=pol, glass=index)
    start = beams(p, cones)
    values = []
    for name in NAMES:
        beam, log = field(p, shape(name, x), start)
        for na, f in product(SETS, FOCI):
            for c, b in zip(cones, np.hsplit(beam, len(cones)), strict=True):
                z, big = image(p, b, na, f)
                win = (z >= -85) & (z < 167)
                values.append(
                    dict(
                        glass=index,
                        cone=c,
                        wave=w,
                        pol=pol,
                        x=x,
                        name=name,
                        stop=na,
                        focus=f,
                        window=p.dz * big[win].sum(),
                        error=log["err"],
                    )
                )
    return values


def build(jobs):
    tasks = list(product(GLASS, BAND, POLS, POSITIONS))
    records = []
    with ProcessPoolExecutor(max_workers=jobs) as pool:
        for i, a in enumerate(pool.map(scan, tasks)):
            records.extend(a)
            print(i + 1, len(tasks), len(records), flush=True)
    table("channels", records)
    summarize()


def summarize():
    import csv
    from .shell_files import LAB

    data = {}
    with (LAB / "metal-shell-channels.csv").open() as stream:
        for row in csv.DictReader(stream):
            key = tuple(
                row[t] if t == "name" else float(row[t])
                for t in ["glass", "cone", "stop", "focus", "name", "x"]
            )
            data.setdefault(key, []).append(float(row["window"]))
    if len(data) != 4 * len(SETS) * len(FOCI) * len(NAMES) * len(POSITIONS):
        raise ValueError("Incomplete channels")
    assert all(len(v) == 6 for v in data.values())
    avg = {k: np.mean(v) for k, v in data.items()}
    round_data = samples("round")
    nominal = []
    samples_out = []
    for glass in GLASS:
        for c, stop, focus, scale in product(
            CONES if glass == GLASS[0] else [0.009], SETS, FOCI, [0.95, 1.0, 1.05]
        ):

            def pair(name, offset):
                left, a, b = [
                    avg[(glass, c, stop, focus, name, abs(round(q, 3)))]
                    for q in [370.0 * scale - offset, offset, 370.0 * scale + offset]
                ]
                return [left, a, b, (left + b) / 2 - a]

            for offset in [0.0, D]:
                base = pair("sphere42", offset)[-1]
                if base <= 0:
                    raise ArithmeticError("Missing reference contrast")
                for name in NAMES:
                    left, a, b, s = pair(name, offset)
                    if (
                        glass == 1.497
                        and c == 0.009
                        and not offset
                        and name.startswith("sphere")
                        and float(name[6:]) in round_data["h"]
                    ):
                        i, j, k, m = [
                            row.index(value)
                            for row, value in [
                                (round_data["stops"], stop),
                                (round_data["focus"], focus),
                                (round_data["h"], float(name[6:])),
                                (round_data["x"], round(370.0 * scale, 3)),
                            ]
                        ]
                        old = round_data["cube"][i][j][k]
                        nominal.extend([abs(old[0] - a), abs(old[m] - left)])
                    samples_out.append(
                        dict(
                            glass=glass,
                            cone=c,
                            stop=stop,
                            focus=focus,
                            scale=scale,
                            offset=offset,
                            name=name,
                            left=left,
                            mid=a,
                            right=b,
                            difference=s,
                            base=base,
                            ratio=s / base,
                        )
                    )
    print("shared sphere points", len(nominal), max(nominal))
    if max(nominal) > 1e-5:
        raise ArithmeticError("Shared sphere control changed")
    table("three", samples_out)
    save(
        "three",
        dict(
            cones=CONES,
            index=GLASS,
            names=NAMES,
            stations=POSITIONS,
            common=len(nominal),
            error=max(nominal),
            cases=samples_out,
        ),
        digits=10,
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--jobs", type=int, default=2)
    build(parser.parse_args().jobs)
