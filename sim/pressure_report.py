"""Tables, refinement and downloadable controls for the pressure test."""

import json
import argparse
from pathlib import Path
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from .diaphragm import load, Circular, Film, profile
from .diaphragm_study import spec, designs, find, store, DATA, best
from .pressure_rank import post, score


def case(sample):
    row = find(sample)
    r = row["ring"]
    c = Circular(
        Film(
            radius=sample["radius"],
            depth=sample["thickness"] * 0.001,
            gap=sample["gap"] * 0.001,
            tension=sample["tension"],
            closed_height=sample["air"] if sample["air"] else np.inf,
        ),
        sample["n"],
    )
    if sample["mode"] == "linked":
        from .diaphragm import deform

        x, p, _, d = deform(c, sample["mass"], sample["angle"])
    else:
        from dataclasses import replace

        d = load(sample["mass"], sample["angle"])
        if sample["mode"] == "weight":
            d = replace(d, lift=0.0)
        x, p, _ = c.solve(c.gravity(d))
    line = np.linspace(0, c.f.radius, 161)

    def curve(x):
        return (c.evaluate(x, line) * 1000).round(5).tolist()

    a, h, _, b = profile(sample["mass"] - row["vol"] * 0.00644, d.angle, count=141)
    outline = np.stack([a, h - row["bottom"]], 1).round(6).tolist()
    release = []
    if r > 0.25 and not sample["air"] and sample["mode"] == "linked":
        field = post(row, step=0.015)
        for q in (0.0, 0.1, 0.3, 1.0, 2.0, *range(5, 101, 5)):
            values = field.equilibrate(q, keep=True)
            if values["closed"]:
                break
            y = values.pop("u")
            _, _, v, grid, _, _ = values.pop("detail")
            stats = c.state(y, np.zeros_like(y), False)
            elastic = (stats["linear"] + stats["stretch"]) * 1000
            budget = (row["energy"] - elastic - values["energy_nj"]) / row["contact"]
            # Average over the first 10 µm of glass, interpolating potential
            # between grid planes. Sample the field profile around the rim.
            length = field.low
            j = np.searchsorted(grid[:, 0], -0.01)
            z0, z1 = grid[j - 1, 0], grid[j, 0]
            lo = v[j - 1] + (-0.01 - z0) / (z1 - z0) * (v[j] - v[j - 1])
            strength = np.abs(v[length] - lo) / 10.0
            hist = np.interp(np.linspace(0, 2 * r, 61), field.r, strength)
            release.append(
                dict(
                    sigma=q,
                    profile=curve(y),
                    elastic=elastic,
                    budget=budget,
                    glass=hist.round(6).tolist(),
                    **values,
                )
            )
    return dict(
        row=row,
        loaded=curve(x),
        liquid=outline,
        reaction=(np.cumsum(p)).round(7).tolist(),
        release=release,
    )


def verify_scale(job):
    item, n, h, size, which = job
    v = find(dict(item, n=n))
    m = post(v, h, size=size, grounded=which == "fixed", alternate=which == "diagonal")
    r = m.equilibrate(50.0, keep=True)
    y = r.pop("u")
    r.pop("detail")
    f, stats = m.compute(y, 50.0)
    c = m.plate
    # Translation taper preserving zero slope at both ends.
    p = np.zeros_like(y)
    z = c.nodes / c.f.radius
    p[::3] = (1 - z * z) ** 2
    p[1::3] = -4 * z * (1 - z * z) * c.h / c.f.radius
    predicted = f @ p
    step = 0.000003
    e1 = m.compute(y + step * p, 50.0)[1]["energy_nj"]
    e2 = m.compute(y - step * p, 50.0)[1]["energy_nj"]
    diff = (e2 - e1) / (2 * step * 1000.0)
    return dict(
        key=item["key"],
        n=n,
        h=h,
        size=size,
        boundary=which,
        nodes=m.n,
        area=v["contact"],
        dry_force=v["force"],
        gap=r["gap_um"],
        field=r["energy_nj"],
        pressure=r["pressure"],
        glass=r["glass_nj"],
        residual=r["residual"],
        iterations=r["iteration"],
        displacement=r["defect"],
        force=predicted,
        finite_difference=diff,
        relative=abs(diff / predicted - 1.0),
    )


def report(folder, pool):
    DATA.mkdir(exist_ok=True, parents=True)
    raw = {
        file: json.loads((folder / (file + ".json")).read_text())
        for file in ["designs", "post", "finite", "ranges", "holdout"]
    }
    for name, v in raw.items():
        store("pressure-" + name, v)
    ordered = score(raw["finite"])
    checks = score(raw["holdout"])
    choices = list(designs())
    groups = [
        spec(label, 160, **k)
        for label, k in [
            ("base", {}),
            ("cap", dict(mode="flat")),
            ("weight", dict(mode="weight")),
            ("sealed", dict(air=0.05)),
            ("small", dict(air=10.0)),
            ("large", dict(air=100.0)),
            ("thick", dict(thickness=50.0)),
        ]
    ]
    for item in ordered[:5]:
        groups.append(dict(choices[item["key"]], n=160))
    final = list(pool.map(case, groups))
    for r in final:
        d = r["row"]
        v = r["release"]
        print(
            d["key"],
            d["contact"],
            d["force"],
            d["energy"],
            len(v),
            max((s["energy_nj"] for s in v), default=0),
            flush=True,
        )
    detail = []
    for v in final:
        for item in v["release"]:
            detail.append(
                {"key": v["row"]["key"]}
                | {k: x for k, x in item.items() if k not in ["profile", "glass"]}
            )
    store("pressure-charge", detail)
    scales = []
    for i in [
        spec("base"),
        choices[ordered[0]["key"]],
        choices[checks[0]["key"]],
        choices[824],
    ]:
        if any(z[0]["key"] == i["key"] for z in scales):
            continue
        for n, h, k, which in [
            (40, 0.06, 2, "free"),
            (80, 0.03, 2, "free"),
            (160, 0.015, 2, "free"),
            (240, 0.0075, 2, "free"),
            (160, 0.015, 4, "free"),
            (160, 0.015, 2, "fixed"),
            (160, 0.015, 2, "diagonal"),
        ]:
            scales.append((i, n, h, k, which))
    cv = list(pool.map(verify_scale, scales))
    store("pressure-mesh", cv)
    mini = []
    keys = "key radius thickness tension gap air contact force energy remaining clear50 field50 tension_min slope".split()
    for r in raw["designs"]:
        mini.append({k: round(r[k], 6) for k in keys})
    (DATA / "plans.json").write_text(
        json.dumps(
            dict(
                rows=mini,
                finite=raw["post"],
                shortlist=[i["key"] for i in best(raw["designs"])],
            ),
            separators=(",", ":"),
        )
        + "\n"
    )
    (DATA / "analysis.json").write_text(
        json.dumps(
            dict(
                cases=final,
                picks=ordered,
                hold=checks,
                verify=cv,
                flat=len(best(raw["designs"])),
                count=len(raw["finite"]),
            ),
            separators=(",", ":"),
        )
        + "\n"
    )
    print(checks, flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("folder", type=Path)
    parser.add_argument("--jobs", type=int, default=3)
    args = parser.parse_args()
    with ProcessPoolExecutor(max_workers=args.jobs) as pool:
        report(args.folder, pool)
