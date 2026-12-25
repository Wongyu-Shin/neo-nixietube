"""Rescore the search results and check a denser angular mesh."""

import ctypes
import csv
from pathlib import Path
from functools import lru_cache
import sys
import subprocess
import numpy as np
from .choose import candidates, sample
from . import PLANS


@lru_cache(maxsize=4)
def engine(folder):
    path = Path(folder).resolve() / "recheck.so"
    subprocess.run(
        [
            "c++",
            "-O3",
            "-std=c++17",
            "-shared",
            "-fPIC",
            str(Path(__file__).with_name("recheck.cpp")),
            "-o",
            str(path),
        ],
        check=True,
    )
    fn = ctypes.CDLL(str(path)).measure
    fn.argtypes = [ctypes.c_int] * 2 + [ctypes.c_void_p] * 7
    fn.restype = None
    return fn


def views(step=1.0):
    return np.array([(a, b) for a in np.arange(-12, 12.001, step) for b in np.arange(-6, 6.001, step)])


def probe(engine, selected, order, angles, n=512, depth=None):
    rays = np.array([sample(x[3], n) for x in selected])
    curves = [x[4] for x in selected]
    mask = np.concatenate(curves)
    assert np.max(np.abs(mask[:, 0])) < 19 and np.max(np.abs(mask[:, 1])) < 25
    offsets = np.cumsum([0] + [len(c) for c in curves], dtype=np.int32)
    order = np.array(order, dtype=np.int32)
    if depth is None:
        depth = np.arange(10, dtype=float) * 2.0
    slopes = np.ascontiguousarray(np.tan(np.deg2rad(angles)), dtype=np.float64)
    data = np.empty((len(angles), 10, n), np.float32)
    assert rays.flags.c_contiguous and mask.flags.c_contiguous and slopes.shape == (len(angles), 2)
    assert sorted(order) == list(range(10)) and depth.shape == (10,) and depth.dtype == np.float64
    assert mask.dtype == np.float64 and rays.dtype == np.float64 and depth.flags.c_contiguous
    engine(n, len(angles), *(a.ctypes.data for a in [rays, mask, offsets, order, depth, slopes, data]))
    return data


def summary(data):
    out = []
    for radius in [0.2, 0.32]:
        scores = (data >= radius**2).mean(axis=-1)
        front = scores[len(scores) // 2]
        out.extend([scores.min(), np.quantile(scores, 0.05), scores.mean(), front.min(), front.mean()])
    return np.array(out)


def rank(score):
    return score @ np.array([1.4, 0.8, 0.7, 0.85, 0.2, 0.75, 0.4, 0.3, 0.5, 0.1])


def collect(folder):
    yield "serial", 0, list(range(10)), [0] * 10
    for key, src in [("size", folder), ("tilt", folder / "tilt")]:
        for row in np.loadtxt(src / "sight.out"):
            sized, seed = row[:2]
            if not sized and (key == "tilt" or seed > 0):
                continue
            yield (
                key if sized else "order",
                int(seed),
                row[3:13].astype(int).tolist(),
                row[13:23].astype(int).tolist(),
            )


def scan(folder):
    base = candidates()
    tilt = candidates(True)
    check = engine(folder)
    PLANS.mkdir(exist_ok=True, parents=True)
    with (PLANS / "orders.csv").open("w", newline="") as f:
        w = csv.writer(f)
        w.writerow(
            ["family", "start", "order"]
            + ["style" + str(j) for j in range(10)]
            + ["score"]
            + [
                k + "_" + r
                for r in ["r20", "r32"]
                for k in ["min", "q05", "mean", "front_min", "front_mean"]
            ]
        )
        for k, seed, order, indices in collect(folder):
            selected = [z[j] for z, j in zip(tilt if k == "tilt" else base, indices)]
            s = summary(probe(check, selected, order, views(1.5), 384))
            w.writerow([k, seed, "".join(map(str, order)), *indices, round(rank(s), 6), *s.round(6)])
            f.flush()


def winners():
    best = {}
    with (PLANS / "orders.csv").open() as f:
        for r in csv.DictReader(f):
            k = r["family"]
            if k not in best or float(r["score"]) > float(best[k]["score"]):
                best[k] = r
    return best


if __name__ == "__main__":
    folder = Path(sys.argv[1])
    scan(folder)
    for k, r in winners().items():
        print(k, r["start"], r["order"], r["score"], r["min_r20"], r["front_min_r20"], r["mean_r20"])
