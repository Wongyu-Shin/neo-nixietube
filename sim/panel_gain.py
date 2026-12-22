"""P10. Infer the secondary coefficient required for self-sustained onset.

Ionization efficiency is a sample of A. K. Bhattacharya, Phys. Rev. A 13,
1219 (1976), Table I, DOI 10.1103/PhysRevA.13.1219. Column headings
100 eta, V^-1. Strictly an efficiency screen, not a calibrated V_b model.
The 21.5 mm Ni experiment is not representative of a 1.5 mm P10 gap.
All paths are from sim/planar.py, with a 1 V drop and lengths in mm.
"""

from argparse import ArgumentParser
import csv
import json
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
RUNS = [
    (0.25, 0.1, 1.5, 1.0, False),
    (0.2, 0.1, 1.5, 1.0, False),
    (0.125, 0.1, 1.5, 1.0, False),
    (0.2, 0.1, 1.5, 1.0, True),
    (0.2, 0.1, 1.4, 1.0, False),
    (0.2, 0.1, 1.6, 1.0, False),
    (0.2, 0.1, 1.5, 1.25, False),
    (0.1, 0.05, 1.5, 1.0, False),
    (0.2, 0.1, 1.5, 1.5, False),
    (0.2, 0.1, 1.5, 1.5, False),
    (0.2, 0.1, 1.5, 1.5, False),
]
VOLTAGES = [24, 60, 90, 120, 140, 170]
PRESSURES = [8, 15, 25, 40, 60, 80]
EFFICIENCY = {
    "ne": (
        [10, 12, 15, 18, 20, 25, 30, 35, 40, 50, 60, 70, 80, 90, 100, 120, 150, 200],
        [
            0.420,
            0.550,
            0.693,
            0.806,
            0.885,
            1.04,
            1.12,
            1.17,
            1.23,
            1.28,
            1.35,
            1.38,
            1.38,
            1.39,
            1.38,
            1.37,
            1.31,
            1.25,
        ],
    ),
    "xe": (
        [
            1.8,
            2.0,
            2.5,
            3.0,
            4.0,
            5.0,
            7.0,
            10,
            15,
            20,
            25,
            30,
            40,
            50,
            60,
            70,
            80,
            90,
            100,
            120,
            150,
            200,
            250,
        ],
        [
            3.75,
            3.9,
            4.0,
            3.93,
            3.75,
            3.52,
            3.21,
            2.97,
            2.73,
            2.58,
            2.48,
            2.40,
            2.28,
            2.20,
            2.17,
            2.07,
            2.00,
            1.94,
            1.88,
            1.78,
            1.60,
            1.38,
            1.20,
        ],
    ),
}


def envelope(e, dv, gas, V, p0, cost=0.0):
    """Integrate alpha ds = eta dV after excluding the first cost volts.
    For missing voltage, compare zero contribution with the *assumed*
    maximum over the sampled table. These are not confidence intervals.
    """
    x, values = EFFICIENCY[gas]
    eta = np.interp(
        e * (10 * V / p0), x, np.asarray(values) * 0.01, left=np.nan, right=np.nan
    )
    amount = dv * V
    if cost:
        after = np.maximum(np.cumsum(amount, axis=0) - cost, 0)
        amount = np.diff(after, axis=0, prepend=0.0)
    unknown = np.isnan(eta)
    valid = np.where(unknown, 0.0, amount)
    covered = valid.sum(axis=0)
    missing = np.maximum(V - cost - covered, 0.0)
    lo = (np.where(unknown, 0.0, eta) * valid).sum(axis=0)
    hi = lo + max(values) * 0.01 * missing
    return lo, hi, covered / (V - cost)


def metrics(e, dv, gas, V, p0, cost):
    lo, hi, coverage = envelope(e, dv, gas, V, p0, cost)
    q = np.quantile(lo, [0.05, 0.5, 0.95])
    return [
        round(float(x), 6)
        for x in [*q, np.median(hi), np.median(coverage), np.min(coverage)]
    ]


def export(folder, prefix="", compute=False):
    records = []
    raw = []
    capacitance = []
    for i, (h, dz, gap, margin, upright) in enumerate(RUNS):
        source = folder / f"{prefix}plane{i}"
        test_leads = i in (9, 10)
        isolated = i == 10
        if compute:
            if __package__:
                from .planar import conduct
            else:
                from planar import conduct
            conduct(
                source,
                h,
                depth=dz,
                gap=gap,
                upright=upright,
                margin=margin,
                leads=test_leads,
                isolated=isolated,
            )
        spec = json.loads((source / "summary.json").read_text())
        assert (
            spec["h"],
            spec["depth"],
            spec["gap"],
            spec["margin"],
            spec["upright"],
        ) == RUNS[i]
        assert (
            spec.get("leads", False) == test_leads
            and spec.get("isolated", False) == isolated
        )
        C = np.array(spec["capacity"])
        err = float(np.max(abs(C - C.T)))
        for j, row in enumerate(C):
            capacitance.append([i, j, *[round(float(x), 10) for x in row]])
        print(i, h, dz, gap, flush=True)
        details = []
        retained = 0
        total = 0
        for digit in range(10):
            item = spec["meta"][digit]
            retained += item["kept"]
            total += item["total"]
            with np.load(source / f"ray-{digit}.npz") as obj:
                e, dv = obj["e"], obj["dv"]
            assert e.shape[1] == item["kept"] and np.min(dv.sum(axis=0)) > 0.90
            # Trailing zeros need not be evaluated.
            end = np.nonzero(dv.any(axis=1))[0][-1] + 1
            e, dv = e[:end], dv[:end]
            by_digit = []
            for gas in EFFICIENCY:
                for V in VOLTAGES if i == 7 else [120]:
                    for pressure in PRESSURES if i == 7 else [40]:
                        for cost in [0, 15] if i == 7 else [0]:
                            reading = metrics(e, dv, gas, V, pressure, cost)
                            by_digit.append(reading)
                            raw.append([i, digit, gas, V, pressure, cost, *reading])
            details.append(by_digit)
        records.append(
            dict(
                h=h,
                dz=dz,
                gap=gap,
                margin=margin,
                upright=upright,
                leads=test_leads,
                isolated=isolated,
                retained=retained,
                total=total,
                residual=max(v["residual"] for v in spec["meta"]),
                symmetry=err,
                digits=spec["meta"][:10],
                C=np.diag(C).tolist(),
                transfer=(-C[:10, 10]).tolist(),
                results=details,
            )
        )
    lab = ROOT / "web/public/lab"
    with (lab / "p10-gain.csv").open("w", newline="") as f:
        w = csv.writer(f)
        w.writerow(
            [
                "run",
                "digit",
                "gas",
                "V",
                "p0_Torr",
                "cost_V",
                "I05",
                "I50",
                "I95",
                "I50_cap",
                "median_covered",
                "min_covered",
            ]
        )
        w.writerows(raw)
    with (lab / "p10-capacitance.csv").open("w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["run", "excitation", *[f"K{j}_pF" for j in range(10)], "A_pF"])
        w.writerows(capacitance)
    data = dict(
        runs=records,
        pressures=PRESSURES,
        volts=VOLTAGES,
        gases=list(EFFICIENCY),
        costs=[0, 15],
        table=EFFICIENCY,
    )
    (ROOT / "web/app/planar/gain.json").write_text(
        json.dumps(data, separators=(",", ":")) + "\n"
    )


if __name__ == "__main__":
    a = ArgumentParser()
    a.add_argument("folder", type=Path)
    a.add_argument("--prefix", default="")
    a.add_argument("--compute", action="store_true")
    export(**vars(a.parse_args()))
