"""Atmospheric helium or neon at a receding meniscus. No physical apparatus.

The sign labels the exposed dielectric, not the starting electron.
The deposit is positive for emission from the metal. A spatial bin is
a small distance interval on one electrode, uniform in surface area.
"""

from __future__ import annotations
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, replace, asdict
from functools import lru_cache
from hashlib import sha256
from pathlib import Path
import json
import os
import numpy as np
from . import helium
from .electricpull import loaded
from .swirlcheck import sheet
from .hebridge import Transport, compile_kernel, launch, from_glass, geometry, ion_map


@dataclass(frozen=True)
class Run:
    sign: int = 1
    q: float = 24.0
    mesh: int = 19
    n: int = 448
    blocks: int = 4
    mode: int = 0
    energy: float = 2.0
    split: int = 0
    grid: int = 1
    excitation: float = 1.0
    atom: str = "He"


LEVELS = (24, 36, 48, 54, 58, 62)


def schedule():
    runs = []
    for k in (1, -1):
        for q in LEVELS:
            runs.append(Run(k, q))
        for extra in (
            dict(mesh=28),
            dict(mesh=14),
            dict(mode=1),
            dict(split=1),
            dict(energy=0.5),
            dict(energy=5.0),
            dict(grid=2),
            dict(excitation=0.8),
            dict(excitation=1.2),
        ):
            runs.append(replace(Run(k, 58), n=320, blocks=3, **extra))
    for k in (1, -1):
        runs.extend(Run(k, q, mesh=1000 + q) for q in LEVELS)
        runs.append(Run(k, 58, mesh=2058, n=320, blocks=3))
    return runs + [replace(c, n=192 if c.blocks == 4 else 128, atom="Ne") for c in runs]


def bins(d, k, grid=1):
    m = float(d["delta"]) * 1000
    step = 1 / grid
    x = np.r_[
        np.arange(0.0, 450.0, 25.0 * step),
        np.arange(450.0, 850.0, 50.0 * step),
        np.arange(850.0, 1050.0, 100.0 * step),
    ]
    if k == 1:
        return np.r_[x, np.arange(1050.0, 1500.0, 150.0 * step), 1500.0]
    x = np.r_[x[x < m - 1.0e-3], m]
    assert np.all(np.diff(x) > 0)
    return x


def starts(d, sign, a, b):
    # Area-uniform strata, including radius and meridian arc factor.
    n = 64
    if sign < 0:
        return from_glass(d, a + (b - a) * (np.arange(n) + 0.5) / n)
    s = np.sort(d["metal"][:, :, 0].ravel())
    x = np.unique(np.r_[a, s[(s > a) & (s < b)], b])
    mid = (x[:-1] + x[1:]) / 2
    dy = launch(d, mid)[:, 3]
    weight = (9000.0 - mid) * np.diff(x) / dy
    grid = np.r_[0.0, np.cumsum(weight)]
    return launch(d, np.interp(grid[-1] * (np.arange(n) + 0.5) / n, grid, x))


def identity(config, j, k):
    values = asdict(config)
    # The element is already part of the filename. Use a common random
    # stream for comparisons with otherwise identical parameters.
    del values["atom"]
    s = json.dumps([values, j, k], sort_keys=True).encode()
    return int.from_bytes(sha256(s).digest()[:8], "little")


@lru_cache(maxsize=3)
def readmesh(folder, mesh):
    return dict(np.load(folder / f"he{mesh}.npz"))


def simulate(work, run, block):
    gas = Transport(work, atom=run.atom)
    d = readmesh(work, run.mesh)
    limits = bins(d, run.sign, run.grid)
    rows = len(limits) - 1
    mask = ion_map(d, run.sign)
    hit = np.searchsorted(limits, mask, side="right") - 1
    hit[(hit < 0) | (hit >= rows)] = rows
    kernel = np.zeros((rows, rows + 1))
    moments = []
    ionmap = np.zeros(len(mask))
    for i, (a, b) in enumerate(zip(limits, limits[1:])):
        p = starts(d, run.sign, a, b)
        r, site = gas.run(
            run.sign * run.q,
            n=run.n,
            cells=d["cells"],
            start=p,
            seed=identity(run, block, i),
            energy=run.energy,
            share=run.split,
            mode=run.mode,
            excitation=run.excitation,
        )
        kernel[i] = np.bincount(hit, site, minlength=rows + 1)
        assert kernel[i].sum() == r[:, 0].sum()
        moments.append(
            [
                *r[:, :9].mean(axis=0),
                r[:, 9].max(),
                r[:, 10].max(),
                np.mean(r[:, 0] > 0),
                np.mean(r[:, 0] ** 2),
            ]
        )
        ionmap += site
    p = d["pts"][d["tri"]].mean(1)
    density = np.histogram2d(p[:, 0], p[:, 1], bins=96, range=((0, 1200), (0, 1200)), weights=ionmap)[0]
    return dict(matrix=kernel / run.n, edges=limits, info=np.array(moments), density=density / run.n)


def work_id():
    modules = [
        "heflight.cpp",
        "hebridge.py",
        "helium.py",
        "hestudy.py",
        "charge.py",
        "meniscus.py",
        "electricpull.py",
    ]
    from . import DATA

    return sha256(
        b"".join(Path(__file__).with_name(f).read_bytes() for f in modules)
        + (DATA / "column.json").read_bytes()
        + (Path(__file__).resolve().parents[1] / "sim" / "neon_data.py").read_bytes()
    ).hexdigest()[:12]


def path(work, version, r, j):
    return work / f"{version}-{r.atom}-{identity(r, j, -1):016x}.npz"


def collect(work, r, version=None):
    version = version or work_id()
    batches = [dict(np.load(path(work, version, r, j))) for j in range(r.blocks)]
    return {k: np.stack([b[k] for b in batches]) for k in batches[0]}


def one(task):
    work, version, run, block = task
    dest = path(work, version, run, block)
    if not dest.exists():
        trial = simulate(work, run, block)
        temp = dest.with_suffix(".stage.npz")
        np.savez(temp, **trial)
        os.replace(temp, dest)
    mat = np.load(dest)["matrix"][:, :-1]
    eig = np.abs(np.linalg.eigvals(mat)).max()
    print(dest.name, run.sign, run.q, run.mesh, block, round(eig, 3), flush=True)


def prepare(work, source):
    work.mkdir(exist_ok=True, parents=True)
    compile_kernel(work)
    helium.write(source, work)
    for m in (19, 28, 14):
        d = geometry(work, f"he{m}", m * 0.01)
        print(m, len(d["pts"]), d["ratio"], flush=True)
    study = []
    for q, scale, n, idx in [(v, 0.19, 144, 1000 + v) for v in LEVELS] + [
        (58, 0.42, 144, 0),
        (58, 0.28, 144, 0),
        (58, 0.19, 288, 0),
        (58, 0.14, 288, 2058),
    ]:
        st, row = loaded(q, scale=scale, n=n)
        study.append(list(row.values()))
        if idx:
            d = geometry(work, f"he{idx}", scale, index=st)
            print(idx, len(d["pts"]), st.delta, d["ratio"], flush=True)
    sheet(
        "he-meniscus",
        "uC_m2 mesh_scale cells iterations track_mm rise_mm final_change_mm mean_Pa last_ring_Pa centre_change_mm",
        study,
    )


def run(work, runs=None):
    version = work_id()
    if runs is None:
        runs = schedule()
    tasks = [(work, version, c, j) for c in runs for j in range(c.blocks)]
    with ThreadPoolExecutor(int(os.environ.get("GAS_WORKERS", "5"))) as workers:
        list(workers.map(one, tasks))


if __name__ == "__main__":
    import sys

    target = Path(sys.argv[1])
    if len(sys.argv) > 2:
        prepare(target, Path(sys.argv[2]))
    run(target)
