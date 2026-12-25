"""Publish the initial neon collision experiment without the particle dumps."""

import csv
import json
from pathlib import Path
import numpy as np
import sys
from . import PLANS, save
from .response import WORK, PRESSURES, VOLTAGES
from .stack import design
from .wire import standard


def read(folder):
    for path in sorted((folder / WORK).glob("*.json")):
        extra = json.loads(path.read_text())
        tag = path.stem.rsplit("-", 1)[0]
        assert all(t == 1 for t in extra["connected"])
        for d in extra["cases"]:
            k = np.array(d["kernel"])
            assert np.max(abs(k * extra["per"] - np.round(k * extra["per"]))) < 0.005
            assert np.allclose(np.mean(d["back"]), d["returned"], atol=2.0e-6)
            assert len(d["back"]) * extra["per"] == d["n"]
            yield tag, extra, d


def brief(d):
    return {
        k: d[k]
        for k in [
            "torr",
            "V",
            "n",
            "ions",
            "excited",
            "returned",
            "lost",
            "prob",
            "back",
            "rho",
            "bounds",
            "timeout",
            "unresolved",
        ]
    }


def dump(folder, name):
    rows = []
    total = 0
    kernels = []
    for tag, e, d in read(folder):
        total += d["n"]
        rows.append(
            [
                tag,
                "-".join(map(str, e["order"])),
                e["digit"],
                e["spacing"],
                e["depth"],
                e["bias"],
                e["edge"],
                e["seed"],
                json.dumps(e["parameters"]),
                len(d["back"]),
                d["torr"],
                d["V"],
                d["n"],
                *[
                    d[k]
                    for k in (
                        "ions",
                        "excited",
                        "returned",
                        "lost",
                        "prob",
                        "dev",
                        "timeout",
                        "unresolved",
                        "rho",
                    )
                ],
                *d["bounds"],
                min(d["back"]),
                max(d["back"]),
                1 / d["rho"] if d["rho"] else None,
            ]
        )
        for j, k in enumerate(np.rint(np.array(d["kernel"]) * e["per"]).astype(int).tolist()):
            kernels.append(
                [tag, e["digit"], d["torr"], d["V"], j + 1, e["per"], len(k), *k, *[""] * (24 - len(k))]
            )
    with open(PLANS / (name + ".csv"), "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(
            "test front_to_back chosen grid_mm depth_mm offset edge seed parameters bins Torr V primaries ion_charge direct_3p returned lost any_return SEM timeout unresolved rho p025 p975 weakest strongest gamma_critical".split()
        )
        w.writerows(rows)
    with open(PLANS / (name + "-kernel.csv"), "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(
            [
                "test",
                "digit",
                "Torr",
                "V",
                "source_bin",
                "primaries",
                "bins",
                *[f"returned_to_{k + 1}" for k in range(24)],
            ]
        )
        w.writerows(kernels)
    return len(rows), total


def profile():
    # Build 12 equal arclength intervals without rounding the corners away.
    lines = []
    for row in design()["rows"]:
        a = np.array(row["wire"])
        s = np.r_[0.0, np.cumsum(np.linalg.norm(np.diff(a, axis=0), axis=1))]
        cuts = np.linspace(0.0, s[-1], 13)
        parts = []
        for u, w in zip(cuts, cuts[1:]):
            grid = np.r_[u, s[(s > u) & (s < w)], w]
            parts.append(np.column_stack([np.interp(grid, s, val) for val in a.T]))
        lines.append(parts)
    return lines


def report(folder):
    n, primaries = dump(folder, "neon")
    print(n, primaries)
    sv = {}
    check = []
    stack = []
    worst = []
    for tag, e, d in read(folder):
        digit = e["digit"]
        sv[(tag, digit, d["torr"], d["V"])] = d
        worst.append([d["timeout"], d["unresolved"]])
        if tag == "stack":
            stack.append(dict(digit=digit, **brief(d)))
        if d["torr"] == 6 and d["V"] == 190 and tag.startswith(("rep96", "rep896", "rep096", "grid16")):
            check.append(dict(tag=tag, digit=digit, **brief(d)))
    main = []
    cube = []
    for case, file in [("main", "light"), ("trio", "trio")]:
        for digit in (6, 9):
            for p in PRESSURES:
                for v in VOLTAGES:
                    d = sv[(case, digit, p, v)]
                    img = np.load(folder / WORK / f"{file}-{digit}-{p}-{v}.npz")["c"]
                    assert img.shape == (321, 257)
                    # Keep any boundary events inside the last pixel.
                    img[-2] += img[-1]
                    img[:, -2] += img[:, -1]
                    grid = img[:-1, :-1].reshape(80, 4, 64, 4).sum((1, 3))[::-1]
                    assert grid.sum() == round(d["excited"] * d["n"])
                    cube.append(grid)
                    kernel = np.rint(np.array(d["kernel"]) * 512).astype(int)
                    main.append(
                        dict(layers=2 if case == "main" else 3, digit=digit, **brief(d), k=kernel)
                    )
    b = np.array(cube)
    print("image", b.shape, b.max(), np.percentile(b, [95, 99, 99.95]))
    assert b.max() <= 65535
    b.astype("<u2").tofile(PLANS / "neon-map.bin")
    save(
        "neon",
        standard(
            dict(
                count=n,
                total=primaries,
                main=main,
                confirm=check,
                stack=stack,
                paths=profile(),
                pressures=PRESSURES,
                volts=VOLTAGES,
                limits=np.max(worst, axis=0),
                peak=b.max().item(),
            )
        ),
    )
    guard = folder / "guard"
    if (guard / WORK / "confirmHoop-3.json").exists():
        tests, launch = dump(guard, "guard")
        v = [dict(tag=k, digit=e["digit"], **brief(d)) for k, e, d in read(guard)]
        save("guard", standard(dict(count=tests, total=launch, results=v)))


if __name__ == "__main__":
    report(Path(sys.argv[1]))
