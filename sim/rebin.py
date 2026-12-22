"""Keep the very same electron histories as the return areas are subdivided.

Start with 12 rows and 20 columns. Account for unequal source areas when
coarsening and reuse ion arrivals. Paired comparisons do not treat the four
estimates as independently simulated values.
"""

from concurrent.futures import ThreadPoolExecutor
from functools import partial
from pathlib import Path
import argparse
import math
import json

import numpy as np

from .polarity import reverse
from .feedback import area_of
from .feedback_report import write, csvfile, width
from .distribution import loaded, go, source


def coarsen(M, weight, rows=12, cols=20, level=1):
    rr, cc = np.divmod(np.arange(rows * cols), cols)
    assert rows % level == cols % level == 0
    label = (rr // level) * (cols // level) + cc // level
    h = np.eye(int(label.max()) + 1)[label]
    mass = weight @ h
    a = ((h.T * weight) @ M @ h) / mass[:, None]
    assert np.allclose(a.sum(-1) @ mass, M.sum(-1) @ weight)
    return a, mass


def summaries(matrices, weight):
    out = []
    for rows, cols in [(1, 1), (3, 5), (6, 10), (12, 20)]:
        if rows == 1:
            M = (matrices.sum(-1) @ weight)[:, None, None]
            a = np.ones(1)
        else:
            M, a = coarsen(matrices, weight, level=12 // rows)
        unit = M.mean(0)
        rho = width(unit)
        # Four equal blocks use the same partition and independent histories.
        block = width(M)
        eig, vec = np.linalg.eig(unit.T)
        p = abs(vec[:, np.argmax(eig.real)].real)
        p /= p.sum()
        assert np.linalg.norm(p @ unit - rho * p) < 1.0e-5
        out.append(
            dict(
                rows=rows,
                cols=cols,
                rho=rho,
                low=block.min(),
                high=block.max(),
                perRoot=a @ unit.sum(1),
                concentrated=p.max(),
            )
        )
    return out


def analyse(folder, index, key, charge, reverse_sign, n, spacing, cutoff):
    seed = 94273 + index * 997
    groups = 240
    if reverse_sign:
        record, back, sites, weight, _ = reverse(
            folder,
            key,
            charge,
            rows=12,
            cols=20,
            repeat=math.ceil(n / (4 * groups)) * 4,
            seed=seed,
            cutoff=cutoff,
            spacing=spacing,
            stop=400,
        )
    else:
        size = loaded(folder, key)["free"].sum()
        record, back, _, sites = go(
            folder,
            key=key,
            density=charge / area_of(key),
            p=40,
            seed=seed,
            rows=12,
            cols=20,
            cutoff=cutoff,
            exact=True,
            spacing=spacing,
            stop=400,
            repeat=math.ceil(n / (size * 4)) * 4,
        )
        weight = np.bincount(sites) / len(sites)
    n_roots = len(sites) * len(back)
    finish = record[:, :, 8].sum() / (1.0 + record[:, :, 3]).sum()
    assert np.all(record[:, :, 9] == 0)
    tensor = back.reshape(4, -1, len(sites), groups)
    matrix = np.stack(
        [tensor[:, :, sites == i, :].mean((1, 2)) for i in range(groups)], 1
    )
    details = summaries(matrix, weight)
    return dict(
        index=index,
        key=key,
        charge=charge,
        metalSource=reverse_sign,
        seed=seed,
        spacing=spacing,
        cutoff=cutoff,
        timeout=finish,
        samples=n_roots,
        values=details,
    )


def process(item, folder):
    index, opts = item
    p = folder / f"rebin-{index:02}.json"
    if p.exists():
        row = json.loads(p.read_text())
        assert tuple(
            row[k] for k in ("key", "charge", "metalSource", "spacing", "cutoff")
        ) == (*opts[:3], *opts[4:])
    else:
        row = analyse(folder, index, *opts)
        p.write_text(json.dumps(row) + "\n")
    print(index, opts, *(round(r["rho"], 2) for r in row["values"]), flush=True)
    return row


def configurations():
    for key, charge in [
        ("clear", 100),
        ("clear", 135),
        ("top-gap1", 100),
        ("top-gap6", 100),
        ("top-gap6fine", 100),
        ("top-gap1fine", 100),
    ]:
        for rev in (False, True):
            yield key, charge, rev, 17280, 0.2, 0.995
    for interval, cutoff in [(0.10, 0.995), (0.2, 0.5)]:
        for rev in (False, True):
            yield "top-gap6", 100, rev, 17280, interval, cutoff


def publish(folder, jobs):
    source(folder)
    with ThreadPoolExecutor(max_workers=jobs) as pool:
        cases = list(
            pool.map(partial(process, folder=folder), enumerate(configurations()))
        )
    write("rebin", cases)
    csvfile(
        "partitions",
        [
            dict({k: v for k, v in r.items() if k != "values"}, **s)
            for r in cases
            for s in r["values"]
        ],
    )


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("folder", type=Path)
    p.add_argument("--jobs", type=int, default=4)
    publish(**vars(p.parse_args()))
