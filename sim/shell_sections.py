"""Compare a loss of clearance caused by rigid displacement to an
electrical deformation with exactly the same minimum. Coordinates in µm."""

from dataclasses import replace
from functools import lru_cache
from concurrent.futures import ProcessPoolExecutor
import json
import argparse
import numpy as np
from scipy.interpolate import CubicSpline
from .shell_stress import basis
from .shell_slit import entrance, field, image
from .shell_sight import MAIN, POLS, BAND
from .shell_files import APP, table, save

SITES = (0, 100, 165, 235, 300, 370)
CASES = ("sheet0", "shift60", "sheet60", "shift100", "sheet100")
SETS = (0.025, 0.05, 0.08)
FOCI = (-900.0, 0.0, 900.0)


@lru_cache(maxsize=45)
def contour(name, x):
    s = json.loads((APP / "shapes.json").read_text())
    data = s[name.replace("shift", "sheet")]
    shift = -data["depth"] if name.startswith("shift") else 0.0
    if shift:
        data = s["sheet0"]
    spec = data["coeff"]
    # For each pair of transverse coordinates solve r = R(theta,azimuth)
    # at the lower face. Far from the equator this map is contractive.
    az = max(m for m, _, _ in spec)
    deg = max(ell for _, ell, _ in spec)
    a = data["a"] * 1e3
    y = np.linspace(-465.0, 465.0, 481)
    b = np.hypot(x, y)
    cos = np.cos(np.arange(az + 1)[:, None] * np.arctan2(y, x))
    radius = np.full_like(y, a)
    for _ in range(16):
        z = np.sqrt(1 - (b / radius) ** 2)
        p = basis(z, deg, az)
        r = a * sum(c * p[m, ell] * cos[m] for m, ell, c in spec)
        if max(abs(r - radius)) < 1.0e-9:
            break
        radius = r
    else:
        raise ArithmeticError("Profile intersection")
    h = a + data["gap"] * 1000 + shift - np.sqrt(r**2 - b * b)
    return CubicSpline(y, h, extrapolate=False)


def scan(args):
    p, xs, names = args
    start = entrance(p)
    rows = []
    for x in xs:
        for name in names:
            c = contour(name, x)
            beam, info = field(p, c, start)
            for na in SETS:
                for focus in FOCI:
                    z, v = image(p, beam, na, focus)
                    use = (z >= -85) & (z < 167)
                    rows.append(
                        dict(
                            polar=p.pol,
                            wave=p.wavelength,
                            case=name,
                            x=x,
                            h=float(c(0)),
                            slope=info["maxSlope"],
                            na=na,
                            focus=focus,
                            window=v[use].sum() * p.dz,
                            total=v.sum() * p.dz,
                        )
                    )
    return rows


def sweep(jobs):
    tasks = []
    for w in BAND:
        for pol in POLS:
            for sites in [SITES[:3], SITES[3:]]:
                tasks.append((replace(MAIN, wavelength=w, pol=pol), sites, CASES))
    with ProcessPoolExecutor(max_workers=jobs) as pool:
        raw = []
        for i, result in enumerate(pool.map(scan, tasks)):
            print(i, len(result), flush=True)
            raw.extend(result)
    table("cuts", raw)
    data = []
    for aperture in SETS:
        for focus in FOCI:
            for name in CASES:
                cases = []
                for x in SITES:
                    sub = [
                        v
                        for v in raw
                        if v["case"] == name
                        and v["x"] == x
                        and v["na"] == aperture
                        and v["focus"] == focus
                    ]
                    if len(sub) != len(BAND) * len(POLS):
                        raise ArithmeticError("Incomplete colours")
                    cases.append(
                        [
                            x,
                            sub[0]["h"],
                            np.mean([v["window"] for v in sub]),
                            np.mean([v["total"] for v in sub]),
                        ]
                    )
                data.append(dict(stop=aperture, focus=focus, case=name, profile=cases))
    save("cuts", dict(sites=SITES, names=CASES, rows=data, angles=SETS, focus=FOCI))


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--jobs", type=int, default=2)
    sweep(p.parse_args().jobs)
