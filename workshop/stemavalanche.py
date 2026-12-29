"""Collapse individual launches to the next-generation response and maps.

Every starting position bin has equal total sampling weight. The spatial
histogram shows collision counts for this launch distribution, not radiance.
"""

from dataclasses import asdict
from pathlib import Path
import sys
import numpy as np
from . import PLANS, save
from .stemgas import source_hash, cases, GROUPS, path
from .rockstudy import numbers
from .swirlcheck import sheet


def radius(a):
    return np.max(abs(np.linalg.eigvals(a)))


def getblocks(work, version, c):
    data = []
    for j in range(c.blocks):
        with np.load(path(work, version, c, j)) as f:
            data.append(dict(f))
    return {k: np.array([a[k] for a in data]) for k in data[0]}


def calc(work):
    version = source_hash()
    PLANS.mkdir(parents=True, exist_ok=True)
    out = []
    matrix = []
    info = []
    maps = []
    boxes = []
    total = 0
    for group in GROUPS:
        for c in cases(group):
            raw = getblocks(work, version, c)
            edges = raw["edges"][0]
            assert (edges == raw["edges"]).all()
            size = len(edges) - 1
            count = size * c.n * c.blocks
            total += count
            K = raw["matrix"]
            scores = raw["info"]
            np.testing.assert_allclose(K.sum(2), scores[:, :, 0], atol=1.0e-9)
            np.testing.assert_allclose(scores[:, :, 4:8].sum(2), scores[:, :, 0] + 1)
            counts = np.rint(K * c.n).astype(int)
            np.testing.assert_allclose(counts, K * c.n, atol=1.0e-6, rtol=0.0)
            result = radius(K.mean(0)[:, :-1])
            gain = [radius(block[:, :-1]) for block in K]
            key = len(out)
            for j in range(c.blocks):
                for i, (a, b) in enumerate(zip(edges, edges[1:])):
                    matrix.append([key, j, i, a, b, c.n, counts[j, i, -1], *counts[j, i, :-1]])
                    info.append([key, j, i, *scores[j, i]])
            ions = counts.sum()
            lost = counts[:, :, -1].sum()
            # Library and model resolution checks are in the CSV. Load maps
            # on demand for the pressure and decay comparisons.
            index = -1
            bins = raw["density"].sum(0).T
            assert bins.min() >= 0 and bins.max() < 2**32 and bins.sum() <= ions
            if group != "check":
                index = len(maps)
                maps.append(bins.astype("<u4"))
            assert scores[:, :, 10].max() < 1.0e-5
            item = dict(
                group=group,
                **asdict(c),
                id=key,
                gain=result,
                low=min(gain),
                high=max(gain),
                bins=size,
                count=count,
                ions=ions,
                miss=lost,
                events=scores[:, :, 11].mean(),
                exc=scores[:, :, 1].mean(),
                peak=scores[:, :, 9].max(),
                error=scores[:, :, 10].max(),
                image=index,
                mapped=bins.sum(),
                volts=raw["potential"][0],
                fit=raw["ratio"][0],
            )
            boxes.append(item)
            out.append(
                {
                    k: item[k]
                    for k in (
                        "id",
                        "group",
                        "sign",
                        "atom",
                        "torr",
                        "q",
                        "key",
                        "j",
                        "tau",
                        "energy",
                        "mode",
                        "split",
                        "sides",
                        "refine",
                        "res",
                        "far",
                        "gain",
                        "low",
                        "high",
                        "count",
                        "ions",
                        "miss",
                        "events",
                        "exc",
                        "image",
                        "mapped",
                        "volts",
                        "fit",
                    )
                }
            )
    keys = list(boxes[0])
    width = max(len(k) for k in matrix)
    sheet("fiber-flight", " ".join(keys), ([numbers(item[k]) for k in keys] for item in boxes))
    sheet(
        "fiber-return",
        "id block zone start_um stop_um families off_track "
        + " ".join(f"to_{i}" for i in range(width - 7)),
        (numbers(k) + [""] * (width - len(k)) for k in matrix),
    )
    sheet(
        "fiber-events",
        "id block zone ions excitations elastic extra_ions metal glass side cold metastable max_eV max_error_eV ion_probability mean_square_ions",
        numbers(info),
    )
    np.stack(maps).tofile(PLANS / "fiber-impact.u32")
    save(
        "fiberGas",
        numbers(dict(items=out, total=total, maps=len(maps), error=max(q["error"] for q in boxes))),
    )
    print(len(boxes), total, len(matrix), len(maps))


if __name__ == "__main__":
    calc(Path(sys.argv[1]))
