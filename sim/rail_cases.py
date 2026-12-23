"""Reference loading, shape and contact-angle datasets for the two rails."""

import argparse
import csv
import json
from itertools import product
from multiprocessing import get_context
from pathlib import Path
from copy import copy
import numpy as np

from .rail_cap import Tracks, GAMMA, RAD
from .rail_shape import measures, trace, footprint, validation
from .rail_law import reference, slide, pinned, peak, bound
from .rail_strength import stability, held
from .gallium import ANGLES, drop

WEB = Path(__file__).resolve().parents[1] / "web"
APP = WEB / "app/gallium/rail"
LAB = WEB / "public/lab"
MATS = ("af", "soda")


def save(file, records):
    APP.mkdir(parents=True, exist_ok=True)
    (APP / f"{file}.json").write_text(
        json.dumps(records, allow_nan=False, separators=(",", ":")) + "\n"
    )


def table(file, rows):
    LAB.mkdir(parents=True, exist_ok=True)
    with (LAB / f"metal-rail-{file}.csv").open("w", newline="") as f:
        out = csv.DictWriter(f, fieldnames=list(rows[0]), lineterminator="\n")
        out.writeheader()
        out.writerows(rows)


def record(g, z):
    d = g.audit(z)
    c = g.check(z)
    w = measures(g, z)
    a = c["angles"]
    result = dict(
        pitch=g.p.pitch,
        angle=g.p.angle,
        dose=g.p.mass,
        n=g.N,
        m=g.M,
        bond=g.p.bond,
        comz=d["comz"],
        comy=d["comy"],
        free=d["free"],
        volume=d["vol"],
        solid=d["solid"],
        basePressure=g.p0 * g.p.gamma * 1000,
        origin=g.h,
        low=-peak(-a),
        high=peak(a),
        pressureZ=c["surface"][1],
        lineZ=c["line"][1],
        lineY=c["line"][0],
        forceError=np.linalg.norm(c["residual"]),
        kRms=c["Krms"],
        kMax=c["Kmax"],
        volumeError=d["volume_error"],
        stationarity=g.grad,
        dot=d["dot"],
        **w,
    )
    if (
        g.grad > 4e-5
        or d["dot"] < 0.25
        or w["clear"] < -0.0001
        or abs(d["volume_error"]) > 1e-5
        or np.linalg.norm(c["residual"]) > 0.005
        or not (0 < result["low"] <= result["high"] < 180)
    ):
        raise ArithmeticError(result)
    return result


def normal_case(k):
    kind, mg, pitch, n, m = k
    p = reference(kind, mass=mg / 1000, pitch=pitch)
    g = Tracks(p, 2 * n, 2 * m)
    z = g.solve(cycles=9)
    d = record(g, z)
    return dict(material=kind, **d, limit=bound(p, d["swept"], kind), shape=trace(g, z))


def planar(k):
    kind, mg = k
    return {key: v for key, v in drop(mg / 1000, kind).items() if key != "points"}


def branch(k):
    kind, pitch, delta, n, m = k
    mid = 1.41 - (pitch - 3.6) * 0.416 if kind == "af" else 1.31 - (pitch - 3.6) * 0.46
    h = mid + delta
    g, z = held(reference(kind, pitch=pitch), h, n, m)
    d = record(g, z)
    if abs(h - d["comz"]) > 1e-5:
        raise ArithmeticError(d)
    return dict(
        material=kind,
        height=h,
        offset=delta,
        load=g.G[2] / g.p.beta,
        **d,
        shape=trace(g, z),
    )


def inertia(k):
    kind, pitch, h, n, m = k
    g, z = held(reference(kind, pitch=pitch), h, n, m)
    d = record(g, z)
    v = stability(g)
    return dict(material=kind, height=h, load=g.G[2] / g.p.beta, **d, **v)


def stroke(k):
    kind, n, m = k
    p = reference(kind)
    base = Tracks(p, 2 * n, 2 * m)
    z0 = base.solve(cycles=9)
    rows = []
    for key in ("level", "onset", "linear", "round"):
        g = copy(base)
        if key == "level":
            z, alpha = z0, 0.0
        elif key == "onset":
            z, alpha = pinned(g, kind)
        else:
            z, alpha = slide(g, kind, None if key == "linear" else 0.3)
        d = record(g, z)
        c = g.check(z)["angles"]
        err = None if key == "onset" else abs(c - np.arccos(g.dc) / RAD).max()
        s = footprint(g, z, g.m)
        delta = abs(np.diff(np.cos(np.array(ANGLES[kind]) * RAD))[0])
        kforce = -d["lineY"] / (p.gamma * delta * d["swept"])
        rows.append(
            dict(
                material=kind,
                state=key,
                tilt=alpha,
                lawError=err,
                fraction=kforce,
                **d,
                border=np.column_stack((s, c)).round(6).tolist(),
                side=trace(g, z, 2)["side"],
            )
        )
    return rows


def peak_load(rows):
    loads = np.array([r["load"] for r in rows])
    heights = np.array([r["height"] for r in rows])
    i = int(loads.argmax())
    if i in (0, len(rows) - 1):
        raise ArithmeticError("peak outside sample")
    model = np.poly1d(np.polyfit(heights[i - 1 : i + 2], loads[i - 1 : i + 2], 2))
    h = model.deriv().r[0]
    ratio = model(h)
    return dict(
        material=rows[0]["material"],
        pitch=rows[0]["pitch"],
        height=h,
        maxLoad=ratio,
        maxForce=ratio * 0.22 * reference().gravity,
        low=ratio * (GAMMA - 0.0107) / GAMMA,
        high=ratio * (GAMMA + 0.0107) / GAMMA,
    )


def compact(row):
    return {k: v for k, v in row.items() if k not in ("border", "shape", "side")}


def make(pool):
    masses = (160, 220, 300)
    pitches = (2.5, 2.7, 2.8, 3.0, 3.2, 3.4)
    levels = pool.map(normal_case, list(product(MATS, masses, pitches, [13], [36])))
    table("level", list(map(compact, levels)))
    floor = pool.map(planar, list(product(MATS, masses)))
    table("flat", floor)
    save("level", dict(floor=floor, levels=levels))
    print("levels", len(levels), flush=True)
    grid = [(8, 20), (12, 32), (16, 56), (20, 80)]
    runs = pool.map(stroke, [(kind, *nm) for kind in MATS for nm in grid])
    shots = [i for rows in runs for i in rows]
    table("stroke", list(map(compact, shots)))
    selected = [r for r in shots if r["n"] == 20]
    table(
        "line",
        [
            dict(
                material=r["material"],
                state=r["state"],
                s_mm=arc,
                y_mm=y,
                angle_deg=theta,
            )
            for r in selected
            for arc, y, theta in r["border"]
        ],
    )
    g = Tracks(n=32, m=112)
    z = g.solve(cycles=9)
    tri = [validation(g, z, n, n * 4, n // 2) for n in (8, 24, 48, 96)]
    table("shell", tri)
    save("stroke", dict(states=selected, grid=list(map(compact, shots)), tri=tri))
    print("forces", len(shots), flush=True)
    pitches = (
        3.4,
        3.5,
        3.55,
        3.6,
        3.61,
        3.65,
        3.7,
        3.75,
        3.8,
        3.81,
        3.82,
        3.85,
        3.9,
        4.0,
    )
    sweep = pool.map(
        branch,
        list(
            product(
                MATS,
                pitches,
                [-0.18, -0.12, -0.06, -0.03, 0, 0.03, 0.06, 0.12, 0.18],
                [12],
                [32],
            )
        ),
    )
    table("height", list(map(compact, sweep)))
    peaks = [
        peak_load([d for d in sweep if d["material"] == k and d["pitch"] == p])
        for k, p in product(MATS, pitches)
    ]
    table("peak", peaks)
    print("branch", len(sweep), flush=True)
    checks = pool.map(
        inertia,
        [
            (kind, p, h, n, m)
            for (kind, p, h), (n, m) in product(
                [
                    ("af", 3.0, 2.07701),
                    ("af", 3.6, 1.55),
                    ("af", 3.6, 1.30),
                    ("af", 4.0, 1.4),
                    ("af", 4.0, 1.15),
                    ("soda", 3.0, 1.9336),
                    ("soda", 3.6, 1.45),
                    ("soda", 3.6, 1.2),
                ],
                [(8, 20), (12, 32)],
            )
        ],
    )
    table("modes", checks)
    save(
        "load",
        dict(
            peaks=peaks,
            checks=checks,
            branches=[d for d in sweep if d["pitch"] in (3.4, 3.6, 3.8, 4.0)],
        ),
    )
    print("modes", len(checks), flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--jobs", type=int, default=4)
    with get_context("spawn").Pool(parser.parse_args().jobs) as pool:
        make(pool)
