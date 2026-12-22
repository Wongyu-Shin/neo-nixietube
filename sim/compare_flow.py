"""Sensitivity table for the passive prism cell.

Run with a work directory. The 32 input directories are named p0 through
p31 (optionally prepend a prefix before the p using --prefix).
"""

from concurrent.futures import ProcessPoolExecutor
import argparse
import csv
import json
from pathlib import Path
import numpy as np

if __package__:
    from .cascade import simulate, Cell
else:
    from cascade import simulate, Cell

ROOT = Path(__file__).resolve().parents[1]
CONFIGS = [
    {},
    dict(dx=0.25),
    dict(ratio=0.005),
    dict(offset=1),
    dict(offset=4),
    dict(post=0),
    dict(gap=1.8),
    dict(gap=2.2),
    dict(ratio=0.000013),
    dict(volume=280),
    dict(volume=360),
    dict(post=3),
    dict(post=5),
    dict(dx=0.25, ratio=0.000013),
    dict(dx=0.20, ratio=0.000013),
]
CONFIGS.extend(
    dict(case, ratio=0.000013)
    for case in [
        dict(offset=1),
        dict(offset=4),
        dict(post=3),
        dict(post=5),
        dict(post=0),
        dict(gap=1.8),
        dict(gap=2.2),
        dict(volume=280),
        dict(volume=360),
        dict(funnel=False),
        dict(diamond=True),
        dict(dx=0.25, offset=1),
        dict(dx=0.25, post=3),
        dict(dx=0.25, post=5),
        dict(dx=0.20, post=3),
        dict(dx=0.20, post=5),
        dict(dx=0.20, offset=4),
    ]
)


def overlap(folder, prefix):
    """Check position and shape on a common 0.05 mm subgrid, no smoothing."""
    fields = []
    cases = []
    for i in [13, 14]:
        source = folder / f"{prefix}p{i}"
        cases.append(json.loads((source / "measure.json").read_text())["frames"])
        with np.load(source / "field.npz") as f:
            fields.append((f["frames"], int(round(float(f["dx"]) / 0.05))))
    checks = []
    for index, (left, right) in enumerate(zip(*cases)):
        a, b = [(x[index] <= 0).repeat(k, axis=0).repeat(k, axis=1) for x, k in fields]
        intersection = int(np.count_nonzero(a & b))
        union = int(np.count_nonzero(a | b))
        components = [sum(x > 16 for x in f["areas"]) for f in [left, right]]
        checks.append(
            dict(
                frame=index,
                t=left["time"],
                center025_mm=left["center"],
                center020_mm=right["center"],
                regions025=components[0],
                regions020=components[1],
                overlap=round(intersection / union, 6),
            )
        )
    (ROOT / "web/app/prism/check.json").write_text(
        json.dumps(checks, separators=(",", ":")) + "\n"
    )
    with (ROOT / "web/public/lab/prism-check.csv").open("w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(checks[0]))
        w.writeheader()
        w.writerows(checks)
    return checks


def compute_case(job):
    folder, prefix, index = job
    print("Starting", index, flush=True)
    simulate(Cell(**CONFIGS[index]), 14, 12, folder / f"{prefix}p{index}")
    return index


def solve(folder, prefix="", jobs=1, indices=None):
    if jobs < 1:
        raise ValueError("jobs must be positive")
    cases = sorted(set(range(len(CONFIGS)) if indices is None else indices))
    if any(i < 0 or i >= len(CONFIGS) for i in cases):
        raise ValueError("unknown case")
    # Start the finest meshes first. Each job writes only its own directory.
    cases.sort(key=lambda i: CONFIGS[i].get("dx", Cell.dx))
    tasks = [(folder, prefix, i) for i in cases]
    if jobs == 1:
        for task in tasks:
            compute_case(task)
    else:
        with ProcessPoolExecutor(max_workers=jobs) as pool:
            list(pool.map(compute_case, tasks))


def compare(folder, prefix="", compute=False, jobs=1, cases=None):
    if cases is not None:
        solve(folder, prefix, jobs, cases)
        return
    if compute:
        solve(folder, prefix, jobs)
    summary = []
    for i, params in enumerate(CONFIGS):
        name = folder / f"{prefix}p{i}"
        cell = Cell(**params)
        table = json.loads((name / "measure.json").read_text())
        assert table["settings"] == vars(cell)
        frames = table["frames"]
        assert len(frames) == 169
        if not i:
            baseline = frames
        bins = []
        for f in frames:
            if len(f["areas"]) > 1 and f["areas"][1] > 16:
                bins.append(f["time"])
        first, last = (bins[0], bins[-1]) if bins else (None, None)
        row = dict(
            case=i,
            dx=cell.dx,
            post=cell.post,
            ratio=cell.ratio,
            gap=cell.gap,
            volume=cell.volume,
            offset=cell.offset,
            diamond=cell.diamond,
            funnel=cell.funnel,
            first=first,
            last=last,
            splitSamples=len(bins),
            midLeft=frames[90]["left"],
            center=frames[-1]["center"],
            error=max(abs(a["center"] - b["center"]) for a, b in zip(baseline, frames)),
            steps=table["steps"],
            drift=table["drift"],
            clipped=table["clipped"],
        )
        print(i, first, last, len(bins), row["midLeft"], round(row["error"], 3))
        summary.append(row)
    (ROOT / "web/app/prism/sensitivity.json").write_text(
        json.dumps(summary, separators=(",", ":")) + "\n"
    )
    with (ROOT / "web/public/lab/prism-sensitivity.csv").open("w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(summary[0]))
        w.writeheader()
        w.writerows(summary)
    overlap(folder, prefix)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("folder", type=Path)
    parser.add_argument("--prefix", default="")
    parser.add_argument("--jobs", type=int, default=1)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--compute", action="store_true")
    mode.add_argument(
        "--cases",
        type=int,
        nargs="+",
        help="Only recalculate the specified cases. Run without --cases to aggregate.",
    )
    compare(**vars(parser.parse_args()))
