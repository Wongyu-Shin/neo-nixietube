"""Projection, hydrodynamic consistency and time-gate test for the 4 mm cell."""

import argparse
import csv
import json
from dataclasses import asdict
from pathlib import Path
import numpy as np
from .transit_forms import Drop
from .transit_stokes import Tank, exact_shell, stokes
from .transit_flow import snapshot
from .transit_run import BIN, LAB, WEB, Seat, describe, jobs, serial, history


def save(name, rows):
    with (LAB / f"metal-transit-{name}.csv").open("w", newline="") as f:
        table = csv.DictWriter(f, fieldnames=rows[0])
        table.writeheader()
        table.writerows(rows)


def shell():
    out = []
    for radius in (1.2, 2.0, 4.0, 10.0):
        for slip in (False, True):
            exact = exact_shell(radius, slip)
            for nr, nt in ((5, 12), (8, 24), (14, 72)):
                test = stokes(
                    Drop.sphere(2.25),
                    Tank(radius, spherical=True),
                    nr,
                    nt,
                    0.0,
                    slip=slip,
                    rigid=True,
                )
                out.append(
                    dict(
                        outer=radius,
                        mobile=int(slip),
                        nr=nr,
                        nt=nt,
                        exact=exact,
                        result=test["drag"],
                        residual=test["drag"] / exact - 1.0,
                        div=test["div"],
                        monopole=test["monopole"],
                    )
                )
    save("shell", out)
    return out


def gates(t, y):
    if np.min(np.diff(y)) <= 0 or y[0] >= 3 or y[-1] < 7:
        raise ValueError("silhouette must cross all three gates once")
    a, b, c = np.interp([3.0, 6.0, 7.0], y, t)
    return dict(y3=a, y6=b, y7=c, sweep=b - a, tail=c - b, ratio=(c - b) / (b - a))


def quotient(u, n):
    return u / np.sqrt(n * n + (n * n - 1) * u * u)


def rise(u, depth=7.0):
    return 146 * u + 2 * quotient(u, 1.515) + depth * quotient(u, 1.403)


def slope(h, depth):
    # Invert the monotone chief-ray map (Snell and straight flight).
    t = h / (146 + 2 / 1.515 + depth / 1.403)
    for _ in range(3):
        t += (h - rise(t, depth)) / 153.0
    if np.max(abs(h - rise(t, depth))) > 1.0e-9:
        raise ArithmeticError("projection")
    return t


def optical():
    """The extremal heights lie on the nearest/farthest meridians by symmetry."""
    poses = json.loads((WEB / "transit-poses.json").read_text())
    frames = np.fromfile(BIN / "transit.bin", "<f4").reshape(
        -1, poses["held"]["width"], 2
    )
    out = []
    rows = []
    for k, y in poses.items():
        t, centre, up, lo, mid, _, _ = np.array(y["series"]).T
        nz = len(t)
        r, z = frames[:nz].astype(float).transpose(2, 0, 1)
        frames = frames[nz:]
        v0 = slope(z - 4.5, 7 - r)
        v1 = slope(z - 4.5, 7 + r)
        low = np.minimum(v0.min(axis=1), v1.min(axis=1))
        high = np.maximum(v0.max(axis=1), v1.max(axis=1))
        m = (low + high) / 2
        projected = 4.5 + (rise(low) + rise(high)) / 2
        naive = 4.5 + 146 * m
        reference = 4.5 + 155 * m
        for i in range(nz):
            rows.append(
                dict(
                    model=k,
                    ms=t[i],
                    centre=centre[i],
                    upper_mm=up[i],
                    lower_mm=lo[i],
                    mid=mid[i],
                    topSlope=low[i],
                    bottomSlope=high[i],
                    byGlass=naive[i],
                    byCentre=reference[i],
                    bySnell=projected[i],
                )
            )
        for style, pos in (
            ("actual", mid),
            ("front", naive),
            ("bare", reference),
            ("snell", projected),
        ):
            out.append(
                dict(
                    model=k,
                    mode=style,
                    **gates(t / 1000, pos),
                    rms=np.sqrt(np.mean((pos - mid) ** 2)),
                    peak=np.max(abs(pos - mid)),
                )
            )
    if len(frames):
        raise ArithmeticError("profiles")
    save("rays", rows)
    return out


def fit():
    """Sensitivity of the top gap when a volume constraint is applied."""
    info, shapes = history()
    rows = []
    for i in (-1, -7):
        for n in (6, 14, 24, 30, 36, 40, 48, 64, 96):
            shape = shapes[i] / 2
            f = Drop.match(shape, n)
            x, y = (shape - [0, f.origin]).T
            r = np.hypot(x, y)
            gap = 2000 * f.interval()[0]
            rows.append(
                dict(
                    sample=i,
                    t=info[i][0],
                    n=n,
                    initial=info[i][1],
                    gap=gap,
                    cmChange=2000 * f.loads(0.0)["centre"] - 1000 * info[i][4],
                    radialError=2000 * np.max(abs(f.radial(y / r)[0] - r)),
                )
            )
    save("fit", rows)
    return rows


def process(folder):
    trials = []
    samples = []
    images = []
    pairs = []
    raw = []
    sc = Seat().scales()
    for key, test in jobs():
        source = json.loads((folder / (key + ".json")).read_text())
        if (
            source["test"] != asdict(test)
            or abs(source["bo"] - 1.5 * sc["load"]) > 1.0e-12
        ):
            raise ValueError("configuration changed " + key)
        total = describe(source)
        times = np.array(source["times"])
        mid = 4.5 + np.array([v["upper"] - v["lower"] for v in source["states"]])
        trials.append(
            dict(
                key=key,
                **source["test"],
                R_mm=source["radius"] * 2,
                startTime=source["seed"][0],
                gap_um=source["seed"][1],
                fit_um=2000 * source["error"] if source["error"] is not None else None,
                **total,
                **gates(times, mid),
            )
        )
        if not key.startswith("ref-"):
            continue
        for i, s in enumerate(source["states"]):
            samples.append(
                dict(
                    key=key,
                    t=times[i],
                    cm_mm=2 * s["centre"],
                    upper_um=2000 * s["upper"],
                    lower_um=2000 * s["lower"],
                    mid_mm=mid[i],
                    areaRatio=s["area"] / 2,
                    volumeRatio=s["volume"] * 1.5,
                    energy_uJ=s["energy"]
                    * 2
                    * np.pi
                    * sc["a"] ** 2
                    * Seat().gamma
                    * 1.0e6,
                )
            )
        for j, target in enumerate(
            [0, total["first"], total["centre"], total["last"], total["close"]]
        ):
            a = snapshot(source, target)
            for r, z, u, w in a["field"]:
                raw.append(
                    dict(
                        key=key,
                        view=j,
                        t=a["t"],
                        radius_mm=r,
                        z_mm=z,
                        outward_mm_s=u,
                        down_mm_s=w,
                    )
                )
            pairs.append(
                dict(
                    key=key,
                    view=j,
                    t=a["t"],
                    origin_mm=a["z"],
                    cm_mm=a["centre"],
                    oil_uL_s=a["oil"],
                    alloy_uL_s=a["metal"],
                    error=a["err"],
                )
            )
            images.append(dict(key=key, view=j, **a))
    save("cases", trials)
    save("path", samples)
    save("flux", pairs)
    save("oil", raw)
    print(
        len(trials), len(samples), len(raw), max(r["error"] for r in pairs), flush=True
    )
    summary = dict(
        trials=trials,
        fit=fit(),
        tests=shell(),
        scale=sc,
        projections=optical(),
        temps=[
            dict(t=t, **Seat(t=t).scales())
            for t in (18.0, 20.0, 22.0, 25.0, 27.0, 30.0)
        ],
    )
    for name, record in [("transit", summary), ("transit-flow", images)]:
        (WEB / (name + ".json")).write_text(
            json.dumps(record, default=serial, allow_nan=False, separators=(",", ":"))
            + "\n"
        )
    for row in summary["projections"]:
        print(
            row["model"],
            row["mode"],
            round(row["peak"], 6),
            round(row["ratio"], 6),
            flush=True,
        )


if __name__ == "__main__":
    arg = argparse.ArgumentParser()
    arg.add_argument("folder", type=Path)
    process(arg.parse_args().folder)
