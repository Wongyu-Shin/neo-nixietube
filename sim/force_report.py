"""Reproduce the two-height force checks and the force meter specimens."""

from math import pi
import csv
import json
import numpy as np
from scipy.special import j0

from .force_map import APP, LAB, CONFIG, PRESETS, GAPS, batch, analytic_ring
from .force_plate import kernel, vertical, j, guard, best_interval, radial_moments


def sheet(name, rows):
    with (LAB / ("metal-force-" + name + ".csv")).open("w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=rows[0], lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)


def store(name, value):
    with (APP / (name + ".json")).open("w") as f:
        json.dump(value, f, allow_nan=False, separators=(",", ":"))
        f.write("\n")


def summary():
    table = []
    verticals = []
    for i, layout in enumerate(CONFIG):
        for h in GAPS:
            w = float(kernel(0, h, *layout))
            eta, g = guard(h, *layout)
            lower, upper = best_interval(h, *layout)
            ref = j(h, *layout)
            assert lower <= ref <= upper
            m2, m4 = radial_moments(h, *layout)
            table.append(
                dict(
                    cell=i,
                    gap=round(1000 * h),
                    j=ref,
                    w=w,
                    eta=eta,
                    factor=g,
                    m2=m2,
                    m4=m4,
                    lo=lower,
                    hi=upper,
                )
            )
            for k in [0, 0.25, 1, 3, 6, 10, 30, 50]:
                truth = float(kernel(k, h, *layout))
                for n in [100, 200, 400, 800, 1600]:
                    actual = float(vertical(k, h, n, *layout))
                    verticals.append(
                        dict(
                            cell=i,
                            gap=round(1000 * h),
                            k=k,
                            n=n,
                            truth=truth,
                            actual=actual,
                            abs_error=abs(actual - truth),
                        )
                    )
    sheet("vertical", verticals)
    sheet("coeff", table)
    store("coeff", table)
    ring = [
        dict(cell=i, **analytic_ring(0.925, width, h, layer))
        for i, layer in enumerate(CONFIG)
        for h in GAPS
        for width in [0.07664, 0.01722, 0.00365]
    ]
    sheet("ring", ring)
    store("ring", ring)
    return [
        dict(n=n, error=max(r["abs_error"] for r in verticals if r["n"] == n))
        for n in [100, 200, 400, 800, 1600]
    ]


def pairs():
    # Independent quadrature on uniform k via the trapezoid rule. Keeping
    # the smooth low-k endpoint matters at large pair separations.
    from scipy.integrate import simpson

    rs = np.unique(
        np.r_[np.arange(41) * 0.005, np.linspace(0.2, 2, 91), np.linspace(2, 8, 61)]
    )
    rows = []
    rng = np.random.default_rng(9823)
    xy = rng.uniform(-4, 4, (900, 18, 2))
    xy *= rng.uniform(0.01, 1, (900, 1, 1)) / np.maximum(
        1, np.linalg.norm(xy / 4, axis=2).max(axis=1)[:, None, None]
    )
    dist = np.linalg.norm(xy[:, :, None, :] - xy[:, None, :, :], axis=-1)
    weights = rng.lognormal(0, 1.5, (900, 18))
    weights /= weights.sum(axis=1)[:, None]
    checks = []
    for i, layer in enumerate(CONFIG):
        previous = None
        before = None
        worst = 0.0
        for h in GAPS:
            top = 26 / (h + (layer[0] if layer[2] else 0))
            k = np.linspace(0, top, int(np.ceil(top / 0.015)) * 2 + 1)
            v = k * kernel(k, h, *layer) ** 2 / (2 * pi)
            pieces = [
                simpson(j0(part[:, None] * k) * v, x=k, axis=1)
                for part in np.array_split(rs, 10)
            ]
            ratio = np.concatenate(pieces) / j(h, *layer)
            worst = max(worst, abs(1 - ratio[0]))
            if previous is not None:
                assert (ratio - previous).min() > -5e-9
            previous = ratio
            rows.extend(
                dict(cell=i, gap=round(1000 * h), r=float(r), overlap=float(d))
                for r, d in zip(rs, ratio)
            )
            forms = np.einsum(
                "ij,ijk,ik->i", weights, np.interp(dist, rs, ratio), weights
            )
            if before is not None:
                checks.append(
                    dict(
                        cell=i,
                        gap=round(1000 * h),
                        min_change=float(min(forms - before)),
                        n=len(forms),
                    )
                )
            before = forms
        checks[-1]["error"] = worst
    sheet("pairs", rows)
    store("pairs", rows)
    return checks


def maps():
    ref = list(batch(32, 1 / 16, PRESETS))
    print("Matched browser grid", len(ref), flush=True)
    store("maps", ref)
    variants = []
    for period, step, walls in [
        (32, 1 / 32, False),
        (48, 1 / 16, False),
        (32, 1 / 16, True),
        (20, 1 / 16, True),
    ]:
        result = list(batch(period, step, PRESETS, gaps=[0.05, 0.15], walls=walls))
        print(period, step, walls, len(result), flush=True)
        variants.extend(result)
    finer = list(
        batch(
            32,
            1 / 64,
            ["rims", "wide", "fine", "speck"],
            layers=CONFIG[:3],
            gaps=[0.05, 0.15],
        )
    )
    variants += finer
    for row in variants:
        r = next(
            z
            for z in ref
            if z["mode"] == row["mode"]
            and z["gap"] == row["gap"]
            and z["cell"] == row["cell"]
        )
        row["force_rel"] = abs(row["mg"] / r["mg"] - 1)
        row["q_abs"] = abs(row["q"] - r["q"])
    sheet("maps", ref)
    sheet("check", variants)
    checks = []
    for period, step, wall in sorted(
        {(r["period"], r["step"], r["walls"]) for r in variants}
    ):
        sub = [
            r
            for r in variants
            if (r["period"], r["step"], r["walls"]) == (period, step, wall)
        ]
        obs = max(sub, key=lambda r: r["force_rel"])
        checks.append(
            dict(
                period=period,
                step=step,
                wall=wall,
                force=obs["force_rel"],
                mode=obs["mode"],
                cell=obs["cell"],
                gap=obs["gap"],
                charge=max(r["q_abs"] for r in sub),
                n=len(sub),
            )
        )
    return checks


def main():
    APP.mkdir(parents=True, exist_ok=True)
    LAB.mkdir(parents=True, exist_ok=True)
    out = dict(difference=summary(), pairs=pairs(), maps=maps())
    store("audit", out)
    print(out)


if __name__ == "__main__":
    main()
