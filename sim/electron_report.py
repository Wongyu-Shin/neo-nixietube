"""Publish derived Monte Carlo results, projected maps and numeric checks."""

import argparse
import csv
import json
from pathlib import Path

import numpy as np
from scipy.ndimage import gaussian_filter
from PIL import Image

from .electron import snapshots, data, DENSITY, LAB, WEB, ROOT
from .electron_survey import configurations


def correction(folder):
    # What if the out-of-order abscissa were intended as 19.70?
    # Compare ballistic, uniform-field yields under each interpretation.
    sigma, weights = data(folder)
    grid = np.arange(len(sigma)) * 0.001
    alt = sigma.copy()
    affected = (grid >= 19.68) & (grid <= 19.80)
    alt[affected, 6] = (
        np.interp(grid[affected], [19.68, 19.70, 19.80], [0.115, 0.101, 0.114]) * 0.01
    )

    def flux(s, p, v):
        rows = s[: round(v * 1000), 2:]
        tau = rows * p * DENSITY * 1.5 / (1000 * v)
        total = tau.sum(axis=1)
        start = np.exp(-np.cumsum(np.r_[0, total[:-1]]))
        freq = -np.expm1(-total) * start / np.where(total > 0, total, 1.0)
        return (freq @ tau)[1:11] @ weights[6:16]

    cases = []
    for v in [20, 21, 22, 24, 27, 30]:
        for p in [2, 8, 16]:
            left, right = [flux(a, p, v) for a in (sigma, alt)]
            cases.append([v, p, left, right, (right - left) / left])
    return cases


def draw(m, aim):
    # Diagnostic map. Linear filtering in photon flux before a single
    # monotone log1p display transfer, common to every image.
    m = gaussian_filter(m, 0.25 / 0.1, mode="constant")[::-1, :] / 0.01
    x = np.clip(np.log1p(40 * m) / np.log1p(40 * 1.15), 0, 1)
    colors = np.array(
        [[8, 12, 16], [75, 29, 19], [193, 56, 18], [255, 139, 59], [255, 243, 208]]
    )
    rgb = np.stack(
        [np.interp(x, np.linspace(0, 1, len(colors)), c) for c in colors.T], axis=2
    )
    Image.fromarray(np.rint(rgb).astype(np.uint8)).save(aim, lossless=True, method=6)


def report(folder):
    groups = [
        "planes",
        "screening",
        "driven",
        "comparison",
        "labels",
        "response",
        "sheet",
        "checks",
        "residence",
    ]
    stats = {}
    rows = []
    images = ROOT / "web/public/optics/emission"
    images.mkdir(exist_ok=True, parents=True)
    for group in groups:
        meta = list(configurations(group))
        collection = list(snapshots(folder, group))
        assert meta == [c for c, _ in collection]
        stats[group] = []
        for c, r in collection:
            events = r["counts"]
            assert sum(events) == c["n"] and not events[4]
            record = c | {
                k: v for k, v in r.items() if k not in ("counts", "expected", "samples")
            }
            record.update(
                dict(
                    zip(
                        ["base", "return", "edge", "timeout", "failure", "3s"]
                        + [f"2p{i}" for i in range(10, 0, -1)]
                        + ["higher", "ionization"],
                        events,
                    )
                )
            )
            if "expected" in r:
                record["expected3p"] = sum(r["expected"][6:16])
            rows.append(record)
            if group in ("labels", "sheet", "response"):
                m = np.load(folder / f"{group}-{c['id']:03}.npy")
                draw(m, images / f"{group}-{c['id']}.webp")

            def summary(cols):
                return {k: round(float(record[k]), 8) for k in cols.split()}

            short = summary(
                "id rows guard digit n p v bias first3p ionization timeout base return 3s higher flux sem"
            )
            short["bands"] = events[6:16]
            short["region"] = c["region"]
            if c["digit"] >= 0:
                short.update(
                    summary("front core coreSem match covered near area p10 p90")
                )
            if group == "residence":
                short.update(summary("meanNs midNsMm p99Ns"))
            if group == "comparison":
                short.update(summary("h mode flipped"))
            if group == "checks":
                short.update(summary("z expected3p"))
            stats[group].append(short)
    fields = list(dict.fromkeys(k for r in rows for k in r))
    with (LAB / "p10-events.csv").open("w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=fields)
        w.writeheader()
        w.writerows(rows)
    brief = dict(
        samples=sum(r["n"] for r in rows),
        maxError=max(r["maxError"] for r in rows),
        timeout=sum(r["timeout"] for r in rows),
        trials=len(rows),
        correction=correction(folder),
    )
    (WEB / "events.json").write_text(
        json.dumps(dict(**stats, summary=brief), separators=(",", ":")) + "\n"
    )
    print(brief["samples"], brief["maxError"], brief["trials"], brief["timeout"])
    print("correction rel", max(abs(v[-1]) for v in brief["correction"]))
    print("z", max(abs(v["z"]) for v in stats["checks"]))
    for r in [0, 3, 4, 6]:
        a = [v for v in stats["labels"] if v["rows"] == r]
        print(
            "label",
            r,
            "minshape",
            min(v["match"] for v in a),
            "coverage",
            min(v["covered"] for v in a),
        )


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("folder", type=Path)
    report(p.parse_args().folder)
