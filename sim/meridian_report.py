"""Summarise sector transport, 3p locations and feedback without assuming a measured yield."""

from __future__ import annotations

import argparse
from dataclasses import asdict
from pathlib import Path
import numpy as np

from .feedback_report import csvfile
from .pulse_report import write
from .meridian_runs import tests, GAMMA, CHARGE, HEIGHT, PRESSURE, PRINTS


def chord(nr, pixel):
    """Column integrals of uniform circular shells. Positive half only."""
    x = np.arange(nr + 1)[None, :] * pixel
    r = np.arange(nr + 1)[:, None]
    f = np.divide(x, r, out=np.zeros((nr + 1, nr + 1)), where=r > 0).clip(0.0, 1.0)
    area = r * r * (np.arcsin(f) + f * np.sqrt(1.0 - f * f))
    p = np.diff(np.diff(area, axis=0), axis=1) / (np.pi * np.diff(r * r, axis=0))
    if p.min() < -1.0e-9 or not np.allclose(p.sum(axis=1), 0.5):
        raise ArithmeticError("projection")
    return np.maximum(0.0, p)


def projected(bins, n, resolution=2):
    """Counts per mm² per primary in the orthographic meridian. No optical
    occultation or radiative efficiency. Save the right half for symmetry.
    """
    h = resolution / 40.0
    L = int(round(5.0 / h))
    k = bins[: L * resolution].reshape(L, resolution, -1).sum(1)
    data = (k @ chord(k.shape[1], resolution)[:, : k.shape[1] // resolution]) / (
        h * h * n
    )
    if abs(2.0 * data.sum() * n * h * h - k.sum()) > 1.0e-6:
        raise ArithmeticError("crop")
    return data


def run(folder):
    items = []
    matrices = []
    maps = []
    pg = []
    for i, t in enumerate(tests()):
        with np.load(folder / "meridian" / f"run-{i:04d}.npz") as v:
            row = {
                k: v[k].item()
                for k in v.files
                if k not in ("matrix", "survival", "back", "light", "bins")
            }
            if any(row[k] != x for k, x in asdict(t).items()):
                raise ArithmeticError("stale run")
            if row["timeout"] or row["unresolved"] or row["err"] > 1.0e-6:
                raise ArithmeticError("incomplete family")
            a = v["matrix"]
            survival = v["survival"]
            light = v["light"]
            r = v["back"]
            bins = v["bins"]
        if (
            not np.allclose(a, r.mean(0))
            or abs(np.max(np.abs(np.linalg.eigvals(a))) - row["rho"]) > 1.0e-8
        ):
            raise ArithmeticError("feedback reduction")
        row["i"] = i
        items.append(row)
        if row["family"] in ("main", "patch", "sharp", "board"):
            matrices.append(dict(i=i, a=a, survival=survival, light=light.mean(0)))
            if row["family"] in ("main", "sharp") or (
                t.name == "pair" and t.disk == 1.0
            ):
                pair = [projected(b, row["n"]) for b in bins]
                fraction = [b[:200].sum() / max(1, b.sum()) for b in bins]
                maps.append(
                    dict(
                        i=i,
                        projection=[np.round(x, 6) for x in pair],
                        fraction=fraction,
                    )
                )
                for z in range(len(pair[0])):
                    for x in range(pair[0].shape[1]):
                        if pair[0][z, x] > 0 or pair[1][z, x] > 0:
                            pg.append(
                                dict(
                                    run=i,
                                    x_mm=(x + 0.5) * 0.05,
                                    z_mm=(z + 0.5) * 0.05,
                                    threeP_per_mm2=pair[0][z, x],
                                    positive_per_mm2=pair[1][z, x],
                                )
                            )
    csvfile("meridian-cases", items)
    csvfile("meridian-field", pg)
    csvfile(
        "meridian-matrix",
        [
            dict(run=w["i"], source=i, landing=j, units=w["a"][i, j])
            for w in matrices
            for i, j in np.ndindex(w["a"].shape)
        ],
    )
    csvfile(
        "meridian-survival",
        [
            dict(
                run=w["i"],
                gamma=GAMMA[g],
                source=i,
                generation=j + 1,
                survival=w["survival"][g, i, j],
            )
            for w in matrices
            for g, i, j in np.ndindex(w["survival"].shape)
        ],
    )
    write(
        "meridian",
        dict(
            rows=items,
            gamma=GAMMA,
            pressures=PRESSURE,
            charges=CHARGE,
            heights=HEIGHT,
            prints=PRINTS,
            matrices=matrices,
        ),
    )
    write("meridian-maps", dict(maps=maps, h=0.05))
    print(
        len(items),
        sum(v["n"] for v in items),
        sum(round(v["ions"] * v["n"]) for v in items),
        max(v["err"] for v in items),
        max(v["longest"] for v in items),
        len(maps),
    )


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("folder", type=Path)
    run(p.parse_args().folder)
