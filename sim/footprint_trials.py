"""Geometry sensitivities and labelling tests for the external divided screen."""

from __future__ import annotations
import argparse
from concurrent.futures import ProcessPoolExecutor
from dataclasses import replace
from itertools import product
from scipy.spatial import ConvexHull
import numpy as np

from .annular_pickup import Pickup, Drop, response, coefficients
from .bounce_sweep import SIZES
from .feedback_report import csvfile
from .pulse_report import write

NOMINAL = Pickup(2.4, 4.75)
BOARDS = {
    "nominal": NOMINAL,
    "small": Pickup(2.35, 4.70),
    "large": Pickup(2.45, 4.80),
    "wide": replace(NOMINAL, slot=0.25),
    "narrow": replace(NOMINAL, slot=0.15),
    "thin": replace(NOMINAL, board=0.7, eps=3.8),
    "thick": replace(NOMINAL, board=0.9, eps=4.8),
}
RADII = (1.51, 1.56, 1.61)
FRACTIONS = (0.0, 0.85, 1.4 / 1.56, 0.95)
OFFSETS = (0.0, 0.125, 0.25, 0.5, 0.75, 1.0)
TERMINALS = ("center", "annulus", "sleeve")


def choose(task):
    a, b = task
    c = Pickup(a, b)
    v = response(c.mesh(h=0.17), 0.0, 0)
    u, w = v.read(), v.read(inner=1.4)
    k = (u[0] + w[0]) / (u[1] + w[1])
    margin = 40 * (u[0] - k * u[1]) / (1.0 + k)
    return dict(first=a, outer=b, scale=k, margin_pC=margin)


def args():
    for s in SIZES:
        for kind in ("design", "verify"):
            yield "nominal", s, kind
    for key in BOARDS:
        if key != "nominal":
            for s in SIZES:
                yield key, s, "fabrication"


def shots(task, levels=0):
    name, size, group = task
    board = BOARDS[name]
    if group == "verify":
        dz = (1.95, 2.016, 2.05)
        shape = (0.75, 0.9, 1.1, 1.25)
        xs = (0.0, 0.125, 0.25, 0.5, 0.75, 1.0)
        h, modes, flip = 0.135, 3, True
    else:
        dz = (1.95, 2.0, 2.05)
        shape = (0.75, 1.0, 1.25)
        xs = (0.0, 0.25, 0.5, 1.0)
        h, modes, flip = 0.18, 2, False
    out = []
    for d, t in product(dz, shape):
        mesh = board.mesh(Drop(d, t, size), h, flip)
        if levels:
            from .annular_route import slots

            slots(mesh, board, levels)
        for x in xs:
            w = response(mesh, x, modes)
            # Average induction over translated disks and rings, with an
            # arbitrary relative angle between drop and print displacements.
            masks = list(product(RADII, FRACTIONS, OFFSETS))
            weights = np.stack(
                [coefficients(modes, tuple(mesh.r), r, r * f, y) for r, f, y in masks]
            )
            z = np.einsum("kij,ijn->kin", weights, w.plate)
            z[:, 0, :] -= w.metal
            z[:, :, 2] *= -1
            ymin = z[:, 0, :] - np.abs(z[:, 1:, :]).sum(1)
            ymax = z[:, 0, :] + np.abs(z[:, 1:, :]).sum(1)
            # For a fixed old print the radial position is shared across
            # the two frames. Bound the angular modes independently.
            variation = np.abs(w.plate[1:]).sum(axis=0)
            out.append(
                dict(
                    d=d,
                    stretch=t,
                    x=x,
                    metal=w.metal,
                    cap=w.cap,
                    floor=w.plate[0],
                    wiggle=variation,
                    low=ymin,
                    high=ymax,
                )
            )
    return out


def envelope(scenes, shift, wide):
    masks = np.asarray(list(product(RADII, FRACTIONS, OFFSETS)))
    g = masks[:, 1]
    valid = masks[:, 2] <= shift
    if not wide:
        valid &= (masks[:, 0] == 1.56) & ((g == 0.0) | (g == FRACTIONS[2]))
    blocks = []
    paired = [[], []]
    for group in scenes:
        group = [r for r in group if r["x"] <= shift]

        def stack(k):
            return np.stack([r[k] for r in group])

        v = stack("metal")
        residual = stack("wiggle")
        floor = stack("floor")
        low = stack("low")
        high = stack("high")
        codes = {}
        for family, mask in (("disk", g == 0.0), ("ring", g > 0.0)):
            ids = valid & mask
            codes[family + "Lo"] = low[:, ids].min((0, 1))
            codes[family + "Hi"] = high[:, ids].max((0, 1))
        x = valid & (g == 0.0)
        y = valid & (g > 0.0)
        paired[0].append(np.stack([low[:, x, 0].ravel(), high[:, x, 1].ravel()], 1))
        paired[1].append(np.stack([high[:, y, 0].ravel(), low[:, y, 1].ravel()], 1))
        blocks.append(
            dict(
                approach=np.ptp(v, axis=0),
                memory=((floor + residual).max(0) - (floor - residual).min(0)).max(0),
                offset=np.ptp(stack("cap"), axis=0).sum(1),
                **codes,
            )
        )
    summary = {
        k: (np.min if k.endswith("Lo") else np.max)(np.stack([b[k] for b in blocks]), 0)
        for k in blocks[0]
    }
    for key, rows in zip(("diskJoint", "ringJoint"), paired):
        a = np.vstack(rows)
        if np.min(a) <= 0.0:
            raise ArithmeticError("nonpositive response")
        summary[key] = a[ConvexHull(a).vertices].copy()
    return summary


def criterion(b, cal=0.005, old=1.0, prior=0.12, bias=0.001, noise=0.010):
    # Weights (1,-k)/(1+k). All admissible readings have positive nominal
    # channel gains. Equalizing the worst margins maximizes their minimum.
    error = (b["memory"] * old + b["approach"] * prior + b["offset"] * bias) * (
        1 + cal
    ) + noise
    a = b["diskLo"][0] * (1 - cal)
    c = b["diskHi"][1] * (1 + cal)
    d = b["ringHi"][0] * (1 + cal)
    f = b["ringLo"][1] * (1 - cal)
    naive = (a + d) / (c + f)
    separated = (a - naive * c) / (1 + naive)
    x, y = b["diskJoint"].T
    z, w = b["ringJoint"].T
    left, right = 0.0, 2.0
    for _ in range(56):
        k = (left + right) * 0.5
        low = (x * (1 - cal) - k * y * (1 + cal)).min()
        high = (k * w * (1 - cal) - z * (1 + cal)).min()
        if low > high:
            left = k
        else:
            right = k
    slope = min(low, high) / (1 + k)
    worst = (error[0] + k * error[1]) / (1 + k)
    return dict(
        scale=k,
        independent=separated,
        margin=slope,
        error=worst,
        minQ=worst / slope if slope > 0 else None,
    )


def screen(jobs):
    pairings = [
        (a, b)
        for a, b in product(
            (1.25, 1.75, 2.15, 2.4, 2.6, 3.0, 3.5, 4.0), (3.5, 4.1, 4.5, 4.75)
        )
        if a + 0.29 < b
    ]
    groups = {"nominal": [], "verify": [], "all": []}
    table = []
    count = 0
    with ProcessPoolExecutor(max_workers=jobs) as pool:
        options = list(pool.map(choose, pairings))
        leader = max(options, key=lambda v: v["margin_pC"])
        if leader["first"] != NOMINAL.first or leader["outer"] != NOMINAL.outer:
            raise ArithmeticError("geometry selection")
        for key, frames in zip(args(), pool.map(shots, args())):
            name, size, group = key
            print(name, size, group, len(frames), flush=True)
            count += len(frames)
            groups.setdefault(name, []).append(frames)
            groups["all"].append(frames)
            if group == "verify":
                groups["verify"].append(frames)
            for r in frames:
                k = OFFSETS.index(0.0)
                row = dict(
                    board=name,
                    grid=group,
                    size=size,
                    d=r["d"],
                    stretch=r["stretch"],
                    shift=r["x"],
                )
                for typ, j in (
                    ("disk", k + len(FRACTIONS) * len(OFFSETS)),
                    ("ring", k + (len(FRACTIONS) + 2) * len(OFFSETS)),
                ):
                    for p, s in enumerate(TERMINALS):
                        row[typ + "_" + s] = r["low"][j, p]
                table.append(row)
    rows = []
    for (name, scenes), dx, wide in product(
        groups.items(), (0.0, 0.25, 0.5, 1.0), (False, True)
    ):
        b = envelope(scenes, dx, wide)
        rows.append(dict(board=name, dx=dx, wide=wide, **b, **criterion(b)))
    csvfile("footprint-choices", options)
    csvfile("footprint-poses", table)
    csvfile(
        "footprint-metrics",
        [
            {k: v for k, v in row.items() if not isinstance(v, np.ndarray)}
            | {
                key + "_" + s: v[i]
                for key, v in row.items()
                if isinstance(v, np.ndarray) and v.ndim == 1
                for i, s in enumerate(TERMINALS)
            }
            for row in rows
        ],
    )
    write("annular", dict(count=count, rows=rows, options=options))
    print("poses", count, "rows", len(rows))


if __name__ == "__main__":
    a = argparse.ArgumentParser()
    a.add_argument("--jobs", type=int, default=4)
    cfg = a.parse_args()
    screen(cfg.jobs)
