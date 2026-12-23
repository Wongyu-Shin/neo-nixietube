"""Validation of off-grid predictions used by the photo reader.
Each rectangular cell is divided along the main diagonal into six tetrahedra.
"""

import csv
from itertools import product
from multiprocessing import get_context
import argparse
import numpy as np
from .rail_cases import LAB, save, table
from .rail_water import sample

ORIGIN = np.array([20, 2.6, 100])
STEP = np.array([2, 0.1, 4])


def coord(row):
    return np.array([float(row[k]) for k in ("ul", "pitch", "angle")])


def dims(row):
    return np.array([float(row[k]) for k in ("length", "above")])


def project(grid, v):
    f = (v - ORIGIN) / STEP
    if np.any(f < -1e-9) or np.any(f > [8.0001, 2.0001, 5.0001]):
        raise ValueError(v)
    base = np.clip(np.floor(f + 1e-8).astype(int), 0, [7, 1, 4])
    delta = f - base
    seq = np.argsort(-delta)
    weight = -np.diff(np.r_[1.0, delta[seq], 0.0])
    result = weight[0] * grid[tuple(base)]
    for k, w in zip(seq, weight[1:]):
        base[k] += 1
        result = result + w * grid[tuple(base)]
    return result


def make(pool):
    rows = list(csv.DictReader((LAB / "metal-rail-water.csv").open()))
    grid = {
        tuple(np.rint((coord(row) - ORIGIN) / STEP).astype(int)): dims(row)
        for row in rows
        if row["sample"] == "grid"
    }
    assert len(grid) == 162
    other = pool.map(
        sample,
        list(
            product(
                [20.75, 23.5, 29.25, 34.4],
                [2.625, 2.685, 2.76],
                [101.0, 109.6, 116.25],
                ["test"],
            )
        ),
    )
    results = []
    for row in [r for r in rows if r["sample"] == "hold"] + other:
        v = coord(row)
        true = dims(row)
        fit = project(grid, v)
        results.append(
            dict(
                sample=row["sample"],
                ul=v[0],
                pitch=v[1],
                angle=v[2],
                length=true[0],
                above=true[1],
                estimatedLength=fit[0],
                estimatedAbove=fit[1],
                diffLength=fit[0] - true[0],
                diffAbove=fit[1] - true[1],
            )
        )
    table("interpolate", results)
    save("interpolate", results)
    print(
        "max length height error",
        np.max([[abs(r["diffLength"]), abs(r["diffAbove"])] for r in results], axis=0),
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--jobs", type=int, default=4)
    with get_context("spawn").Pool(parser.parse_args().jobs) as pool:
        make(pool)
