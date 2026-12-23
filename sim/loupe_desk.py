"""Bench positions, footprint, transmission and reflection ghosts."""

from dataclasses import replace
from itertools import product
import json
import numpy as np

from .loupe_fold import Reflector, energy, rays
from .loupe_eye import AM
from .loupe_rays import angle
from .transit_run import WEB
from .loupe_grid import save
from .loupe_capacity import numbers

ANGLES = (46.0, 54.0, 60.0, 64.0, 66.0, 67.0, 68.0, 70.0, 74.0, 80.0, 90.0)
RATIOS = (10.0, 20.0, 30.0, 50.0, 100.0, 300.0, 1000.0)
ERRORS = (0.0, 2.0, 5.0, 8.0, 10.0, 15.0, 30.0, 45.0, 90.0)
SITES = [(d, 64, 0, 0) for d in [350, 450, 550]] + list(
    product((350, 450, 550), (60, 68), (-8, 8), (-6, 6))
)


def pool(m, sites=SITES):
    d, w, x, y = np.asarray(sites).T
    return rays(m, d, w, np.c_[x, y])


def score(m, ray, deg, ratio):
    front, primary, extra = ray
    a, b, c = [energy(r, m, deg, ratio) for r in ray]
    # Unpolarized radiance at the mirror. These compare the three ray
    # paths for the same object point. No total brightness calibration.
    ghost = a["power"] / b["power"]
    first = c["power"] / b["power"]
    ratio0 = a["raw"] / b["raw"]
    first0 = c["raw"] / b["raw"]
    center = 1
    return numbers(
        dict(
            angle=m.lift,
            deg=deg,
            ext=ratio,
            power=b["power"][center].mean(),
            power0=b["raw"][center].mean(),
            kept=(b["power"] / b["raw"]).min(),
            ghost=ghost[center].mean(),
            bare=ratio0[center].mean(),
            extra=first[center].mean(),
            extra0=first0[center].mean(),
            high=ghost.max(),
            peak=first.max(),
            second=(ghost + first).max(),
            high0=ratio0.max(),
            sum0=(ratio0 + first0).max(),
        )
    )


def positions(m, ray, sites=SITES):
    front, primary, extra = ray
    g = angle(front["slope"], primary["slope"]) * AM
    h = angle(primary["slope"], extra["slope"]) * AM
    result = []
    for k, (d, w, x, y) in enumerate(sites):
        u, z = m.seat(d)
        p = np.concatenate([r["footprint"][k].reshape(-1, 2) for r in ray[:2]])
        s = np.concatenate([r["sheet"][k].reshape(-1, 2) for r in ray[:2]])
        ok = all(r["resolved"][k].all() for r in ray)
        result.append(
            numbers(
                dict(
                    angle=m.lift,
                    D=d,
                    IPD=w,
                    X=x,
                    Y=y,
                    depth=u,
                    height=z,
                    n=m.index,
                    thickness=m.thick,
                    distance=m.distance,
                    sep=g[k].mean(),
                    separation=g[k].max(),
                    sep2=h[k].mean(),
                    mirrorX=2 * max(abs(p[:, 0])),
                    mirrorY=2 * max(abs(p[:, 1])),
                    sheetX=2 * max(abs(s[:, 0])),
                    sheetY=2 * max(abs(s[:, 1])),
                    rim=min(r["margin"][k].min() for r in ray[:2]),
                    port=min(r["port"][k].min() for r in ray[:2]),
                    residual=max(r["closure"][k].max() for r in ray),
                    miss=max(r["miss"][k].max() for r in ray),
                    solved=int(ok),
                )
            )
        )
    return result


def main():
    data = []
    pos = []
    values = []
    for a in ANGLES:
        m = Reflector(a)
        out = pool(m)
        sample = positions(m, out)
        pos.extend(sample)
        for ratio, deg in product(RATIOS, ERRORS):
            row = score(m, out, deg, ratio)
            data.append(row)
            if deg == 0 and ratio == 100:
                print(row, flush=True)
        s = sample[1]
        values.append(
            numbers(
                dict(
                    angle=a,
                    sep=s["sep"],
                    sep2=s["sep2"],
                    mirrorX=max(q["mirrorX"] for q in sample),
                    mirrorY=max(q["mirrorY"] for q in sample),
                    sheetX=max(q["sheetX"] for q in sample),
                    sheetY=max(q["sheetY"] for q in sample),
                    rim=min(q["rim"] for q in sample),
                    port=min(q["port"] for q in sample),
                )
            )
        )
    save("polar", data)
    save("seat", pos)
    assert all(t["solved"] and t["residual"] < 1.0e-6 for t in pos)
    family = []
    m = Reflector()
    for idx, t in product([1.47, 1.515, 1.58], [1.0, 2.0, 3.0, 4.0]):
        mm = replace(m, index=idx, thick=t)
        raw = pool(mm)
        anchor = positions(mm, raw)
        for R in [0.67, 0.88, 0.95]:
            v = score(replace(mm, reflectivity=R), raw, 0, 100.0)
            family.append(dict(n=idx, t=t, R=R, sep=anchor[1]["sep"], **v))
    save("substrate", family)
    web = dict(
        rows=[
            [
                r[k]
                for k in [
                    "angle",
                    "deg",
                    "ext",
                    "power",
                    "power0",
                    "kept",
                    "ghost",
                    "bare",
                    "extra",
                    "extra0",
                    "high",
                    "peak",
                    "second",
                    "high0",
                    "sum0",
                ]
            ]
            for r in data
        ],
        sites=values,
        glass=[[r["n"], r["t"], r["sep"], r["high"]] for r in family if r["R"] == 0.88],
        angles=ANGLES,
        ratios=RATIOS,
        turn=ERRORS,
    )
    (WEB / "loupe-fold.json").write_text(
        json.dumps(web, separators=(",", ":"), allow_nan=False) + "\n"
    )


if __name__ == "__main__":
    main()
